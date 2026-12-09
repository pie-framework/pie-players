import { describe, expect, it } from "bun:test";
import {
	type SplitDividerPane,
	splitPercentFromDrag,
	splitPercentFromKey,
} from "../src/components/split-divider/split-divider-math.js";

// The item player's passage, before its divider.
const PASSAGE = { pane: "start", min: 20, max: 80, step: 5 } as const;
// A section card's media region, after its divider.
const MEDIA = { pane: "end", min: 20, max: 55, step: 5 } as const;

describe("splitPercentFromDrag", () => {
	it("is relative to the width the panes share", () => {
		const drag = (deltaX: number, trackWidthPx: number) =>
			splitPercentFromDrag({
				...PASSAGE,
				startPercent: 50,
				deltaX,
				trackWidthPx,
			});
		expect(drag(100, 1000)).toBe(60);
		expect(drag(100, 2000)).toBe(55);
	});

	it("grows the start pane toward the inline end, which is leftward in right-to-left", () => {
		expect(
			splitPercentFromDrag({
				...PASSAGE,
				startPercent: 50,
				deltaX: -100,
				trackWidthPx: 1000,
				rtl: true,
			}),
		).toBe(60);
	});

	it("grows the end pane toward the inline start", () => {
		const drag = (deltaX: number, trackWidthPx: number, rtl?: boolean) =>
			splitPercentFromDrag({
				...MEDIA,
				startPercent: 34,
				deltaX,
				trackWidthPx,
				rtl,
			});
		expect(drag(-100, 1000)).toBe(44);
		expect(drag(-50, 500)).toBe(44);
		expect(drag(100, 1000)).toBe(24);
		expect(drag(100, 1000, true)).toBe(44);
	});

	it("clamps past the bounds and keeps the start value when the width is unknown", () => {
		expect(
			splitPercentFromDrag({
				...MEDIA,
				startPercent: 34,
				deltaX: -900,
				trackWidthPx: 1000,
			}),
		).toBe(MEDIA.max);
		expect(
			splitPercentFromDrag({
				...MEDIA,
				startPercent: 34,
				deltaX: -100,
				trackWidthPx: 0,
			}),
		).toBe(34);
		expect(
			splitPercentFromDrag({
				...PASSAGE,
				startPercent: 40,
				deltaX: 300,
				trackWidthPx: Number.NaN,
			}),
		).toBe(40);
	});
});

describe("splitPercentFromKey", () => {
	const key = (
		target: typeof PASSAGE | typeof MEDIA,
		name: string,
		percent: number,
		rtl?: boolean,
	) => splitPercentFromKey({ ...target, key: name, percent, rtl });

	it("moves the divider the way the arrow points", () => {
		expect(key(PASSAGE, "ArrowRight", 50)).toBe(55);
		expect(key(PASSAGE, "ArrowLeft", 50)).toBe(45);
		expect(key(PASSAGE, "ArrowLeft", 50, true)).toBe(55);
		// The media region is after the divider: left grows it.
		expect(key(MEDIA, "ArrowLeft", 34)).toBe(39);
		expect(key(MEDIA, "ArrowRight", 34)).toBe(29);
		expect(key(MEDIA, "ArrowLeft", 34, true)).toBe(29);
	});

	it("moves the divider to the inline start and end on Home and End", () => {
		expect(key(PASSAGE, "Home", 50)).toBe(PASSAGE.min);
		expect(key(PASSAGE, "End", 50)).toBe(PASSAGE.max);
		expect(key(MEDIA, "Home", 34)).toBe(MEDIA.max);
		expect(key(MEDIA, "End", 34)).toBe(MEDIA.min);
	});

	it("stays inside the bounds and ignores other keys", () => {
		expect(key(PASSAGE, "ArrowRight", 78)).toBe(PASSAGE.max);
		expect(key(MEDIA, "ArrowRight", 22)).toBe(MEDIA.min);
		for (const name of ["Enter", "Escape", "ArrowUp", " "]) {
			expect(key(PASSAGE, name, 50)).toBeUndefined();
		}
	});

	it("agrees with a drag on which way the divider moves", () => {
		for (const pane of ["start", "end"] as SplitDividerPane[]) {
			for (const rtl of [false, true]) {
				const bounds = { pane, min: 0, max: 100, step: 5, rtl };
				const rightward = splitPercentFromDrag({
					...bounds,
					startPercent: 50,
					deltaX: 50,
					trackWidthPx: 1000,
				});
				const right = splitPercentFromKey({
					...bounds,
					key: "ArrowRight",
					percent: 50,
				});
				expect(Math.sign(right! - 50)).toBe(Math.sign(rightward - 50));
			}
		}
	});
});
