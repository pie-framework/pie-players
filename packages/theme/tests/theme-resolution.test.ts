import { afterEach, describe, expect, spyOn, test } from "bun:test";

import {
	listPieColorSchemes,
	observePieColorSchemes,
	registerPieColorSchemes,
	resolvePieTheme,
} from "../src/color-schemes.js";
import { getBaseThemeVariables } from "../src/theme-definitions.js";

const activeReceipts: Array<{ unregister(): void }> = [];

function register(entries: Parameters<typeof registerPieColorSchemes>[0]) {
	const receipt = registerPieColorSchemes(entries);
	activeReceipts.push(receipt);
	return receipt;
}

afterEach(() => {
	for (const receipt of activeReceipts.splice(0)) receipt.unregister();
});

describe("resolvePieTheme", () => {
	test("applies base, provider, complete built-in, then explicit variables", () => {
		const resolved = resolvePieTheme({
			baseTheme: "dark",
			providerVariables: {
				"--pie-primary": "provider-primary",
				"--pie-tool-trigger-active-color": "provider-hook",
			},
			requestedScheme: "black-on-white",
			variables: {
				"--pie-primary": "explicit-primary",
				"--host-token": "allowed-as-an-explicit-override",
			},
		});

		expect(resolved.status).toBe("built-in");
		expect(resolved.resolvedScheme?.id).toBe("black-on-white");
		expect(resolved.variables["--pie-background"]).toBe("#ffffff");
		expect(resolved.variables["--pie-primary"]).toBe("explicit-primary");
		expect(resolved.variables["--pie-tool-trigger-active-color"]).toBe(
			"provider-hook",
		);
		expect(resolved.variables["--host-token"]).toBe(
			"allowed-as-an-explicit-override",
		);
	});

	test("custom schemes are partial overlays and use the fully resolved palette", () => {
		register([
			{
				id: "district-contrast",
				name: "District Contrast",
				variables: {
					"--pie-primary": "#123456",
					"--pie-correct": "#008300",
					"--pie-correct-tertiary": "#008300",
					"--pie-button-hover-border": "#898f9a",
				},
			},
		]);
		const resolved = resolvePieTheme({
			providerVariables: { "--pie-background": "#f6f7f8" },
			requestedScheme: "district-contrast",
		});

		expect(resolved.status).toBe("custom");
		expect(resolved.variables["--pie-primary"]).toBe("#123456");
		expect(resolved.variables["--pie-background"]).toBe("#f6f7f8");
		expect(resolved.diagnostics).toEqual([]);
	});

	test("fills a light custom scheme from the light Base Theme under either", () => {
		// Filled from the dark Base Theme, this scheme's white page took dark
		// buttons, white borders and a yellow primary, though its receipt was clean.
		const receipt = register([
			{
				id: "district-blue-on-white",
				variables: {
					"--pie-text": "#0028a1",
					"--pie-background": "#ffffff",
					"--pie-blue-grey-300": "#75a2ff",
				},
			},
		]);
		const light = resolvePieTheme({ requestedScheme: "district-blue-on-white" });
		const dark = resolvePieTheme({
			baseTheme: "dark",
			requestedScheme: "district-blue-on-white",
		});

		expect(receipt.diagnostics).toEqual([]);
		expect(dark.variables).toEqual(light.variables);
		expect(dark.diagnostics).toEqual([]);
		expect(dark.colorScheme).toBe("light");
		expect(dark.variables["--pie-annotation-underline-dark"]).toBe(
			getBaseThemeVariables("light")["--pie-annotation-underline"],
		);
	});

	test.each([
		"oklch(100% 0 0)",
		"hsl(0 0% 100%)",
		"rgb(255 255 255)",
		"ivory",
		"lab(100 0 0)",
		"color(display-p3 1 1 1)",
		"white",
		"WHITE",
		"rgba(255, 255, 255)",
		"rgba(255, 255, 255, 1)",
		"rgb(255, 255, 255, 1)",
		"rgb(255 255 255 / 100%)",
		"hsla(0deg, 0%, 100%, 1)",
		"#ffffffff",
		"#ffff",
	])(
		"fills a light custom scheme written as %s from the light Base Theme",
		(background) => {
			const id = `district-page-${background.replace(/\W+/g, "-")}`;
			const receipt = register([
				{
					id,
					variables: {
						"--pie-text": "#0028a1",
						"--pie-background": background,
						"--pie-blue-grey-300": "#75a2ff",
					},
				},
			]);
			const light = resolvePieTheme({ requestedScheme: id });
			const dark = resolvePieTheme({ baseTheme: "dark", requestedScheme: id });

			expect(receipt.diagnostics).toEqual([]);
			expect(dark.variables).toEqual(light.variables);
			expect(dark.colorScheme).toBe("light");
		},
	);

	// Each authored form must measure exactly like its hex equivalent: the same
	// receipt, the same polarity, and the same fill under either Base Theme.
	test.each([
		["rgba(241, 241, 241)", "#f1f1f1", "#0028a1", "#0028a1", "light"],
		["rgba(241,241,241,1)", "#f1f1f1", "#0028a1", "#0028a1", "light"],
		["whitesmoke", "#f5f5f5", "#0028a1", "#0028a1", "light"],
		["yellow", "#ffff00", "#0028a1", "#0028a1", "light"],
		["wheat", "#f5deb3", "tomato", "#ff6347", "light"],
		["rgba(20, 20, 20)", "#141414", "#ffffff", "#ffffff", "dark"],
		["rgb(17, 17, 17, 1)", "#111111", "rgba(255, 255, 255)", "#ffffff", "dark"],
		["#000000", "#000000", "yellow", "#ffff00", "dark"],
		["#000000", "#000000", "white", "#ffffff", "dark"],
		["navy", "#000080", "rgba(255, 255, 255, 1)", "#ffffff", "dark"],
	] as const)(
		"measures a page of %s like %s (text %s)",
		(background, backgroundHex, text, textHex, polarity) => {
			const id = `authored-${background}-${text}`.replace(/\W+/g, "-");
			const authored = register([
				{
					id,
					variables: { "--pie-background": background, "--pie-text": text },
				},
			]);
			const hex = register([
				{
					id: `${id}-hex`,
					variables: {
						"--pie-background": backgroundHex,
						"--pie-text": textHex,
					},
				},
			]);
			const summary = (diagnostics: readonly { code: string }[]) =>
				diagnostics.map(({ code, ...rest }) => ({
					code,
					message: (rest as { message?: string }).message,
					token: (rest as { token?: string }).token,
				}));

			expect(summary(authored.diagnostics)).toEqual(summary(hex.diagnostics));
			expect(authored.diagnostics.map((item) => item.code)).not.toContain(
				"contrast-unmeasurable",
			);
			for (const baseTheme of ["light", "dark"] as const) {
				const a = resolvePieTheme({ baseTheme, requestedScheme: id });
				const b = resolvePieTheme({ baseTheme, requestedScheme: `${id}-hex` });
				expect(a.colorScheme).toBe(polarity);
				expect(b.colorScheme).toBe(polarity);
				const {
					"--pie-background": _a,
					"--pie-text": _b,
					...aRest
				} = a.variables;
				const {
					"--pie-background": _c,
					"--pie-text": _d,
					...bRest
				} = b.variables;
				expect(aRest).toEqual(bRest);
			}
			const light = resolvePieTheme({ requestedScheme: id }).variables;
			const dark = resolvePieTheme({
				baseTheme: "dark",
				requestedScheme: id,
			}).variables;
			if (polarity === "light") expect(dark).toEqual(light);
		},
	);

	test.each([
		["light", "rgba(17, 17, 17)", "#111111", "#ffffff"],
		["light", "rgb(17, 17, 17, 1)", "#111111", "#ffffff"],
		["light", "#000000", "#000000", "white"],
		["dark", "white", "#ffffff", "#111111"],
		["dark", "rgba(255, 255, 255)", "#ffffff", "#111111"],
	] as const)(
		"measures explicit host variables under the %s base: %s page like %s",
		(baseTheme, background, backgroundHex, text) => {
			const authored = resolvePieTheme({
				baseTheme,
				variables: { "--pie-background": background, "--pie-text": text },
			});
			const hex = resolvePieTheme({
				baseTheme,
				variables: { "--pie-background": backgroundHex, "--pie-text": text },
			});
			expect(authored.colorScheme).toBe(hex.colorScheme);
			expect(authored.diagnostics).toEqual(hex.diagnostics);
			expect(authored.diagnostics.map((item) => item.code)).not.toContain(
				"contrast-unmeasurable",
			);
			expect(authored.variables["--pie-annotation-yellow-highlight"]).toBe(
				hex.variables["--pie-annotation-yellow-highlight"],
			);
			const { "--pie-background": _a, ...aRest } = authored.variables;
			const { "--pie-background": _b, ...bRest } = hex.variables;
			expect(aRest).toEqual(bRest);
		},
	);

	test.each([
		"__proto__",
		"constructor",
		"toString",
		"valueOf",
		"hasOwnProperty",
	])(
		"rejects the unknown color() space %s without breaking the registry",
		(space) => {
			const id = `unknown-space-${space.replace(/\W+/g, "-")}`;
			let receipt: ReturnType<typeof register> | undefined;
			expect(() => {
				receipt = register([
					{
						id,
						variables: {
							"--pie-background": `color(${space} 1 1 1)`,
							"--pie-text": "#000000",
						},
					},
				]);
			}).not.toThrow();
			expect(receipt?.acceptedSchemeIds).toEqual([id]);
			expect(receipt?.diagnostics.map((item) => item.code)).toContain(
				"contrast-unmeasurable",
			);
			expect(
				listPieColorSchemes().schemes.find((scheme) => scheme.id === id)
					?.preview.bg,
			).toBe("#ffffff");
			expect(resolvePieTheme({ requestedScheme: id }).status).toBe("custom");
			expect(resolvePieTheme({ requestedScheme: id }).colorScheme).toBeNull();

			const later = register([
				{
					id: `${id}-later`,
					variables: { "--pie-background": "#ffffff", "--pie-text": "#000000" },
				},
			]);
			expect(later.acceptedSchemeIds).toEqual([`${id}-later`]);
			expect(
				resolvePieTheme({ requestedScheme: "black-on-white" }).status,
			).toBe("built-in");
		},
	);

	test("fills a custom scheme without a measurable page from the selected Base Theme", () => {
		register([{ id: "district-ink", variables: { "--pie-text": "#ffffff" } }]);
		const dark = resolvePieTheme({
			baseTheme: "dark",
			requestedScheme: "district-ink",
		});
		expect(dark.variables["--pie-background"]).toBe(
			getBaseThemeVariables("dark")["--pie-background"],
		);
	});

	test("collapses fixed component hues under any scheme, built-in or custom", () => {
		register([
			{ id: "district-two-colour", variables: { "--pie-text": "#ffffff" } },
			{
				id: "district-keeps-hues",
				variables: { "--pie-fixed-hue-collapse": "0%" },
			},
		]);

		expect(resolvePieTheme({}).variables["--pie-fixed-hue-collapse"]).toBe(
			"0%",
		);
		expect(
			resolvePieTheme({ requestedScheme: "black-on-white" }).variables[
				"--pie-fixed-hue-collapse"
			],
		).toBe("100%");
		// A custom scheme is a palette a host chose for a learner: it collapses
		// without having to know the token exists, and opts out by declaring it.
		expect(
			resolvePieTheme({ requestedScheme: "district-two-colour" }).variables[
				"--pie-fixed-hue-collapse"
			],
		).toBe("100%");
		expect(
			resolvePieTheme({ requestedScheme: "district-keeps-hues" }).variables[
				"--pie-fixed-hue-collapse"
			],
		).toBe("0%");
		// An unavailable request leaves the base palette in force, hues included.
		expect(
			resolvePieTheme({ requestedScheme: "district-absent" }).variables[
				"--pie-fixed-hue-collapse"
			],
		).toBe("0%");
	});

	test("validates custom contrast after final explicit overrides", () => {
		register([
			{
				id: "explicit-repair",
				variables: { "--pie-text": "#777777" },
			},
		]);

		const unresolved = resolvePieTheme({
			providerVariables: { "--pie-background": "#ffffff" },
			requestedScheme: "explicit-repair",
		});
		expect(unresolved.diagnostics).toContainEqual(
			expect.objectContaining({
				code: "contrast-too-low",
				token: "--pie-text",
			}),
		);

		const repaired = resolvePieTheme({
			providerVariables: { "--pie-background": "#ffffff" },
			requestedScheme: "explicit-repair",
			variables: { "--pie-text": "#000000" },
		});
		expect(
			repaired.diagnostics.some(
				(item) =>
					item.code === "contrast-too-low" && item.token === "--pie-text",
			),
		).toBe(false);

		const dark = resolvePieTheme({
			baseTheme: "dark",
			requestedScheme: "explicit-repair",
			variables: { "--pie-text": "#666666" },
		});
		expect(dark.diagnostics).toContainEqual(
			expect.objectContaining({
				code: "contrast-too-low",
				token: "--pie-text",
			}),
		);
	});

	test("retains an unavailable request and restores it after late registration", () => {
		const unavailable = resolvePieTheme({
			requestedScheme: "late-scheme",
		});
		expect(unavailable.requestedScheme).toBe("late-scheme");
		expect(unavailable.status).toBe("unavailable");
		expect(unavailable.resolvedScheme).toBeNull();
		expect(unavailable.variables["--pie-primary"]).toBe("#3f51b5");

		const receipt = register([
			{
				id: "late-scheme",
				variables: { "--pie-primary": "#123456" },
			},
		]);
		expect(resolvePieTheme({ requestedScheme: "late-scheme" }).status).toBe(
			"custom",
		);

		receipt.unregister();
		expect(resolvePieTheme({ requestedScheme: "late-scheme" }).status).toBe(
			"unavailable",
		);
	});

	test("returns deeply immutable results", () => {
		const resolved = resolvePieTheme({
			requestedScheme: "white-on-black",
		});
		expect(Object.isFrozen(resolved)).toBe(true);
		expect(Object.isFrozen(resolved.variables)).toBe(true);
		expect(Object.isFrozen(resolved.diagnostics)).toBe(true);
		expect(Object.isFrozen(resolved.resolvedScheme)).toBe(true);
		expect(Object.isFrozen(resolved.resolvedScheme?.preview)).toBe(true);
	});
});

