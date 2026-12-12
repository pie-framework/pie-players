/**
 * The item player's passage layout: whether a passage stacks above the item or
 * sits beside it, and how a side-by-side split is sized.
 *
 * The values name the section player's layouts, `vertical` and `splitpane`, so
 * one vocabulary covers both players. The split stacks below a container width
 * rather than a viewport width, because an item player is embedded in whatever
 * column a host gives it.
 */

export type PassageLayout = "vertical" | "splitpane";

/** Default and bounds for the passage's share of the player width. */
export const PASSAGE_SPLIT_DEFAULT_PERCENT = 50;
export const PASSAGE_SPLIT_MIN_PERCENT = 20;
export const PASSAGE_SPLIT_MAX_PERCENT = 80;
export const PASSAGE_SPLIT_KEYBOARD_STEP = 5;
/**
 * Below this player width the split stacks: two columns of about 360px each is
 * the narrowest that keeps a passage and a question both readable.
 */
export const PASSAGE_SPLIT_STACK_BREAKPOINT_PX = 768;

/** `vertical` for anything other than `splitpane`, so an unknown value keeps today's layout. */
export function resolvePassageLayout(value: unknown): PassageLayout {
	return value === "splitpane" ? "splitpane" : "vertical";
}

/**
 * Whether a split layout stacks at this measured width. An unmeasured width (0)
 * does not stack, so a wide player renders split from its first frame.
 */
export function isPassageSplitStacked(widthPx: number): boolean {
	return widthPx > 0 && widthPx < PASSAGE_SPLIT_STACK_BREAKPOINT_PX;
}

export function clampPassageSplitPercent(value: number): number {
	if (!Number.isFinite(value)) return PASSAGE_SPLIT_DEFAULT_PERCENT;
	return Math.max(
		PASSAGE_SPLIT_MIN_PERCENT,
		Math.min(PASSAGE_SPLIT_MAX_PERCENT, value),
	);
}
