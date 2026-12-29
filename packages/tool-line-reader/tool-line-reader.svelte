<svelte:options
	customElement={{
		tag: 'pie-tool-line-reader',
		shadow: 'open',
		props: {
			visible: { type: 'Boolean', attribute: 'visible' },
			toolId: { type: 'String', attribute: 'tool-id' }
		},
		extend: coerceBooleanAttributes,
	}}
/>

<!--
@component
Reading-guide overlay: a transparent reading window inside an obscuring frame
that the student drags over text, with controls on the frame to resize the
window, resize the frame and close. A press inside the window reaches the
content beneath it, so an answer can be chosen or text selected through it;
only the frame moves the panel. The host shows it with `visible`; inside a
toolkit runtime context it registers `tool-id` with the tool coordinator on the
tool layer, and the close control hides it there. Arrow keys move it, `+` and
`-` resize the window, and Escape closes it.
-->

<script lang="ts">
	import type { LineReaderProps } from "./element-props.js";
	import { coerceBooleanAttributes } from '@pie-players/pie-players-shared/ui/attribute-coercion';
	
	import {
		connectToolRuntimeContext,
		createToolCoordinatorRegistration,
		ZIndexLayer,
	} from '@pie-players/pie-assessment-toolkit/tools/registration';
	import type {
		AssessmentToolkitRuntimeContext,
		ToolCoordinatorApi,
	} from '@pie-players/pie-assessment-toolkit/tools/registration';
	import {
		clampPointWithinBlock,
		createFocusReturn,
		createPointerDragController,
		createPointerGesture,
		DEFAULT_CONTAINMENT_GUTTER,
		dockUprightControls,
		OVERLAY_PLACEMENT_NUDGES,
		type OverlayPlacementNudge,
		type OverlaySizeControl,
		type OverlayTapTarget,
		resolveContainingBlockRect
	} from '@pie-players/pie-players-shared';
	import {
		createLiveAnnouncer,
		OverlayPlacementControls,
	} from '@pie-players/pie-players-shared/components/overlay-placement';
	import { resolveInterfaceI18n } from '@pie-players/pie-players-shared/i18n/provider';
	import { onMount, untrack } from 'svelte';

	let { visible = false, toolId = 'lineReader' }: LineReaderProps = $props();

	const isBrowser = typeof window !== 'undefined';

	let containerEl = $state<HTMLDivElement | undefined>();
	let controlsEl = $state<HTMLDivElement | undefined>();
	/** Where focus goes back to when the learner closes the panel. */
	const focusReturn = createFocusReturn();
	let runtimeContext = $state<AssessmentToolkitRuntimeContext | null>(null);
	const coordinator = $derived(
		runtimeContext?.toolCoordinator as ToolCoordinatorApi | undefined,
	);
	/** Which dimension an in-flight pointer resize is changing. */
	type ResizeTarget = 'pane' | 'frame';

	let resizeTarget = $state<ResizeTarget | null>(null);
	/**
	 * Centre point of the panel, in the coordinate space of its containing block.
	 * Seeded from that block's own box once the element is in the DOM, so a tool
	 * placed on a passage or an item card opens over the content it reads rather
	 * than at a viewport coordinate the card never occupies.
	 */
	let position = $state({ x: 0, y: 0 });
	let positionSeeded = false;
	const dragController = createPointerDragController({
		getPosition: () => position,
		setPosition: (next) => {
			position = clampToContainingBlock(next);
		},
		onDragStart: (container) => coordinator?.bringToFront(container as HTMLElement)
	});
	let width = $state(600);
	/** Height of the fully transparent reading window. */
	let paneHeight = $state(24);
	/** Height of the obscuring frame band above and below the reading window. */
	let frameBandHeight = $state(48);
	let resizeStart = $state({
		paneHeight: 0,
		frameBandHeight: 0,
		width: 0,
		mouseX: 0,
		mouseY: 0
	});
	// Interface locale, re-derived on every context republish.
	const interfaceI18n = $derived(resolveInterfaceI18n(runtimeContext));
	let announceText = $state('');
	// The live region's timing, shared with the other tools placed over content.
	const liveRegion = createLiveAnnouncer((text) => {
		announceText = text;
	});
	const announce = liveRegion.announce;

	const registration = createToolCoordinatorRegistration('Line Reader', ZIndexLayer.TOOL);

	// Geometry constants
	const FRAME_SIDE_WIDTH = 12; // pixels of obscuring frame left and right of the pane
	const MIN_PANE_HEIGHT = 12; // pixels
	const MAX_PANE_HEIGHT = 200; // pixels
	// The frame bands host the close and resize controls, so they cannot shrink
	// below a comfortable target size for those buttons. The reading window grows
	// into the bands, so this also stops the window.
	const MIN_FRAME_BAND_HEIGHT = 32; // pixels
	const MAX_HEIGHT = 1500; // pixels, window and both bands together
	const MIN_WIDTH = 200; // pixels
	const MAX_WIDTH = 2000; // pixels
	// Kept clear of the containing block's edges so the frame's controls stay reachable.
	const CONTAINMENT_GUTTER = DEFAULT_CONTAINMENT_GUTTER;

	// Keyboard navigation constants
	const MOVE_STEP = 10; // pixels
	const RESIZE_STEP = 10; // pixels
	const WIDTH_STEP = 20; // pixels

	const totalHeight = $derived(paneHeight + frameBandHeight * 2);

	$effect(() => {
		if (!containerEl) return;
		return connectToolRuntimeContext(containerEl, (value: AssessmentToolkitRuntimeContext) => {
			runtimeContext = value;
		});
	});

	/** Like the width, the height stays inside the containing block, so the controls stay in reach. */
	function heightLimit() {
		const available = containingBlockSize()?.height;
		return available === undefined
			? MAX_HEIGHT
			: Math.floor(Math.min(MAX_HEIGHT, available - CONTAINMENT_GUTTER * 2));
	}

	function clampPaneHeight(value: number) {
		const upper = Math.min(MAX_PANE_HEIGHT, heightLimit() - frameBandHeight * 2);
		return Math.max(MIN_PANE_HEIGHT, Math.min(upper, value));
	}

	function clampFrameBandHeight(value: number) {
		const upper = Math.floor((heightLimit() - paneHeight) / 2);
		return Math.max(MIN_FRAME_BAND_HEIGHT, Math.min(upper, value));
	}

	function clampWidth(value: number) {
		const available = containingBlockSize()?.width;
		const upper =
			available === undefined ? MAX_WIDTH : Math.min(MAX_WIDTH, available - CONTAINMENT_GUTTER * 2);
		return Math.max(MIN_WIDTH, Math.min(Math.max(MIN_WIDTH, upper), value));
	}

	/** The box the panel's `left`/`top` are relative to. */
	function containingBlockRect(): DOMRect | undefined {
		return resolveContainingBlockRect(containerEl);
	}

	function containingBlockSize(): { width: number; height: number } | undefined {
		const rect = containingBlockRect();
		return rect && { width: rect.width, height: rect.height };
	}

	/**
	 * Where the panel should open, in containing-block coordinates.
	 *
	 * The centre of the block is wrong for a block taller than the viewport -- an
	 * item card carrying a long passage runs to several screens, and its midpoint is
	 * off the bottom of the screen. Opening at the centre of the part currently on
	 * screen puts the reading window on the text the student is looking at.
	 */
	function seedCentre(): { x: number; y: number } | undefined {
		const rect = containingBlockRect();
		if (!rect) return undefined;
		const visibleLeft = Math.max(rect.left, 0);
		const visibleTop = Math.max(rect.top, 0);
		const visibleRight = Math.min(rect.right, window.innerWidth);
		const visibleBottom = Math.min(rect.bottom, window.innerHeight);
		// Scrolled out of sight entirely: fall back to the block's own centre, which
		// the clamp then keeps inside it.
		if (visibleRight <= visibleLeft || visibleBottom <= visibleTop) {
			return { x: rect.width / 2, y: rect.height / 2 };
		}
		return {
			x: (visibleLeft + visibleRight) / 2 - rect.left,
			y: (visibleTop + visibleBottom) / 2 - rect.top
		};
	}

	/**
	 * Keeps the panel inside its containing block. `position` is the centre point --
	 * the root is drawn with `translate(-50%, -50%)` -- and the panel's extent moves
	 * with its own resize controls, so both are read at call time.
	 */
	function clampToContainingBlock(next: { x: number; y: number }) {
		const block = containingBlockSize();
		if (!block) return next;
		return clampPointWithinBlock(
			next,
			{ width, height: totalHeight },
			block,
			CONTAINMENT_GUTTER
		);
	}

	/** Re-applies containment after a resize changed the panel's own extent. */
	function reclampPosition() {
		position = clampToContainingBlock(position);
	}

	/**
	 * Sets the reading window's height and leaves the panel's: the bands above and
	 * below the window each give up, or take back, half the change.
	 */
	function setPaneHeight(value: number) {
		const upper = Math.min(MAX_PANE_HEIGHT, totalHeight - MIN_FRAME_BAND_HEIGHT * 2);
		const next = Math.max(MIN_PANE_HEIGHT, Math.min(upper, value));
		frameBandHeight -= (next - paneHeight) / 2;
		paneHeight = next;
	}

	function resizePane(delta: number) {
		setPaneHeight(paneHeight + delta);
		announce(
			interfaceI18n.t('tools.lineReader.windowHeightAnnounce', { pixels: paneHeight }),
		);
	}

	function resizeFrameBand(delta: number) {
		frameBandHeight = clampFrameBandHeight(frameBandHeight + delta);
		reclampPosition();
		announce(
			interfaceI18n.t('tools.lineReader.frameHeightAnnounce', {
				pixels: frameBandHeight,
			}),
		);
	}

	function resizeWidth(delta: number) {
		width = clampWidth(width + delta);
		reclampPosition();
		announce(interfaceI18n.t('tools.lineReader.widthAnnounce', { pixels: width }));
	}

	/** Moves the panel one step, as an arrow key or a move button does. */
	function nudge(direction: OverlayPlacementNudge) {
		const { dx, dy, announceKey } = OVERLAY_PLACEMENT_NUDGES[direction];
		position = clampToContainingBlock({
			x: position.x + dx * MOVE_STEP,
			y: position.y + dy * MOVE_STEP
		});
		announce(
			interfaceI18n.t(announceKey, {
				position: Math.round(dx === 0 ? position.y : position.x),
			}),
		);
	}

	// The tap alternatives to dragging the panel and its two grips (WCAG 2.5.7),
	// one pair for each dimension a grip drives.
	const tapTarget: OverlayTapTarget = { nudge };
	const sizeControls = $derived<OverlaySizeControl[]>([
		{
			shrink: { glyph: '−', label: interfaceI18n.t('tools.lineReader.shorterWindowA11y') },
			grow: { glyph: '+', label: interfaceI18n.t('tools.lineReader.tallerWindowA11y') },
			step: (direction) => resizePane(direction * RESIZE_STEP)
		},
		{
			shrink: { glyph: '↕−', label: interfaceI18n.t('tools.lineReader.shorterFrameA11y') },
			grow: { glyph: '↕+', label: interfaceI18n.t('tools.lineReader.tallerFrameA11y') },
			step: (direction) => resizeFrameBand(direction * RESIZE_STEP)
		},
		{
			shrink: { glyph: '↔−', label: interfaceI18n.t('tools.lineReader.narrowerA11y') },
			grow: { glyph: '↔+', label: interfaceI18n.t('tools.lineReader.widerA11y') },
			step: (direction) => resizeWidth(direction * WIDTH_STEP)
		}
	]);

	function dockControls() {
		if (containerEl && controlsEl) dockUprightControls(containerEl, controlsEl);
	}

	function closeTool() {
		if (coordinator && toolId) {
			// Before the panel goes, so focus never falls to the document body.
			focusReturn.restore();
			coordinator.hideTool(toolId);
		}
	}

	// Pointer event handlers (better for web components)
	function handlePointerDown(e: PointerEvent) {
		const target = e.target as HTMLElement;

		const resizeHandle = target.closest<HTMLElement>(
			'.pie-tool-line-reader__resize-handle',
		);
		if (resizeHandle) {
			startResizing(
				e,
				resizeHandle.classList.contains('pie-tool-line-reader__resize-handle--frame')
					? 'frame'
					: 'pane',
				resizeHandle,
			);
			return;
		}

		// Only the frame moves the panel. The controls (close) handle their own
		// activation, and the reading window takes no press at all: it reaches the
		// content beneath, as the root's `pointer-events: none` lets it.
		if (!target.closest('.pie-tool-line-reader__grip')) return;

		startDragging(e);
	}

	// Drags and resizes share one gesture, which ends on a cancelled touch as well
	// as on release, so a touch iPadOS takes over for a system gesture does not
	// leave the drag stuck to the next touch.
	const gesture = createPointerGesture({
		onMove: handlePointerMove,
		onEnd: () => {
			dragController.endDragging();
			resizeTarget = null;
		}
	});

	function startDragging(e: PointerEvent) {
		if (!containerEl || !gesture.begin(e, containerEl)) return;

		// The claim's `preventDefault` suppresses the press's default focus, so claim it
		// explicitly: without this, clicking the frame leaves focus wherever it was
		// and the arrow-key move shortcuts never reach the tool.
		containerEl.focus({ preventScroll: true });

		dragController.startDragging(e, containerEl);
	}

	function startResizing(e: PointerEvent, target: ResizeTarget, handle: HTMLElement) {
		e.stopPropagation();
		if (!containerEl || !gesture.begin(e, containerEl)) return;

		// Capture pointer for isolated event handling
		containerEl.setPointerCapture(e.pointerId);

		// The claim's `preventDefault` suppresses the press's default focus, so move focus
		// explicitly: the arrow-key resize alternative acts on the focused handle,
		// and it should be the one just dragged.
		handle.focus({ preventScroll: true });

		resizeTarget = target;
		resizeStart = {
			paneHeight,
			frameBandHeight,
			width,
			mouseX: e.clientX,
			mouseY: e.clientY
		};

		coordinator?.bringToFront(containerEl);
	}

	function handlePointerMove(e: PointerEvent) {
		if (dragController.isDragging()) {
			dragController.handlePointerMove(e);
			return;
		}

		if (!resizeTarget) return;

		// The window grows symmetrically around its centre, so the edge under the
		// pointer only moves half as far as the dimension it drives: the pane and
		// the width both take double the pointer delta to track it, while the frame
		// band already moves the bottom edge 1:1 because it grows at both ends.
		const deltaY = e.clientY - resizeStart.mouseY;
		if (resizeTarget === 'pane') {
			setPaneHeight(resizeStart.paneHeight + deltaY * 2);
			return;
		}

		// The frame handle sits in the bottom-right corner: down grows the frame
		// bands, right widens the whole window.
		frameBandHeight = clampFrameBandHeight(resizeStart.frameBandHeight + deltaY);
		width = clampWidth(resizeStart.width + (e.clientX - resizeStart.mouseX) * 2);
		reclampPosition();
	}

	function handleKeyDown(e: KeyboardEvent) {
		let handled = false;

		switch (e.key) {
			case 'ArrowUp':
				nudge('up');
				handled = true;
				break;
			case 'ArrowDown':
				nudge('down');
				handled = true;
				break;
			case 'ArrowLeft':
				nudge('left');
				handled = true;
				break;
			case 'ArrowRight':
				nudge('right');
				handled = true;
				break;
			case '+':
			case '=':
				resizePane(RESIZE_STEP);
				handled = true;
				break;
			case '-':
			case '_':
				resizePane(-RESIZE_STEP);
				handled = true;
				break;
			case 'Escape':
				closeTool();
				handled = true;
				break;
		}

		if (handled) {
			e.preventDefault();
		}
	}

	/**
	 * Keyboard alternative to dragging the reading-window handle: arrow keys
	 * resize while the handle itself has focus. Handled keys are stopped so they
	 * do not also reach the container's move shortcuts.
	 */
	function handlePaneResizeKeyDown(e: KeyboardEvent) {
		let handled = false;

		switch (e.key) {
			case 'ArrowUp':
				resizePane(-RESIZE_STEP);
				handled = true;
				break;
			case 'ArrowDown':
				resizePane(RESIZE_STEP);
				handled = true;
				break;
		}

		if (handled) {
			e.preventDefault();
			e.stopPropagation();
		}
	}

	/**
	 * Keyboard alternative to dragging the frame handle: vertical arrows resize
	 * the obscuring bands, horizontal arrows resize the window width.
	 */
	function handleFrameResizeKeyDown(e: KeyboardEvent) {
		let handled = false;

		switch (e.key) {
			case 'ArrowUp':
				resizeFrameBand(-RESIZE_STEP);
				handled = true;
				break;
			case 'ArrowDown':
				resizeFrameBand(RESIZE_STEP);
				handled = true;
				break;
			case 'ArrowLeft':
				resizeWidth(-WIDTH_STEP);
				handled = true;
				break;
			case 'ArrowRight':
				resizeWidth(WIDTH_STEP);
				handled = true;
				break;
		}

		if (handled) {
			e.preventDefault();
			e.stopPropagation();
		}
	}

	// Re-registers when a republished context brings a new coordinator.
	$effect(() => registration.sync(coordinator, toolId));

	onMount(() => {
		return () => {
			liveRegion.dispose();
			gesture.release();
			registration.release();
		};
	});

	// Update element reference when container becomes available
	$effect(() => {
		if (coordinator && containerEl && toolId) {
			coordinator.updateToolElement(toolId, containerEl);
		}
	});

	/**
	 * Places the panel over the visible part of its containing block the first time
	 * it is shown, and trims a default width that does not fit. Runs once: a
	 * position the student dragged to survives closing and reopening the tool.
	 */
	function seedPosition() {
		if (positionSeeded) return;
		const centre = seedCentre();
		if (!centre) return;
		positionSeeded = true;
		width = clampWidth(width);
		position = clampToContainingBlock(centre);
	}

	// A panel hidden mid-drag takes its element with it; free the gesture so the
	// next reveal can start one. `untrack`: ending it writes `resizeTarget`.
	$effect(() => {
		if (!visible) untrack(() => gesture.release());
	});

	// Position, then focus, when the tool becomes visible. Seeded synchronously so
	// the panel is never painted at an unseeded coordinate, and focused with
	// `preventScroll` so revealing it cannot scroll the pane it sits in. What had
	// focus before is where closing the panel returns it.
	$effect(() => {
		if (!visible || !containerEl) return;
		const container = containerEl;
		// `seedPosition` reads and writes reactive state, so it stays out of the
		// tracked body -- see AGENTS.md, Svelte Subscription Safety.
		untrack(() => {
			seedPosition();
			focusReturn.capture(container);
		});
		const timer = setTimeout(() => containerEl?.focus({ preventScroll: true }), 100);
		return () => clearTimeout(timer);
	});

	// The tap controls follow the panel's position and size, a frame later: this
	// effect can run before a new position reaches the panel's style.
	$effect(() => {
		void position.x;
		void position.y;
		void width;
		void totalHeight;
		void controlsEl;
		const frame = requestAnimationFrame(dockControls);
		return () => cancelAnimationFrame(frame);
	});

	// The containing block's extent changes with the window, and a panel that fitted
	// before may not fit now.
	$effect(() => {
		if (!isBrowser || !visible) return;
		const onResize = () => {
			width = clampWidth(width);
			// The bands shrink first.
			frameBandHeight = clampFrameBandHeight(frameBandHeight);
			paneHeight = clampPaneHeight(paneHeight);
			reclampPosition();
			dockControls();
		};
		window.addEventListener('resize', onResize);
		return () => window.removeEventListener('resize', onResize);
	});
