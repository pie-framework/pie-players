<script lang="ts">
	import "../section-player-base-element.js";
	import "../section-player-shell-element.js";
	import type {
		ToolRegistry,
		ToolbarItem,
	} from "@pie-players/pie-assessment-toolkit";
	import type {
		AssessmentEntity,
		AssessmentSection,
		SectionControllerSessionState,
	} from "@pie-players/pie-players-shared/types";
	import {
		createSectionPlayerCardRenderContextProvider,
		type SectionPlayerCardRenderContext,
	} from "./section-player-card-context.js";
	import { getHostElementFromAnchor } from "./host-element.js";
	import {
		createSectionPlayerLayoutContextProvider,
		type SectionPlayerLayoutContext,
	} from "./section-player-layout-context.js";
	import type {
		SectionControllerHandle,
		ToolConfigStrictness,
		ToolkitCoordinatorApi,
	} from "@pie-players/pie-assessment-toolkit";
	import { coerceBooleanLike } from "@pie-players/pie-players-shared/ui/attribute-coercion";
	import { onDestroy, untrack } from "svelte";
	import { useInterfaceI18n } from "./use-interface-i18n.svelte.js";

	let {
		runtime = null as Record<string, unknown> | null,
		ndsIcons = undefined as boolean | undefined,
		locale = "",
		toolConfigStrictness = undefined as ToolConfigStrictness | undefined,
		section = null as AssessmentSection | null,
		session = null as SectionControllerSessionState | null,
		assessment = null as AssessmentEntity | null,
		sectionId = "",
		attemptId = "",
		showToolbar = "false" as boolean | string | null | undefined,
		toolbarPosition = "right",
		toolbarCollapsed = false,
		enabledTools = "",
		toolRegistry = null as ToolRegistry | null,
		sectionHostButtons = [] as ToolbarItem[],
		cardRenderContext = null as SectionPlayerCardRenderContext | null,
		layoutContext = null as SectionPlayerLayoutContext | null,
		onCompositionChanged,
		onSectionReady,
		onFrameworkErrorEvent,
		onToolkitReady,
	}: {
		runtime?: Record<string, unknown> | null;
		ndsIcons?: boolean;
		locale?: string;
		toolConfigStrictness?: ToolConfigStrictness;
		section?: AssessmentSection | null;
		session?: SectionControllerSessionState | null;
		assessment?: AssessmentEntity | null;
		sectionId?: string;
		attemptId?: string;
		showToolbar?: boolean | string | null | undefined;
		toolbarPosition?: string;
		toolbarCollapsed?: boolean;
		enabledTools?: string;
		toolRegistry?: ToolRegistry | null;
		sectionHostButtons?: ToolbarItem[];
		cardRenderContext?: SectionPlayerCardRenderContext | null;
		layoutContext?: SectionPlayerLayoutContext | null;
		onCompositionChanged?: (event: Event) => void;
		onSectionReady?: (event: Event) => void;
		/**
		 * Internal scaffold-level event-listener for `framework-error` DOM
		 * events. The model-shape callback is `runtime.onFrameworkError`; the
		 * scaffold only hands the raw event to its consumer.
		 */
		onFrameworkErrorEvent?: (event: Event) => void;
		onToolkitReady?: (event: Event) => void;
	} = $props();
	let cardContextAnchor = $state<HTMLDivElement | null>(null);
	let navigationStatusMessage = $state("");
	let unsubscribeNavigationStatus: (() => void) | null = null;
	let navigationStatusCoordinator: ToolkitCoordinatorApi | null = null;
	// The navigation live region sits beside the base element, outside the
	// toolkit's subtree, so its context request has to start from an element
	// inside it: the shell is slotted through the toolkit, the base host is not.
	let shellElement = $state<HTMLElement | null>(null);
	const interfaceI18n = useInterfaceI18n(() => shellElement);

	function buildStatusMessage(event: { itemIndex?: number; totalItems?: number; itemLabel?: string }): string {
		const position = typeof event.itemIndex === "number" ? event.itemIndex + 1 : null;
		const total = typeof event.totalItems === "number" ? event.totalItems : null;
		if (event.itemLabel && position !== null && total !== null) {
			return interfaceI18n.t("player.questionPositionLabeledA11y", {
				label: event.itemLabel,
				position,
				total,
			});
		}
		if (position !== null && total !== null) {
			return interfaceI18n.t("player.questionPositionA11y", { position, total });
		}
		return "";
	}

	// One subscription per coordinator: it follows the active section across
	// navigation, as a host's does.
	function subscribeNavigationStatus(coordinator: ToolkitCoordinatorApi | null): void {
		if (!coordinator || coordinator === navigationStatusCoordinator) return;
		unsubscribeNavigationStatus?.();
		navigationStatusCoordinator = coordinator;
		unsubscribeNavigationStatus = coordinator.subscribeSectionEvents({
			eventTypes: ["item-selected"],
			listener: (event: any) => {
				navigationStatusMessage = buildStatusMessage(event);
			},
		});
	}

	onDestroy(() => {
		unsubscribeNavigationStatus?.();
	});

	let baseElement = $state<{
		navigateToItem?: (index: number) => unknown;
		getCompositionModelSnapshot?: () => unknown;
		getSectionController?: () => SectionControllerHandle | null;
		waitForSectionController?: (
			timeoutMs?: number,
		) => Promise<SectionControllerHandle | null>;
		getNavigationStateSnapshot?: () => {
			currentIndex: number;
			totalItems: number;
			canNext: boolean;
			canPrevious: boolean;
			currentItemId?: string;
		};
	} | null>(null);
	let cardContextProvider: {
		setValue: (value: SectionPlayerCardRenderContext) => void;
		disconnect: () => void;
	} | null = null;
	let layoutContextProvider: {
		setValue: (value: SectionPlayerLayoutContext) => void;
		disconnect: () => void;
	} | null = null;
	const host = $derived.by(() => getHostElementFromAnchor(cardContextAnchor));
	const normalizedShowToolbar = $derived(coerceBooleanLike(showToolbar, false));

	function handleCompositionChanged(event: Event) {
		onCompositionChanged?.(event);
	}

	// The base's own toolkit is the top of the base's shadow root, and the
	// layout's content is slotted through it. An event is this section's when the
	// nearest toolkit on its path is that one: the toolkit's own events, and those
	// of the panes and tools under it, but not those of a toolkit nested in them.
	function isOwnToolkitEvent(event: Event): boolean {
		const base = event.currentTarget as Element | null;
		const toolkit = event
			.composedPath()
			.find(
				(node): node is Element =>
					(node as Element).localName === "pie-assessment-toolkit",
			);
		return Boolean(base?.shadowRoot) && toolkit?.parentNode === base?.shadowRoot;
	}

	function handleSectionReady(event: Event) {
		if (!isOwnToolkitEvent(event)) return;
		onSectionReady?.(event);
	}

	function handleFrameworkError(event: Event) {
		if (!isOwnToolkitEvent(event)) return;
		onFrameworkErrorEvent?.(event);
	}

	function handleToolkitReady(event: Event) {
		if (!isOwnToolkitEvent(event)) return;
		onToolkitReady?.(event);
		subscribeNavigationStatus(
			(event as CustomEvent<{ coordinator?: ToolkitCoordinatorApi }>).detail
				?.coordinator ?? null,
		);
	}

	export function navigateToItem(index: number): boolean {
		if (typeof index !== "number" || !Number.isFinite(index)) return false;
		if (!baseElement?.navigateToItem) return false;
		const before = getNavigationStateSnapshot();
		const result = baseElement.navigateToItem(index);
		const after = getNavigationStateSnapshot();
		if (after.currentIndex !== before.currentIndex) return true;
		return result !== null && result !== undefined && result !== false;
	}

	export function getCompositionModelSnapshot(): unknown {
		return baseElement?.getCompositionModelSnapshot?.() ?? null;
	}

	export function getNavigationStateSnapshot(): {
		currentIndex: number;
		totalItems: number;
		canNext: boolean;
		canPrevious: boolean;
		currentItemId?: string;
	} {
		return (
			baseElement?.getNavigationStateSnapshot?.() || {
				currentIndex: 0,
				totalItems: 0,
				canNext: false,
				canPrevious: false,
			}
		);
	}

	export function getSectionController(): SectionControllerHandle | null {
		return baseElement?.getSectionController?.() ?? null;
	}

	export async function waitForSectionController(
		timeoutMs = 5000,
	): Promise<SectionControllerHandle | null> {
		if (!baseElement?.waitForSectionController) return null;
		return baseElement.waitForSectionController(timeoutMs);
	}

	// One provider of each context for the host's lifetime, created with the
	// first value and republished with `setValue` after that: a card or pane
	// keeps the provider that answered it, so a replaced one would leave it
	// relying on the announce.
	$effect(() => {
		if (!host) return;
		return () => {
			cardContextProvider?.disconnect();
			cardContextProvider = null;
			layoutContextProvider?.disconnect();
			layoutContextProvider = null;
		};
	});

	$effect(() => {
		const currentHost = host;
		const value = cardRenderContext;
		if (!currentHost || !value) return;
		untrack(() => {
			if (cardContextProvider) {
				cardContextProvider.setValue(value);
				return;
			}
			cardContextProvider = createSectionPlayerCardRenderContextProvider(
				currentHost,
				value,
			);
		});
	});

	$effect(() => {
		const currentHost = host;
		const value = layoutContext;
		if (!currentHost || !value) return;
		untrack(() => {
			if (layoutContextProvider) {
				layoutContextProvider.setValue(value);
				return;
			}
			layoutContextProvider = createSectionPlayerLayoutContextProvider(
				currentHost,
				value,
			);
		});
	});
