<svelte:options
	customElement={{
		tag: 'pie-tool-annotation-toolbar',
		shadow: 'open',
		props: {
			enabled: { type: 'Boolean', attribute: 'enabled' },
			selectionActions: { type: 'Object' }
		},
		extend: coerceBooleanAttributes,
	}}
/>

<!--
@component
Toolbar that appears at a text selection, offering four highlight colours,
underline, read-aloud, removal, clear-all and the host's `selectionActions`.
Annotations are drawn through the runtime context's highlight coordinator and
recorded per section and attempt in its element tool state store; read-aloud
uses the context's TTS service. Under `<pie-assessment-toolkit>` the
capability's registration supplies `enabled` and `selectionActions`.
It claims `pie-keyboard-selection-request` from a content region in its scope
and runs keyboard annotation there.

@fires {CustomEvent<{ active: boolean }>} pie-keyboard-selection-change - On the content region, bubbling and composed, when keyboard annotation starts or stops there; the region carries `data-pie-keyboard-selection` while it is on.
-->

<script lang="ts">
	import type { AnnotationToolbarProps } from "./element-props.js";
	import { coerceBooleanAttributes } from '@pie-players/pie-players-shared/ui/attribute-coercion';
	import { tick, untrack } from 'svelte';
	import type {
		AssessmentToolkitRegionScopeContext,
		AssessmentToolkitRuntimeContext,
		AssessmentToolkitShellContext,
		ToolSelectionAction
	} from '@pie-players/pie-assessment-toolkit/tools/registration';
	import {
		connectToolRegionScopeContext,
		connectToolShellContext,
		connectToolRuntimeContext,
		HighlightColor,
		isTTSStartFailure,
		reportToolFailure
	} from '@pie-players/pie-assessment-toolkit/tools/registration';
	import {
		catalogContextHolding,
		composedClosest,
		composedContains,
		isShadowRootNode,
		KEYBOARD_SELECTION_ATTRIBUTE,
		KEYBOARD_SELECTION_CHANGE_EVENT,
		KEYBOARD_SELECTION_REQUEST_EVENT,
		type KeyboardSelectionDetail
	} from '@pie-players/pie-assessment-toolkit/tools/registration';
	import { resolveInterfaceI18n } from '@pie-players/pie-players-shared/i18n/provider';
	import type { MessageKey } from '@pie-players/pie-players-shared/i18n/types';
	import { sanitizeSvgIcon } from '@pie-players/pie-players-shared/security';
	import { isComposingKeyEvent } from '@pie-players/pie-players-shared';
	import {
		clampIndex,
		isPointerGestureActive,
		isRectOffScreen,
		nextControlIndex,
		requestsSelectionToolbar,
		toolbarAnchor
	} from './selection-keyboard.js';
	import {
		caretMoveFor,
		caretRectAt,
		type CaretRect,
		firstTextPoint,
		isApplePlatform,
		readSelectionEnds,
		scrollRectIntoView
	} from './keyboard-selection.js';
	import { offersReadAloud, usableSelectionActions } from './selection-actions.js';
	import {
		boundsOf,
		contentRegionHolding,
		readSelection,
		sameBounds,
		type SelectionBounds,
	} from './selection-range.js';

	let {
		enabled = true,
		selectionActions = null
	}: AnnotationToolbarProps = $props();

	const isBrowser = typeof window !== 'undefined';

	// The tool id annotations are kept under in the toolkit's tool-state store.
	const TOOL_STATE_ID = 'annotationToolbar';

	// How long a restore waits for the section's content to render, since a
	// serialized range resolves only against the rendered DOM.
	const RESTORE_DELAY_MS = 2000;

	// Disallowed elements - don't show toolbar when selecting these
	const DISALLOWED_SELECTORS = [
		'button',
		'input',
		'select',
		'textarea',
		'[contenteditable="true"]',
		'.pie-tool-annotation-toolbar',
		'.pie-tool-toolbar',
		'[role="button"]',
		'[role="textbox"]'
	];

	// Longest stretch of selected text an announcement quotes before eliding it.
	const ANNOUNCED_TEXT_MAX_LENGTH = 30;
	// What applying each colour the strip offers announces.
	const HIGHLIGHT_ANNOUNCEMENT_KEYS: Partial<Record<HighlightColor, MessageKey>> = {
		[HighlightColor.YELLOW]: 'tools.annotationToolbar.highlightedYellowA11y',
		[HighlightColor.PINK]: 'tools.annotationToolbar.highlightedPinkA11y',
		[HighlightColor.BLUE]: 'tools.annotationToolbar.highlightedBlueA11y',
		[HighlightColor.GREEN]: 'tools.annotationToolbar.highlightedGreenA11y',
		[HighlightColor.UNDERLINE]: 'tools.annotationToolbar.underlinedA11y'
	};

	let contextHostElement = $state<HTMLElement | null>(null);
	let runtimeContext = $state<AssessmentToolkitRuntimeContext | null>(null);
	// Interface locale, re-derived on every context republish.
	const interfaceI18n = $derived(resolveInterfaceI18n(runtimeContext));
	// Where annotations are recorded, and the read-aloud the strip offers when the
	// toolkit has one.
	const highlightCoordinator = $derived(runtimeContext?.highlightCoordinator ?? null);
	const ttsService = $derived(runtimeContext?.ttsService ?? null);
	const elementToolStateStore = $derived(runtimeContext?.elementToolStateStore ?? null);

	// Available highlight colors. Each swatch paints the token, and the fallback,
	// that HighlightCoordinator fills the highlight with, so it shows the color it
	// applies under every scheme. `$derived` because the labels come from the
	// catalog, so the list rebuilds when the locale moves — which is also why it
	// has to be declared after `interfaceI18n` rather than with the other
	// constants above.
	const highlightColors = $derived([
		{
			name: HighlightColor.YELLOW,
			fill: 'var(--pie-annotation-yellow-highlight, #fef4ca)',
			label: interfaceI18n.t('tools.annotationToolbar.highlightYellowA11y')
		},
		{
			name: HighlightColor.PINK,
			fill: 'var(--pie-annotation-pink-highlight, #ffcfd7)',
			label: interfaceI18n.t('tools.annotationToolbar.highlightPinkA11y')
		},
		{
			name: HighlightColor.BLUE,
			fill: 'var(--pie-annotation-blue-highlight, #d3f0fb)',
			label: interfaceI18n.t('tools.annotationToolbar.highlightBlueA11y')
		},
		{
			name: HighlightColor.GREEN,
			fill: 'var(--pie-annotation-green-highlight, #d3f0e2)',
			label: interfaceI18n.t('tools.annotationToolbar.highlightGreenA11y')
		}
	]);
	let toolbarElement = $state<HTMLElement | null>(null);
	let shellContext = $state<AssessmentToolkitShellContext | null>(null);
	let regionScopeContext = $state<AssessmentToolkitRegionScopeContext | null>(null);
	let toolbarState = $state({
		isVisible: false,
		selectedText: '',
		selectedRange: null as Range | null,
		toolbarPosition: { x: 0, y: 0, below: false }
	});

	let ttsSpeaking = $state(false);
	let justShown = $state(false); // Flag to prevent immediate hiding after showing
	let positionAnnouncement = $state(''); // For screen readers when toolbar is repositioned

	// Track annotation count for reactivity (increments on add/remove to trigger UI updates)
	let annotationCount = $state(0);

	// Track if current selection overlaps with an existing annotation
	let overlappingAnnotationId = $state<string | null>(null);

	/**
	 * When the in-progress pointer gesture started, or `null` between gestures.
	 *
	 * A timestamp rather than a boolean so the suppression cannot wedge: a release
	 * outside the window fires no `pointerup`, and a latch stuck on would mean the
	 * toolbar never appears again. See `isPointerGestureActive`.
	 */
	let pointerDownAt: number | null = null;
	let selectionFrame: number | null = null;
	let announcementTimer: ReturnType<typeof setTimeout> | null = null;

	/**
	 * Text the live region last spoke for, so extending a selection does not
	 * re-announce on every keystroke. Shift+Arrow fires `selectionchange` per
	 * character; announcing each one makes the strip unusable with a screen reader.
	 */
	let announcedForText: string | null = null;

	/**
	 * Bounds of the selection a completed action has finished with, while that
	 * selection lasts. Bounds rather than text: the same word selected elsewhere, or
	 * a selection grown by a space, is a new selection, and so is the same word
	 * selected again once a click elsewhere has ended the first.
	 *
	 * An action that hands the selection elsewhere is done with the strip, but the
	 * selection itself survives on purpose — the learner's place in the text is not
	 * ours to clear. Without this latch the next `selectionchange` re-shows the strip
	 * over the panel the action just opened, and opening a panel moves focus, which
	 * fires one.
	 *
	 * A dismissal that returns focus from the strip to the text latches too, since
	 * that fires `selectionchange` in every engine. Focus leaving elsewhere and an
	 * outside click do not, because a learner who dismissed the strip may want it
	 * again. Shift+F10 is how they ask, and that path clears the latch.
	 */
	let latchedSelection: SelectionBounds | null = null;

	/** Roving-tabindex cursor. The control set is conditional, so this is clamped on use. */
	let activeControlIndex = $state(0);

	/** Where focus was before it entered the strip, for Escape and dismissal. */
	let focusReturnTarget: HTMLElement | null = null;

	/**
	 * The content region keyboard selection is on in, or `null`. One region at a
	 * time: the strip is the section's, and so is the caret.
	 */
	let keyboardRegion: HTMLElement | null = null;
	/** The region's own `tabindex`, put back when keyboard selection stops. */
	let keyboardRegionTabindex: string | null = null;
	/** Where focus was when keyboard selection started: the toolbar button, as a rule. */
	let keyboardReturnFocus: HTMLElement | null = null;
	/** The caret keyboard selection paints, in viewport coordinates. */
	let caretBox = $state<CaretRect | null>(null);
	/**
	 * The region whose focus check waits for the pointer that took focus from it.
	 *
	 * A press on the toolbar button takes focus on pointerdown and clicks on
	 * release, however long it is held. Stopping at pointerdown would make the
	 * click read the mode as off and start it again, so the check runs once the
	 * click has landed.
	 */
	let focusCheckAfterPointer: HTMLElement | null = null;
	const applePlatform = isApplePlatform();

	/**
	 * Speak through the live region, then clear it. One timer serves every
	 * announcement, so an earlier one's clear cannot blank a later one mid-sentence.
	 */
	function announce(message: string, clearAfterMs: number): void {
		if (announcementTimer !== null) clearTimeout(announcementTimer);
		positionAnnouncement = message;
		announcementTimer = setTimeout(() => {
			positionAnnouncement = '';
			announcementTimer = null;
		}, clearAfterMs);
	}

	/** `text` as an announcement quotes it, elided past {@link ANNOUNCED_TEXT_MAX_LENGTH}. */
	function previewText(text: string): string {
		return text.length > ANNOUNCED_TEXT_MAX_LENGTH
			? text.substring(0, ANNOUNCED_TEXT_MAX_LENGTH) + '...'
			: text;
	}

	/**
	 * Actions to render for the selection currently showing.
	 *
	 * Availability is re-asked per selection rather than tracked: it follows policy,
	 * which does not move while a strip is open, and `isAvailable` is a plain function
	 * a composer supplies — nothing here can observe it changing.
	 */
	let availableActions = $derived.by((): ToolSelectionAction[] => {
		void toolbarState.isVisible;
		return usableSelectionActions(selectionActions);
	});

	/** Re-asked per selection, as {@link availableActions} is. */
	let readAloudAvailable = $derived.by((): boolean => {
		void toolbarState.isVisible;
		return offersReadAloud(ttsService, runtimeContext?.toolkitCoordinator);
	});

	let hasAnnotations = $derived(annotationCount > 0);
	let hasOverlappingAnnotation = $derived(overlappingAnnotationId !== null);
	let effectiveScopeElement = $derived(
		regionScopeContext?.scopeElement || shellContext?.scopeElement || null
	);

	function getEffectiveRoot(): HTMLElement {
		const ownerDoc = contextHostElement?.ownerDocument;
		return effectiveScopeElement || ownerDoc?.documentElement || document.documentElement;
	}

	/**
	 * Where this strip's annotations live in the tool-state store: the section and
	 * attempt, and the item when the strip sits in an item's shell. `null` without
	 * a store or the ids it keys by, and annotations then last as long as the page.
	 */
	let stateKey = $derived.by((): string | null => {
		const assessmentId = runtimeContext?.assessmentId;
		const sectionId = runtimeContext?.sectionId;
		if (!elementToolStateStore || !assessmentId || !sectionId) return null;
		return elementToolStateStore.getGlobalElementId({
			assessmentId,
			sectionId,
			attemptId: runtimeContext?.attemptId ?? '',
			itemId: shellContext?.canonicalItemId || shellContext?.itemId || '',
			elementId: ''
		});
	});

	/**
	 * Find annotation that overlaps with the given range
	 */
	function findOverlappingAnnotation(range: Range): string | null {
		if (!highlightCoordinator) return null;

		const annotations = highlightCoordinator.getAnnotations();
		for (const annotation of annotations) {
			// Ranges in different trees (one inside a shadow root) cannot overlap, and
			// comparing them throws.
			if (range.startContainer.getRootNode() !== annotation.range.startContainer.getRootNode()) {
				continue;
			}
			// Each value orders a boundary of the selection against one of the
			// annotation's: negative when the selection's point comes first.
			const startVsStart = range.compareBoundaryPoints(Range.START_TO_START, annotation.range);
			const endVsEnd = range.compareBoundaryPoints(Range.END_TO_END, annotation.range);
			const endVsAnnotationStart = range.compareBoundaryPoints(Range.START_TO_END, annotation.range);
			const startVsAnnotationEnd = range.compareBoundaryPoints(Range.END_TO_START, annotation.range);

			if (
				(startVsStart >= 0 && endVsEnd <= 0) || // selection inside annotation
				(startVsStart <= 0 && endVsEnd >= 0) || // annotation inside selection
				(endVsAnnotationStart > 0 && startVsAnnotationEnd < 0) // partial overlap
			) {
				return annotation.id;
			}
		}
		return null;
	}

	/**
	 * Check if selection is in an allowed area
	 */
	function isInAllowedArea(node: Node): boolean {
		// A selection over a shadow root's top-level children has the root as its
		// common ancestor; its host is where the climb starts.
		const start = isShadowRootNode(node) ? node.host : node;
		if (start.nodeType !== Node.ELEMENT_NODE && start.nodeType !== Node.TEXT_NODE) {
			return false;
		}

		// Check if the node or any ancestor, through shadow hosts, matches disallowed selectors
		return !DISALLOWED_SELECTORS.some((sel) => {
			try {
				return composedClosest(start, sel) !== null;
			} catch {
				return false;
			}
		});
	}

	function isWithinScope(range: Range): boolean {
		if (!effectiveScopeElement) return true;
		return composedContains(effectiveScopeElement, range.commonAncestorContainer);
	}

	/** Record the current annotations under {@link stateKey}. */
	function saveAnnotations() {
		if (!highlightCoordinator || !elementToolStateStore || !stateKey) return;

		try {
			const serialized = highlightCoordinator.exportAnnotations(getEffectiveRoot());
			elementToolStateStore.setState(stateKey, TOOL_STATE_ID, serialized);
		} catch (error) {
			reportToolFailure(runtimeContext?.toolkitCoordinator, 'annotationToolbar', 'tool-state-save', error);
		}
	}

	/**
	 * Replace the shown annotations with those recorded under `key`, so a new
	 * attempt starts without the previous one's, and a strip mounted again over
	 * the same content does not add a second copy of each.
	 */
	function restoreAnnotations(key: string) {
		if (!highlightCoordinator || !elementToolStateStore) return;

		try {
			const recorded = elementToolStateStore.getState(key, TOOL_STATE_ID);
			highlightCoordinator.clearAnnotations();
			if (Array.isArray(recorded)) {
				highlightCoordinator.importAnnotations(recorded, getEffectiveRoot());
			}
			annotationCount = highlightCoordinator.getAnnotations().length;
			// The import gives every annotation a new id, so an open strip's overlap is stale.
			overlappingAnnotationId = toolbarState.selectedRange
				? findOverlappingAnnotation(toolbarState.selectedRange)
				: null;
		} catch (error) {
			reportToolFailure(runtimeContext?.toolkitCoordinator, 'annotationToolbar', 'tool-state-load', error);
		}
	}

	/**
	 * Coalesce a burst of `selectionchange` events into one evaluation.
	 *
	 * Extending a selection with Shift+Arrow fires one event per character, and a
	 * caret moving through a paragraph fires one per keypress; evaluating each would
	 * run `findOverlappingAnnotation` over every annotation that often.
	 */
	function scheduleSelectionEvaluation() {
		if (!isBrowser || selectionFrame !== null) return;
		const raf =
			typeof requestAnimationFrame === 'function'
				? requestAnimationFrame
				: (callback: () => void) => setTimeout(callback, 16) as unknown as number;
		selectionFrame = raf(() => {
			selectionFrame = null;
			updateCaret();
			evaluateSelection();
		}) as unknown as number;
	}

	/**
	 * Show the toolbar for the current selection, or hide it when there is none.
	 *
	 * Driven by `selectionchange` rather than `mouseup`/`touchend`: pointer events
	 * miss a selection made with Shift+Arrow, which would leave highlight, underline
	 * and read-aloud unreachable without a mouse (WCAG 2.2 SC 2.1.1).
	 */
	function evaluateSelection(options: { force?: boolean } = {}) {
		if (!enabled || !isBrowser) return;
		// The learner is acting on the range the strip opened for. WebKit clears the
		// selection when focus moves into the strip, which must not dismiss it.
		if (stripHasFocus()) return;
		// Mid-gesture: `pointerup` will call back once the selection has settled.
		if (isPointerGestureActive(pointerDownAt, Date.now())) return;

		const sel = window.getSelection();
		const selection = sel ? readSelection(sel) : null;

		// A new selection is a new question, so the latch only spans the one it was set
		// for, and ends with it, before an empty selection hides the strip. Otherwise a
		// click elsewhere leaves it set, and the same text selected again, as a
		// double-click selects it, keeps the strip down. `force` is the learner asking
		// with Shift+F10, which overrides it outright.
		if (
			latchedSelection &&
			(options.force || !selection || !sameBounds(latchedSelection, selection.range))
		) {
			latchedSelection = null;
		}
		if (!selection) return hideToolbar();

		const { range } = selection;
		const text = selection.text.trim();

		// Hide if empty, outside a shell's content region, or in a disallowed area
		if (
			!text ||
			!isWithinScope(range) ||
			!contentRegionHolding(range) ||
			!isInAllowedArea(range.commonAncestorContainer)
		) {
			return hideToolbar();
		}

		if (latchedSelection) return;

		overlappingAnnotationId = findOverlappingAnnotation(range);

		const alreadyVisible = toolbarState.isVisible;
		toolbarState.isVisible = true;
		toolbarState.selectedText = text;
		toolbarState.selectedRange = range.cloneRange();
		repositionToSelection(range);

		// Announce once per selection, not once per keystroke. Under keyboard
		// selection a visible strip is announced once: every Shift+Arrow is a new
		// selection, and the mode's own announcement already named the keys.
		if (announcedForText !== text && !(keyboardRegion && alreadyVisible)) {
			announcedForText = text;
			announce(
				interfaceI18n.t('tools.annotationToolbar.selectionAvailableA11y', {
					text: previewText(text)
				}),
				4000
			);
		}

		if (!alreadyVisible) {
			// Set justShown flag to prevent immediate hiding
			justShown = true;
			setTimeout(() => {
				justShown = false;
			}, 100);
		}
	}

	/**
	 * Track the selection's viewport rect, withdrawing only once the selection is
	 * off screen. Hiding on scroll would drop the strip on the very keystroke that
	 * extends a selection past the fold, since that keystroke scrolls the page.
	 */
	function repositionToSelection(range: Range | null = toolbarState.selectedRange) {
		if (!range) return;
		const rect = range.getBoundingClientRect();
		const viewport = { width: window.innerWidth || 0, height: window.innerHeight || 0 };
		if (isRectOffScreen(rect, viewport)) {
			// Keep the selection; only the affordance goes away, and focus must not go
			// with it.
			if (stripHasFocus()) restoreFocus();
			toolbarState.isVisible = false;
			return;
		}
		toolbarState.isVisible = true;
		// The strip's own size is what keeps it inside the viewport, and it is only
		// knowable once rendered. Zeroes on the first pass place it centred above, and
		// the effect below re-runs this with a measurement.
		toolbarState.toolbarPosition = toolbarAnchor(
			rect,
			viewport,
			measureToolbar()
		);
	}

	/**
	 * The rendered strip's size, or zeroes before it exists.
	 *
	 * `offsetWidth`/`offsetHeight` rather than `getBoundingClientRect`: the strip is
	 * unscaled, these are cheaper, and a fractional rect would feed sub-pixel values
	 * into a clamp whose whole job is keeping an edge on screen.
	 */
	function measureToolbar(): { width: number; height: number } {
		if (!toolbarElement) return { width: 0, height: 0 };
		return {
			width: toolbarElement.offsetWidth,
			height: toolbarElement.offsetHeight
		};
	}

	function handleScroll() {
		updateCaret();
		if (!toolbarState.isVisible && !toolbarState.selectedRange) return;
		repositionToSelection();
	}

	function handlePointerDown() {
		pointerDownAt = Date.now();
	}

	function handlePointerUp() {
		pointerDownAt = null;
		scheduleSelectionEvaluation();
		const region = focusCheckAfterPointer;
		focusCheckAfterPointer = null;
		if (region) scheduleKeyboardFocusCheck(region);
	}

	/**
	 * Dismiss after a completed action, latching so the surviving selection does not
	 * bring the strip straight back. See {@link latchedSelection}.
	 *
	 * `collapse` is for an action that changes the annotations: the browser paints the
	 * selection over a highlight, so while the selection lasts the change looks as if
	 * it failed. Keyboard selection collapses after every action. A collapsed selection
	 * has nothing left to latch, and a latch would keep the strip from the same text
	 * selected again, as a learner changing the color they just applied does.
	 */
	function finishAction(options: { collapse?: boolean } = {}) {
		const range = toolbarState.selectedRange;
		const region = keyboardRegion ?? (options.collapse && range ? contentRegionHolding(range) : null);
		latchedSelection = boundsOf(range);
		hideToolbar();
		// The learner sees what they applied, and moves on from its end.
		if (region && collapseSelectionToFocus(region)) latchedSelection = null;
	}

	/**
	 * Hide toolbar and clean up TTS
	 */
	function hideToolbar() {
		if (ttsSpeaking && ttsService) {
			ttsService.stop();
			ttsSpeaking = false;
		}
		restoreFocus();
		toolbarState.isVisible = false;
		toolbarState.selectedText = '';
		toolbarState.selectedRange = null;
		announcedForText = null;
		activeControlIndex = 0;
	}

	/**
	 * Return focus to whatever had it before the strip took it.
	 *
	 * Only when the strip currently holds focus: dismissing on an outside click or a
	 * new selection must not yank focus back from wherever the learner just went,
	 * which would be a WCAG 2.2 SC 3.2.1 change of context they did not ask for.
	 */
	function restoreFocus() {
		// A pointer that went into the strip during keyboard selection set no
		// target, and the region is where the keys work.
		const target = focusReturnTarget ?? keyboardRegion;
		focusReturnTarget = null;
		if (!target || !stripHasFocus()) return;
		if (typeof target.focus === 'function' && target.isConnected) {
			// Read first: the strip's focusout runs inside `focus()` and clears it.
			const range = toolbarState.selectedRange;
			target.focus({ preventScroll: true });
			reinstateSelection(range);
			// Focus coming back to the text, and putting a cleared selection back, both
			// fire `selectionchange`, which would show the strip the learner just
			// dismissed; it stays down until the selection moves.
			if (range) latchedSelection = boundsOf(range);
		}
	}

	/**
	 * Put back the range the strip acted on when focusing the strip cleared the
	 * selection, as WebKit does, so the learner's place in the text survives.
	 */
	function reinstateSelection(range: Range | null) {
		const selection = window.getSelection();
		if (!selection || !range || selection.rangeCount > 0) return;
		if (!range.startContainer.isConnected) return;
		selection.addRange(range.cloneRange());
	}

	function stripHasFocus(): boolean {
		if (!toolbarElement || !isBrowser) return false;
		const root = toolbarElement.getRootNode() as Document | ShadowRoot;
		const active = (root as DocumentOrShadowRoot).activeElement;
		return !!active && toolbarElement.contains(active);
	}

	/** Enabled controls in DOM order. Read from the DOM because the set is conditional. */
	function toolbarControls(): HTMLElement[] {
		if (!toolbarElement) return [];
		return Array.from(
			toolbarElement.querySelectorAll<HTMLElement>('button:not([disabled])')
		);
	}

	/**
	 * Move focus into the strip, per the ARIA toolbar pattern's single tab stop.
	 *
	 * Reached with Shift+F10 or the Menu key — the platform convention for "act on
	 * the current selection" — because the strip is a floating layer mounted at
	 * section scope. Tabbing to it would mean traversing the remaining content
	 * first, and its DOM position bears no relation to where the selection is.
	 */
	function focusStrip() {
		const controls = toolbarControls();
		if (!controls.length) return;
		// The document's focus, through shadow roots: the strip's own root has no
		// active element while focus is outside it.
		if (!stripHasFocus() && isBrowser) focusReturnTarget = deepActiveElement();
		activeControlIndex = clampIndex(activeControlIndex, controls.length);
		controls[activeControlIndex]?.focus();
	}

	function handleHighlight(color: HighlightColor) {
		if (!toolbarState.selectedRange || !highlightCoordinator) return;
		const text = toolbarState.selectedText;
		highlightCoordinator.addAnnotation(toolbarState.selectedRange, color);
		annotationCount = highlightCoordinator.getAnnotations().length;
		saveAnnotations();

		const announcement = HIGHLIGHT_ANNOUNCEMENT_KEYS[color];
		if (announcement) announce(interfaceI18n.t(announcement, { text: previewText(text) }), 3000);

		finishAction({ collapse: true });
	}

	/** Remove the annotation the current selection overlaps. */
	function handleRemoveAnnotation() {
		// Resolved at the click: a restore since the selection was read re-ids every annotation.
		const id = toolbarState.selectedRange
			? findOverlappingAnnotation(toolbarState.selectedRange)
			: null;
		const annotation = id ? highlightCoordinator?.getAnnotation(id) : undefined;
		if (!id || !annotation || !highlightCoordinator) {
			console.warn('[AnnotationToolbar] No overlapping annotation to remove');
			return;
		}

		const text = annotation.range.toString();
		highlightCoordinator.removeAnnotation(id);
		annotationCount = highlightCoordinator.getAnnotations().length;
		saveAnnotations();

		announce(
			interfaceI18n.t('tools.annotationToolbar.removedA11y', { text: previewText(text) }),
			3000
		);

		finishAction({ collapse: true });
	}

	function handleClearAnnotations() {
		const count = annotationCount;
		highlightCoordinator?.clearAnnotations();
		annotationCount = 0;
		saveAnnotations();

		announce(
			interfaceI18n.plural?.('tools.annotationToolbar.clearedA11y', { count }) ??
				interfaceI18n.t('tools.annotationToolbar.clearedA11y', { count }),
			3000,
		);

		finishAction({ collapse: true });
	}

	/**
	 * Sanitized icon markup, or `''` when there is none to render.
	 *
	 * Sanitized even though a composer authored it: this is the one place the strip
	 * renders markup it did not write, and the sanitizer is also what turns an icon it
	 * cannot render into an empty string — which is the signal to fall back to the
	 * label, so a button is never blank to a sighted learner.
	 */
	function actionIconMarkup(action: ToolSelectionAction): string {
		return action.iconSvg ? sanitizeSvgIcon(action.iconSvg) : '';
	}

	/**
	 * Hand the selection to a host-supplied action.
	 *
	 * The action runs before the strip goes away, so it still has a live range. The
	 * strip then dismisses like any other completed action — leaving it up over the
	 * panel the action just opened would obscure the answer and hold a tab stop the
	 * learner has finished with.
	 *
	 * `focusReturnTarget` is deliberately left in place: an action that opens a
	 * floating panel has its own focus management, and the restore lands first, so a
	 * panel that never opens still leaves focus back in the content rather than on
	 * `<body>`.
	 */
	function handleSelectionAction(action: ToolSelectionAction) {
		const text = toolbarState.selectedText;
		const range = toolbarState.selectedRange;
		try {
			action.run({ text, range });
		} catch (error) {
			console.error(
				`[AnnotationToolbar] Selection action "${action.id}" threw:`,
				error
			);
		}
		finishAction();
	}

	async function handleTTSClick() {
		// `aria-disabled` rather than `disabled` while reading: disabling the focused
		// button moves focus out of the strip, and the focusout that follows dismisses
		// it and stops the read a frame after it starts.
		if (ttsSpeaking || !toolbarState.selectedRange || !ttsService || !readAloudAvailable) return;

		ttsSpeaking = true;
		try {
			// A service not yet started starts here, through the coordinator's
			// readiness gate. The catalog context is the selection's shell, since
			// this strip serves the whole section.
			const selectedRange = toolbarState.selectedRange;
			await ttsService.speak(selectedRange, {
				contentRoot: contentRegionHolding(selectedRange) ?? getEffectiveRoot(),
				language: runtimeContext?.contentLanguage,
				catalogContext: catalogContextHolding(selectedRange.startContainer, runtimeContext)
			});
		} catch (error) {
			// The toolkit reports a start failure; the strip only announces it.
			if (isTTSStartFailure(error)) {
				announce(interfaceI18n.t('tools.textToSpeech.initFailed'), 5000);
			} else {
				reportToolFailure(runtimeContext?.toolkitCoordinator, 'textToSpeech', 'tool-playback', error);
			}
		} finally {
			ttsSpeaking = false;
		}
	}

	/** Document-level keys: Escape dismisses the strip, the toolbar shortcut focuses it. */
	function handleKeyDown(e: KeyboardEvent) {
		if (isComposingKeyEvent(e)) return;
		if (e.key === 'Escape' && toolbarState.isVisible) {
			e.preventDefault();
			hideToolbar();
			return;
		}
		if (!requestsSelectionToolbar(e)) return;
		if (openStripForSelection()) e.preventDefault();
	}

	/**
	 * Show the strip for the current selection and move focus into it, for a
	 * learner asking from the keyboard. Returns whether there was a strip to show.
	 */
	function openStripForSelection(): boolean {
		// Evaluate first: the selection may exist without the strip having been shown
		// yet, and a keyboard user pressing the shortcut is asking for it either way.
		// `selectionchange` evaluation is coalesced into a frame, so the shortcut can
		// easily arrive before it has run — assistive technology that sets a selection
		// and immediately sends the shortcut hits this every time.
		// `force`: the learner is asking outright, which overrides a latch a completed
		// action left behind — otherwise acting on a selection would cost them the strip
		// for that selection entirely.
		if (!toolbarState.isVisible) evaluateSelection({ force: true });
		if (!toolbarState.isVisible) return false;
		// After the render that the show above just scheduled: focusing in the same
		// tick finds no controls, because the strip has not been created yet.
		void tick().then(() => focusStrip());
		return true;
	}

	function deepActiveElement(): HTMLElement | null {
		let active: Element | null = document.activeElement;
		while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
		return active instanceof HTMLElement ? active : null;
	}

	/**
	 * A toolbar button asking to start or stop keyboard selection in its content
	 * region. Claimed, and stopped, for a region in this strip's scope, as the
	 * toolkit claims `pie-register`: one gateway answers a region.
	 */
	function handleKeyboardSelectionRequest(event: Event) {
		if (!enabled || event.defaultPrevented) return;
		const region = event.composedPath()[0];
		if (!(region instanceof HTMLElement)) return;
		if (effectiveScopeElement && !composedContains(effectiveScopeElement, region)) return;
		event.preventDefault();
		event.stopPropagation();
		const active = (event as CustomEvent<KeyboardSelectionDetail>).detail?.active === true;
		if (!active) {
			if (keyboardRegion === region) stopKeyboardSelection({ restoreFocus: true });
			return;
		}
		startKeyboardSelection(region);
	}

	function startKeyboardSelection(region: HTMLElement) {
		if (keyboardRegion === region) {
			region.focus({ preventScroll: true });
			return;
		}
		if (keyboardRegion) stopKeyboardSelection({ restoreFocus: false });
		const returnFocus = deepActiveElement();
		keyboardReturnFocus = returnFocus && !composedContains(region, returnFocus) ? returnFocus : null;
		keyboardRegion = region;
		keyboardRegionTabindex = region.getAttribute('tabindex');
		// Focusable so the keys reach it, and out of the tab order as before.
		if (keyboardRegionTabindex === null) region.setAttribute('tabindex', '-1');
		region.setAttribute(KEYBOARD_SELECTION_ATTRIBUTE, '');
		region.addEventListener('keydown', handleKeyboardSelectionKeyDown);
		region.addEventListener('focusout', handleKeyboardSelectionFocusOut);
		region.focus({ preventScroll: true });
		placeCaret(region);
		revealCaret(region);
		region.dispatchEvent(
			new CustomEvent<KeyboardSelectionDetail>(KEYBOARD_SELECTION_CHANGE_EVENT, {
				detail: { active: true },
				bubbles: true,
				composed: true
			})
		);
		announce(interfaceI18n.t('tools.annotationToolbar.keyboardSelectionOnA11y'), 8000);
	}

	function stopKeyboardSelection(options: { restoreFocus: boolean }) {
		const region = keyboardRegion;
		if (!region) return;
		keyboardRegion = null;
		if (focusCheckAfterPointer === region) focusCheckAfterPointer = null;
		region.removeEventListener('keydown', handleKeyboardSelectionKeyDown);
		region.removeEventListener('focusout', handleKeyboardSelectionFocusOut);
		const returnFocus = keyboardReturnFocus;
		keyboardReturnFocus = null;
		// Before the region stops being focusable, which would drop focus on the body.
		if (options.restoreFocus && returnFocus?.isConnected) returnFocus.focus();
		region.removeAttribute(KEYBOARD_SELECTION_ATTRIBUTE);
		if (keyboardRegionTabindex === null) region.removeAttribute('tabindex');
		else region.setAttribute('tabindex', keyboardRegionTabindex);
		keyboardRegionTabindex = null;
		caretBox = null;
		region.dispatchEvent(
			new CustomEvent<KeyboardSelectionDetail>(KEYBOARD_SELECTION_CHANGE_EVENT, {
				detail: { active: false },
				bubbles: true,
				composed: true
			})
		);
		announce(interfaceI18n.t('tools.annotationToolbar.keyboardSelectionOffA11y'), 3000);
	}

	/** Keep the learner's place when the selection is already in `region`, else start at its text. */
	function placeCaret(region: HTMLElement) {
		const selection = window.getSelection();
		if (!selection) return;
		const ends = readSelectionEnds(selection, region);
		if (ends && composedContains(region, ends.anchor.node) && composedContains(region, ends.focus.node)) {
			return;
		}
		const start = firstTextPoint(region);
		if (start) selection.collapse(start.node, start.offset);
	}

	/** Collapse the selection in `region` to its focus. False when it is not there to collapse. */
	function collapseSelectionToFocus(region: Element): boolean {
		const selection = window.getSelection();
		const ends = selection ? readSelectionEnds(selection, region) : null;
		if (!selection || !ends || !composedContains(region, ends.focus.node)) return false;
		selection.collapse(ends.focus.node, ends.focus.offset);
		return true;
	}

	/** Paint the caret at the selection's focus while it is in the keyboard region. */
	function updateCaret() {
		const region = keyboardRegion;
		const selection = region && isBrowser ? window.getSelection() : null;
		const ends = region && selection ? readSelectionEnds(selection, region) : null;
		caretBox = region && ends && composedContains(region, ends.focus.node) ? caretRectAt(ends.focus) : null;
	}

	function revealCaret(region: HTMLElement) {
		updateCaret();
		const selection = window.getSelection();
		const ends = selection ? readSelectionEnds(selection, region) : null;
		if (caretBox && ends) scrollRectIntoView(caretBox, ends.focus.node);
		updateCaret();
	}

	/**
	 * Keys while focus is on the region itself; a control inside it keeps its own.
	 * Arrows, Home and End move the caret and extend with Shift; Tab moves into the
	 * strip when there is a selection to act on; Escape stops.
	 */
	function handleKeyboardSelectionKeyDown(e: KeyboardEvent) {
		const region = keyboardRegion;
		if (!region || e.defaultPrevented || isComposingKeyEvent(e)) return;
		if (e.composedPath()[0] !== region) return;
		if (e.key === 'Escape') {
			e.preventDefault();
			stopKeyboardSelection({ restoreFocus: true });
			return;
		}
		if (e.key === 'Tab') {
			if (!e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey && openStripForSelection()) {
				e.preventDefault();
			}
			return;
		}
		const selectAll = applePlatform ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey;
		// The A key by its character, or by its position where the layout's letters
		// are not Latin, as the platform's own select-all reads it.
		const keyA = e.key.toLowerCase() === 'a' || (e.code === 'KeyA' && !/^[a-z]$/i.test(e.key));
		if (selectAll && !e.altKey && !e.shiftKey && keyA) {
			// The region's text, rather than the whole page's.
			e.preventDefault();
			window.getSelection()?.selectAllChildren(region);
			return;
		}
		const move = caretMoveFor(e, applePlatform);
		if (!move) return;
		e.preventDefault();
		moveCaret(region, move);
	}

	function moveCaret(region: HTMLElement, move: NonNullable<ReturnType<typeof caretMoveFor>>) {
		const selection = window.getSelection();
		if (!selection || typeof selection.modify !== 'function') return;
		const before = readSelectionEnds(selection, region);
		if (!before || !composedContains(region, before.focus.node)) {
			placeCaret(region);
			revealCaret(region);
			return;
		}
		selection.modify(move.alter, move.direction, move.granularity);
		const after = readSelectionEnds(selection, region);
		if (!after || !composedContains(region, after.focus.node)) {
			// The caret stays in the region it was started in.
			selection.setBaseAndExtent(
				before.anchor.node,
				before.anchor.offset,
				before.focus.node,
				before.focus.offset
			);
			return;
		}
		revealCaret(region);
	}

	function handleKeyboardSelectionFocusOut() {
		if (keyboardRegion) scheduleKeyboardFocusCheck(keyboardRegion);
	}

	/**
	 * Stop once focus is neither on the region itself nor in the strip: the keys
	 * work only there, and a caret left painted where they do not would mislead. A
	 * control inside the region counts as leaving, since the learner went to
	 * answer.
	 *
	 * Read once focus has landed: a focus event's `relatedTarget` is retargeted
	 * across shadow roots, so from the region the strip's controls read as some
	 * host above them. A pointer still held defers the read past its click: see
	 * {@link focusCheckAfterPointer}.
	 */
	function scheduleKeyboardFocusCheck(region: HTMLElement) {
		setTimeout(() => {
			if (keyboardRegion !== region) return;
			if (isPointerGestureActive(pointerDownAt, Date.now())) {
				focusCheckAfterPointer = region;
				return;
			}
			const active = deepActiveElement();
			if (active === region || stripHasFocus()) return;
			stopKeyboardSelection({ restoreFocus: false });
		}, 0);
	}

	/**
	 * ARIA toolbar navigation: arrows move between controls, Home/End jump, and the
	 * strip keeps one tab stop, which is what `role="toolbar"` tells a screen-reader
	 * user to expect.
	 */
	function handleToolbarKeyDown(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			e.preventDefault();
			hideToolbar();
			return;
		}
		const controls = toolbarControls();
		const next = nextControlIndex({
			key: e.key,
			activeIndex: activeControlIndex,
			count: controls.length,
			direction:
				isBrowser && toolbarElement && getComputedStyle(toolbarElement).direction === 'rtl'
					? 'rtl'
					: 'ltr'
		});
		if (next === null) return;

		e.preventDefault();
		activeControlIndex = next;
		controls[next]?.focus();
	}

	/** Dismiss once focus leaves the strip entirely, but not while it moves within it. */
	function handleToolbarFocusOut(e: FocusEvent) {
		const next = e.relatedTarget;
		if (next instanceof Node && toolbarElement?.contains(next)) return;
		// Focus has already left, so there is nothing to restore.
		focusReturnTarget = null;
		if (keyboardRegion) scheduleKeyboardFocusCheck(keyboardRegion);
		hideToolbar();
	}

	/** Dismiss on a click or touch outside the strip. */
	function handleDocumentClick(e: Event) {
		if (!toolbarState.isVisible || justShown) return;
		if (!toolbarElement) return;

		// `composedPath()` rather than `contains(e.target)`: the strip lives in this
		// component's shadow root, so a document-level listener sees the retargeted
		// host element and `contains` reports false for the strip's own buttons —
		// dismissing it on the very click that was activating one.
		const path = (typeof e.composedPath === 'function' ? e.composedPath() : []).filter(
			(node): node is EventTarget => !!node
		);
		if (path.includes(toolbarElement)) return;
		if (path.length === 0 && toolbarElement.contains(e.target as Node)) return;

		focusReturnTarget = null;
		hideToolbar();
	}

	// A strip turned off mid-mode takes the mode with it.
	$effect(() => {
		if (!enabled) untrack(() => stopKeyboardSelection({ restoreFocus: true }));
	});

	// Restores on mount and whenever the key moves: a new section or attempt.
	$effect(() => {
		if (!isBrowser) return;
		const key = stateKey;
		if (!key || !highlightCoordinator) return;
		const restoreTimer = setTimeout(() => untrack(() => restoreAnnotations(key)), RESTORE_DELAY_MS);
		return () => clearTimeout(restoreTimer);
	});

	$effect(() => {
		if (!isBrowser) return;

		const pointerEventTarget: HTMLElement | Document = effectiveScopeElement || document;
		pointerEventTarget.addEventListener('click', handleDocumentClick);
		pointerEventTarget.addEventListener('touchstart', handleDocumentClick);

		// The selection itself is the trigger, so the toolbar reaches a selection made
		// with the keyboard, a pointer, touch, or assistive technology alike. The
		// pointer pair only gates the show until a drag settles.
		document.addEventListener('selectionchange', scheduleSelectionEvaluation);
		pointerEventTarget.addEventListener('pointerdown', handlePointerDown);
		document.addEventListener('pointerup', handlePointerUp);
		document.addEventListener('pointercancel', handlePointerUp);

		document.addEventListener('keydown', handleKeyDown);
		window.addEventListener('scroll', handleScroll, true);
		window.addEventListener('resize', handleScroll);

		// The toolbar buttons of this section's cards ask here, through their regions.
		pointerEventTarget.addEventListener(KEYBOARD_SELECTION_REQUEST_EVENT, handleKeyboardSelectionRequest);

		return () => {
			pointerEventTarget.removeEventListener(
				KEYBOARD_SELECTION_REQUEST_EVENT,
				handleKeyboardSelectionRequest
			);
			stopKeyboardSelection({ restoreFocus: false });

			if (announcementTimer !== null) clearTimeout(announcementTimer);
			if (selectionFrame !== null && typeof cancelAnimationFrame === 'function') {
				cancelAnimationFrame(selectionFrame);
				selectionFrame = null;
			}

			pointerEventTarget.removeEventListener('click', handleDocumentClick);
			pointerEventTarget.removeEventListener('touchstart', handleDocumentClick);

			document.removeEventListener('selectionchange', scheduleSelectionEvaluation);
			pointerEventTarget.removeEventListener('pointerdown', handlePointerDown);
			document.removeEventListener('pointerup', handlePointerUp);
			document.removeEventListener('pointercancel', handlePointerUp);

			document.removeEventListener('keydown', handleKeyDown);
			window.removeEventListener('scroll', handleScroll, true);
			window.removeEventListener('resize', handleScroll);
		};
	});

	/**
	 * Re-place the strip once its size is knowable, and again whenever that size
	 * changes.
	 *
	 * Placement needs a measurement and a measurement needs a render, so the first
	 * pass positions an unmeasured strip and this corrects it. The correction lands in
	 * the same frame, so there is no visible jump — and skipping it would leave the
	 * clamp inert exactly when it matters, since the first pass is the one that can put
	 * a control off screen.
	 *
	 * Tracks what changes the strip's width: the conditional controls, and the
	 * host-supplied actions. `toolbarPosition` is deliberately not read — writing what
	 * this effect reads would re-trigger it forever.
	 */
	$effect(() => {
		void toolbarState.isVisible;
		void toolbarElement;
		void availableActions;
		void hasOverlappingAnnotation;
		void hasAnnotations;
		void readAloudAvailable;
		untrack(() => {
			if (!toolbarState.isVisible || !toolbarElement) return;
			repositionToSelection();
		});
	});

	/**
	 * Apply the roving tabindex to whatever controls are currently rendered.
	 *
	 * Done here rather than as a `tabindex` binding per button because the control
	 * set is conditional — read-aloud only while a toolbar hosts TTS, remove only over an
	 * existing annotation — so a static index per button drifts out of step with the
	 * rendered order as soon as one of them is absent.
	 */
	$effect(() => {
		void toolbarState.isVisible;
		void activeControlIndex;
		void hasOverlappingAnnotation;
		void hasAnnotations;
		void ttsSpeaking;
		void availableActions;
		untrack(() => {
			const controls = toolbarControls();
			if (controls.length === 0) return;
			const active = clampIndex(activeControlIndex, controls.length);
			if (active !== activeControlIndex) activeControlIndex = active;
			controls.forEach((control, index) => {
				control.tabIndex = index === active ? 0 : -1;
			});
		});
	});

	$effect(() => {
		if (!contextHostElement) return;
		const cleanupShell = connectToolShellContext(
			contextHostElement,
			(value: AssessmentToolkitShellContext) => {
				shellContext = value;
			}
		);
		const cleanupRegion = connectToolRegionScopeContext(
			contextHostElement,
			(value: AssessmentToolkitRegionScopeContext) => {
				regionScopeContext = value;
			}
		);
		const cleanupRuntime = connectToolRuntimeContext(
			contextHostElement,
			(value: AssessmentToolkitRuntimeContext) => {
				runtimeContext = value;
			}
		);
		return () => {
			cleanupRuntime();
			cleanupRegion();
			cleanupShell();
		};
	});
