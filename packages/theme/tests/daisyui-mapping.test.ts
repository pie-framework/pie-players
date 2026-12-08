import { describe, expect, test } from "bun:test";

import type { ColorMeasure } from "../src/contrast.js";
import {
	DAISYUI_PIE_TOKEN_MAP,
	DAISY_SLOT_CSS_VARIABLES,
	type DaisySlot,
	resolveDaisyPieVariables,
} from "../src/daisyui-mapping.js";
import { getBaseThemeVariables } from "../src/theme-definitions.js";

/** DaisyUI's `light` theme, in the shape the mapping reads it. */
const LIGHT: Partial<Record<DaisySlot, string>> = {
	base100: "#ffffff",
	base200: "#f2f2f2",
	base300: "#e5e5e5",
	baseContent: "#1f1f1f",
	primary: "#422ad5",
	secondary: "#f43098",
	accent: "#00d3bb",
	neutral: "#1f1f1f",
	neutralContent: "#ffffff",
	success: "#4ade80",
	error: "#ff6467",
	warning: "#fcb700",
};

/** DaisyUI's `valentine` surfaces, whose deepest base tint exposed the gap. */
const VALENTINE: Partial<Record<DaisySlot, string>> = {
	...LIGHT,
	base100: "#fcf2f8",
	base200: "#f9e4f0",
	base300: "#f9cbe5",
	baseContent: "#c5005a",
};

/** DaisyUI's `dracula`: a dark palette a host puts over the light Base Theme. */
const DRACULA: Partial<Record<DaisySlot, string>> = {
	...LIGHT,
	base100: "#282a36",
	base200: "#232530",
	base300: "#1e2029",
	baseContent: "#f8f8f2",
};

/** DaisyUI's `dark`, whose page the dark Base Theme's pair was measured on. */
const DAISY_DARK: Partial<Record<DaisySlot, string>> = {
	...LIGHT,
	base100: "#1d232a",
	baseContent: "#ecf9ff",
};

/** DaisyUI's `aqua`: the dark page furthest from black. */
const AQUA: Partial<Record<DaisySlot, string>> = {
	...LIGHT,
	base100: "#1a368b",
	baseContent: "#b8e6fe",
};

/** Tokens both Base Themes set, which the map takes by the page's polarity. */
const BASE_PAIRS = [
	["--pie-annotation-underline", 3],
	["--pie-tool-annotation-toolbar-border", 3],
	["--pie-disabled-text", 4.5],
] as const;

const HIGHLIGHT_FILLS = [
	"--pie-annotation-yellow-highlight",
	"--pie-annotation-green-highlight",
	"--pie-annotation-blue-highlight",
	"--pie-annotation-pink-highlight",
	"--pie-annotation-orange-highlight",
] as const;

const HEX = /^#([0-9a-f]{6})$/i;
const MIX = /^color-mix\(in srgb, (.+) (\d+)%, (.+)\)$/;

const measure: ColorMeasure = (value) => {
	const raw = value.trim();
	const hex = HEX.exec(raw);
	if (hex) {
		const n = Number.parseInt(hex[1], 16);
		return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a: 1 };
	}
	const mix = MIX.exec(raw);
	if (mix) {
		const left = measure(mix[1]);
		const right = measure(mix[3]);
		if (!left || !right) {
			return null;
		}
		const weight = Number.parseInt(mix[2], 10) / 100;
		const blend = (a: number, b: number) =>
			Math.round(a * weight + b * (1 - weight));
		return {
			r: blend(left.r, right.r),
			g: blend(left.g, right.g),
			b: blend(left.b, right.b),
			a: 1,
		};
	}
	return null;
};

const resolve = (
	tokens: Partial<Record<DaisySlot, string>>,
	withMeasure = true,
) =>
	resolveDaisyPieVariables({
		read: (slot) => tokens[slot],
		measure: withMeasure ? measure : null,
	});