describe("resolved color-scheme polarity", () => {
	test("reports dark for a dark scheme and light for a light one", () => {
		expect(resolvePieTheme({ requestedScheme: "yellow-on-blue" }).colorScheme).toBe(
			"dark",
		);
		expect(resolvePieTheme({ requestedScheme: "white-on-black" }).colorScheme).toBe(
			"dark",
		);
		expect(resolvePieTheme({ requestedScheme: "black-on-white" }).colorScheme).toBe(
			"light",
		);
	});

	test("states dark for the dark Base Theme and leaves light to the host", () => {
		// PIE paints the dark page, so content keyed on the used color-scheme has
		// to see it. Light is the UA default and the host may declare its own.
		expect(resolvePieTheme({ baseTheme: "dark" }).colorScheme).toBe("dark");
		expect(resolvePieTheme({ baseTheme: "light" }).colorScheme).toBeNull();
	});

	test("leaves the keyword to the host when a provider repaints the dark base light", () => {
		expect(
			resolvePieTheme({
				baseTheme: "dark",
				providerVariables: { "--pie-background": "#ffffff" },
			}).colorScheme,
		).toBeNull();
	});

	test("leaves the keyword to the host for an unavailable scheme", () => {
		const warn = spyOn(console, "warn").mockImplementation(() => {});
		try {
			const resolved = resolvePieTheme({ requestedScheme: "not-registered" });
			expect(resolved.status).toBe("unavailable");
			expect(resolved.colorScheme).toBeNull();
		} finally {
			warn.mockRestore();
		}
	});

	test("derives polarity for a registered custom scheme", () => {
		register([
			{
				id: "district-dark",
				name: "District dark",
				variables: { "--pie-background": "#101820", "--pie-text": "#f7f7f7" },
			},
		]);
		expect(resolvePieTheme({ requestedScheme: "district-dark" }).colorScheme).toBe(
			"dark",
		);
	});

	test("declines to guess when the scheme's background is not an opaque colour", () => {
		const warn = spyOn(console, "warn").mockImplementation(() => {});
		try {
			register([
				{
					id: "host-referenced-background",
					name: "Host referenced background",
					variables: {
						"--pie-background": "var(--host-surface)",
						"--pie-text": "#000000",
					},
				},
			]);
			// Polarity depends on whatever the host resolves --host-surface to, so it
			// is the host's call rather than a coin flip.
			expect(
				resolvePieTheme({ requestedScheme: "host-referenced-background" })
					.colorScheme,
			).toBeNull();
		} finally {
			warn.mockRestore();
		}
	});
});

