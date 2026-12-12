<!--
  Resize handle between the item player's passage and its item. `value` is the
  passage's share of the player width, and the passage is the pane before the
  divider.

  The drag, keyboard and Escape behaviour are `useSplitDivider`'s, shared with
  the section player's dividers. The markup and styles are this player's, with
  a 24px pointer target around the visible handle.
-->
<script lang="ts">
	import {
		PASSAGE_SPLIT_KEYBOARD_STEP,
		PASSAGE_SPLIT_MAX_PERCENT,
		PASSAGE_SPLIT_MIN_PERCENT,
	} from "./passage-split-layout.js";
	import { useSplitDivider } from "./split-divider/index.js";

	let {
		value,
		container,
		ariaLabel,
		ariaControls,
		ariaValueText,
		onresize,
	}: {
		value: number;
		/** The element whose width a drag is measured against. */
		container: HTMLElement | null;
		ariaLabel: string;
		ariaControls: string;
		ariaValueText: string;
		onresize: (value: number) => void;
	} = $props();

	const divider = useSplitDivider({
		value: () => value,
		min: () => PASSAGE_SPLIT_MIN_PERCENT,
		max: () => PASSAGE_SPLIT_MAX_PERCENT,
		step: () => PASSAGE_SPLIT_KEYBOARD_STEP,
		container: () => container,
		pane: "start",
		onresize: (next) => onresize(next),
	});
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<div
	class={`pie-item-player-split-divider ${divider.dragging ? "pie-item-player-split-divider--dragging" : ""}`}
	role="separator"
	aria-orientation="vertical"
	aria-label={ariaLabel}
	aria-controls={ariaControls}
	aria-valuemin={PASSAGE_SPLIT_MIN_PERCENT}
	aria-valuemax={PASSAGE_SPLIT_MAX_PERCENT}
	aria-valuenow={Math.round(value)}
	aria-valuetext={ariaValueText}
	tabindex="0"
	onpointerdown={divider.pointerdown}
	onkeydown={divider.keydown}
>
	<span class="pie-item-player-split-divider-handle"></span>
</div>

<style>
	.pie-item-player-split-divider {
		align-self: stretch;
		position: relative;
		display: flex;
		align-items: flex-start;
		justify-content: center;
		/* A 24px pointer target around a 4px visible handle. */
		min-width: 24px;
		cursor: col-resize;
		background: transparent;
		user-select: none;
		touch-action: none;
	}

	/* The visible rule runs the full height, so the split reads as two panes. */
	.pie-item-player-split-divider::before {
		content: "";
		position: absolute;
		inset-block: 0;
		inset-inline-start: 50%;
		width: 1px;
		transform: translateX(-50%);
		background: var(--pie-border-light, #e5e7eb);
	}

	.pie-item-player-split-divider:focus {
		outline: none;
	}

	.pie-item-player-split-divider:focus-visible {
		outline: 3px solid var(--pie-focus-keyboard-outline, var(--pie-focus-outline, var(--pie-button-focus-outline, var(--pie-focus-checked-border, #1565c0))));
		outline-offset: -2px;
		border-radius: 999px;
	}

	/* Sticky, so the grip stays in reach beside a passage taller than the
	   viewport. */
	.pie-item-player-split-divider-handle {
		position: sticky;
		top: 1rem;
		margin-block-start: 1rem;
		width: 4px;
		height: 48px;
		border-radius: 2px;
		background: var(--pie-border-gray, #6b7280);
		transition: background 0.2s ease;
		pointer-events: none;
	}

	.pie-item-player-split-divider:hover .pie-item-player-split-divider-handle,
	.pie-item-player-split-divider:focus-visible .pie-item-player-split-divider-handle,
	.pie-item-player-split-divider--dragging .pie-item-player-split-divider-handle {
		background: var(--pie-focus-keyboard-outline, var(--pie-focus-outline, var(--pie-button-focus-outline, var(--pie-focus-checked-border, #1565c0))));
	}

	@media (prefers-reduced-motion: reduce) {
		.pie-item-player-split-divider-handle {
			transition: none;
		}
	}
</style>
