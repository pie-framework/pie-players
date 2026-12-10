<svelte:options
	customElement={{
		tag: "pie-section-player-passage-card",
		// Keep light DOM so hosted passage-player output can inherit runtime/page styles.
		shadow: "none",
		props: {
			passage: { type: "Object", reflect: false },
			// Composition context published by the pane: the level this card's own
			// heading occupies. The card renders it, and the item/passage player
			// beneath derives its outline from the same number — see
			// docs/architecture/composition-context.md.
			baseHeadingLevel: { attribute: "base-heading-level", type: "Number" },
			resolvedPlayerTag: { attribute: "resolved-player-tag", type: "String" },
			playerAction: { type: "Object", reflect: false },
			playerParams: { attribute: "player-params", type: "Object", reflect: false },
			passageToolbarTools: { attribute: "passage-toolbar-tools", type: "String" },
			// This passage is a timed-media section's stimulus: the card adapts the
			// media element its config mounted and registers it as the section's Media
			// Time Source. Absent for every other passage.
			timedMediaStimulus: { attribute: "timed-media-stimulus", type: "Boolean" },
			toolRegistry: { type: "Object", reflect: false },
			hostButtons: { type: "Object", reflect: false },
		},
		extend: coerceBooleanAttributes,
	}}
/>

<!--
@component
Passage card of a section player: renders a passage's heading, `<pie-item-toolbar>` and passage player inside `<pie-passage-shell>`. The passages pane renders one per passage and sets its properties. With `timed-media-stimulus` set, the card finds the media element the passage renders and registers it as the section's media time source.

@fires {CustomEvent<InternalMediaTimeSourceDetail>} pie-media-time-source - When the media element of a timed-media stimulus passage appears or goes away.
-->