</script>

<div bind:this={cardContextAnchor} class="pie-section-player-layout-scaffold-anchor" aria-hidden="true"></div>
<div
	class="pie-section-player-nav-status"
	role="alert"
	aria-live="assertive"
	aria-atomic="true"
	lang={interfaceI18n.locale}
	dir={interfaceI18n.direction}
>{navigationStatusMessage}</div>
<pie-section-player-base
	bind:this={baseElement}
	{runtime}
	{ndsIcons}
	{locale}
	{toolConfigStrictness}
	{section}
	{session}
	{assessment}
	section-id={sectionId}
	attempt-id={attemptId}
	{toolRegistry}
	oncomposition-changed={handleCompositionChanged}
	onsection-ready={handleSectionReady}
	onframework-error={handleFrameworkError}
	ontoolkit-ready={handleToolkitReady}
>
	<pie-section-player-shell
		bind:this={shellElement}
		show-toolbar={normalizedShowToolbar}
		toolbar-position={toolbarPosition}
		toolbar-collapsed={toolbarCollapsed}
		enabled-tools={enabledTools}
		{toolRegistry}
		{sectionHostButtons}
	>
		<slot></slot>
	</pie-section-player-shell>
</pie-section-player-base>

<style>
	.pie-section-player-layout-scaffold-anchor {
		display: none;
	}

	/* Visually hidden but available to screen readers (WCAG 4.1.3). */
	.pie-section-player-nav-status {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		white-space: nowrap;
		border: 0;
	}
</style>
