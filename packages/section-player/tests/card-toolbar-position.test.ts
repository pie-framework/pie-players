import { afterEach, describe, expect, test } from "bun:test";
import {
	CARD_TOOLBAR_RAIL_MIN_WIDTH_PX,
	CARD_TOOLBAR_RAIL_RETURN_WIDTH_PX,
	normalizeCardToolbarPosition,
	observeCardRailFit,
	resolveCardRailFits,
	resolveShownCardToolbarPosition,
} from "../src/components/shared/card-toolbar-position.js";

describe("normalizeCardToolbarPosition", () => {
	test("reads right, in any case and with whitespace", () => {
		expect(normalizeCardToolbarPosition("right")).toBe("right");
		expect(normalizeCardToolbarPosition(" Right ")).toBe("right");
	});

	test("reads everything else as the header bar", () => {
		for (const value of ["top", "left", "bottom", "none", "", null, undefined, 3]) {
			expect(normalizeCardToolbarPosition(value)).toBe("top");
		}
	});
});

describe("resolveCardRailFits", () => {
	test("fits from the minimum width up, before and while the rail fits", () => {
		for (const previous of [null, true]) {
			expect(resolveCardRailFits(CARD_TOOLBAR_RAIL_MIN_WIDTH_PX, previous)).toBe(true);
			expect(resolveCardRailFits(CARD_TOOLBAR_RAIL_MIN_WIDTH_PX - 1, previous)).toBe(false);
		}
	});

	test("needs the return width once the rail has moved to the top", () => {
		expect(resolveCardRailFits(CARD_TOOLBAR_RAIL_MIN_WIDTH_PX + 17, false)).toBe(false);
		expect(resolveCardRailFits(CARD_TOOLBAR_RAIL_RETURN_WIDTH_PX - 1, false)).toBe(false);
		expect(resolveCardRailFits(CARD_TOOLBAR_RAIL_RETURN_WIDTH_PX, false)).toBe(true);
	});

	test("a scrollbar's width cannot flip it back", () => {
		let fits = resolveCardRailFits(CARD_TOOLBAR_RAIL_MIN_WIDTH_PX + 10, null);
		expect(fits).toBe(true);
		fits = resolveCardRailFits(CARD_TOOLBAR_RAIL_MIN_WIDTH_PX - 7, fits);
		expect(fits).toBe(false);
		fits = resolveCardRailFits(CARD_TOOLBAR_RAIL_MIN_WIDTH_PX + 10, fits);
		expect(fits).toBe(false);
	});

	test("keeps the previous answer while the card has no width", () => {
		expect(resolveCardRailFits(0, null)).toBe(null);
		expect(resolveCardRailFits(0, false)).toBe(false);
		expect(resolveCardRailFits(0, true)).toBe(true);
	});
});

describe("resolveShownCardToolbarPosition", () => {
	test("shows the bar whatever the room", () => {
		for (const fits of [null, true, false]) {
			expect(resolveShownCardToolbarPosition("top", fits)).toBe("top");
		}
	});

	test("shows the rail unless it has no room", () => {
		expect(resolveShownCardToolbarPosition("right", null)).toBe("right");
		expect(resolveShownCardToolbarPosition("right", true)).toBe("right");
		expect(resolveShownCardToolbarPosition("right", false)).toBe("top");
	});
});

describe("resolveCardRailFits with bar growth", () => {
	test("judges a card in the bar by the width it would have in the rail", () => {
		const grown = CARD_TOOLBAR_RAIL_RETURN_WIDTH_PX + 100;
		expect(resolveCardRailFits(grown, false, 0)).toBe(true);
		expect(resolveCardRailFits(grown, false, 101)).toBe(false);
		expect(resolveCardRailFits(grown, false, 100)).toBe(true);
	});

	test("ignores growth outside the bar and a negative growth", () => {
		expect(resolveCardRailFits(CARD_TOOLBAR_RAIL_MIN_WIDTH_PX, true, 500)).toBe(true);
		expect(resolveCardRailFits(CARD_TOOLBAR_RAIL_RETURN_WIDTH_PX, false, -40)).toBe(true);
	});
});

describe("observeCardRailFit", () => {
	const realObserver = globalThis.ResizeObserver;
	const realRaf = globalThis.requestAnimationFrame;
	const realCaf = globalThis.cancelAnimationFrame;
	afterEach(() => {
		globalThis.ResizeObserver = realObserver;
		globalThis.requestAnimationFrame = realRaf;
		globalThis.cancelAnimationFrame = realCaf;
	});

	/**
	 * A card sized to its content: 431px in the rail and 594px in the bar, the
	 * case where the bar's single row of heading and tools is the wider one.
	 */
	function contentSizedCard() {
		let frames: FrameRequestCallback[] = [];
		let notify: (width: number) => void = () => {};
		globalThis.requestAnimationFrame = ((callback: FrameRequestCallback) => {
			frames.push(callback);
			return frames.length;
		}) as typeof requestAnimationFrame;
		globalThis.cancelAnimationFrame = (() => {}) as typeof cancelAnimationFrame;
		globalThis.ResizeObserver = class {
			constructor(callback: ResizeObserverCallback) {
				notify = (width) =>
					callback(
						[{ borderBoxSize: [{ inlineSize: width, blockSize: 0 }] } as unknown as ResizeObserverEntry],
						this as unknown as ResizeObserver,
					);
			}
			observe() {}
			disconnect() {}
			unobserve() {}
		} as unknown as typeof ResizeObserver;
		const card: { offsetWidth: number } = { offsetWidth: 431 };
		const runFrames = () => {
			const due = frames;
			frames = [];
			for (const frame of due) frame(0);
		};
		return { card, runFrames, resize: (width: number) => notify(width) };
	}

	test("a card that grows in the bar stays in the bar", () => {
		const { card, runFrames, resize } = contentSizedCard();
		const reports: Array<boolean | null> = [];
		const stop = observeCardRailFit(card as unknown as HTMLElement, (fits) => {
			reports.push(fits);
			// The layout the reported position produces.
			card.offsetWidth = fits === false ? 594 : 431;
		});
		expect(reports).toEqual([false]);
		runFrames();
		resize(594);
		runFrames();
		resize(594);
		runFrames();
		expect(reports).toEqual([false]);
		stop();
	});

	test("the rail returns once the room given to the card grows past the gap", () => {
		const { card, runFrames, resize } = contentSizedCard();
		const reports: Array<boolean | null> = [];
		const stop = observeCardRailFit(card as unknown as HTMLElement, (fits) => {
			reports.push(fits);
			card.offsetWidth = fits === false ? 594 : 431;
		});
		runFrames();
		resize(594);
		runFrames();
		// 163px of growth is the card's own; 544px of rail width needs 707px.
		resize(706);
		runFrames();
		expect(reports).toEqual([false]);
		resize(707);
		runFrames();
		expect(reports).toEqual([false, true]);
		stop();
	});

	test("a card whose width the layout sets returns at the plain threshold", () => {
		const { card, runFrames, resize } = contentSizedCard();
		card.offsetWidth = 470;
		const reports: Array<boolean | null> = [];
		const stop = observeCardRailFit(card as unknown as HTMLElement, (fits) => reports.push(fits));
		runFrames();
		resize(CARD_TOOLBAR_RAIL_RETURN_WIDTH_PX);
		runFrames();
		expect(reports).toEqual([false, true]);
		stop();
	});
});
