import { describe, expect, test } from "bun:test";
import {
	CARD_TOOLBAR_RAIL_MIN_WIDTH_PX,
	CARD_TOOLBAR_RAIL_RETURN_WIDTH_PX,
	normalizeCardToolbarPosition,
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

	test("does not flip on a scrollbar's width either way", () => {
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
