import { afterEach, describe, expect, test } from "bun:test";
import { listPieColorSchemes, resolvePieTheme } from "@pie-players/pie-theme";
import { HighlightCoordinator } from "../src/services/HighlightCoordinator";

/**
 * The read-along highlights measured as the browser paints them, under every
 * Base Theme and built-in color scheme: the sentence band over the page, and
 * the word over the band, which every word boundary repaints before the word.
 * The text keeps the page's ink, so each fill has to hold 4.5:1 against it
 * (WCAG 2.2 SC 1.4.3) and 1.25:1 against the page to show at all.
 */

type Rgb = [number, number, number];

class MockHighlight {
	priority = 0;
	add(_range: Range): void {}
	clear(): void {}
	delete(_range: Range): boolean {
		return true;
	}
}

const STUBBED_GLOBALS = [
	"CSS",
	"Highlight",
	"document",
	"getComputedStyle",
	"MutationObserver",
] as const;
const originalDescriptors = new Map(
	STUBBED_GLOBALS.map((name) => [
		name,
		Object.getOwnPropertyDescriptor(globalThis, name),
	]),
);

function stubGlobal(name: (typeof STUBBED_GLOBALS)[number], value: unknown) {
	Object.defineProperty(globalThis, name, {
		value,
		configurable: true,
		writable: true,
	});
}

afterEach(() => {
	for (const [name, descriptor] of originalDescriptors) {
		if (descriptor) Object.defineProperty(globalThis, name, descriptor);
		else delete (globalThis as any)[name];
	}
});

/** A document whose root resolves `tokens`, recording what the coordinator writes. */
function setupThemedDom(tokens: Record<string, string>) {
	const written = new Map<string, { value: string; priority?: string }>();
	const appended = new Map<string, unknown>();
	stubGlobal("CSS", { highlights: new Map() });
	stubGlobal("Highlight", MockHighlight);
	stubGlobal("MutationObserver", undefined);
	stubGlobal("document", {
		createElement: () => ({ id: "", textContent: "", style: { color: "" } }),
		getElementById: (id: string) => appended.get(id) ?? null,
		head: {
			appendChild: (element: { id?: string }) => {
				if (element.id) appended.set(element.id, element);
			},
		},
		querySelectorAll: () => [],
		documentElement: {
			style: {
				getPropertyValue: (name: string) => written.get(name)?.value ?? "",
				setProperty: (name: string, value: string, priority?: string) => {
					written.set(name, { value, priority });
				},
			},
		},
	});
	stubGlobal(
		"getComputedStyle",
		() =>
			({
				getPropertyValue: (name: string) => tokens[name] ?? "",
			}) as CSSStyleDeclaration,
	);
	return written;
}

const NAMED: Record<string, string> = { black: "#000000", white: "#ffffff" };
const REFERENCE = /^var\(\s*(--pie-[a-z0-9-]+)\s*\)$/i;

/** A token's value with `var()` references followed, as the cascade resolves it. */
function resolveToken(
	variables: Readonly<Record<string, string>>,
	token: string,
	seen = new Set<string>(),
): string {
	if (seen.has(token)) throw new Error(`${token} refers to itself`);
	seen.add(token);
	const value = variables[token]?.trim() ?? "";
	const reference = REFERENCE.exec(value);
	if (reference) return resolveToken(variables, reference[1], seen);
	return NAMED[value] ?? value;
}

function parseHex(value: string): Rgb {
	const match = /^#([0-9a-f]{6})$/i.exec(value);
	if (!match) throw new Error(`not a 6-digit hex colour: ${value}`);
	return [0, 2, 4].map((i) => parseInt(match[1].slice(i, i + 2), 16)) as Rgb;
}

function parseRgba(value: string): { color: Rgb; alpha: number } {
	const match = /^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)$/.exec(value);
	if (!match) throw new Error(`not an rgba() colour: ${value}`);
	return {
		color: [Number(match[1]), Number(match[2]), Number(match[3])],
		alpha: Number(match[4]),
	};
}