</script>

<div bind:this={contextHostElement} style="display: none;" aria-hidden="true"></div>

{#if toolbarState.isVisible}
	<div
		bind:this={toolbarElement}
		class="pie-tool-annotation-toolbar notranslate"
		data-pie-placement={toolbarState.toolbarPosition.below ? 'below' : 'above'}
		style={`left:${toolbarState.toolbarPosition.x}px; top:${toolbarState.toolbarPosition.y}px;`}
		role="toolbar"
		lang={interfaceI18n.getLocale()}
		dir={interfaceI18n.getDirection?.() ?? 'ltr'}
		aria-label={interfaceI18n.t('tools.annotationToolbar.toolbarA11y')}
		translate="no"
		tabindex="-1"
		onkeydown={handleToolbarKeyDown}
		onfocusout={handleToolbarFocusOut}
	>
		<!-- Highlight Color Swatches -->
		{#each highlightColors as color}
			<button
				class="pie-tool-annotation-toolbar__highlight-swatch"
				style="background-color: {color.fill};"
				onclick={() => handleHighlight(color.name)}
				aria-label={color.label}
				title={color.label}
			>
				<span class="pie-sr-only">{color.label}</span>
			</button>
		{/each}

		<!-- Underline Button -->
		<button
			class="pie-tool-annotation-toolbar__button pie-tool-annotation-toolbar__button--icon"
			onclick={() => handleHighlight(HighlightColor.UNDERLINE)}
			aria-label={interfaceI18n.t('tools.annotationToolbar.underlineA11y')}
			title={interfaceI18n.t('tools.annotationToolbar.underline')}
		>
			<svg
				xmlns="http://www.w3.org/2000/svg"
				viewBox="0 0 24 24"
				width="18"
				height="18"
				fill="currentColor"
				aria-hidden="true"
			>
				<path
					d="M5,21H19V19H5V21M12,17A6,6 0 0,0 18,11V3H15.5V11A3.5,3.5 0 0,1 12,14.5A3.5,3.5 0 0,1 8.5,11V3H6V11A6,6 0 0,0 12,17Z"
				/>
			</svg>
		</button>

		<!-- Read-aloud, while a toolbar hosts textToSpeech -->
		{#if readAloudAvailable}
			<div class="divider divider-horizontal mx-0 w-px"></div>
			<button
				class="pie-tool-annotation-toolbar__button pie-tool-annotation-toolbar__button--icon"
				onclick={handleTTSClick}
				aria-disabled={ttsSpeaking}
				aria-label={interfaceI18n.t('tools.annotationToolbar.readAloudA11y')}
				title={interfaceI18n.t('tools.annotationToolbar.readAloud')}
			>
				<svg
					xmlns="http://www.w3.org/2000/svg"
					viewBox="0 0 24 24"
					width="18"
					height="18"
					fill="currentColor"
					aria-hidden="true"
				>
					<path
						d="M14,3.23V5.29C16.89,6.15 19,8.83 19,12C19,15.17 16.89,17.84 14,18.7V20.77C18,19.86 21,16.28 21,12C21,7.72 18,4.14 14,3.23M16.5,12C16.5,10.23 15.5,8.71 14,7.97V16C15.5,15.29 16.5,13.76 16.5,12M3,9V15H7L12,20V4L7,9H3Z"
					/>
				</svg>
			</button>
		{/if}

		<!-- Host-supplied actions on this selection. Ordinary buttons, so the roving
		     tabindex and the arrow-key navigation above pick them up with no special
		     case: the control set is read from the DOM. -->
		{#if availableActions.length > 0}
			<div class="divider divider-horizontal mx-0 w-px"></div>
			{#each availableActions as action (action.id)}
				{@const iconMarkup = actionIconMarkup(action)}
				<button
					class="pie-tool-annotation-toolbar__button"
					class:pie-tool-annotation-toolbar__button--icon={!!iconMarkup}
					data-pie-selection-action={action.id}
					onclick={() => handleSelectionAction(action)}
					aria-label={action.label}
					title={action.tooltip || action.label}
				>
					{#if iconMarkup}
						<span class="pie-tool-annotation-toolbar__action-icon" aria-hidden="true">
							{@html iconMarkup}
						</span>
					{:else}
						{action.label}
					{/if}
				</button>
			{/each}
		{/if}

		<!-- Divider before Remove/Clear -->
		{#if hasOverlappingAnnotation || hasAnnotations}
			<div class="divider divider-horizontal mx-0 w-px"></div>

			<!-- Remove This Annotation -->
			{#if hasOverlappingAnnotation}
				<button
					class="pie-tool-annotation-toolbar__button pie-tool-annotation-toolbar__button--warning"
					onclick={handleRemoveAnnotation}
					aria-label={interfaceI18n.t('tools.annotationToolbar.removeA11y')}
					title={interfaceI18n.t('tools.annotationToolbar.remove')}
				>
					<svg
						xmlns="http://www.w3.org/2000/svg"
						viewBox="0 0 24 24"
						width="18"
						height="18"
						fill="currentColor"
						aria-hidden="true"
					>
						<path
							d="M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z"
						/>
					</svg>
				</button>
			{/if}

			<!-- Clear All Annotations -->
			{#if hasAnnotations}
				<button
					class="pie-tool-annotation-toolbar__button pie-tool-annotation-toolbar__button--danger"
					onclick={handleClearAnnotations}
					aria-label={interfaceI18n.t('tools.annotationToolbar.clearAllA11y')}
					title={interfaceI18n.t('tools.annotationToolbar.clearAll')}
				>
					{interfaceI18n.t('tools.annotationToolbar.clearAll')}
				</button>
			{/if}
		{/if}
	</div>
{/if}

<!-- The caret keyboard selection moves; browsers draw none in non-editable content. -->
{#if caretBox}
	<div
		class="pie-tool-annotation-toolbar__caret"
		style={`left:${caretBox.left}px; top:${caretBox.top}px; height:${caretBox.height}px;`}
		aria-hidden="true"
	></div>
{/if}

<!-- Screen reader announcements -->
<div role="status" aria-live="polite" aria-atomic="true" class="pie-sr-only">
	{positionAnnouncement}
</div>

<style>
	.pie-tool-annotation-toolbar {
		position: fixed;
		z-index: 4200;
		display: flex;
		gap: 0.25rem;
		padding: 0.5rem;
		border-radius: 0.5rem;
		background: var(--pie-background, #fff);
		color: var(--pie-text, #111827);
		/* WCAG 2.2 SC 1.4.11: this stroke is the only boundary between a floating
		   toolbar and the content behind it, so it has to clear 3:1 against both.
		   It cannot come from --pie-border, because the DaisyUI bridge maps that
		   token to --color-base-300 -- a surface tint rather than a boundary
		   colour: #eeeeee at 1.16:1 on the light base, #15191e at 1.12:1 on the
		   dark one.

		   A boundary on a light surface has to be dark and one on a dark surface
		   has to be light, so the light-dark() arms below are the dark grey first
		   and the light grey second. Both are measured against the surfaces the
		   toolbar is actually drawn on rather than against pure white and pure
		   black: real theme bases are off-white and off-black, and a grey chosen
		   at the edge of passing against an extreme drops under threshold on
		   everything else. Across DaisyUI's 21 light and 14 dark themes plus the
		   PIE light and dark palettes, every light surface needs a grey no
		   lighter than #828282 and every dark surface one no darker than
		   #878787 -- disjoint ranges, which is why one value cannot serve both
		   and light-dark() is the mechanism. #5c5c5c holds 5.22:1 as the worst
		   case on the light surfaces, #949494 holds 3.56:1 on the dark ones.

		   light-dark() keys off the declared color-scheme, which is what a page
		   with no <pie-theme> gets. Under <pie-theme> the token is always set:
		   each Base Theme writes its own grey, the DaisyUI adapter picks the one
		   matching the page's polarity, and the data-color-scheme accessibility
		   schemes set their own boundary colour, since several of their
		   backgrounds are mid-tone and defeat both greys. */
		border: 1px solid
			var(--pie-tool-annotation-toolbar-border, light-dark(#5c5c5c, #949494));
		box-shadow: 0 10px 25px -8px color-mix(in srgb, var(--pie-shadow, #000) 30%, transparent);
		user-select: none;
	}

	/* Steady rather than blinking: it moves only on a key press, and a blink is
	   motion a learner did not ask for. The text colour holds the contrast the
	   text itself does against the content behind it. */
	.pie-tool-annotation-toolbar__caret {
		position: fixed;
		z-index: 4199;
		width: 2px;
		margin-left: -1px;
		background: var(--pie-text, #111827);
		pointer-events: none;
	}

	@media (forced-colors: active) {
		.pie-tool-annotation-toolbar__caret {
			forced-color-adjust: none;
			background: CanvasText;
		}
	}

	.pie-tool-annotation-toolbar__highlight-swatch {
		width: 2.5rem;
		height: 2rem;
		border: 2px solid color-mix(in srgb, var(--pie-border-dark, #111827) 20%, transparent);
		border-radius: 0.375rem;
		cursor: pointer;
		transition: all 0.15s ease;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 0;
	}

	.pie-tool-annotation-toolbar__highlight-swatch:hover {
		transform: scale(1.1);
		border-color: color-mix(in srgb, var(--pie-border-dark, #111827) 45%, transparent);
		box-shadow: 0 2px 8px color-mix(in srgb, var(--pie-shadow, #000) 15%, transparent);
	}

	.pie-tool-annotation-toolbar__highlight-swatch:focus-visible {
		outline: 2px solid var(--pie-button-focus-outline, var(--pie-primary, #3f51b5));
		outline-offset: 2px;
	}

	.pie-tool-annotation-toolbar .divider-horizontal {
		height: auto;
		width: 1px;
		background-color: color-mix(in srgb, var(--pie-border, #d1d5db) 70%, transparent);
	}

	/* Screen reader only content */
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

	/* Button styling */
	.pie-tool-annotation-toolbar__button {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.35rem;
		padding: 0.4rem 0.55rem;
		border: 1px solid var(--pie-button-border, #d1d5db);
		border-radius: 0.4rem;
		background: var(--pie-button-bg, #fff);
		color: var(--pie-button-color, var(--pie-text, #111827));
		cursor: pointer;
	}

	.pie-tool-annotation-toolbar__button--icon {
		min-width: 2rem;
		min-height: 2rem;
		padding: 0.45rem;
	}

	.pie-tool-annotation-toolbar__button:hover {
		background: var(--pie-button-hover-bg, #f9fafb);
		color: var(--pie-button-hover-color, var(--pie-text, #111827));
		border-color: var(--pie-button-hover-border, #9ca3af);
	}

	.pie-tool-annotation-toolbar__button:focus-visible {
		outline: 2px solid var(--pie-button-focus-outline, var(--pie-primary, #3f51b5));
		outline-offset: 2px;
	}

	.pie-tool-annotation-toolbar__button:disabled,
	.pie-tool-annotation-toolbar__button[aria-disabled='true'] {
		opacity: 0.6;
		cursor: not-allowed;
	}

	.pie-tool-annotation-toolbar__button--warning {
		color: var(--pie-missing-icon, #92400e);
	}

	.pie-tool-annotation-toolbar__button--danger {
		color: var(--pie-incorrect-icon, #b91c1c);
	}

	.pie-tool-annotation-toolbar__button svg {
		width: 18px;
		height: 18px;
	}

	/* Composer-supplied icons carry their own viewBox but rarely their own size, so
	   the box is set here to keep an action button the same height as the built-in
	   ones — a strip of mismatched buttons reads as broken. */
	.pie-tool-annotation-toolbar__action-icon {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 18px;
		height: 18px;
	}

	.pie-tool-annotation-toolbar__action-icon :global(svg) {
		width: 100%;
		height: 100%;
	}
</style>