const HIGHLIGHT_FILLS = [
	"--pie-annotation-yellow-highlight",
	"--pie-annotation-green-highlight",
	"--pie-annotation-blue-highlight",
	"--pie-annotation-pink-highlight",
	"--pie-annotation-orange-highlight",
] as const;

describe("annotation highlight fills", () => {
	// A highlighted run keeps `--pie-text`, so the fills follow the page.
	const dark = getBaseThemeVariables("dark");
	const light = getBaseThemeVariables("light");

	test("follow a dark provider palette over the light Base Theme", () => {
		const resolved = resolvePieTheme({
			baseTheme: "light",
			providerVariables: {
				"--pie-background": "#282a36",
				"--pie-text": "#f8f8f2",
			},
		});
		for (const token of HIGHLIGHT_FILLS) {
			expect(resolved.variables[token], token).toBe(dark[token]);
		}
	});

	test("follow a light provider palette over the dark Base Theme", () => {
		const resolved = resolvePieTheme({
			baseTheme: "dark",
			providerVariables: {
				"--pie-background": "#ffffff",
				"--pie-text": "#1f1f1f",
			},
		});
		for (const token of HIGHLIGHT_FILLS) {
			expect(resolved.variables[token], token).toBe(light[token]);
		}
	});

	test("give a registered dark scheme the dark set unless it declares one", () => {
		const receipt = register([
			{
				id: "dark-without-fills",
				variables: {
					"--pie-background": "#000000",
					"--pie-text": "#ffff00",
					"--pie-annotation-pink-highlight": "#400020",
				},
			},
		]);
		const fillDiagnostics = receipt.diagnostics.filter((item) =>
			item.message.includes("annotation highlight"),
		);
		expect(fillDiagnostics).toEqual([]);

		const resolved = resolvePieTheme({
			baseTheme: "light",
			requestedScheme: "dark-without-fills",
		});
		for (const token of HIGHLIGHT_FILLS) {
			expect(resolved.variables[token], token).toBe(
				token === "--pie-annotation-pink-highlight" ? "#400020" : dark[token],
			);
		}
	});

	test("keep fills an explicit variable or the provider sets", () => {
		const resolved = resolvePieTheme({
			baseTheme: "light",
			providerVariables: {
				"--pie-background": "#282a36",
				"--pie-annotation-blue-highlight": "#102040",
			},
			variables: { "--pie-annotation-green-highlight": "#103020" },
		});
		expect(resolved.variables["--pie-annotation-blue-highlight"]).toBe(
			"#102040",
		);
		expect(resolved.variables["--pie-annotation-green-highlight"]).toBe(
			"#103020",
		);
		expect(resolved.variables["--pie-annotation-yellow-highlight"]).toBe(
			dark["--pie-annotation-yellow-highlight"],
		);
	});
});

