import { describe, expect, test } from "bun:test";
import {
	CARD_TOOLBAR_RAIL_MIN_WIDTH_PX,
	normalizeCardToolbarPosition,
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

describe("resolveShownCardToolbarPosition", () => {
	test("shows the bar whatever the width", () => {
		expect(resolveShownCardToolbarPosition("top", 2000)).toBe("top");
		expect(resolveShownCardToolbarPosition("top", 200)).toBe("top");
	});

	test("shows the rail from the minimum width up", () => {
		expect(resolveShownCardToolbarPosition("right", CARD_TOOLBAR_RAIL_MIN_WIDTH_PX)).toBe("right");
		expect(resolveShownCardToolbarPosition("right", 1200)).toBe("right");
	});

	test("moves the rail to the top on a narrower card", () => {
		expect(resolveShownCardToolbarPosition("right", CARD_TOOLBAR_RAIL_MIN_WIDTH_PX - 1)).toBe("top");
		expect(resolveShownCardToolbarPosition("right", 288)).toBe("top");
	});

	test("keeps the configured rail before the card is measured", () => {
		expect(resolveShownCardToolbarPosition("right", null)).toBe("right");
		expect(resolveShownCardToolbarPosition("right", 0)).toBe("right");
	});
});
