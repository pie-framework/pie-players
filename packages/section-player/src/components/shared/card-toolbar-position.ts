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

/** Anything but `right` is the header bar, so an unknown value keeps today's layout. */
export function normalizeCardToolbarPosition(
	value: unknown,
): SectionPlayerCardToolbarPosition {
	return typeof value === "string" && value.trim().toLowerCase() === "right"
		? "right"
		: DEFAULT_CARD_TOOLBAR_POSITION;
}

/**
 * The position a card shows: the configured one, except that a rail on a card
 * narrower than `CARD_TOOLBAR_RAIL_MIN_WIDTH_PX` shows at the top. A width of
 * `null` (not yet measured) keeps the configured position.
 */
export function resolveShownCardToolbarPosition(
	configured: SectionPlayerCardToolbarPosition,
	cardWidth: number | null,
): SectionPlayerCardToolbarPosition {
	if (configured !== "right") return configured;
	if (cardWidth === null || cardWidth <= 0) return configured;
	return cardWidth < CARD_TOOLBAR_RAIL_MIN_WIDTH_PX ? "top" : "right";
}

/**
 * Reports the card's inline size as it changes. A card's width comes from its
 * container, never from where its toolbar sits, so switching the layout on a
 * report cannot feed back into the next one. The switch does change the card's
 * height, so height-only changes are dropped and each report waits a frame:
 * relaying it inside the observer's callback re-laid the card out mid-delivery
 * and raised "ResizeObserver loop completed with undelivered notifications".
 */
export function observeCardWidth(
	node: HTMLElement,
	onWidth: (width: number) => void,
): () => void {
	if (typeof ResizeObserver === "undefined") return () => {};
	let lastWidth: number | null = null;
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
