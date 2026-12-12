<script lang="ts">
	/**
	 * Resize handle between the split layout's passages and items panes. `value`
	 * is the passages pane's share of the width, and that pane is the one before
	 * the divider.
	 *
	 * The drag, keyboard and Escape behaviour are `useSplitDivider`'s, shared with
	 * the card's media divider and the item player's. The markup and styles are
	 * this layout's.
	 */
	import { useSplitDivider } from "@pie-players/pie-players-shared/components/split-divider";

	let {
		value = 50,
		min = 20,
		max = 80,
		step = 5,
		disabled = false,
		container = null as HTMLElement | null,
		ariaLabel = "Resize panels",
		ariaControls = "",
		ariaValueText = "",
		onResize,
	}: {
		value?: number;
		min?: number;
		max?: number;
		step?: number;
		disabled?: boolean;
		/** The panes' grid, whose width a drag is measured against. */
		container?: HTMLElement | null;
		ariaLabel?: string;
		ariaControls?: string;
		ariaValueText?: string;
		/** The requested split percentage, bounded by `min` and `max`. */
		onResize?: (value: number) => void;
	} = $props();

	const divider = useSplitDivider({
		value: () => value,
		min: () => min,
		max: () => max,
		step: () => step,
		container: () => container,
		pane: "start",
		disabled: () => disabled,
		onresize: (next) => onResize?.(next),
	});
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
	class={`pie-section-player-split-divider ${divider.dragging ? "pie-section-player-split-divider--dragging" : ""}`}
	role="separator"
	aria-orientation="vertical"
	aria-label={ariaLabel}
	aria-controls={ariaControls || undefined}
	aria-valuemin={min}
	aria-valuemax={max}
	aria-valuenow={Math.round(value)}
	aria-valuetext={ariaValueText || undefined}
	aria-disabled={disabled ? "true" : undefined}
	tabindex={disabled ? undefined : 0}
	onpointerdown={divider.pointerdown}
	onkeydown={divider.keydown}
>
	<span class="pie-section-player-split-divider-handle"></span>
</div>

<style>
	.pie-section-player-split-divider {
		border: none;
		padding: 0;
		margin: 0;
		font: inherit;
		align-self: stretch;
		height: 100%;
		min-height: 0;
		position: relative;
		cursor: col-resize;
		background: var(--pie-secondary-background, #f3f4f6);
		display: flex;
		align-items: center;
		justify-content: center;
		user-select: none;
		touch-action: none;
		transition: background 0.2s ease;
	}

	.pie-section-player-split-divider:hover {
		background: var(--pie-border-light, #e5e7eb);
	}

	.pie-section-player-split-divider:focus {
		outline: none;
	}

	.pie-section-player-split-divider:focus-visible {
		outline: 3px solid var(--pie-section-player-focus-outline, var(--pie-focus-keyboard-outline, var(--pie-focus-outline, var(--pie-button-focus-outline, var(--pie-focus-checked-border, #1565c0)))));
		outline-offset: -2px;
		border-radius: 999px;
	}

	.pie-section-player-split-divider-handle {
		position: absolute;
		inset: 0;
		margin: auto;
		width: 6px;
		height: 60px;
		background: var(--pie-blue-grey-600, #9ca3af);
		border-radius: 3px;
		transition: all 0.2s ease;
		pointer-events: none;
	}

	.pie-section-player-split-divider-handle::before {
		content: "";
		position: absolute;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
		width: 2px;
		height: 20px;
		background: var(--pie-background, white);
		border-radius: 1px;
		opacity: 0.8;
	}

	.pie-section-player-split-divider:hover .pie-section-player-split-divider-handle,
	.pie-section-player-split-divider:focus-visible .pie-section-player-split-divider-handle,
	.pie-section-player-split-divider--dragging .pie-section-player-split-divider-handle {
		background: var(--pie-section-player-focus-outline, var(--pie-focus-keyboard-outline, var(--pie-focus-outline, var(--pie-button-focus-outline, var(--pie-focus-checked-border, #1565c0)))));
		height: 80px;
		box-shadow: 0 2px 8px color-mix(in srgb, var(--pie-section-player-focus-outline, var(--pie-focus-keyboard-outline, var(--pie-focus-outline, var(--pie-button-focus-outline, var(--pie-focus-checked-border, #1565c0))))) 30%, transparent);
	}

	.pie-section-player-split-divider--dragging {
		background: var(--pie-primary-light, #dbeafe);
	}
</style>
