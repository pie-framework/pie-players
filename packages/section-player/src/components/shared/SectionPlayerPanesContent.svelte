<script lang="ts">
	/**
	 * The passages and items panes of a section player layout, side by side
	 * (`split`), as a Passage and a Questions tab (`tabbed`), or stacked in one
	 * column (`vertical`).
	 *
	 * Every mode renders the same frame, content and pane wrapper elements and
	 * only changes their classes, roles and ids, so a splitpane crossing its
	 * narrow breakpoint keeps the mounted panes and the items in them. The
	 * vertical passages wrapper alone waits for pane warmup. Swapping
	 * subtrees remounted every item instead, which restarted autoplaying audio
	 * and stopped any other media mid-play.
	 */
	import { untrack } from "svelte";
	// @ts-ignore false-positive no-default-export in IDE language service for this import
	import SectionSplitDivider from "./SectionSplitDivider.svelte";
	import { useInterfaceI18n } from "./use-interface-i18n.svelte.js";

	type LayoutModel = {
		passages: unknown[];
		paneElementsLoaded: boolean;
	};

	type PanesMode = "split" | "tabbed" | "vertical";
	type TabKey = "passage" | "items";

	let {
		layoutModel,
		mode,
		contentMaxWidthNoPassagePx = undefined as number | undefined,
		contentMaxWidthWithPassagePx = undefined as number | undefined,
		idBase = "pie-section-player-tabbed",
		splitIdBase = "pie-section-player-splitpane",
		passageWidthPercent = 50,
		splitBounds = { min: 20, max: 80 },
		onSplitResize = undefined,
		contentElement = $bindable(null),
	}: {
		layoutModel: LayoutModel;
		mode: PanesMode;
		contentMaxWidthNoPassagePx?: number;
		contentMaxWidthWithPassagePx?: number;
		/** Base of the tab and tab panel ids in `tabbed` mode. */
		idBase?: string;
		/** Base of the pane ids in `split` mode. */
		splitIdBase?: string;
		passageWidthPercent?: number;
		splitBounds?: { min: number; max: number };
		onSplitResize?: (next: number) => void;
		contentElement?: HTMLDivElement | null;
	} = $props();

	let frameElement = $state<HTMLDivElement | null>(null);
	const interfaceI18n = useInterfaceI18n(() => frameElement);

	let activeTab = $state<TabKey>("passage");
	let passageTabButton = $state<HTMLButtonElement | null>(null);
	let itemsTabButton = $state<HTMLButtonElement | null>(null);
	let itemsWrapper = $state<HTMLDivElement | null>(null);
	let passagesWrapper = $state<HTMLDivElement | null>(null);

	// Reset to the Passage tab whenever we navigate to a different section.
	$effect(() => {
		void idBase;
		untrack(() => {
			activeTab = "passage";
		});
	});

	// Entering tabbed mode opens the tab holding focus, before the DOM update would
	// hide its panel: a learner who zooms past a splitpane's breakpoint while
	// answering an item keeps the item and its focus.
	let previousMode: PanesMode | null = null;
	$effect.pre(() => {
		const next = mode;
		untrack(() => {
			const entering = next === "tabbed" && previousMode !== null && previousMode !== "tabbed";
			previousMode = next;
			if (!entering) return;
			// `:focus-within` rather than `document.activeElement`, which stops at the
			// outermost shadow host when the player sits in a host's shadow root.
			if (itemsWrapper?.matches(":focus-within")) activeTab = "items";
			else if (passagesWrapper?.matches(":focus-within")) activeTab = "passage";
		});
	});

	const hasPassages = $derived(layoutModel.passages.length > 0);
	const isSplit = $derived(mode === "split");
	const isTabbed = $derived(mode === "tabbed");
	const showPassages = $derived(
		hasPassages && (mode !== "vertical" || layoutModel.paneElementsLoaded),
	);
	const layoutMaxWidthPx = $derived(
		hasPassages ? contentMaxWidthWithPassagePx : contentMaxWidthNoPassagePx,
	);
	// The tabs, their panels and the passages divider name each other by these
	// ids. The bases carry the section; `$props.id()` keeps the ids unique on the
	// page, where two players can show the same section.
	const panesUid = $props.id();
	const passageTabId = $derived(`${idBase}-${panesUid}-tab-passage`);
	const itemsTabId = $derived(`${idBase}-${panesUid}-tab-items`);
	const passagePanelId = $derived(`${idBase}-${panesUid}-panel-passage`);
	const itemsPanelId = $derived(`${idBase}-${panesUid}-panel-items`);
	const passagesPaneId = $derived(`${splitIdBase}-${panesUid}-passages`);
	const itemsPaneId = $derived(`${splitIdBase}-${panesUid}-items`);
	const selectedTab = $derived(hasPassages ? activeTab : "items");
	const splitDividerValueText = $derived(
		`${Math.round(passageWidthPercent)}% passages width`,
	);

	const isVertical = $derived(mode === "vertical");
	const contentStyle = $derived(
		!isSplit
			? undefined
			: hasPassages
				? `grid-template-columns: minmax(0, calc((100% - 0.5rem) * ${passageWidthPercent / 100})) 0.5rem minmax(0, calc((100% - 0.5rem) * ${(100 - passageWidthPercent) / 100}))`
				: "grid-template-columns: 1fr",
	);

	function setActiveTab(tab: TabKey) {
		if (tab === "passage" && !hasPassages) return;
		activeTab = tab;
	}

	function focusTab(tab: TabKey) {
		if (tab === "passage") {
			passageTabButton?.focus();
			return;
		}
		itemsTabButton?.focus();
	}

	function handleTabKeyDown(event: KeyboardEvent, tab: TabKey) {
		if (!hasPassages) return;
		switch (event.key) {
			case "ArrowRight":
			case "ArrowLeft": {
				event.preventDefault();
				const next = tab === "passage" ? "items" : "passage";
				setActiveTab(next);
				focusTab(next);
				break;
			}
			case "Home": {
				event.preventDefault();
				setActiveTab("passage");
				focusTab("passage");
				break;
			}
			case "End": {
				event.preventDefault();
				setActiveTab("items");
				focusTab("items");
				break;
			}
		}
	}

	function handleSplitResize(next: number) {
		onSplitResize?.(next);
	}