describe("registerPieColorSchemes", () => {
	test("projects partial and unresolved custom previews onto a stable swatch", () => {
		register([
			{
				id: "partial-preview",
				variables: {
					"--pie-background": "transparent",
					"--pie-primary": "var(--pie-secondary)",
				},
			},
		]);

		const preview = listPieColorSchemes().schemes.find(
			(scheme) => scheme.id === "partial-preview",
		)?.preview;
		expect(preview).toEqual({
			bg: "#ffffff",
			text: "black",
			primary: "#3f51b5",
		});
	});

	test("preserves opaque CSS color syntaxes in custom previews", () => {
		register([
			{
				id: "css-color-preview",
				variables: {
					"--pie-background": "hsl(0 0% 100%)",
					"--pie-text": "navy",
					"--pie-primary": "color(display-p3 1 0 0)",
				},
			},
		]);

		const preview = listPieColorSchemes().schemes.find(
			(scheme) => scheme.id === "css-color-preview",
		)?.preview;
		expect(preview).toEqual({
			bg: "hsl(0 0% 100%)",
			text: "navy",
			primary: "color(display-p3 1 0 0)",
		});
	});

	test("falls back for invalid CSS color strings", () => {
		register([
			{
				id: "invalid-color-preview",
				variables: {
					"--pie-background": "not-a-color",
					"--pie-text": "bogus",
					"--pie-primary": "definitely-invalid",
				},
			},
		]);

		const preview = listPieColorSchemes().schemes.find(
			(scheme) => scheme.id === "invalid-color-preview",
		)?.preview;
		expect(preview).toEqual({
			bg: "#ffffff",
			text: "black",
			primary: "#3f51b5",
		});
	});

	test("falls back for malformed functional color syntax", () => {
		register([
			{
				id: "malformed-functional-preview",
				variables: {
					"--pie-background": "rgb(1, 2%, 3)",
					"--pie-text": "hsl(0, 0, 0)",
					"--pie-primary": "color(display-p3 1 0)",
				},
			},
		]);

		const preview = listPieColorSchemes().schemes.find(
			(scheme) => scheme.id === "malformed-functional-preview",
		)?.preview;
		expect(preview).toEqual({
			bg: "#ffffff",
			text: "black",
			primary: "#3f51b5",
		});
	});

	test("falls back when Unicode would change CSS tokenization or case folding", () => {
		register([
			{
				id: "unicode-color-preview",
				variables: {
					"--pie-background": "rgb(1\u00a02\u00a03)",
					"--pie-text": "hsl(0\u20032%\u20033%)",
					"--pie-primary": "blac\u212a",
				},
			},
		]);

		const preview = listPieColorSchemes().schemes.find(
			(scheme) => scheme.id === "unicode-color-preview",
		)?.preview;
		expect(preview).toEqual({
			bg: "#ffffff",
			text: "black",
			primary: "#3f51b5",
		});
	});

	test("falls back for alpha colors that cannot form a stable preview", () => {
		register([
			{
				id: "alpha-preview",
				variables: {
					"--pie-background": "hsl(0 0% 100% / 50%)",
					"--pie-text": "#0000",
					"--pie-primary": "rgba(63, 81, 181, 0.5)",
				},
			},
		]);

		const preview = listPieColorSchemes().schemes.find(
			(scheme) => scheme.id === "alpha-preview",
		)?.preview;
		expect(preview).toEqual({
			bg: "#ffffff",
			text: "black",
			primary: "#3f51b5",
		});
	});

	test("falls back for explicit and near-opaque alpha without quantizing it", () => {
		register([
			{
				id: "near-opaque-alpha-preview",
				variables: {
					"--pie-background": "color(display-p3 1 1 1 / .999)",
					"--pie-text": "#000000ff",
					"--pie-primary": "rgb(63 81 181 / 100%)",
				},
			},
		]);

		const preview = listPieColorSchemes().schemes.find(
			(scheme) => scheme.id === "near-opaque-alpha-preview",
		)?.preview;
		expect(preview).toEqual({
			bg: "#ffffff",
			text: "black",
			primary: "#3f51b5",
		});
	});

	test("falls back for nested alpha and relative CSS color expressions", () => {
		register([
			{
				id: "nested-alpha-preview",
				variables: {
					"--pie-background": "color-mix(in srgb, #0000 50%, white)",
					"--pie-text": "hsl(from #0000 h s l)",
					"--pie-primary": "color(from rgb(63 81 181 / .5) srgb r g b)",
				},
			},
			{
				id: "relative-alias-preview",
				variables: {
					"--pie-background": "rgba(from #0000 r g b)",
					"--pie-text": "hsla(from #0000 h s l)",
				},
			},
		]);

		const preview = listPieColorSchemes().schemes.find(
			(scheme) => scheme.id === "nested-alpha-preview",
		)?.preview;
		expect(preview).toEqual({
			bg: "#ffffff",
			text: "black",
			primary: "#3f51b5",
		});
		const aliasPreview = listPieColorSchemes().schemes.find(
			(scheme) => scheme.id === "relative-alias-preview",
		)?.preview;
		expect(aliasPreview).toEqual({
			bg: "#ffffff",
			text: "black",
			primary: "#3f51b5",
		});
	});

	test("accepts valid siblings and rejects an invalid entry atomically", () => {
		const receipt = register([
			{
				id: "valid-sibling",
				variables: { "--pie-primary": "#123456" },
			},
			{
				id: "invalid-sibling",
				variables: {
					"--pie-primary": "#654321",
					"--not-registered": "#ffffff",
				},
			},
		]);

		expect(receipt.acceptedSchemeIds).toEqual(["valid-sibling"]);
		expect(receipt.diagnostics).toContainEqual(
			expect.objectContaining({
				code: "invalid-token-name",
				schemeId: "invalid-sibling",
			}),
		);
		expect(resolvePieTheme({ requestedScheme: "invalid-sibling" }).status).toBe(
			"unavailable",
		);
	});

	test("rejects reserved and excluded tokens", () => {
		const receipt = register([
			{
				id: "black-on-white",
				variables: { "--pie-primary": "#123456" },
			},
			{
				id: "excluded-token",
				variables: { "--pie-font-scale": "1.2" },
			},
		]);
		expect(receipt.acceptedSchemeIds).toEqual([]);
		expect(receipt.diagnostics.map((item) => item.code)).toContain(
			"reserved-scheme-id",
		);
		expect(receipt.diagnostics.map((item) => item.code)).toContain(
			"excluded-token",
		);
	});

	test("latest valid registration wins and stale receipts cannot remove it", () => {
		const first = register([
			{
				id: "replaceable",
				variables: { "--pie-primary": "#111111" },
			},
		]);
		const second = register([
			{
				id: "replaceable",
				variables: { "--pie-primary": "#222222" },
			},
		]);

		first.unregister();
		expect(
			resolvePieTheme({ requestedScheme: "replaceable" }).variables[
				"--pie-primary"
			],
		).toBe("#222222");
		second.unregister();
		second.unregister();
		expect(resolvePieTheme({ requestedScheme: "replaceable" }).status).toBe(
			"unavailable",
		);
	});

	test("invalid replacement leaves the existing valid definition", () => {
		register([
			{
				id: "stable",
				variables: { "--pie-primary": "#123456" },
			},
		]);
		const invalid = register([
			{
				id: "stable",
				variables: { "--pie-font-scale": "2" },
			},
		]);

		expect(invalid.acceptedSchemeIds).toEqual([]);
		expect(
			resolvePieTheme({ requestedScheme: "stable" }).variables["--pie-primary"],
		).toBe("#123456");
	});
});

