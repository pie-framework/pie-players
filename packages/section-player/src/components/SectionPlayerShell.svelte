<svelte:options
	customElement={{
		tag: "pie-section-player-shell",
		shadow: "open",
		props: {
			showToolbar: { attribute: "show-toolbar", type: "String" },
			toolbarPosition: { attribute: "toolbar-position", type: "String" },
			toolbarCollapsed: { attribute: "toolbar-collapsed", type: "String" },
			enabledTools: { attribute: "enabled-tools", type: "String" },
			toolRegistry: { type: "Object", reflect: false },
			sectionHostButtons: { type: "Object", reflect: false },
		},
	}}
/>

<!--
@component
Section toolbar shell that renders `<pie-section-toolbar>` at the `toolbar-position` side of its content, and no toolbar when `show-toolbar` is false or the position is `none`. A `left` or `right` toolbar moves to the top at viewports up to 1100px wide, or while `toolbar-collapsed` is true, and keeps its node and open tools when it moves.

@slot - The layout the toolbar sits beside.
-->

<script lang="ts">
	import "@pie-players/pie-assessment-toolkit/components/section-toolbar-element";
	import type { SectionPlayerShellElementProps } from "../contracts/elements.js";
	import { coerceBooleanLike } from "@pie-players/pie-players-shared/ui/attribute-coercion";
	import { stampInterfaceLocale } from "@pie-players/pie-players-shared/i18n/provider";
	import { useInterfaceI18n } from "./shared/use-interface-i18n.svelte.js";

	const DEFAULT_COLLAPSED_BREAKPOINT_PX = 1100;

	let {
		showToolbar = "false",
		toolbarPosition = "right",
		toolbarCollapsed = "false",
		enabledTools = "",
		toolRegistry = null,
		sectionHostButtons = [],
	}: SectionPlayerShellElementProps = $props();

	let layoutBody = $state<HTMLDivElement | null>(null);
	const interfaceI18n = useInterfaceI18n(() => layoutBody);

	// The section's chrome — panes, cards, the item players they mount — is
	// this element's light DOM, slotted through the layout body, and `lang`
	// resolves along the light tree. The host is the one element that is an
	// ancestor of all of it there and of the toolbar in the shadow tree, so the
	// stamp goes on the host and not on the shell div. Stamped only while a
	// host chose a locale, as the toolkit stamps its own host, and a stamp
	// written here is removed when the choice is withdrawn.
	let stamped: HTMLElement | null = null;
	$effect(() => {
		const host = $host();
		const provider = interfaceI18n.provider;
		// Undefined when mounted as a plain component rather than as the element.
		if (!host || !interfaceI18n.interfaceLocaleChosen) {
			if (stamped) {
				stamped.removeAttribute("lang");
				stamped.removeAttribute("dir");
				stamped = null;
			}
			return;
		}
		stampInterfaceLocale(host, provider);
		stamped = host;
	});

	let viewportNarrow = $state(false);
	const isNarrow = $derived(
		viewportNarrow || coerceBooleanLike(toolbarCollapsed, false),
	);

	$effect(() => {
		if (typeof window === "undefined") return;
		const query = window.matchMedia(
			`(max-width: ${DEFAULT_COLLAPSED_BREAKPOINT_PX}px)`,
		);
		const update = () => {
			viewportNarrow = query.matches;
		};
		update();
		query.addEventListener("change", update);
		return () => query.removeEventListener("change", update);
	});

	const effectiveToolbarPosition = $derived.by(() => {
		if (
			isNarrow &&
			(toolbarPosition === "left" || toolbarPosition === "right")
		) {
			return "top";
		}
		return toolbarPosition;
	});

	const shouldRenderToolbar = $derived(
		coerceBooleanLike(showToolbar, false) &&
			effectiveToolbarPosition !== "none",
	);
	const toolbarInline = $derived(
		effectiveToolbarPosition === "left" || effectiveToolbarPosition === "right",
	);
	// The configured side, not the shown one, orders the toolbar against the
	// content, so moving a collapsed `right` toolbar to the top changes only
	// the grid area. Re-rendering it there tore down every open tool and the
	// focus inside it whenever a viewport crossed the breakpoint. Keyboard order
	// follows the configured side.
	const toolbarBeforeContent = $derived(
		toolbarPosition === "left" || toolbarPosition === "top",
	);
