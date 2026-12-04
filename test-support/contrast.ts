import type { Page } from "@playwright/test";
import {
	type Srgb,
	contrastRatio as wcagContrastRatio,
} from "../packages/theme/src/contrast-ratio";

/**
 * WCAG contrast for tests, on the maths pie-theme ships (`contrast-ratio`).
 *
 * Imported by relative path rather than as `@pie-players/pie-theme`, as the
 * rest of `test-support` reaches workspace sources: the unit tests that use it
 * live in packages that do not depend on pie-theme.
 *
 * A Playwright spec reads computed colours in the page and resolves them with
 * `resolveColors`, because Chromium computes a theme colour as `oklch()` or
 * `color(srgb ...)`, which only the page's own canvas turns into channels. The
 * ratio is then worked out here, in Node.
 */

export type { Srgb };

/** A colour as `#rgb`, `#rrggbb`, `rgb()` or `rgba()`, or already as channels. */
export type Color = string | Srgb;

const HEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
const RGB = /^rgba?\(\s*([^)]*)\)$/i;

/**
 * The colour `value` names, in 8-bit sRGB. Reads hex and both `rgb()` syntaxes,
 * comma and space separated. Anything else throws: resolve it in the page with
 * `resolveColors`.
 */
export function parseColor(value: string): Srgb {
	const text = value.trim();
	const hex = HEX.exec(text)?.[1];
	if (hex) {
		const full = hex.length === 3 ? hex.replace(/./g, "$&$&") : hex;
		const channel = (index: number) =>
			Number.parseInt(full.slice(index, index + 2), 16);
		return { r: channel(0), g: channel(2), b: channel(4), a: 1 };
	}
	const parts = RGB.exec(text)?.[1]
		.trim()
		.split(/\s*[,/]\s*|\s+/);
	if (parts && (parts.length === 3 || parts.length === 4)) {
		const [r, g, b] = parts.slice(0, 3).map(Number);
		const a = parts[3]?.endsWith("%")
			? Number.parseFloat(parts[3]) / 100
			: Number(parts[3] ?? 1);
		if ([r, g, b, a].every(Number.isFinite)) return { r, g, b, a };
	}
	throw new Error(
		`Not a hex or rgb() colour: ${JSON.stringify(value)}. Resolve it in the page with resolveColors.`,
	);
}

/**
 * The WCAG contrast ratio between two opaque colours.
 *
 * A translucent colour throws instead of being scored on its channels alone:
 * what shows through it decides its contrast, so a ratio that ignored alpha
 * could pass a pair a learner cannot read. Composite it over its backdrop, or
 * measure the backdrop instead.
 */
export function contrastRatio(foreground: Color, background: Color): number {
	return wcagContrastRatio(opaque(foreground), opaque(background));
}

function opaque(color: Color): Srgb {
	const srgb = typeof color === "string" ? parseColor(color) : color;
	if (srgb.a !== 1) {
		const shown = typeof color === "string" ? color : JSON.stringify(color);
		throw new Error(
			`${shown} is translucent, so it has no contrast of its own. Composite it over what shows through it first.`,
		);
	}
	return srgb;
}

/**
 * Each CSS colour in `values` as the page paints it, in 8-bit sRGB with alpha
 * from 0 to 1. The page's canvas resolves any syntax its CSS does, `oklch()`
 * and `color-mix()` included. A value that is not a colour throws.
 */
export async function resolveColors(
	page: Page,
	values: readonly string[],
): Promise<Srgb[]> {
	const resolved = await page.evaluate(
		(colors) => {
			const canvas = document.createElement("canvas");
			canvas.width = 1;
			canvas.height = 1;
			const context = canvas.getContext("2d", { willReadFrequently: true });
			if (!context) throw new Error("The page has no 2D canvas to paint on");
			return colors.map((value) => {
				// `fillStyle` keeps its last value when it cannot parse a new one, so a
				// colour reads back the same whichever sentinel it was assigned over.
				context.fillStyle = "#000000";
				context.fillStyle = value;
				const overBlack = context.fillStyle;
				context.fillStyle = "#ffffff";
				context.fillStyle = value;
				if (context.fillStyle !== overBlack) return null;
				context.clearRect(0, 0, 1, 1);
				context.fillRect(0, 0, 1, 1);
				const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
				return { r, g, b, a: a / 255 };
			});
		},
		[...values],
	);
	return resolved.map((color, index) => {
		if (!color) {
			throw new Error(`Not a CSS colour: ${JSON.stringify(values[index])}`);
		}
		return color;
	});
}