</script>

{#if visible}
	<!-- Screen reader announcements -->
	<div class="pie-sr-only" role="status" aria-live="polite" aria-atomic="true">
		{announceText}
	</div>

	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<div
		bind:this={containerEl}
		class="pie-tool-line-reader"
		style:left="{position.x}px"
		style:top="{position.y}px"
		style:width="{width}px"
		style:height="{totalHeight}px"
		style:--pie-tool-line-reader-band-height="{frameBandHeight}px"
		style:--pie-tool-line-reader-side-width="{FRAME_SIDE_WIDTH}px"
		onpointerdown={handlePointerDown}
		onkeydown={handleKeyDown}
		role="group"
		tabindex="0"
		lang={interfaceI18n.getLocale()}
		dir={interfaceI18n.getDirection?.() ?? 'ltr'}
		aria-label={interfaceI18n.t('tools.lineReader.applicationA11y', {
			paneHeight,
			frameHeight: frameBandHeight,
		})}
		aria-roledescription={interfaceI18n.t('tools.lineReader.roleA11y')}
	>
		<!--
			The obscuring frame, drawn as one element's border box so the bands and
			edges cannot seam against each other. Its content box is the fully
			transparent reading window, through which page content stays visible.
		-->
		<div class="pie-tool-line-reader__frame" aria-hidden="true"></div>

		<!-- Boundary hairline over the whole frame -->
		<div class="pie-tool-line-reader__outline" aria-hidden="true"></div>

		<!--
			Drag grips over the frame's bands and edges. The root takes no presses, so
			the reading window between them passes clicks, taps and text selection to
			the content beneath; these take the presses that move the panel.
		-->
		<div class="pie-tool-line-reader__grip pie-tool-line-reader__grip--top" aria-hidden="true"></div>
		<div class="pie-tool-line-reader__grip pie-tool-line-reader__grip--bottom" aria-hidden="true"></div>
		<div class="pie-tool-line-reader__grip pie-tool-line-reader__grip--left" aria-hidden="true"></div>
		<div class="pie-tool-line-reader__grip pie-tool-line-reader__grip--right" aria-hidden="true"></div>

		<!-- Close -->
		<button
			type="button"
			class="pie-tool-line-reader__button pie-tool-line-reader__close"
			onclick={closeTool}
			title={interfaceI18n.t('tools.lineReader.close')}
			aria-label={interfaceI18n.t('tools.lineReader.close')}
		>
			<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" focusable="false">
				<path
					d="M1 1 L11 11 M11 1 L1 11"
					stroke="currentColor"
					stroke-width="1.5"
					stroke-linecap="round"
				/>
			</svg>
		</button>

		<!-- Reading-window resize handle -->
		<button
			type="button"
			class="pie-tool-line-reader__resize-handle pie-tool-line-reader__resize-handle--pane"
			onkeydown={handlePaneResizeKeyDown}
			title={interfaceI18n.t('tools.lineReader.resizeWindowA11y')}
			aria-label={interfaceI18n.t('tools.lineReader.resizeWindowFullA11y', {
				paneHeight,
			})}
		>
			<svg width="14" height="8" viewBox="0 0 14 8" aria-hidden="true" focusable="false">
				<path
					d="M1 2.5 H13 M1 5.5 H13"
					stroke="currentColor"
					stroke-width="1.5"
					stroke-linecap="round"
				/>
			</svg>
		</button>

		<!-- Frame resize handle -->
		<button
			type="button"
			class="pie-tool-line-reader__resize-handle pie-tool-line-reader__resize-handle--frame"
			onkeydown={handleFrameResizeKeyDown}
			title={interfaceI18n.t('tools.lineReader.resizeFrameA11y')}
			aria-label={interfaceI18n.t('tools.lineReader.resizeFrameFullA11y', {
				frameHeight: frameBandHeight,
				width,
			})}
		>
			<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" focusable="false">
				<path
					d="M11 4 L4 11 M11 8 L8 11"
					stroke="currentColor"
					stroke-width="1.5"
					stroke-linecap="round"
				/>
			</svg>
		</button>

		<OverlayPlacementControls
			controller={tapTarget}
			i18n={interfaceI18n}
			classPrefix="pie-tool-line-reader"
			sizes={sizeControls}
			bind:element={controlsEl}
		/>
	</div>
{/if}

<style>
	.pie-sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		white-space: nowrap;
		border-width: 0;
	}

	.pie-tool-line-reader {
		border: none;
		border-radius: 4px;
		/*
		 * Ink-derived rather than fixed black: on a dark scheme this reads as a soft
		 * halo separating the window from the page instead of vanishing into it.
		 */
		box-shadow: 0px 2px 4px 0px color-mix(in srgb, var(--pie-text, #000) 8%, transparent);
		overflow: visible;
		position: absolute;
		transform: translate(-50%, -50%);
		user-select: none;
		/*
		 * The root's box covers the reading window, so it takes no presses: a
		 * click, a tap or a text selection inside the window reaches the content
		 * beneath it. The grips, the controls and the tap-control strip take theirs
		 * back with `pointer-events: auto`, which every descendant otherwise
		 * inherits as `none`.
		 */
		pointer-events: none;
		touch-action: none;
	}

	/* Hit areas over the frame's bands and edges, drawn by the frame itself. */
	.pie-tool-line-reader__grip {
		position: absolute;
		cursor: move;
		pointer-events: auto;
	}

	.pie-tool-line-reader__grip:active {
		cursor: grabbing;
	}

	.pie-tool-line-reader__grip--top,
	.pie-tool-line-reader__grip--bottom {
		left: 0;
		right: 0;
		height: var(--pie-tool-line-reader-band-height, 48px);
	}

	.pie-tool-line-reader__grip--top {
		top: 0;
	}

	.pie-tool-line-reader__grip--bottom {
		bottom: 0;
	}

	/* The frame is symmetric, so its edges are physical, as its border widths are. */
	.pie-tool-line-reader__grip--left,
	.pie-tool-line-reader__grip--right {
		top: var(--pie-tool-line-reader-band-height, 48px);
		bottom: var(--pie-tool-line-reader-band-height, 48px);
		width: var(--pie-tool-line-reader-side-width, 12px);
	}

	.pie-tool-line-reader__grip--left {
		left: 0;
	}

	.pie-tool-line-reader__grip--right {
		right: 0;
	}

	.pie-tool-line-reader :global(.pie-tool-line-reader__controls) {
		pointer-events: auto;
	}

	.pie-tool-line-reader:focus-visible {
		outline: 3px solid var(--pie-button-focus-outline, var(--pie-primary, #4A90E2));
		/* Inside the containment gutter, so the block never clips the ring. */
		outline-offset: 1px;
	}

	/*
	 * Window frame: largely obscures the page content it covers. The fill stays a
	 * dark scrim in every colour scheme rather than following the scheme's ink,
	 * because ink-coloured masking fails on its own scheme: a yellow scrim over
	 * yellow-on-blue text hides nothing, and a white one glares in a dark scheme
	 * that the reader chose to avoid glare. Dimming works in both directions -- it
	 * drops the covered text to a fraction of its contrast whatever the palette --
	 * and `--pie-tool-line-reader-outline-color` supplies the boundary that a dark
	 * scrim on a dark page cannot show on its own.
	 *
	 * Drawn as a single element's border box -- bands top and bottom, edges left
	 * and right, transparent content box for the reading window -- rather than four
	 * abutting boxes. Four translucent boxes each antialias their shared edge, so
	 * whenever layout lands off whole pixels (page zoom, fractional font scale) the
	 * junctions render at partial coverage and show as light seams between the
	 * edges and the bands. One border box has no internal boundaries to seam.
	 *
	 * How the frame masks -- its fill and how strongly it obscures -- is a
	 * deployment decision, not a per-student one: it trades reading focus against
	 * how much surrounding context a test taker can still see, which is the kind
	 * of call a programme makes for its whole population. So both come from
	 * `--pie-tool-line-reader-frame-color` and
	 * `--pie-tool-line-reader-frame-opacity`, read here and never written back by
	 * the component -- a host sets them once in its own stylesheet, and no inline
	 * declaration here forces them to outrank it with `!important`.
	 */
	.pie-tool-line-reader__frame {
		position: absolute;
		inset: 0;
		box-sizing: border-box;
		border-style: solid;
		border-width: var(--pie-tool-line-reader-band-height, 48px)
			var(--pie-tool-line-reader-side-width, 12px);
		border-color: var(--pie-tool-line-reader-frame-color, #000);
		border-radius: 4px;
		background-color: transparent;
		opacity: var(--pie-tool-line-reader-frame-opacity, 0.8);
	}

	/*
	 * Ink-coloured hairline over the frame: on a light page the dark scrim already
	 * shows its own edges, but on a dark page it blends into the background, and
	 * this is what keeps the window's extent legible. Separate element rather than
	 * a border on the container so it never competes with the focus outline.
	 */
	.pie-tool-line-reader__outline {
		position: absolute;
		inset: 0;
		box-sizing: border-box;
		border: 1px solid
			var(--pie-tool-line-reader-outline-color, color-mix(in srgb, var(--pie-text, #000) 70%, transparent));
		border-radius: 4px;
		pointer-events: none;
	}

	/*
	 * Controls sit on the frame bands rather than inside them, so they keep full
	 * opacity while the frame behind them stays translucent. 24x24 is the WCAG
	 * 2.5.8 minimum target size, and the 4px inset is what MIN_FRAME_BAND_HEIGHT
	 * is sized to accommodate.
	 */
	.pie-tool-line-reader__button,
	.pie-tool-line-reader__resize-handle {
		position: absolute;
		z-index: 10;
		display: flex;
		align-items: center;
		justify-content: center;
		width: 24px;
		height: 24px;
		padding: 0;
		border: none;
		border-radius: 4px;
		background-color: transparent;
		/*
		 * Paired with the frame fill rather than the page: the glyphs sit on the
		 * scrim, so they stay white in every scheme and only need revisiting if a
		 * host overrides the frame colour to something light.
		 */
		color: var(--pie-tool-line-reader-control-color, #fff);
		cursor: pointer;
		pointer-events: auto;
	}

	.pie-tool-line-reader__button:hover,
	.pie-tool-line-reader__resize-handle:hover {
		background-color: color-mix(in srgb, currentColor 20%, transparent);
	}

	.pie-tool-line-reader__button:focus-visible,
	.pie-tool-line-reader__resize-handle:focus-visible {
		/* currentColor keeps the indicator readable on the frame in every scheme. */
		outline: 2px solid var(--pie-button-focus-outline, currentColor);
		outline-offset: 1px;
	}

	.pie-tool-line-reader__close {
		top: 4px;
		right: 4px;
	}

	/* Resizes the reading window: vertical only, centred just under the window's bottom edge. */
	.pie-tool-line-reader__resize-handle--pane {
		top: calc(100% - var(--pie-tool-line-reader-band-height, 48px) + 4px);
		left: 50%;
		margin-left: -12px;
		cursor: ns-resize;
	}

	/* Resizes the frame bands and the overall width, so it reads as a corner grip. */
	.pie-tool-line-reader__resize-handle--frame {
		bottom: 4px;
		right: 4px;
		cursor: nwse-resize;
	}
</style>