</script>

{#snippet toolbar()}
	<div
		class={{
			"pie-section-player-toolbar-pane": toolbarInline,
			[`pie-section-player-toolbar-pane--${effectiveToolbarPosition}`]: toolbarInline,
			"pie-section-player-toolbar-bar": !toolbarInline,
		}}
		role={toolbarInline ? "complementary" : undefined}
		aria-label={toolbarInline ? interfaceI18n.t("player.sectionToolsA11y") : undefined}
	>
		<pie-section-toolbar
			class={{
				"pie-section-player-toolbar": !toolbarInline,
				[`pie-section-player-toolbar--${effectiveToolbarPosition}`]: !toolbarInline,
			}}
			position={effectiveToolbarPosition}
			enabled-tools={enabledTools}
			{toolRegistry}
			hostButtons={sectionHostButtons}
		></pie-section-toolbar>
	</div>
{/snippet}

<div
	class={[
		"pie-section-player-shell",
		`pie-section-player-shell--${shouldRenderToolbar ? effectiveToolbarPosition : "none"}`,
	]}
>
	{#if shouldRenderToolbar && toolbarBeforeContent}
		{@render toolbar()}
	{/if}

	<div bind:this={layoutBody} class="pie-section-player-layout-body">
		<slot></slot>
	</div>

	{#if shouldRenderToolbar && !toolbarBeforeContent}
		{@render toolbar()}
	{/if}
</div>

<style>
	:host {
		display: block;
		width: 100%;
		height: 100%;
		min-height: 0;
	}

	/* Grid areas place the toolbar, so moving it between sides never moves its
	   node, and keyboard order follows the configured side's DOM order. No
	   `reading-flow`: Chromium then leaves the slotted layout out of Tab order,
	   so no item toolbar or item content was reachable by keyboard (PIE-1767). */
	.pie-section-player-shell {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		grid-template-rows: minmax(0, 1fr);
		grid-template-areas: "body";
		height: 100%;
		min-height: 0;
		overflow: hidden;
		background: var(--pie-background-dark, #ecedf1);
	}

	.pie-section-player-shell--top {
		grid-template-rows: auto minmax(0, 1fr);
		grid-template-areas: "toolbar" "body";
	}

	.pie-section-player-shell--bottom {
		grid-template-rows: minmax(0, 1fr) auto;
		grid-template-areas: "body" "toolbar";
	}

	.pie-section-player-shell--left {
		grid-template-columns: auto minmax(0, 1fr);
		grid-template-areas: "toolbar body";
	}

	.pie-section-player-shell--right {
		grid-template-columns: minmax(0, 1fr) auto;
		grid-template-areas: "body toolbar";
	}

	.pie-section-player-layout-body {
		grid-area: body;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		min-height: 0;
		min-width: 0;
		overflow: hidden;
		background: var(--pie-background-dark, #ecedf1);
	}

	.pie-section-player-toolbar-pane,
	.pie-section-player-toolbar-bar {
		grid-area: toolbar;
		min-width: 0;
	}

	/* A flex container blockifies the inline-by-default toolbar element, so the
	   bar is as tall as the toolbar and its margins, with no line box. */
	.pie-section-player-toolbar-bar {
		display: flex;
		flex-direction: column;
	}

	.pie-section-player-toolbar-pane {
		min-height: 0;
		overflow: auto;
		padding: 0.25rem;
		box-sizing: border-box;
		background: var(--pie-background-dark, #ecedf1);
	}

	/* Logical properties: the pane's side follows the writing direction (the
	   grid tracks place it at the inline end or inline start), so the divider
	   must ride the content side — the pane's inline-start edge for the
	   trailing pane and its inline-end edge for the leading one. A physical
	   border left the divider on the screen edge under RTL. */
	.pie-section-player-toolbar-pane--right {
		border-inline-start: 1px solid var(--pie-border-light, #e5e7eb);
	}

	.pie-section-player-toolbar-pane--left {
		border-inline-end: 1px solid var(--pie-border-light, #e5e7eb);
	}

	.pie-section-player-toolbar,
	.pie-section-player-toolbar-pane pie-section-toolbar {
		margin: 0.25rem;
	}
</style>