<script lang="ts">
	import { coerceBooleanAttributes } from "@pie-players/pie-players-shared/ui/attribute-coercion";
	import { onMount, untrack } from "svelte";
	import "../passage-shell-element.js";
	import "@pie-players/pie-assessment-toolkit/components/item-toolbar-element";
	import type {
		AssessmentToolkitRuntimeContext,
		CatalogOwnerContext,
	} from "@pie-players/pie-assessment-toolkit";
	import {
		catalogOwnerContextFor,
		connectToolRuntimeContext,
		dispatchCrossBoundaryEvent,
		PIE_INTERNAL_MEDIA_TIME_SOURCE_EVENT,
		type InternalMediaTimeSourceDetail,
	} from "@pie-players/pie-assessment-toolkit";
	import {
		createMediaElementTimeSource,
		findMediaElement,
	} from "@pie-players/pie-players-shared/timed-media";
	import type { SectionPlayerCardTitleFormatter } from "../../contracts/card-title-formatters.js";
	import type { SectionPassageCardElementProps } from "../../contracts/elements.js";
	import { resolveCardTitle } from "./card-title.js";
	import {
		DEFAULT_CARD_TOOLBAR_POSITION,
		observeCardRailFit,
		resolveShownCardToolbarPosition,
		type SectionPlayerCardToolbarPosition,
	} from "./card-toolbar-position.js";
	import type { PlayerElementAction } from "./player-action.js";
	import {
		DEFAULT_SECTION_BASE_HEADING_LEVEL,
		normalizeBaseHeadingLevel,
	} from "./section-player-view-state.js";
	import {
		connectSectionPlayerCardRenderContext,
		type SectionPlayerCardRenderContext,
	} from "./section-player-card-context.js";
	import { getHostElementFromAnchor } from "./host-element.js";
	import SectionCardMediaSplit from "./SectionCardMediaSplit.svelte";
	import SectionCardSurfaceStack from "./SectionCardSurfaceStack.svelte";
	import { CONTENT_LEAD_SURFACE } from "./card-media-region.js";
	import { resolveInterfaceI18n } from "@pie-players/pie-players-shared/i18n/provider";

	let {
		passage,
		baseHeadingLevel = DEFAULT_SECTION_BASE_HEADING_LEVEL,
		resolvedPlayerTag = "div",
		playerAction = () => undefined,
		playerParams,
		passageToolbarTools,
		toolRegistry = null,
		hostButtons = [],
		timedMediaStimulus = false,
	}: SectionPassageCardElementProps &
		Required<
			Pick<
				SectionPassageCardElementProps,
				"passage" | "playerParams" | "passageToolbarTools"
			>
		> = $props();

	// Clamped here rather than trusted: the pane normalizes, but this card is a
	// custom element a host can drive directly, and an out-of-range level would
	// render an `<h0>`/`<h7>` that is not a heading at all.
	const resolvedHeadingLevel = $derived(
		normalizeBaseHeadingLevel(baseHeadingLevel),
	);

	let runtimeContext = $state<AssessmentToolkitRuntimeContext | null>(null);
	// Interface locale, re-derived on every context republish. See SectionItemCard.
	const interfaceI18n = $derived(resolveInterfaceI18n(runtimeContext));
	let contextAnchor = $state<HTMLDivElement | null>(null);
	let contextResolvedPlayerTag = $state<string | null>(null);
	let contextPlayerAction = $state<
		PlayerElementAction | null
	>(null);
	let contextCardTitleFormatter = $state<SectionPlayerCardTitleFormatter | null>(null);
	let contextToolbarPosition = $state<SectionPlayerCardToolbarPosition>(
		DEFAULT_CARD_TOOLBAR_POSITION,
	);
	let contextConnected = $state(false);
	// The heading's id, which the lead and media regions and the media resize
	// handle's `aria-controls` build on. From `$props.id()` rather than the
	// passage's id, so it is unique on the page: two players can show the same
	// passage.
	const cardUid = $props.id();
	const headingId = `pie-section-player-passage-card-heading-${cardUid}`;
	// Context is the canonical source for shared render wiring while connected.
	// Props are explicit fallback when context is unavailable.
	const effectiveResolvedPlayerTag = $derived(
		(contextConnected ? contextResolvedPlayerTag : null) || resolvedPlayerTag,
	);
	const effectivePlayerAction = $derived(
		(contextConnected ? contextPlayerAction : null) || playerAction,
	);
	const effectiveCardTitleFormatter = $derived(
		contextConnected ? contextCardTitleFormatter : null,
	);
	const headerTitle = $derived(
		resolveCardTitle(effectiveCardTitleFormatter, {
			kind: "passage",
			passage,
			defaultTitle: interfaceI18n.t("player.passage"),
		}),
	);

	// ------------------------------------------------------------------
	// Docked media
	// ------------------------------------------------------------------
	//
	// A passage owns content nodes, so it carries alternates for them exactly as an
	// item does — a signed reading of a shared passage is authored once, against the
	// passage. The region is `SectionCardMediaSplit`, shared with the item card; this
	// card differs only in the owner scope it looks catalogs up under, which is the
	// same scope `<pie-passage-shell>` registered them in.


	const mediaRegionId = $derived(`${headingId}-media`);
	const leadRegionId = $derived(`${headingId}-lead`);

	// Built by the same function the runtime registers catalogs with, so the lookup
	// scope cannot drift from the registered one.
	const catalogOwnerContext = $derived.by((): CatalogOwnerContext =>
		catalogOwnerContextFor({
			kind: "passage",
			itemId: passage?.id ?? "",
			assessmentId: runtimeContext?.assessmentId,
			sectionId: runtimeContext?.sectionId,
		}),
	);

	$effect(() => {
		if (!contextAnchor) return;
		return connectToolRuntimeContext(contextAnchor, (value) => {
			runtimeContext = value;
		});
	});

	function resetContextOverrides(): void {
		contextConnected = false;
		contextResolvedPlayerTag = null;
		contextPlayerAction = null;
		contextCardTitleFormatter = null;
		contextToolbarPosition = DEFAULT_CARD_TOOLBAR_POSITION;
	}

	function applyCardRenderContext(value: SectionPlayerCardRenderContext): void {
		if (!value || typeof value !== "object") return;
		if (typeof value.resolvedPlayerTag === "string" && value.resolvedPlayerTag.trim()) {
			contextResolvedPlayerTag = value.resolvedPlayerTag;
		}
		if (typeof value.playerAction === "function") {
			contextPlayerAction = value.playerAction;
		}
		if (typeof value.cardTitleFormatter === "function") {
			contextCardTitleFormatter = value.cardTitleFormatter;
		}
		contextToolbarPosition = value.toolbarPosition ?? DEFAULT_CARD_TOOLBAR_POSITION;
	}

	// ------------------------------------------------------------------
	// Toolbar position
	// ------------------------------------------------------------------
	//
	// The toolbar keeps one node, right after the heading, whichever position is
	// shown: moving between the bar and the rail changes the grid the card lays
	// it out in, so open tools survive a narrow resize and keyboard order is the
	// same in both (heading, tools, content).

	let cardNode = $state<HTMLDivElement | null>(null);
	let railFits = $state<boolean | null>(null);
	const shownToolbarPosition = $derived(
		resolveShownCardToolbarPosition(contextToolbarPosition, railFits),
	);

	// Only a card configured for the rail measures itself, from scratch each time.
	$effect(() => {
		if (!cardNode || contextToolbarPosition !== "right") return;
		return observeCardRailFit(cardNode, (fits) => {
			railFits = fits;
		});
	});

	// ------------------------------------------------------------------
	// Timed-media stimulus
	// ------------------------------------------------------------------
	//
	// The card owns the node the passage config rendered into, so it is the only
	// place that can find the media element and adapt it — the same reason the item
	// card owns the check control, which needs `provideScore()` on its player.
	//
	// What is registered is a port, not the element: a host that wraps a third-party
	// player dispatches the same event with its own implementation and needs no PIE
	// element at all.

	let contentNode = $state<HTMLDivElement | null>(null);
	let attachedMediaElement: HTMLMediaElement | null = null;

	function dispatchMediaTimeSource(detail: InternalMediaTimeSourceDetail): void {
		const host = getHostElementFromAnchor(contextAnchor);
		if (!host) return;
		dispatchCrossBoundaryEvent(host, PIE_INTERNAL_MEDIA_TIME_SOURCE_EVENT, detail);
	}

	/**
	 * Watch for the media element the passage config mounts.
	 *
	 * A `MutationObserver` rather than a one-shot query: the passage renders through
	 * the item player, so its markup — and any PIE element inside it — arrives after
	 * this card mounts, and how much later depends on the element bundle.
	 */
	$effect(() => {
		if (!timedMediaStimulus) return;
		const node = contentNode;
		const passageId = passage?.id;
		if (!node || !passageId) return;

		const syncMediaElement = () => {
			const element = findMediaElement(node);
			if (element === attachedMediaElement) return;
			if (attachedMediaElement && !element) {
				attachedMediaElement = null;
				dispatchMediaTimeSource({
					renderableId: passageId,
					action: "detach",
					origin: "native-adapter",
				});
				return;
			}
			if (!element) return;
			attachedMediaElement = element;
			dispatchMediaTimeSource({
				renderableId: passageId,
				action: "attach",
				source: createMediaElementTimeSource(element),
				// Discovery, not host intent: a port a host attached deliberately wins.
				origin: "native-adapter",
			});
		};

		// The tracked body wires the observer and nothing else. `syncMediaElement`
		// dispatches the registration event, which runs the controller's attach
		// synchronously and writes reactive toolkit state on the way back out, so the
		// first pass is untracked and queued: untracked so those writes are not read as
		// this effect's dependencies, queued so the attach cannot re-enter the render
		// pass that mounted the card (AGENTS.md, Svelte Subscription Safety).
		let disposed = false;
		queueMicrotask(() => {
			if (disposed) return;
			untrack(() => syncMediaElement());
		});
		const observer = new MutationObserver(() => untrack(() => syncMediaElement()));
		observer.observe(node, { childList: true, subtree: true });
		return () => {
			disposed = true;
			observer.disconnect();
			if (!attachedMediaElement) return;
			attachedMediaElement = null;
			dispatchMediaTimeSource({
				renderableId: passageId,
				action: "detach",
				origin: "native-adapter",
			});
		};
	});

	onMount(() => {
		const host = getHostElementFromAnchor(contextAnchor);
		if (!host) return;
		contextConnected = true;
		const disconnect = connectSectionPlayerCardRenderContext(
			host,
			applyCardRenderContext,
		);
		return () => {
			disconnect();
			resetContextOverrides();
		};
	});
