import { describe, expect, it } from "bun:test";
import {
	clampPassageSplitPercent,
	isPassageSplitStacked,
	PASSAGE_SPLIT_DEFAULT_PERCENT,
	PASSAGE_SPLIT_MAX_PERCENT,
	PASSAGE_SPLIT_MIN_PERCENT,
	PASSAGE_SPLIT_STACK_BREAKPOINT_PX,
	resolvePassageLayout,
} from "../src/components/passage-split-layout.js";

describe("resolvePassageLayout", () => {
	it("opts in only on splitpane", () => {
		expect(resolvePassageLayout("splitpane")).toBe("splitpane");
		for (const value of ["vertical", "", "split", "SPLITPANE", undefined, null, true]) {
			expect(resolvePassageLayout(value)).toBe("vertical");
		}
	});
});

describe("isPassageSplitStacked", () => {
	it("stacks below the breakpoint, and not before the width is measured", () => {
		expect(isPassageSplitStacked(0)).toBe(false);
		expect(isPassageSplitStacked(PASSAGE_SPLIT_STACK_BREAKPOINT_PX - 1)).toBe(true);
		expect(isPassageSplitStacked(PASSAGE_SPLIT_STACK_BREAKPOINT_PX)).toBe(false);
	});
});

describe("clampPassageSplitPercent", () => {
	it("bounds the passage share and falls back on a non-number", () => {
		expect(clampPassageSplitPercent(5)).toBe(PASSAGE_SPLIT_MIN_PERCENT);
		expect(clampPassageSplitPercent(95)).toBe(PASSAGE_SPLIT_MAX_PERCENT);
		expect(clampPassageSplitPercent(Number.NaN)).toBe(PASSAGE_SPLIT_DEFAULT_PERCENT);
	});
});
