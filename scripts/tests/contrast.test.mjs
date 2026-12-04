import { describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import {
	contrastRatio as themeContrastRatio,
	relativeLuminance,
} from "../../packages/theme/src/contrast-ratio.ts";
import {
	contrastRatio,
	parseColor,
	resolveColors,
} from "../../test-support/contrast.ts";

const REPO_ROOT = path.resolve(import.meta.dir, "../..");

/** The one file allowed to linearise sRGB channels for WCAG luminance. */
const OWNER = "packages/theme/src/contrast.ts";

describe("parseColor", () => {
	test("reads short and long hex", () => {
		expect(parseColor("#fff")).toEqual({ r: 255, g: 255, b: 255, a: 1 });
		expect(parseColor(" #1268AA ")).toEqual({ r: 18, g: 104, b: 170, a: 1 });
	});

	test("reads rgb() and rgba() in comma and space syntax", () => {
		expect(parseColor("rgb(1, 2, 3)")).toEqual({ r: 1, g: 2, b: 3, a: 1 });
		expect(parseColor("rgba(1, 2, 3, 0.5)")).toEqual({
			r: 1,
			g: 2,
			b: 3,
			a: 0.5,
		});
		expect(parseColor("rgb(1 2 3 / 25%)")).toEqual({
			r: 1,
			g: 2,
			b: 3,
			a: 0.25,
		});
		expect(parseColor("rgb( 1 2 3 / 0.75 )")).toEqual({
			r: 1,
			g: 2,
			b: 3,
			a: 0.75,
		});
		expect(parseColor("rgb(10.5, 20, 30)").r).toBe(10.5);
	});

	test("refuses what it cannot read instead of guessing", () => {
		for (const value of [
			"oklch(0.5 0.1 200)",
			"color(srgb 1 0 0)",
			"red",
			"#abcd",
			"rgb(1, 2)",
			"rgb(10%, 20%, 30%)",
			"",
		]) {
			expect(() => parseColor(value), value).toThrow(
				"Resolve it in the page with resolveColors",
			);
		}
	});
});

describe("contrastRatio", () => {
	test("is the theme's own maths, from strings or channels", () => {
		const pairs = [
			["#000000", "#ffffff"],
			["#1f1f1f", "#ffffff"],
			["#5c5c5c", "#ece3ca"],
			["#0a0a0a", "#0b0b0b"],
			["rgb(18, 104, 170)", "rgb(255 255 255)"],
		];
		for (const [foreground, background] of pairs) {
			expect(contrastRatio(foreground, background)).toBe(
				themeContrastRatio(parseColor(foreground), parseColor(background)),
			);
			expect(contrastRatio(parseColor(foreground), background)).toBe(
				contrastRatio(foreground, background),
			);
		}
		expect(contrastRatio("#000", "#fff")).toBeCloseTo(21, 10);
		expect(contrastRatio("#fff", "#fff")).toBe(1);
		expect(contrastRatio("#1f1f1f", "#fff")).toBeCloseTo(16.48, 2);
	});

	test("keeps WCAG's 0.03928 linearisation threshold", () => {
		// No 8-bit channel falls between WCAG's 0.03928 and sRGB's 0.04045, so the
		// two agree on every hex colour. A channel of 10.1 (0.0396) is past the
		// first and short of the second: only 0.03928 puts it on the curve.
		const grey = (channel) => ({ r: channel, g: channel, b: channel });
		expect(relativeLuminance(grey(10))).toBeCloseTo(10 / 255 / 12.92, 12);
		expect(relativeLuminance(grey(10.1))).toBeCloseTo(
			((10.1 / 255 + 0.055) / 1.055) ** 2.4,
			12,
		);
		expect(relativeLuminance(grey(10.1))).not.toBeCloseTo(
			10.1 / 255 / 12.92,
			12,
		);
	});

	test("does not score a translucent colour on its channels alone", () => {
		for (const [foreground, background] of [
			["rgba(0, 0, 0, 0.5)", "#ffffff"],
			["#000000", "rgba(255, 255, 255, 0)"],
			[{ r: 0, g: 0, b: 0, a: 0.99 }, "#ffffff"],
		]) {
			expect(() => contrastRatio(foreground, background)).toThrow(
				"is translucent",
			);
		}
		expect(contrastRatio("rgba(0, 0, 0, 1)", "rgb(255 255 255 / 100%)")).toBe(
			contrastRatio("#000", "#fff"),
		);
	});
});

describe("resolveColors", () => {
	test("hands back what the page resolved and names a value it could not", async () => {
		const page = (answer) => ({ evaluate: async () => answer });
		expect(
			await resolveColors(page([{ r: 1, g: 2, b: 3, a: 1 }]), ["oklch(0 0 0)"]),
		).toEqual([{ r: 1, g: 2, b: 3, a: 1 }]);
		await expect(
			resolveColors(page([{ r: 1, g: 2, b: 3, a: 1 }, null]), ["red", ""]),
		).rejects.toThrow('Not a CSS colour: ""');
	});
});

describe("WCAG luminance has one implementation", () => {
	test("no code outside the theme linearises sRGB channels itself", () => {
		const listed = spawnSync(
			"git",
			[
				"ls-files",
				"-z",
				"--",
				"*.ts",
				"*.tsx",
				"*.js",
				"*.mjs",
				"*.cjs",
				"*.svelte",
			],
			{ cwd: REPO_ROOT, encoding: "utf8" },
		);
		expect(listed.status, listed.stderr).toBe(0);
		const files = listed.stdout.split("\0").filter(Boolean);
		expect(files).toContain(OWNER);

		// 12.92 is the slope of the sRGB transfer function's linear segment, which
		// every copy of the luminance maths spells out.
		const copies = files.filter(
			(file) =>
				file !== OWNER &&
				file !== "scripts/tests/contrast.test.mjs" &&
				existsSync(path.join(REPO_ROOT, file)) &&
				/\b12\.92\b/.test(readFileSync(path.join(REPO_ROOT, file), "utf8")),
		);
		expect(
			copies,
			"Import contrastRatio from @pie-players/pie-theme/contrast-ratio, or from test-support/contrast.ts in a test",
		).toEqual([]);
	});
});