</script>

<div bind:this={contextAnchor} class="pie-section-player-passage-card-anchor" aria-hidden="true"></div>
<pie-passage-shell
	item-id={passage.id}
	content-kind="rubric-block-stimulus"
	item={passage}
>
	<div
		bind:this={cardNode}
		class="pie-section-player-content-card"
		data-pie-card-toolbar-position={shownToolbarPosition}
		data-pie-tool-overlay-boundary
	>
		<div
			class="pie-section-player-content-card-header pie-section-player-passage-header pie-section-player__passage-header"
			data-region="header"
		>
			<svelte:element
				this={`h${resolvedHeadingLevel}`}
				id={headingId}
				data-pie-tool-overlay-protect
				data-pie-card-title={headerTitle.visible ? undefined : "hidden"}
			>{headerTitle.text}</svelte:element>
			<pie-item-toolbar
				item-id={passage.id}
				catalog-id={passage.id}
				tools={passageToolbarTools}
				content-kind="rubric-block-stimulus"
				size="md"
				position={shownToolbarPosition}
				{toolRegistry}
				{hostButtons}
			></pie-item-toolbar>
		</div>
		<!-- Text alternates the capability set contributes, read in order before the
		     content: a transcript precedes the audio control it transcribes, and no
		     element has to know it exists. -->
		<SectionCardSurfaceStack
			regionId={leadRegionId}
			surface={CONTENT_LEAD_SURFACE}
			ownerContext={catalogOwnerContext}
			{runtimeContext}
			{toolRegistry}
		/>
		<SectionCardMediaSplit
			regionId={mediaRegionId}
			ownerContext={catalogOwnerContext}
			{runtimeContext}
			{toolRegistry}
			dividerAriaLabel={interfaceI18n.t("player.resizePassageAndMediaA11y")}
		>
			{#snippet content()}
				<div
					bind:this={contentNode}
					class="pie-section-player-content-card-body pie-section-player-passage-content pie-section-player__passage-content"
					data-region="content"
				>
					<svelte:element
						this={effectiveResolvedPlayerTag}
						use:effectivePlayerAction={playerParams}
					></svelte:element>
				</div>
			{/snippet}
		</SectionCardMediaSplit>
	</div>
</pie-passage-shell>

<style>
	.pie-section-player-passage-card-anchor {
		display: none;
	}

	:global(pie-section-player-passage-card) {
		display: block;
		border-radius: var(--pie-section-player-card-radius, 8px);
		/* Bridge for the hosted passage-player custom element, which reads its
		   own --pie-passage-header-background token and lives outside this
		   package's control. Resolving it here keeps the passage header in
		   sync with the section-player card header without either side
		   hardcoding the other's token name. */
		--pie-passage-header-background: var(--pie-section-player-card-header-background);
	}

	/* Same bridge under a dark theme, so the hosted element follows the dark hook. */
	:global([data-theme="dark"] pie-section-player-passage-card),
	:global(pie-theme[theme="dark"] pie-section-player-passage-card) {
		--pie-passage-header-background: var(
			--pie-section-player-card-header-background-dark,
			var(--pie-section-player-card-header-background)
		);
	}

	.pie-section-player-content-card {
		/*
		 * Containing block for frameless tool overlays. The toolkit appends them to
		 * this element (see `resolveOverlayMountParent` in the assessment toolkit),
		 * so the card's box is the frame a line reader or a ruler positions and
		 * clamps against. Without it those overlays resolve against whichever
		 * ancestor happens to be positioned, and a tool placed on this card can open
		 * outside it.
		 */
		position: relative;
		border: 1px solid
			var(--pie-section-player-card-border, var(--pie-border-light, #e5e7eb));
		border-radius: var(--pie-section-player-card-radius, 8px);
		background: var(--pie-background, #fff);
		color: var(--pie-text, #111827);
	}

	:global(pie-section-player-passage-card .pie-section-player-content-card:has(.pie-section-player-passage-content :focus-visible)) {
		outline: 3px solid var(--pie-section-player-focus-outline, var(--pie-focus-keyboard-outline, var(--pie-focus-outline, var(--pie-button-focus-outline, var(--pie-focus-checked-border, #1565c0)))));
		outline-offset: 2px;
	}

	/* Multi-passage sets render their own tab strip (role="tablist") as the
	   first thing inside the body, which already reads as a header. Drop the
	   gap and duplicate rule above it so the two headers blend into one band;
	   a single passage has no tablist and keeps the default spacing. */
	:global(pie-section-player-passage-card .pie-section-player-content-card:has(.pie-section-player-content-card-body [role="tablist"]) .pie-section-player-content-card-header) {
		border-bottom: none;
	}

	/* In the rail the heading draws that rule itself. Global for the same reason
	   as the rule above: the tab strip is the passage player's markup, so a
	   scoped `[role="tablist"]` matches nothing here and Svelte drops the rule. */
	:global(pie-section-player-passage-card .pie-section-player-content-card[data-pie-card-toolbar-position="right"]:has(.pie-section-player-content-card-body [role="tablist"]) .pie-section-player-content-card-header :is(h1, h2, h3, h4, h5, h6)) {
		border-bottom: none;
	}

	:global(pie-section-player-passage-card .pie-section-player-content-card:has(.pie-section-player-content-card-body [role="tablist"]) .pie-section-player-content-card-body) {
		padding: 0 0 1rem;
	}

	.pie-section-player-content-card-header {
		position: relative;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
		padding: 0.75rem 1rem;
		overflow: visible;
		border-bottom: 1px solid var(--pie-border-light, #e5e7eb);
		/* Header fill is intentionally transparent by default. Hosts/themes
		   opt-in to a solid color via --pie-section-player-card-header-background
		   (e.g. a brand Bluegreen tint) without this framework encoding a palette. */
		background: var(--pie-section-player-card-header-background, transparent);
		/* Default just inside the card radius to avoid a double-radius effect with the border. */
		border-top-left-radius: var(
			--pie-section-player-card-header-radius,
			calc(var(--pie-section-player-card-radius, 8px) - 1px)
		);
		border-top-right-radius: var(
			--pie-section-player-card-header-radius,
			calc(var(--pie-section-player-card-radius, 8px) - 1px)
		);
	}

	/*
	 * Dark themes get their own opt-in fill: a host's light-theme brand tint
	 * surviving into a dark theme is the failure this avoids. Unset, it falls
	 * back to the single light hook, so a host that sets only that one is
	 * unaffected. Keyed off the selectors the theme package writes its dark
	 * tokens under — see renderTokensCss in packages/theme/src/theme-css.ts.
	 */
	:global([data-theme="dark"]) .pie-section-player-content-card-header,
	:global(pie-theme[theme="dark"]) .pie-section-player-content-card-header {
		background: var(
			--pie-section-player-card-header-background-dark,
			var(--pie-section-player-card-header-background, transparent)
		);
	}

	/* Any heading level, not `h2`: the card renders at `base-heading-level`, so
	   the tag is composition context rather than a fixed choice, and a host that
	   nests the player deeper got an unstyled title. */
	.pie-section-player-content-card-header :is(h1, h2, h3, h4, h5, h6) {
		position: relative;
		/* Was supplied by the content stylesheet's heading reset, which now
		   applies inside a player's content root only. */
		line-height: 1.2;
		min-width: 0;
		overflow-wrap: anywhere;
		z-index: 0;
		margin: 0;
		/* Reads the scale rather than inheriting it: the card wraps the passage
		   shell that `font-sizes.css` scales, so nothing above this rule carries
		   the scaled size. Root-relative, so it does not compound with the shell. */
		font-size: calc(0.95rem * var(--pie-font-scale, 1));
		font-weight: 600;
		/* Default to the themed body text color so titles stay legible across
		   DaisyUI themes; --pie-header-text remains a host opt-in override. */
		color: var(--pie-header-text, var(--pie-text, #111827));
	}

	/* A host-hidden title: still the card's name and the outline level its
	   content nests under, so it leaves the layout but not the document. */
	.pie-section-player-content-card-header
		:is(h1, h2, h3, h4, h5, h6)[data-pie-card-title="hidden"] {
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

	.pie-section-player-content-card-header pie-item-toolbar {
		position: relative;
		min-width: 0;
		max-width: 100%;
		z-index: 1;
		margin-inline-start: auto;
	}

	/* A hidden title over a toolbar with nothing to show leaves the header empty:
	   it gives up its row and divider, and the heading stays in the document. */
	.pie-section-player-content-card-header:has(
			> [data-pie-card-title="hidden"]
		):has(> :global(pie-item-toolbar[data-pie-toolbar-empty="true"])) {
		padding: 0;
		border-bottom: 0;
	}

	.pie-section-player-content-card-header:has(> [data-pie-card-title="hidden"])
		> :global(pie-item-toolbar[data-pie-toolbar-empty="true"]) {
		display: none;
	}

	/* Match item-card overlay layering above the pane's scroll hint (10). */
	.pie-section-player-content-card-header :global(pie-item-toolbar[data-pie-header-overlay-active="true"]) {
		z-index: 11;
	}

	/* Rail. The header row gives up its own box, and the card lays the heading
	   out in its first column and the toolbar in a second one along the trailing
	   edge, beside everything below the heading. Grid columns follow the writing
	   direction, so the rail trails under a right-to-left direction too. The last
	   row absorbs whatever height the rail needs beyond the content, so no
	   content row stretches to match it. */
	.pie-section-player-content-card[data-pie-card-toolbar-position="right"] {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		grid-template-rows: repeat(4, auto) 1fr;
	}

	/* The card's own regions only. Tool overlays are appended to the card too and
	   position against the card itself, whatever cell they land in. */
	.pie-section-player-content-card[data-pie-card-toolbar-position="right"]
		> :global(:is(.pie-section-player-card-surface-stack, .pie-section-player-card-media-split, [data-region="footer"])) {
		grid-column: 1;
		min-width: 0;
	}

	.pie-section-player-content-card[data-pie-card-toolbar-position="right"]
		> .pie-section-player-content-card-header {
		display: contents;
	}

	/* The two cells share the header's fill and its corners, so a toolbar's
	   buttons sit on the same background in both positions. A host-hidden title
	   keeps its visually hidden box. */
	.pie-section-player-content-card[data-pie-card-toolbar-position="right"]
		.pie-section-player-content-card-header
		:is(h1, h2, h3, h4, h5, h6):not([data-pie-card-title="hidden"]) {
		grid-column: 1;
		padding: 0.75rem 1rem;
		border-bottom: 1px solid var(--pie-border-light, #e5e7eb);
		background: var(--pie-section-player-card-header-background, transparent);
		border-start-start-radius: var(
			--pie-section-player-card-header-radius,
			calc(var(--pie-section-player-card-radius, 8px) - 1px)
		);
	}

	.pie-section-player-content-card[data-pie-card-toolbar-position="right"]
		.pie-section-player-content-card-header
		pie-item-toolbar {
		grid-column: 2;
		grid-row: 1 / -1;
		margin-inline-start: 0;
		padding: 0.75rem 0.5rem;
		border-inline-start: 1px solid var(--pie-border-light, #e5e7eb);
		background: var(--pie-section-player-card-header-background, transparent);
		border-start-end-radius: var(
			--pie-section-player-card-header-radius,
			calc(var(--pie-section-player-card-radius, 8px) - 1px)
		);
		border-end-end-radius: var(
			--pie-section-player-card-header-radius,
			calc(var(--pie-section-player-card-radius, 8px) - 1px)
		);
	}

	:global([data-theme="dark"])
		.pie-section-player-content-card[data-pie-card-toolbar-position="right"]
		.pie-section-player-content-card-header
		:is(h1, h2, h3, h4, h5, h6, pie-item-toolbar),
	:global(pie-theme[theme="dark"])
		.pie-section-player-content-card[data-pie-card-toolbar-position="right"]
		.pie-section-player-content-card-header
		:is(h1, h2, h3, h4, h5, h6, pie-item-toolbar) {
		background: var(
			--pie-section-player-card-header-background-dark,
			var(--pie-section-player-card-header-background, transparent)
		);
	}

	/* A rail with nothing to show would still draw its divider. The heading
	   then spans the card and takes both top corners. */
	.pie-section-player-content-card[data-pie-card-toolbar-position="right"]
		.pie-section-player-content-card-header
		:global(pie-item-toolbar[data-pie-toolbar-empty="true"]) {
		display: none;
	}

	.pie-section-player-content-card[data-pie-card-toolbar-position="right"]
		.pie-section-player-content-card-header:has(
			> :global(pie-item-toolbar[data-pie-toolbar-empty="true"])
		)
		> :is(h1, h2, h3, h4, h5, h6):not([data-pie-card-title="hidden"]) {
		grid-column: 1 / -1;
		border-start-end-radius: var(
			--pie-section-player-card-header-radius,
			calc(var(--pie-section-player-card-radius, 8px) - 1px)
		);
	}

	.pie-section-player-content-card-body {
		padding: 1rem;
		color: var(--pie-text, #111827);
	}
</style>