describe("color-scheme observation", () => {
	test("delivers an immutable current snapshot and once per completed batch", () => {
		const generations: number[] = [];
		const stop = observePieColorSchemes((snapshot) => {
			expect(Object.isFrozen(snapshot)).toBe(true);
			expect(Object.isFrozen(snapshot.schemes)).toBe(true);
			generations.push(snapshot.generation);
		});
		const receipt = register([
			{
				id: "one",
				variables: { "--pie-primary": "#111111" },
			},
			{
				id: "two",
				variables: { "--pie-primary": "#222222" },
			},
		]);
		receipt.unregister();
		stop();

		expect(generations).toHaveLength(3);
		expect(generations[1]).toBe(generations[0] + 1);
		expect(generations[2]).toBe(generations[1] + 1);
	});

	test("isolates listener failures and completes coherent reentrant mutations", () => {
		const warn = spyOn(console, "warn").mockImplementation(() => {});
		const seenBySecond: number[] = [];
		let reentered = false;
		const stopFirst = observePieColorSchemes((snapshot) => {
			if (
				snapshot.schemes.some((scheme) => scheme.id === "outer") &&
				!reentered
			) {
				reentered = true;
				register([
					{
						id: "inner",
						variables: { "--pie-primary": "#222222" },
					},
				]);
			}
		});
		const stopThrowing = observePieColorSchemes(() => {
			if (reentered) throw new Error("observer failure");
		});
		const stopSecond = observePieColorSchemes((snapshot) => {
			seenBySecond.push(snapshot.generation);
		});

		register([
			{
				id: "outer",
				variables: { "--pie-primary": "#111111" },
			},
		]);

		stopFirst();
		stopThrowing();
		stopSecond();
		warn.mockRestore();
		expect(seenBySecond).toHaveLength(3);
		expect(seenBySecond[2]).toBe(seenBySecond[1] + 1);
		expect(
			listPieColorSchemes().schemes.some((scheme) => scheme.id === "inner"),
		).toBe(true);
	});
});
