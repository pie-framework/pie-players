<svelte:options
	customElement={{
		tag: "pie-section-player-item-card",
		// Keep light DOM so hosted item-player output can inherit runtime/page styles.
		shadow: "none",
		props: {
			item: { type: "Object", reflect: false },
			itemIndex: { attribute: "item-index", type: "Number" },
			itemCount: { attribute: "item-count", type: "Number" },
			isCurrent: { attribute: "is-current", type: "Boolean", reflect: true },
			canonicalItemId: { attribute: "canonical-item-id", type: "String" },
			// The item's policy settings from its assessment item reference,
			// registered through the item scope; they govern the item's own toolbar.
			itemSettings: { attribute: "item-settings", type: "Object", reflect: false },
			// Composition context published by the pane: the level this card's own
			// heading occupies. The card renders it, and the item/passage player
			// beneath derives its outline from the same number — see
			// docs/architecture/composition-context.md.
			baseHeadingLevel: { attribute: "base-heading-level", type: "Number" },
			resolvedPlayerTag: { attribute: "resolved-player-tag", type: "String" },
			playerAction: { type: "Object", reflect: false },
			playerParams: { attribute: "player-params", type: "Object", reflect: false },
			itemToolbarTools: { attribute: "item-toolbar-tools", type: "String" },
			toolRegistry: { type: "Object", reflect: false },
			hostButtons: { type: "Object", reflect: false },
			// Resolved item session control state for this item, or null when the
			// section does not enable item session control. The pane derives it; this card
			// renders it and reports learner actions.
			tryView: { attribute: "try-view", type: "Object", reflect: false },
			// `policies.checkControl.enabled`; off leaves the status line without its button.
			checkControlEnabled: { attribute: "check-control-enabled", type: "Boolean" },
			// Resolved cue state for this item, or null when the section is not timed
			// media. The pane derives it; this card renders it.
			timedMediaView: { attribute: "timed-media-view", type: "Object", reflect: false },
		},
		extend: coerceBooleanAttributes,
	}}
/>

<!--
@component
Item card of a section player: renders an item's heading, `<pie-item-toolbar>` and item player inside `<pie-item-scope>`, with a check-answer control when item session control is on. The items pane renders one per item and sets its properties.

@fires {CustomEvent<InternalTryActionDetail>} pie-try-action - When the learner presses the check-answer or try-again control, carrying the item player's `provideScore()` outcomes on a check.
-->

