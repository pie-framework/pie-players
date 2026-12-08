/**
 * Where an item or passage card lays out its own toolbar: a bar in the card's
 * header row (`top`) or a rail along the card's trailing edge (`right`). The
 * names follow `toolbar-position`, whose `right` is also the trailing side and
 * flips under a right-to-left writing direction.
 */
export type SectionPlayerCardToolbarPosition = "top" | "right";

export const DEFAULT_CARD_TOOLBAR_POSITION: SectionPlayerCardToolbarPosition = "top";

/**
 * Below this card width a `right` rail is shown at the top, as the section
 * shell moves a side toolbar to the top on a narrow viewport. Measured on the
 * card rather than the viewport, so a card in a narrow column of a custom
 * layout gets the bar too. 480px keeps the rail at 320px and at 400% zoom off
 * the content it would otherwise squeeze (WCAG 1.4.10).
 */
export const CARD_TOOLBAR_RAIL_MIN_WIDTH_PX = 480;

/**
 * The width a card moved to the bar must reach before the rail comes back. The
 * switch itself can change the card's width: it changes the card's height, so a
 * pane's classic scrollbar (about 17px) comes or goes, and a container sized to
 * its content counts the rail's own column (about 3rem). The gap is wider than
 * both, so neither can flip the card back and forth.
 */
export const CARD_TOOLBAR_RAIL_RETURN_WIDTH_PX = CARD_TOOLBAR_RAIL_MIN_WIDTH_PX + 64;

/** Anything but `right` is the header bar, so an unknown value keeps today's layout. */
export function normalizeCardToolbarPosition(
	value: unknown,
): SectionPlayerCardToolbarPosition {
	return typeof value === "string" && value.trim().toLowerCase() === "right"
		? "right"
		: DEFAULT_CARD_TOOLBAR_POSITION;
}

/**
 * Whether a card of `width` has room for the rail, given the previous answer:
 * `null` before any measurement, and kept while the card has no width (hidden
 * in a closed tab, say).
 */
export function resolveCardRailFits(
	width: number,
	railFits: boolean | null,
): boolean | null {
	if (width <= 0) return railFits;
	return width >=
		(railFits === false
			? CARD_TOOLBAR_RAIL_RETURN_WIDTH_PX
			: CARD_TOOLBAR_RAIL_MIN_WIDTH_PX);
}

/** The position a card shows: the configured one, except a rail with no room shows at the top. */
export function resolveShownCardToolbarPosition(
	configured: SectionPlayerCardToolbarPosition,
	railFits: boolean | null,
): SectionPlayerCardToolbarPosition {
	return configured === "right" && railFits === false ? "top" : configured;
}

/**
 * Reports the card's inline size: once on the call, so the first paint already
 * shows the position the card fits, then as it changes. Height-only changes are
 * dropped, and each later report waits a frame: relaying it inside the
 * observer's callback re-laid the card out mid-delivery and raised
 * "ResizeObserver loop completed with undelivered notifications".
 */
export function observeCardWidth(
	node: HTMLElement,
	onWidth: (width: number) => void,
): () => void {
	// The layout width, unscaled by transforms like the observer's border box.
	let lastWidth = node.offsetWidth;
	onWidth(lastWidth);
	if (typeof ResizeObserver === "undefined") return () => {};
	let frame = 0;
	const observer = new ResizeObserver((entries) => {
		const entry = entries[entries.length - 1];
		if (!entry) return;
		const size = entry.borderBoxSize?.[0];
		const width = Math.round(size ? size.inlineSize : entry.contentRect.width);
		if (width === lastWidth) return;
		lastWidth = width;
		cancelAnimationFrame(frame);
		frame = requestAnimationFrame(() => onWidth(width));
	});
	observer.observe(node);
	return () => {
		cancelAnimationFrame(frame);
		observer.disconnect();
	};
}