</script>

<div
	bind:this={frameElement}
	class={{
		"pie-section-player-split-frame": isSplit,
		"pie-section-player-tabbed-frame": isTabbed,
		"pie-section-player-vertical-frame": isVertical,
	}}
	style={`--pie-section-player-layout-max-width: ${
		layoutMaxWidthPx !== undefined ? `${layoutMaxWidthPx}px` : "none"
	};`}
>
	<!-- The passage is part of the question, so `main` holds both panes and neither is
	     `complementary` (PIE-1796). -->
	<div
		bind:this={contentElement}
		class={{
			"pie-section-player-split-content": isSplit,
			"pie-section-player-split-content--no-passages": isSplit && !hasPassages,
			"pie-section-player-tabbed-content": isTabbed,
			"pie-section-player-vertical-content": isVertical,
		}}
		style={contentStyle}
		role={isSplit ? "main" : undefined}
	>
		{#if isTabbed && hasPassages}
			<div class="pie-section-player-tabs" role="tablist" aria-label={interfaceI18n.t("player.sectionTabsA11y")}>
				<button
					bind:this={passageTabButton}
					id={passageTabId}
					type="button"
					role="tab"
					class={["pie-section-player-tab", selectedTab === "passage" && "pie-section-player-tab--active"]}
					data-pie-purpose="passage-label"
					aria-controls={passagePanelId}
					aria-selected={selectedTab === "passage"}
					tabindex={selectedTab === "passage" ? 0 : -1}
					onclick={() => setActiveTab("passage")}
					onkeydown={(event) => handleTabKeyDown(event, "passage")}
				>
					{interfaceI18n.t("player.passage")}
				</button>
				<button
					bind:this={itemsTabButton}
					id={itemsTabId}
					type="button"
					role="tab"
					class={["pie-section-player-tab", selectedTab === "items" && "pie-section-player-tab--active"]}
					data-pie-purpose="item-label"
					aria-controls={itemsPanelId}
					aria-selected={selectedTab === "items"}
					tabindex={selectedTab === "items" ? 0 : -1}
					onclick={() => setActiveTab("items")}
					onkeydown={(event) => handleTabKeyDown(event, "items")}
				>
					{interfaceI18n.t("player.questions")}
				</button>
			</div>
		{/if}

		{#if showPassages}
			<div
				bind:this={passagesWrapper}
				id={isSplit ? passagesPaneId : isTabbed ? passagePanelId : undefined}
				class={{
					"pie-section-player-passages-pane": isSplit,
					"pie-section-player-tab-panel": isTabbed,
					"pie-section-player-tab-panel--passages": isTabbed,
					"pie-section-player-passages-section": isVertical,
				}}
				role={isTabbed ? "tabpanel" : "region"}
				aria-label={isTabbed ? undefined : interfaceI18n.t("player.passagesRegionA11y")}
				aria-labelledby={isTabbed ? passageTabId : undefined}
				hidden={isTabbed && selectedTab !== "passage"}
			>
				<pie-section-player-passages-pane></pie-section-player-passages-pane>
			</div>

			{#if isSplit}
				<SectionSplitDivider
					value={passageWidthPercent}
					min={splitBounds.min}
					max={splitBounds.max}
					container={contentElement}
					ariaLabel={interfaceI18n.t("player.resizePassagesAndItemsA11y")}
					ariaControls={passagesPaneId}
					ariaValueText={splitDividerValueText}
					onResize={handleSplitResize}
				/>
			{/if}
		{/if}

		<div
			bind:this={itemsWrapper}
			id={isSplit ? itemsPaneId : isTabbed ? itemsPanelId : undefined}
			class={{
				"pie-section-player-items-pane": isSplit,
				"pie-section-player-tab-panel": isTabbed,
				"pie-section-player-tab-panel--items": isTabbed,
				"pie-section-player-items-section": isVertical,
			}}
			role={isTabbed ? "tabpanel" : "region"}
			aria-label={isTabbed ? undefined : interfaceI18n.t("player.itemsRegionA11y")}
			aria-labelledby={isTabbed && hasPassages ? itemsTabId : undefined}
			hidden={isTabbed && hasPassages && selectedTab !== "items"}
		>
			<pie-section-player-items-pane></pie-section-player-items-pane>
		</div>
	</div>
</div>

<style>
	/* Frames: one per mode, on the same element. */
	.pie-section-player-split-frame,
	.pie-section-player-tabbed-frame,
	.pie-section-player-vertical-frame {
		width: 100%;
		max-width: var(--pie-section-player-layout-max-width, none);
		height: 100%;
		min-height: 0;
		max-height: 100%;
		margin-inline: auto;
		overflow: hidden;
	}

	/* Split mode */
	.pie-section-player-split-content {
		display: grid;
		gap: 0;
		min-height: 0;
		width: 100%;
		height: 100%;
		overflow: hidden;
	}

	.pie-section-player-passages-pane,
	.pie-section-player-items-pane {
		height: 100%;
		max-height: 100%;
		min-height: 0;
		min-width: 0;
		overflow-y: auto;
		overflow-x: hidden;
		overscroll-behavior: contain;
		/* Margin (not padding) so the gutter sits outside the scrollable
		   region. Padding lives inside the scroll box, letting any child
		   that uses position:sticky bleed into it as content scrolls past. */
		margin: 0.5rem;
		box-sizing: border-box;
		/* Backdrop for the scroll surround behind the cards. Deliberately the
		   canonical surface token and not --pie-passage-header-background: that
		   is a passage header hook, and this rule also covers the items pane,
		   which holds no passage header, so a host coloring its hosted
		   passage-player's header used to repaint both pane backdrops. There is
		   no pane-specific hook on purpose — the backdrop is meant to stay with
		   the theme, which is what tracks dark themes and color schemes.
		   --pie-background-dark resolves to #ecedf1 in the default light theme. */
		background: var(--pie-background-dark, #ecedf1);
		scrollbar-width: thin;
		scrollbar-color:
			var(--pie-scrollbar-thumb, var(--pie-border-gray, #6b7280)) var(--pie-scrollbar-track, var(--pie-background-dark, #d1d5db));
	}

	.pie-section-player-items-pane :global(.pie-section-player-scroll-hint) {
	    bottom: -0.5rem;
	}

	/* Vertical mode */
	.pie-section-player-vertical-content {
		height: 100%;
		max-height: 100%;
		min-height: 0;
		min-width: 0;
		overflow-y: auto;
		overflow-x: hidden;
		overscroll-behavior: contain;
		display: flex;
		flex-direction: column;
		gap: 1rem;
		padding: 0.5rem;
		box-sizing: border-box;
		background: var(--pie-background-dark, #ecedf1);
		scrollbar-width: thin;
		scrollbar-color:
			var(--pie-scrollbar-thumb, var(--pie-border-gray, #6b7280)) var(--pie-scrollbar-track, var(--pie-background-dark, #d1d5db));
	}

	.pie-section-player-passages-section,
	.pie-section-player-items-section {
		min-height: 0;
		/* Prevent flexbox from compressing content sections.
		   Let the vertical container own scrolling instead. */
		flex: 0 0 auto;
	}

	.pie-section-player-passages-section {
		width: 100%;
	}

	/* Tabbed mode */
	.pie-section-player-tabbed-content {
		height: 100%;
		max-height: 100%;
		min-height: 0;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: var(--pie-section-player-tab-gap, 0.5rem);
		padding: 0.5rem;
		box-sizing: border-box;
		background: var(--pie-background-dark, #ecedf1);
		overflow: hidden;
	}

	.pie-section-player-tabs {
		display: flex;
		gap: 6px;
		background: var(--pie-background, #ffffff);
		border-radius: var(--pie-section-player-tab-track-radius, 9999px);
		/*
		 * `--pie-border-gray` clears the 3:1 non-text minimum in every scheme and
		 * is stepped to it under the DaisyUI provider. The literal only applies to
		 * a host that mounts the player with no theme at all, where #D9DADA left
		 * the track at 1.2:1 against the frame -- the same grey the button border
		 * defaults to holds there instead.
		 */
		border: 1px solid var(--pie-border-gray, #767676);
		padding: var(--pie-section-player-tab-track-padding, 0.25rem);
		width: fit-content;
		align-self: center;
	}

	.pie-section-player-tab {
		position: relative;
		border: none;
		border-radius: 24px;
		background: var(--pie-section-player-tab-background, transparent);
		/*
		 * The unselected tab is transparent, so its ink has to hold against the
		 * track's own `--pie-background`. Resolving the hook through `--pie-text`
		 * is what keeps it on the certified ordinary-text pair; a literal here
		 * stays near-black under every scheme and disappears on the dark ones.
		 */
		color: var(--pie-section-player-tab-color, var(--pie-text, #111827));
		padding: var(--pie-section-player-tab-padding-block, 0.35rem) 12px;
		font: inherit;
		/* rem, so the label follows the font accommodation and the reader's own
		   browser font size along with the body text. `0.75rem` is 12px at a
		   default root. */
		font-size: calc(0.75rem * var(--pie-font-scale, 1));
		font-weight: 600;
		cursor: pointer;
		transition: background 0.15s ease, color 0.15s ease;
		white-space: nowrap;
	}

	.pie-section-player-tab::after {
		display: none;
	}

	.pie-section-player-tab--active {
		/*
		 * The selected pill carries a fixed brand hue, so it behaves like any other
		 * fixed encoding: pinned while no scheme is asking for a palette, folded
		 * into that palette when one is. #1D7375 does not follow a scheme at all,
		 * and as the selection indicator it measured 1.42:1 against the track under
		 * Yellow on Navy, 2.26:1 under Light Gray on Dark Gray and 2.80:1 under
		 * Black on Violet, where 1.4.11 asks for 3:1.
		 *
		 * At 100% collapse the fill becomes --pie-primary and the ink the page
		 * colour, which is the one pairing that holds on every scheme: 5.44:1 or
		 * better for the text, and the same ratio separating the pill from the
		 * track it sits on, since the track paints --pie-background. Mixing rather
		 * than substituting keeps the ink white while no scheme collapses the hue:
		 * the dark Base Theme's --pie-background is #000000, 3.76:1 on #1D7375
		 * against white's 5.58:1. That end of the mix is the pinned white, exact
		 * at 0%.
		 */
		background: var(
			--pie-section-player-tab-active-background,
			color-mix(in srgb, var(--pie-primary, #1D7375) var(--pie-fixed-hue-collapse, 0%), #1D7375)
		);
		color: var(
			--pie-section-player-tab-active-color,
			color-mix(in srgb, var(--pie-background, #ffffff) var(--pie-fixed-hue-collapse, 0%), #ffffff)
		);
	}

	.pie-section-player-tab:focus-visible {
		outline: 2px solid var(--pie-focus-keyboard-outline, var(--pie-focus-outline, var(--pie-button-focus-outline, var(--pie-focus-checked-border, #1565c0))));
		outline-offset: 2px;
	}

	.pie-section-player-tab-panel {
		min-height: 0;
		min-width: 0;
		height: 100%;
		max-height: 100%;
		overflow-y: auto;
		overflow-x: hidden;
		overscroll-behavior: contain;
		scrollbar-width: thin;
		scrollbar-color:
			var(--pie-scrollbar-thumb, var(--pie-border-gray, #6b7280)) var(--pie-scrollbar-track, var(--pie-background-dark, #d1d5db));
	}

	.pie-section-player-tab-panel[hidden] {
		display: none;
	}

	.pie-section-player-tab-panel :global(.pie-section-player-passages-pane),
	.pie-section-player-tab-panel :global(.pie-section-player-items-pane) {
		height: 100%;
	}

	/* Scrollbars of every scroll surface above. */
	.pie-section-player-passages-pane::-webkit-scrollbar,
	.pie-section-player-items-pane::-webkit-scrollbar,
	.pie-section-player-vertical-content::-webkit-scrollbar,
	.pie-section-player-tab-panel::-webkit-scrollbar {
		width: 0.75rem;
		height: 0.75rem;
	}

	.pie-section-player-passages-pane::-webkit-scrollbar-track,
	.pie-section-player-items-pane::-webkit-scrollbar-track,
	.pie-section-player-vertical-content::-webkit-scrollbar-track,
	.pie-section-player-tab-panel::-webkit-scrollbar-track {
		background: var(--pie-scrollbar-track, var(--pie-background-dark, #d1d5db));
		border-radius: 999px;
	}

	.pie-section-player-passages-pane::-webkit-scrollbar-thumb,
	.pie-section-player-items-pane::-webkit-scrollbar-thumb,
	.pie-section-player-vertical-content::-webkit-scrollbar-thumb,
	.pie-section-player-tab-panel::-webkit-scrollbar-thumb {
		background: var(--pie-scrollbar-thumb, var(--pie-border-gray, #6b7280));
		border-radius: 999px;
		border: 2px solid var(--pie-scrollbar-track, var(--pie-background-dark, #d1d5db));
	}

	.pie-section-player-passages-pane::-webkit-scrollbar-thumb:hover,
	.pie-section-player-items-pane::-webkit-scrollbar-thumb:hover,
	.pie-section-player-vertical-content::-webkit-scrollbar-thumb:hover,
	.pie-section-player-tab-panel::-webkit-scrollbar-thumb:hover {
		background: var(--pie-scrollbar-thumb-hover, var(--pie-border-dark, #4b5563));
	}
</style>
