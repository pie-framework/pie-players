<script lang="ts">
	/**
	 * Resize handle between an item card's content and its media region.
	 *
	 * `value` is the *media region's* share of the card width, and the region is
	 * the pane after the divider, so a drag or arrow key toward the inline start
	 * grows it, and Home and End move the handle to the inline start and end.
	 *
	 * The drag, keyboard and Escape behaviour are `useSplitDivider`'s, shared with
	 * the passage/items divider and the item player's. The markup and styles are
	 * the card's.
	 */
	import { useSplitDivider } from "@pie-players/pie-players-shared/components/split-divider";

	let {
		value = 34,
		min = 20,
		max = 55,
		step = 5,
		container = null as HTMLElement | null,
		ariaLabel = "Resize media region",
		ariaControls = "",
		ariaValueText = "",
		onresize = (_value: number) => {},
	}: {
		value?: number;
		min?: number;
		max?: number;
		step?: number;
		container?: HTMLElement | null;
		ariaLabel?: string;
		ariaControls?: string;
		ariaValueText?: string;
		onresize?: (value: number) => void;
	} = $props();

	const divider = useSplitDivider({
		value: () => value,
		min: () => min,
		max: () => max,
		step: () => step,
		container: () => container,
		pane: "end",
		onresize: (next) => onresize(next),
	});
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
	class={`pie-section-player-card-split-divider ${divider.dragging ? "pie-section-player-card-split-divider--dragging" : ""}`}
	role="separator"
	aria-orientation="vertical"
	aria-label={ariaLabel}
	aria-controls={ariaControls || undefined}
	aria-valuemin={min}
	aria-valuemax={max}
	aria-valuenow={Math.round(value)}
	aria-valuetext={ariaValueText || undefined}
	tabindex="0"
	onpointerdown={divider.pointerdown}
	onkeydown={divider.keydown}
>
	<span class="pie-section-player-card-split-divider__handle"></span>
</div>

<style>
	.pie-section-player-card-split-divider {
		align-self: stretch;
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		/* Wide enough for a 24px pointer target while the visible rule stays
		   hairline; the grid track is sized to match. */
		min-width: 24px;
		cursor: col-resize;
		background: transparent;
		user-select: none;
		touch-action: none;
	}

	.pie-section-player-card-split-divider:focus {
		outline: none;
	}

	.pie-section-player-card-split-divider:focus-visible {
		outline: 3px solid var(--pie-section-player-focus-outline, var(--pie-focus-keyboard-outline, var(--pie-focus-outline, var(--pie-button-focus-outline, var(--pie-focus-checked-border, #1565c0)))));
		outline-offset: -2px;
		border-radius: 999px;
	}

	.pie-section-player-card-split-divider__handle {
		width: 4px;
		height: 48px;
		max-height: 60%;
		border-radius: 2px;
		background: var(--pie-border-light, #e5e7eb);
		transition: background 0.2s ease;
		pointer-events: none;
	}

	.pie-section-player-card-split-divider:hover .pie-section-player-card-split-divider__handle,
	.pie-section-player-card-split-divider:focus-visible .pie-section-player-card-split-divider__handle,
	.pie-section-player-card-split-divider--dragging .pie-section-player-card-split-divider__handle {
		background: var(--pie-section-player-focus-outline, var(--pie-focus-keyboard-outline, var(--pie-focus-outline, var(--pie-button-focus-outline, var(--pie-focus-checked-border, #1565c0)))));
	}

	@media (prefers-reduced-motion: reduce) {
		.pie-section-player-card-split-divider__handle {
			transition: none;
		}
	}
</style>
