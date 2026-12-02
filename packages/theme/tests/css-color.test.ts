import { describe, expect, test } from "bun:test";
import { parseStableColor } from "../src/css-color.js";

describe("parseStableColor", () => {
	// Expected values read back from a Chromium canvas.
	test.each([
		["oklch(0.62 0.19 259)", { r: 53, g: 129, b: 246 }],
		["oklab(0.7 0.1 -0.1)", { r: 191, g: 129, b: 218 }],
		["lab(54 80 67)", { r: 253, g: 6, b: 10 }],
		["lch(80% 30% 200grad)", { r: 73, g: 221, b: 197 }],
		["hsl(210, 50%, 40%)", { r: 51, g: 102, b: 153 }],
		["hwb(120 20% 30%)", { r: 51, g: 179, b: 51 }],
		["rgb(10% 50% 90%)", { r: 26, g: 128, b: 230 }],
		["color(display-p3 0.2 0.6 0.3)", { r: 0, g: 156, b: 66 }],
		["color(rec2020 0.3 0.6 0.2)", { r: 0, g: 170, b: 42 }],
		["color(xyz-d50 0.4 0.4 0.3)", { r: 181, g: 167, b: 161 }],
		["rebeccapurple", { r: 102, g: 51, b: 153 }],
		["#abc", { r: 170, g: 187, b: 204 }],
	])("reads %s", (value, expected) => {
		const parsed = parseStableColor(value);
		expect(parsed).not.toBeNull();
		for (const channel of ["r", "g", "b"] as const) {
			expect(
				Math.abs((parsed?.[channel] ?? -9) - expected[channel]),
			).toBeLessThanOrEqual(1);
		}
	});

	test.each([
		"hsl(0 0% 100% / 50%)",
		"rgb(63 81 181 / 100%)",
		"color-mix(in srgb, red, blue)",
		"var(--pie-text)",
		"transparent",
		"rgb(1, 2%, 3)",
	])("rejects %s", (value) => {
		expect(parseStableColor(value)).toBeNull();
	});
});