function ratio(value: string, background: string): number {
	const fg = measure(value);
	const bg = measure(background);
	if (!fg || !bg) {
		throw new Error(`unmeasurable: ${value}`);
	}
	const lum = (c: { r: number; g: number; b: number }) => {
		const f = (v: number) => {
			const x = v / 255;
			return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
		};
		return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
	};
	const a = lum(fg);
	const b = lum(bg);
	return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

describe("DAISYUI_PIE_TOKEN_MAP", () => {
	test("names only slots it can read", () => {
		for (const entry of DAISYUI_PIE_TOKEN_MAP) {
			expect(DAISY_SLOT_CSS_VARIABLES[entry.from]).toBeDefined();
			if (entry.kind === "mix") {
				expect(DAISY_SLOT_CSS_VARIABLES[entry.towards]).toBeDefined();
			}
		}
	});

	test("declares each token once", () => {
		const tokens = DAISYUI_PIE_TOKEN_MAP.map((entry) => entry.token);
		expect(new Set(tokens).size).toBe(tokens.length);
	});
});

describe("resolveDaisyPieVariables", () => {
	test("takes the page colour for --pie-white and the ink for --pie-black", () => {
		// As every theme and scheme sets them. neutral-content is light on a light page,
		// so shadows mixed from --pie-black rendered light.
		const vars = resolve(LIGHT);
		expect(vars["--pie-white"]).toBe(vars["--pie-background"]);
		expect(vars["--pie-black"]).toBe(vars["--pie-text"]);
		expect(vars["--pie-black"]).not.toBe(vars["--pie-white"]);
	});

	test("keeps every feedback state on a slot of its own", () => {
		const vars = resolve(LIGHT);
		expect(vars["--pie-missing"]).not.toBe(vars["--pie-incorrect"]);
		expect(vars["--pie-incorrect"]).not.toBe(vars["--pie-correct"]);
	});

	test("brings feedback foregrounds up to the text minimum", () => {
		const vars = resolve(LIGHT);
		for (const token of ["--pie-correct", "--pie-incorrect", "--pie-missing"]) {
			expect(ratio(vars[token], "#ffffff")).toBeGreaterThanOrEqual(4.5);
		}
	});

	test("brings control boundaries up to the non-text minimum", () => {
		const vars = resolve(LIGHT);
		for (const token of [
			"--pie-border",
			"--pie-button-border",
			"--pie-button-hover-border",
		]) {
			expect(ratio(vars[token], "#ffffff")).toBeGreaterThanOrEqual(3);
		}
	});

	test("brings the focus indicator up to the non-text minimum", () => {
		// DaisyUI's dark themes pick a primary that is legible behind
		// `--color-primary-content`, not against the page: `business` resolves the
		// pair to 1.90:1, and a keyboard user has nothing else to go on.
		const dark = {
			...LIGHT,
			base100: "#1c1c1c",
			baseContent: "#d4d4d4",
			primary: "#2f4f7f",
		};
		expect(
			ratio(resolve(dark)["--pie-button-focus-outline"], "#1c1c1c"),
		).toBeGreaterThanOrEqual(3);
	});

	test("keeps active button text legible on DaisyUI's deeper surface", () => {
		const vars = resolve(VALENTINE);
		expect(
			ratio(vars["--pie-button-color"], vars["--pie-button-active-bg"]),
		).toBeGreaterThanOrEqual(4.5);
	});

	test("keeps text and controls legible on the raised surface", () => {
		const vars = resolve(VALENTINE);
		for (const token of ["--pie-text", "--pie-button-color"]) {
			expect(
				ratio(vars[token], vars["--pie-surface"]),
				token,
			).toBeGreaterThanOrEqual(4.5);
		}
	});

	test("keeps the page's ink legible on the choice fills, in light and dark palettes", () => {
		for (const palette of [VALENTINE, DRACULA]) {
			const vars = resolve(palette);
			for (const state of ["hover", "selected"]) {
				const text = vars[`--pie-choice-${state}-color`];
				expect(text, state).toBe(vars["--pie-text"]);
				expect(
					ratio(text, vars[`--pie-choice-${state}-bg`]),
					state,
				).toBeGreaterThanOrEqual(4.5);
			}
		}
	});

	test("keeps a page-legible focus ring visible on the raised surface too", () => {
		const vars = resolve({ ...LIGHT, primary: "#909090" });
		for (const background of ["--pie-background", "--pie-surface"]) {
			expect(
				ratio(vars["--pie-button-focus-outline"], vars[background]),
				background,
			).toBeGreaterThanOrEqual(3);
		}
	});

	test("leaves the dual-purpose accent alone", () => {
		// `--pie-primary` is a foreground in some components and a button fill in
		// others, so there is no single value that is right for both. Correcting it
		// would break the fills.
		expect(resolve(LIGHT)["--pie-primary"]).toBe("#422ad5");
	});

	test("separates the select-text hover fill from the page", () => {
		// `base-200` verbatim is 1.12:1 against the page under `light`.
		const vars = resolve(LIGHT);
		expect(
			ratio(vars["--pie-blue-grey-300"], vars["--pie-background"]),
		).toBeGreaterThanOrEqual(3);
		expect(
			ratio(vars["--pie-text"], vars["--pie-blue-grey-300"]),
		).toBeGreaterThanOrEqual(4.5);
	});

	test("keeps hover text legible where the page leaves no room for 3:1", () => {
		const vars = resolve(VALENTINE);
		expect(
			ratio(vars["--pie-text"], vars["--pie-blue-grey-300"]),
		).toBeGreaterThanOrEqual(4.5);
	});

	test("leaves the hover fill alone without a measurer", () => {
		expect(resolve(LIGHT, false)["--pie-blue-grey-300"]).toBe("#f2f2f2");
	});

	test("takes the annotation highlight fills from the page's polarity", () => {
		// Under `dracula`'s ink the light set measured 1.04:1 (yellow) to 1.33:1.
		const dark = resolve(DRACULA);
		const light = resolve(LIGHT);
		for (const token of HIGHLIGHT_FILLS) {
			expect(dark[token], token).toBe(getBaseThemeVariables("dark")[token]);
			expect(light[token], token).toBe(getBaseThemeVariables("light")[token]);
			expect(
				ratio(dark["--pie-text"], dark[token]),
				token,
			).toBeGreaterThanOrEqual(4.5);
		}
	});

	test("takes the choice outlines from the page's polarity", () => {
		// The DaisyUI tints sit 1.03:1 (`night`) off a dark page, so the outline marks the state.
		const dark = resolve(DRACULA);
		const light = resolve(LIGHT);
		for (const token of ["--pie-choice-hover-outline", "--pie-choice-selected-outline"]) {
			expect(dark[token], token).toBe("var(--pie-text)");
			expect(light[token], token).toBeUndefined();
		}
	});

	test("holds the base-pair tokens to their minimum on a dark page", () => {
		// Each one kept the light Base Theme's white-page value under a dark
		// DaisyUI theme: on `dracula` the underline measured 1.63:1.
		for (const [page, slots] of [
			["dracula", DRACULA],
			["dark", DAISY_DARK],
			["aqua", AQUA],
		] as const) {
			const vars = resolve(slots);
			for (const [token, minimum] of BASE_PAIRS) {
				expect(
					ratio(vars[token], slots.base100 as string),
					`${token} on ${page}`,
				).toBeGreaterThanOrEqual(minimum);
			}
		}
	});

	test("keeps the dark Base Theme's value where it already clears", () => {
		const vars = resolve(DAISY_DARK);
		expect(vars["--pie-annotation-underline"]).toBe("#9c89ec");
		expect(vars["--pie-tool-annotation-toolbar-border"]).toBe("#949494");
	});

	test("keeps the light Base Theme's values on a light page", () => {
		const vars = resolve(LIGHT);
		for (const [token] of BASE_PAIRS) {
			expect(vars[token], token).toBe(getBaseThemeVariables("light")[token]);
		}
	});

	test("leaves the base-pair tokens to the resolver without a measurer", () => {
		const vars = resolve(DRACULA, false);
		for (const [token] of BASE_PAIRS) {
			expect(vars[token], token).toBeUndefined();
		}
	});

	test("leaves the highlight fills to the resolver without a measurer", () => {
		const vars = resolve(DRACULA, false);
		for (const token of HIGHLIGHT_FILLS) {
			expect(vars[token], token).toBeUndefined();
		}
	});

	test("leaves the divider token alone", () => {
		// Card edges and pane dividers, which 1.4.11 exempts. Correcting it would
		// put a hard outline around every item card.
		expect(resolve(LIGHT)["--pie-border-light"]).toBe("#f2f2f2");
	});

	test("passes a slot that already clears its minimum through untouched", () => {
		const vars = resolve({ ...LIGHT, success: "#146c2e" });
		expect(vars["--pie-correct"]).toBe("#146c2e");
	});

	test("omits a token whose slot the caller did not supply", () => {
		const vars = resolve({ base100: "#ffffff", baseContent: "#1f1f1f" });
		expect(vars["--pie-primary"]).toBeUndefined();
		expect(vars["--pie-background"]).toBe("#ffffff");
	});

	test("omits a mix whose second slot is missing", () => {
		const vars = resolve({ primary: "#422ad5", baseContent: "#1f1f1f" });
		expect(vars["--pie-primary"]).toBe("#422ad5");
		expect(vars["--pie-primary-light"]).toBeUndefined();
	});

	test("still corrects without a measurer, at the fixed weights", () => {
		const vars = resolve(LIGHT, false);
		expect(vars["--pie-correct"]).toBe(
			"color-mix(in srgb, #4ade80 30%, #1f1f1f)",
		);
		expect(vars["--pie-border"]).toBe(
			"color-mix(in srgb, #e5e5e5 35%, #1f1f1f)",
		);
	});
});
