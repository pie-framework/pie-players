/**
 * The arithmetic of a split divider: the `role="separator"` handle between two
 * panes whose value is one pane's share of the width, in percent.
 *
 * Plain functions, so they are tested without a DOM. `useSplitDivider` applies
 * them to pointer and keyboard input.
 */

/**
 * The pane a divider's value is the share of: the one before the divider in
 * inline order (`start`), or the one after it (`end`).
 */
export type SplitDividerPane = "start" | "end";

function clampSplitPercent(value: number, min: number, max: number): number {
	return Math.max(min, Math.min(max, value));
}

/**
 * The value after a pointer drag of `deltaX` CSS pixels.
 *
 * `trackWidthPx` is the width the two panes share, so the divider stays under
 * the pointer at any width. Moving toward the inline end grows the start pane,
 * and in a right-to-left container the inline end is on the left.
 */
export function splitPercentFromDrag(args: {
	startPercent: number;
	deltaX: number;
	trackWidthPx: number;
	pane: SplitDividerPane;
	min: number;
	max: number;
	rtl?: boolean;
}): number {
	const { startPercent, deltaX, trackWidthPx, pane, min, max, rtl } = args;
	if (!Number.isFinite(trackWidthPx) || trackWidthPx <= 0) {
		return clampSplitPercent(startPercent, min, max);
	}
	const towardInlineEnd = ((rtl ? -deltaX : deltaX) / trackWidthPx) * 100;
	return clampSplitPercent(
		startPercent + (pane === "start" ? towardInlineEnd : -towardInlineEnd),
		min,
		max,
	);
}

/**
 * The value after a key press, or `undefined` for a key the divider leaves
 * alone.
 *
 * The arrow keys move the divider the way they point, by `step`. Home and End
 * move it to the inline start and end: for a start pane that is its narrowest
 * and widest, and for an end pane the reverse.
 */
export function splitPercentFromKey(args: {
	key: string;
	percent: number;
	pane: SplitDividerPane;
	min: number;
	max: number;
	step: number;
	rtl?: boolean;
}): number | undefined {
	const { key, percent, pane, min, max, step, rtl } = args;
	if (key === "Home") return pane === "start" ? min : max;
	if (key === "End") return pane === "start" ? max : min;
	if (key !== "ArrowLeft" && key !== "ArrowRight") return undefined;
	const towardInlineEnd = (key === "ArrowRight") !== Boolean(rtl);
	const grows = towardInlineEnd === (pane === "start");
	return clampSplitPercent(percent + (grows ? step : -step), min, max);
}