/** Source-over as the browser paints it: the alpha is stored in 8 bits. */
function paintOver(fill: { color: Rgb; alpha: number }, below: Rgb): Rgb {
	const alpha = Math.round(fill.alpha * 255);
	return [0, 1, 2].map((i) =>
		Math.round((fill.color[i] * alpha + below[i] * (255 - alpha)) / 255),
	) as Rgb;
}

function luminance([r, g, b]: Rgb): number {
	const linear = (channel: number) => {
		const c = channel / 255;
		return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	};
	return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

function exactContrast(a: Rgb, b: Rgb): number {
	const [lighter, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (lighter + 0.05) / (darker + 0.05);
}

/**
 * The contrast of `fill` against `other` with every channel of the fill one
 * step nearer it. Chromium paints the word over the band within a step of the
 * exact composite, either way: under Purple on light green it painted blue 73
 * where the composite is 74, which took the word from 4.500:1 to 4.499:1.
 */
function contrast(fill: Rgb, other: Rgb): number {
	const step = luminance(fill) > luminance(other) ? -1 : 1;
	const nearer = fill.map((channel) =>
		Math.min(255, Math.max(0, channel + step)),
	) as Rgb;
	return exactContrast(nearer, other);
}

const TOKENS = [
	"--pie-background",
	"--pie-text",
	"--pie-missing",
	"--pie-tts-highlight-accent",
] as const;

/** Every Base Theme with no scheme, then every built-in scheme. */
const palettes = [
	...(["light", "dark"] as const).map((baseTheme) => ({
		id: `${baseTheme} Base Theme`,
		variables: resolvePieTheme({ baseTheme }).variables,
	})),
	...listPieColorSchemes()
		.schemes.filter((scheme) => scheme.kind === "built-in")
		.map((scheme) => ({
			id: scheme.id,
			variables: resolvePieTheme({ requestedScheme: scheme.id }).variables,
		})),
];

describe("read-along highlight contrast under every Base Theme and color scheme", () => {
	test("covers both Base Themes and the ten built-in schemes", () => {
		expect(palettes).toHaveLength(12);
	});

	for (const { id, variables } of palettes) {
		test(id, () => {
			const tokens = Object.fromEntries(
				TOKENS.map((token) => [token, resolveToken(variables, token)]),
			);
			const written = setupThemedDom(tokens);
			const coordinator = new HighlightCoordinator();

			const page = parseHex(tokens["--pie-background"]);
			const text = parseHex(tokens["--pie-text"]);
			const sentence = parseRgba(
				written.get("--pie-tts-sentence-highlight")?.value ?? "",
			);
			const word = parseRgba(written.get("--pie-tts-word-highlight")?.value ?? "");
			expect(written.get("--pie-tts-line-highlight")?.value).toBe(
				written.get("--pie-tts-sentence-highlight")?.value,
			);

			const band = paintOver(sentence, page);
			const wordOnBand = paintOver(word, band);
			const wordAlone = paintOver(word, page);
			const measured = {
				bandText: contrast(band, text),
				bandPage: contrast(band, page),
				wordText: contrast(wordOnBand, text),
				wordPage: contrast(wordOnBand, page),
				wordAloneText: contrast(wordAlone, text),
			};
			const failures = [
				measured.bandText < 4.5 && `band ${measured.bandText.toFixed(2)}:1 against the text`,
				measured.bandPage < 1.25 && `band ${measured.bandPage.toFixed(2)}:1 against the page`,
				measured.wordText < 4.5 && `word ${measured.wordText.toFixed(2)}:1 against the text`,
				measured.wordPage < 1.25 && `word ${measured.wordPage.toFixed(2)}:1 against the page`,
				measured.wordAloneText < 4.5 &&
					`word without a band ${measured.wordAloneText.toFixed(2)}:1 against the text`,
			].filter(Boolean);
			expect(failures, id).toEqual([]);
			coordinator.destroy();
		});
	}
});

describe("read-along highlight accent", () => {
	test("comes from its own token, never from the missing-response colour", () => {
		const written = setupThemedDom({
			"--pie-background": "#ffffff",
			"--pie-text": "#000000",
			"--pie-missing": "#d32f2f",
			"--pie-tts-highlight-accent": "#ffa000",
		});
		const coordinator = new HighlightCoordinator();

		for (const name of [
			"--pie-tts-word-highlight",
			"--pie-tts-sentence-highlight",
			"--pie-tts-line-highlight",
		]) {
			expect(written.get(name)?.value, name).toStartWith("rgba(255, 160, 0,");
		}
		coordinator.destroy();
	});

	test("is not taken from any feedback token by a Base Theme or scheme", () => {
		const feedback = [
			"--pie-missing",
			"--pie-correct",
			"--pie-correct-secondary",
			"--pie-correct-tertiary",
			"--pie-incorrect",
			"--pie-incorrect-secondary",
		];
		for (const { id, variables } of palettes) {
			const declared = variables["--pie-tts-highlight-accent"] ?? "";
			expect(declared, id).toMatch(/^#[0-9a-f]{6}$/i);
			for (const token of feedback) {
				expect(declared.toLowerCase(), `${id} ${token}`).not.toBe(
					resolveToken(variables, token).toLowerCase(),
				);
			}
		}
	});

	test("writes the five tokens without priority, so a host's !important keeps its colours", () => {
		const written = setupThemedDom({
			"--pie-background": "#ffffff",
			"--pie-text": "#000000",
			"--pie-tts-highlight-accent": "#ffa000",
		});
		const coordinator = new HighlightCoordinator();

		const names = [...written.keys()].filter((name) =>
			name.startsWith("--pie-tts-"),
		);
		expect(names.sort()).toEqual([
			"--pie-tts-line-highlight",
			"--pie-tts-sentence-highlight",
			"--pie-tts-word-highlight",
			"--pie-tts-word-shadow",
			"--pie-tts-word-underline",
		]);
		for (const name of names) {
			expect(written.get(name)?.priority ?? "", name).toBe("");
		}
		coordinator.destroy();
	});
});

describe("updateTTSHighlightStyle", () => {
	test("keeps the 4.5:1 floor for a colour the caller sets", () => {
		const written = setupThemedDom({
			"--pie-background": "#ffffff",
			"--pie-text": "#000000",
			"--pie-tts-highlight-accent": "#ffa000",
		});
		const coordinator = new HighlightCoordinator();

		// A dark red at the opacity asked for would sit at 2.5:1 under black text.
		coordinator.updateTTSHighlightStyle("#b00020", 0.9);

		const page: Rgb = [255, 255, 255];
		const text: Rgb = [0, 0, 0];
		const band = paintOver(
			parseRgba(written.get("--pie-tts-sentence-highlight")?.value ?? ""),
			page,
		);
		const word = paintOver(
			parseRgba(written.get("--pie-tts-word-highlight")?.value ?? ""),
			band,
		);
		expect(written.get("--pie-tts-word-highlight")?.value).toStartWith(
			"rgba(176, 0, 32,",
		);
		expect(contrast(band, text)).toBeGreaterThanOrEqual(4.5);
		expect(contrast(word, text)).toBeGreaterThanOrEqual(4.5);
		coordinator.destroy();
	});

	test("uses the opacity it is given when the colour holds the floor there", () => {
		const written = setupThemedDom({
			"--pie-background": "#ffffff",
			"--pie-text": "#000000",
			"--pie-tts-highlight-accent": "#ffa000",
		});
		const coordinator = new HighlightCoordinator();

		coordinator.updateTTSHighlightStyle("#ffcc00", 0.3);

		expect(written.get("--pie-tts-word-highlight")?.value).toBe(
			"rgba(255, 204, 0, 0.3)",
		);
		coordinator.destroy();
	});
});