<script lang="ts">
	import { coerceBooleanAttributes } from "@pie-players/pie-players-shared/ui/attribute-coercion";
	import { onMount, untrack } from "svelte";
	import "@pie-players/pie-assessment-toolkit/components/item-scope-element";
	import "@pie-players/pie-assessment-toolkit/components/item-toolbar-element";
	import type {
		AssessmentToolkitRuntimeContext,
		CatalogOwnerContext,
		SectionItemScorer,
	} from "@pie-players/pie-assessment-toolkit";
	import {
		catalogOwnerContextFor,
		connectToolRuntimeContext,
		dispatchCrossBoundaryEvent,
		PIE_INTERNAL_TRY_ACTION_EVENT,
		type InternalTryActionDetail,
	} from "@pie-players/pie-assessment-toolkit";
	import { resolveInterfaceI18n } from "@pie-players/pie-players-shared/i18n/provider";
	import type { ItemTryView } from "@pie-players/pie-players-shared/item-session-control";
	import type { SectionPlayerCardTitleFormatter } from "../../contracts/card-title-formatters.js";
	import type { SectionItemCardElementProps } from "../../contracts/elements.js";
	import { resolveCardTitle } from "./card-title.js";
	import {
		DEFAULT_CARD_TOOLBAR_POSITION,
		observeCardWidth,
		resolveCardRailFits,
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

	let {
		item,
		itemIndex = 0,
		itemCount = 1,
		// Whether this is the section's current item. Reflected as the
		// `is-current` attribute, which is where hosts read it; the card sets no
		// `aria-current`.
		isCurrent = false,
		canonicalItemId,
		itemSettings = null,
		baseHeadingLevel = DEFAULT_SECTION_BASE_HEADING_LEVEL,
		resolvedPlayerTag = "div",
		playerAction = () => undefined,
		playerParams,
		itemToolbarTools,
		toolRegistry = null,
		hostButtons = [],
		tryView = null,
		checkControlEnabled = true,
		timedMediaView = null,
	}: SectionItemCardElementProps &
		Required<
			Pick<
				SectionItemCardElementProps,
				"item" | "canonicalItemId" | "playerParams" | "itemToolbarTools"
			>
		> = $props();

	// Clamped here rather than trusted: the pane normalizes, but this card is a
	// custom element a host can drive directly, and an out-of-range level would
	// render an `<h0>`/`<h7>` that is not a heading at all.
	const resolvedHeadingLevel = $derived(
		normalizeBaseHeadingLevel(baseHeadingLevel),
	);

	let runtimeContext = $state<AssessmentToolkitRuntimeContext | null>(null);
	// Interface locale. Re-derives when the toolkit republishes its context — on a
	// locale change or once a lazily loaded catalog lands — so every label built
	// from it re-renders instead of pinning whatever English rendered first.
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
	// Stable id for aria-labelledby wiring between the host and the card heading.
	const headingId = untrack(
		() =>
			`pie-section-player-item-card-heading-${
				item?.id ?? canonicalItemId ?? Math.random().toString(36).slice(2, 10)
			}`,
	);
	// Context is the canonical source for shared render wiring while connected.
	// Props are explicit fallback when context is unavailable.
	const effectiveResolvedPlayerTag = $derived(
		(contextConnected ? contextResolvedPlayerTag : null) || resolvedPlayerTag,
	);
	const effectivePlayerAction = $derived(
		(contextConnected ? contextPlayerAction : null) || playerAction,
	);
	const itemPosition = $derived(
		Number.isFinite(itemIndex) ? Math.max(0, Number(itemIndex)) + 1 : 1,
	);
	const totalItems = $derived(Number.isFinite(itemCount) ? Math.max(1, Number(itemCount)) : 1);
	// "Question 5" rather than "Question" + " " + position: a locale that puts the
	// ordinal first ("5. Vraag") or inflects the noun cannot be assembled by
	// concatenation, so the whole phrase is authored per locale.
	const defaultHeaderTitle = $derived(
		totalItems > 1
			? interfaceI18n.t("player.questionNumbered", { position: itemPosition })
			: interfaceI18n.t("player.question"),
	);
	const effectiveCardTitleFormatter = $derived(
		contextConnected ? contextCardTitleFormatter : null,
	);
	const headerTitle = $derived(
		resolveCardTitle(effectiveCardTitleFormatter, {
			kind: "item",
			item,
			itemIndex: itemPosition - 1,
			itemCount: totalItems,
			canonicalItemId,
			defaultTitle: defaultHeaderTitle,
		}),
	);

	// ------------------------------------------------------------------
	// Docked media
	// ------------------------------------------------------------------
	//
	// The region itself lives in `SectionCardMediaSplit`, shared with the passage
	// card: an alternate is authored against a content node, and both card kinds
	// render content nodes. What differs is the owner scope of the lookup, which is
	// what this card supplies.


	const mediaRegionId = $derived(`${headingId}-media`);
	const leadRegionId = $derived(`${headingId}-lead`);

	// Built by the same function the runtime registers catalogs with, so the
	// lookup scope cannot drift from the registered one.
	const catalogOwnerContext = $derived.by((): CatalogOwnerContext =>
		catalogOwnerContextFor({
			kind: "item",
			itemId: item?.id ?? "",
			canonicalItemId,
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
		let fits: boolean | null = null;
		return observeCardWidth(cardNode, (width) => {
			fits = resolveCardRailFits(width, fits);
			railFits = fits;
		});
	});

	// ------------------------------------------------------------------
	// Item session control
	// ------------------------------------------------------------------
	//
	// The card owns the control because it owns the item player node, and
	// `provideScore()` is an imperative method on that node. It reports the
	// outcomes it gets rather than interpreting them: correctness derivation and
	// Try state belong to the section controller, so one aggregation policy
	// applies wherever a Try is recorded.

	let playerNode = $state<HTMLElement | null>(null);
	let checkPending = $state(false);
	let checkFailed = $state(false);

	const itemSessionControlEnabled = $derived(tryView?.enabled === true);
	const showCheckControl = $derived(
		itemSessionControlEnabled &&
			checkControlEnabled !== false &&
			(tryView?.canCheck || tryView?.canRetry),
	);
	const checkButtonLabel = $derived(
		interfaceI18n.t(
			tryView?.canRetry
				? "player.check.tryAgain"
				: "player.check.answer",
		),
	);

	function describeTriesRemaining(view: ItemTryView): string {
		if (view.triesRemaining === "unlimited") return "";
		if (view.triesRemaining <= 0) return "";
		// `plural` rather than a count === 1 branch: the two-form split is English's,
		// and a locale with a `few`/`many` category needs the catalog consulted.
		return interfaceI18n.plural?.("player.check.triesLeft", {
			count: view.triesRemaining,
		}) ?? "";
	}

	/**
	 * Correctness in words, never colour alone (WCAG 1.4.1), and only once the
	 * policy has actually revealed feedback — an outcome exists after a Try even
	 * under `feedback: "none"`, and announcing it there would leak what the policy
	 * withheld.
	 */
	function describeOutcome(view: ItemTryView): string {
		if (!view.revealed) {
			return view.tryCount > 0
				? interfaceI18n.t("player.check.answerRecorded")
				: "";
		}
		switch (view.lastOutcome?.correctness) {
			case "correct":
				return interfaceI18n.t("player.check.correct");
			case "partial":
				return interfaceI18n.t("player.check.partlyCorrect");
			case "incorrect":
				return interfaceI18n.t("player.check.notCorrect");
			case "unknown":
				return interfaceI18n.t("player.check.notAutoScored");
			default:
				return interfaceI18n.t("player.check.answerRecorded");
		}
	}

	const checkStatus = $derived.by(() => {
		if (checkFailed) return interfaceI18n.t("player.check.failed");
		if (!tryView?.enabled) return "";
		const outcome = describeOutcome(tryView);
		if (!outcome) return "";
		const remaining = tryView.canRetry
			? describeTriesRemaining(tryView)
			: "";
		return remaining ? `${outcome} ${remaining}` : outcome;
	});

	function dispatchTryAction(
		action: "check" | "retry",
		outcomes?: unknown[],
	): void {
		const host = getHostElementFromAnchor(contextAnchor);
		if (!host || !item?.id) return;
		const payload: InternalTryActionDetail = {
			itemId: item.id,
			canonicalItemId: canonicalItemId || item.id,
			action,
			outcomes,
		};
		dispatchCrossBoundaryEvent(
			host,
			PIE_INTERNAL_TRY_ACTION_EVENT,
			payload,
		);
	}

	function itemPlayerScorer(): (() => ReturnType<SectionItemScorer>) | null {
		const scorer = (
			playerNode as { provideScore?: () => ReturnType<SectionItemScorer> } | null
		)?.provideScore;
		return typeof scorer === "function" ? () => scorer.call(playerNode) : null;
	}

	/**
	 * The item player's `provideScore()`, for the pane's host-facing score; `null`
	 * until the player has mounted.
	 */
	export async function provideScore(): ReturnType<SectionItemScorer> {
		const scorer = itemPlayerScorer();
		return scorer ? scorer() : null;
	}

	async function handleCheckClick(): Promise<void> {
		if (!tryView?.enabled || checkPending) return;
		checkFailed = false;
		if (tryView.canRetry) {
			dispatchTryAction("retry");
			return;
		}
		if (!tryView.canCheck) return;
		const scorer = itemPlayerScorer();
		if (!scorer) {
			checkFailed = true;
			return;
		}
		checkPending = true;
		try {
			const results = await scorer();
			// `false` means the item has no models to score, which is exactly the
			// `unknown` correctness case — the Try is real and gets recorded. A throw
			// is an error rather than an unscorable item, so it costs no Try.
			dispatchTryAction("check", Array.isArray(results) ? results : []);
		} catch (error) {
			checkFailed = true;
			console.warn(
				`[pie-section-player] provideScore() failed for item ${item?.id}:`,
				error,
			);
		} finally {
			checkPending = false;
		}
	}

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

<div bind:this={contextAnchor} class="pie-section-player-item-card-anchor" aria-hidden="true"></div>
<pie-item-scope
	item-id={item.id}
	canonical-item-id={canonicalItemId}
	content-kind="assessment-item"
	item={item}
	settings={itemSettings}
>
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<!-- `tabindex="-1"` is exactly what a programmatic focus target takes, and the
	     pane sends focus here when a gate pauses playback. The card is never in the
	     tab order: the value is negative, and it is absent unless this item is what
	     the gate is waiting for.

	     No `aria-current` here, even on the current item. It marks the current
	     control in a set of navigation controls, and on a wrapper with no role
	     screen readers repeat it inside the card: JAWS said "current" each time its
	     cursor entered or left an element, so every formula in an answer choice
	     ended with "current current". The host's reflected `is-current` attribute
	     carries the state; the navigation status region and the item heading tell
	     a screen-reader user where they are. -->
	<div
		bind:this={cardNode}
		class="pie-section-player-content-card"
		data-pie-card-toolbar-position={shownToolbarPosition}
		data-section-item-card
		data-canonical-item-id={canonicalItemId}
		data-pie-tool-overlay-boundary
		data-pie-timed-media-gate={timedMediaView?.isGateTarget ? "holding" : undefined}
		tabindex={timedMediaView?.isGateTarget ? -1 : undefined}
	>
		<div
			class="pie-section-player-content-card-header pie-section-player-item-header pie-section-player__item-header"
			data-region="header"
		>
			<svelte:element
				this={`h${resolvedHeadingLevel}`}
				id={headingId}
				data-pie-tool-overlay-protect
				data-pie-card-title={headerTitle.visible ? undefined : "hidden"}
			>{headerTitle.text}</svelte:element>
			<pie-item-toolbar
				item-id={item.id}
				catalog-id={item.id}
				tools={itemToolbarTools}
				content-kind="assessment-item"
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
			dividerAriaLabel={interfaceI18n.t("player.resizeQuestionAndMediaA11y")}
		>
			{#snippet content()}
				<div
					class="pie-section-player-content-card-body pie-section-player-item-content pie-section-player__item-content"
					data-region="content"
				>
					<svelte:element
						this={effectiveResolvedPlayerTag}
						bind:this={playerNode}
						use:effectivePlayerAction={playerParams}
					></svelte:element>
				</div>
			{/snippet}
		</SectionCardMediaSplit>
		<div data-region="footer">
			{#if itemSessionControlEnabled}
				<div class="pie-section-player-check">
					<!-- Present before it has content, so the first announcement is not
					     lost to a live region that did not yet exist (WCAG 4.1.3). -->
					<p
						class="pie-section-player-check__status"
						data-pie-check-status
						aria-live="polite"
					>{checkStatus}</p>
					{#if showCheckControl}
						<!-- Removed rather than disabled once Tries are spent: a disabled
						     control left in the tab order carries no explanation.

						     Not disabled while a check is in flight either. Disabling the
						     focused element moves focus to the document body, so a keyboard
						     learner who pressed Enter lost their place and had to tab back
						     to a control whose label had changed under them. `aria-busy`
						     says the same thing without taking the element out of the tree,
						     and re-entry is already dropped by the handler and by the
						     reducer. -->
						<button
							type="button"
							class="pie-section-player-check__button"
							data-pie-check-action={tryView?.canRetry ? "retry" : "check"}
							aria-busy={checkPending ? "true" : undefined}
							onclick={handleCheckClick}
						>{checkButtonLabel}</button>
					{/if}
				</div>
			{/if}
		</div>
	</div>
</pie-item-scope>

<style>
	.pie-section-player-item-card-anchor {
		display: none;
	}

	:global(pie-section-player-item-card) {
		display: block;
		border-radius: var(--pie-section-player-card-radius, 8px);
	}

	/* A cue-gated card stays mounted and is hidden, which keeps its shell
	   registration, its session and the section's loading accounting intact —
	   mounting on the cue instead would tear an item player down on every seek
	   backwards. The rule is needed because the `display: block` above would
	   otherwise beat the UA stylesheet's `[hidden]`. */
	:global(pie-section-player-item-card[hidden]) {
		display: none;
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
		/* Reads the scale rather than inheriting it: the card wraps the item scope
		   that `font-sizes.css` scales, so nothing above this rule carries the
		   scaled size. Root-relative, so it does not compound with the shell. */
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

	/* Floating reading controls must paint above the pane's scroll hint (10). */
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

	/* Check control. Painted only from `--pie-*` chains so it follows every
	   base theme, provider and colour scheme without a hook of its own. */
	.pie-section-player-check {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		flex-wrap: wrap;
		padding: 0.75rem 1rem;
		border-top: 1px solid var(--pie-border-light, #e5e7eb);
	}

	.pie-section-player-check__status {
		margin: 0;
		/* Tries remaining and correctness, and the only signal carrying either —
		   the note below is why no colour accompanies it. So it follows the font
		   accommodation for the same reason the item body does. */
		font-size: calc(0.9rem * var(--pie-font-scale, 1));
		/* Correctness is carried by the text itself, so no state colour is needed
		   and none is applied — a colour here would be the only signal at exactly
		   the moment it must not be (WCAG 1.4.1). */
		color: var(--pie-text, #111827);
	}

	/* Empty until a Try lands; collapse so the footer does not reserve a blank
	   row before there is anything to announce. */
	.pie-section-player-check__status:empty {
		display: none;
	}

	/* Canonical button-family chains, no component-scoped hook: this control is an
	   ordinary button and a host that restyles ordinary buttons should get it for
	   free. Geometry stays literal, as it does on the scroll hint — the contract
	   certifies colour pairs, not radii. */
	.pie-section-player-check__button {
		/* Comfortably past the 24x24 minimum in WCAG 2.5.8, and the padding keeps
		   it there at the smallest supported text size. */
		min-height: 2.25rem;
		padding: 0.4rem 0.9rem;
		margin-inline-start: auto;
		border: 1px solid var(--pie-button-border, var(--pie-border, #8f8f8f));
		border-radius: 4px;
		background: var(--pie-button-bg, var(--pie-white, #fff));
		color: var(--pie-button-color, var(--pie-text, #374151));
		font: inherit;
		cursor: pointer;
	}

	.pie-section-player-check__button:hover {
		background: var(--pie-button-hover-bg, var(--pie-background-dark, #f9fafb));
		border-color: var(--pie-button-hover-border, var(--pie-border, #8b919c));
		color: var(--pie-button-hover-color, var(--pie-text, #111827));
	}

	.pie-section-player-check__button:active {
		/* `--pie-button-color` is the only ink the contract certifies against this
		   fill, so the pair stays together. */
		background: var(--pie-button-active-bg, var(--pie-background-dark, #f3f4f6));
		color: var(--pie-button-color, var(--pie-text, #374151));
	}

	.pie-section-player-check__button:focus-visible {
		outline: 2px solid
			var(--pie-button-focus-outline, var(--pie-primary, #3b82f6));
		outline-offset: 2px;
	}

	.pie-section-player-check__button[aria-busy="true"] {
		cursor: progress;
	}

</style>
