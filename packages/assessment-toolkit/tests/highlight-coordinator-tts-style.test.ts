import { afterEach, describe, expect, test } from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { HighlightCoordinator } from "../src/services/HighlightCoordinator";

class MockHighlight {
	priority = 0;
	add(_range: Range): void {}
	clear(): void {}
	delete(_range: Range): boolean {
		return true;
	}
}

// Stubs are defined writable and restored from the descriptors captured at
// load: a `defineProperty` that creates a missing global without `writable`
// leaves it read-only, so restoring by assignment fails whenever such a test
// runs before the others.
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

function setupHighlightDom() {
	const styleStore = new Map<string, any>();
	const rootVars = new Map<string, string>();
	const highlights = new Map<string, unknown>();

	stubGlobal("CSS", { highlights });
	stubGlobal("Highlight", MockHighlight);
	stubGlobal("MutationObserver", undefined);
	const mockDocument = {
		createElement: () => {
			const styleEl = {
				id: "",
				textContent: "",
				style: { color: "" },
				remove() {
					if (this.id) {
						styleStore.delete(this.id);
					}
				},
			};
			return styleEl;
		},
		getElementById: (id: string) => styleStore.get(id) ?? null,
		head: {
			appendChild: (el: any) => {
				if (el?.id) {
					styleStore.set(el.id, el);
				}
			},
		},
		querySelectorAll: () => [],
		documentElement: {
			style: {
				setProperty: (key: string, value: string) => {
					rootVars.set(key, value);
				},
			},
		},
	};
	stubGlobal("document", mockDocument);

	return { styleStore, rootVars, highlights, mockDocument };
}

afterEach(() => {
	for (const [name, descriptor] of originalDescriptors) {
		if (descriptor) Object.defineProperty(globalThis, name, descriptor);
		else delete (globalThis as any)[name];
	}
});

describe("HighlightCoordinator TTS style contrast", () => {
	test("destroying one coordinator preserves shared highlight styles for another", () => {
		const { styleStore, highlights } = setupHighlightDom();
		const first = new HighlightCoordinator();
		const replacement = new HighlightCoordinator();
		const replacementWordHighlight = highlights.get("pie-tts-word");

		first.destroy();

		expect(styleStore.has("pie-highlight-styles-v2")).toBe(true);
		expect(highlights.get("pie-tts-word")).toBe(replacementWordHighlight);
		replacement.destroy();
	});

	test("paints the read-along highlights over the opaque annotation fills", () => {
		const { highlights } = setupHighlightDom();
		// A copy that registered the word highlight first, without a priority.
		highlights.set("pie-tts-word", new MockHighlight());
		const coordinator = new HighlightCoordinator();
		const priority = (name: string) =>
			(highlights.get(name) as MockHighlight).priority;

		const annotations = [...highlights.keys()]
			.filter((name) => name.startsWith("pie-annotation-"))
			.map(priority);
		expect(annotations).toHaveLength(6);
		for (const annotation of annotations) {
			expect(priority("pie-tts-sentence")).toBeGreaterThan(annotation);
		}
		expect(priority("pie-tts-word")).toBeGreaterThan(
			priority("pie-tts-sentence"),
		);
		coordinator.destroy();
	});

	test("registers strong adaptive TTS highlight rules", () => {
		const { styleStore } = setupHighlightDom();
		new HighlightCoordinator();

		const styleEl = styleStore.get("pie-highlight-styles-v2");
		expect(styleEl).toBeTruthy();
		expect(styleEl.textContent).toContain("--pie-tts-word-highlight");
		expect(styleEl.textContent).toContain("--pie-tts-word-underline");
		expect(styleEl.textContent).toContain("--pie-tts-word-shadow");
		expect(styleEl.textContent).toContain("--pie-tts-sentence-highlight");
		expect(styleEl.textContent).toContain("--pie-tts-line-highlight");
		expect(styleEl.textContent).toContain("data-pie-tts-sentence-element");
		expect(styleEl.textContent).toContain("data-pie-tts-word-element");
		expect(styleEl.textContent).toContain(
			"border-bottom: 2px solid var(--pie-tts-word-underline",
		);
	});

	test("fills each annotation colour from its own theme token, apart from the feedback tokens", async () => {
		const { styleStore } = setupHighlightDom();
		new HighlightCoordinator();

		const styleEl = styleStore.get("pie-highlight-styles-v2");
		expect(styleEl).toBeTruthy();
		const annotationCss =
			styleEl.textContent.split(
				"/* Annotation highlights - persistent */",
			)[1] ?? "";
		// The fallback is the light Base Theme's value, for a page with no theme.
		const tokensCss = await Bun.file(
			new URL("../../theme/src/tokens.css", import.meta.url),
		).text();
		const lightBase = tokensCss.split("}")[0];
		for (const color of ["yellow", "green", "blue", "pink", "orange"]) {
			const token = `--pie-annotation-${color}-highlight`;
			const light = new RegExp(`${token}: (#[0-9a-f]{6});`).exec(
				lightBase,
			)?.[1];
			expect(light, token).toBeTruthy();
			expect(annotationCss).toContain(
				`::highlight(pie-annotation-${color}) {\n        background-color: var(${token}, ${light});`,
			);
		}
		// The theme sets the fills by palette, so no media query retunes them.
		for (const block of styleEl.textContent
			.split("@media (prefers-")
			.slice(1)) {
			expect(block.split("}\n\n")[0]).not.toContain(
				"background-color: var(--pie-annotation-",
			);
		}
		expect(annotationCss).not.toContain("--pie-missing");
		expect(annotationCss).not.toContain("--pie-correct");
		expect(annotationCss).not.toContain("--pie-tertiary");
		expect(annotationCss).not.toContain("--pie-secondary-light");
	});

	test("tints an image inside an annotation with 35% of its fill, on screen only", () => {
		const { styleStore } = setupHighlightDom();
		new HighlightCoordinator();

		const css = styleStore.get("pie-highlight-styles-v2").textContent as string;
		// Chromium and WebKit paint a highlight's background over an image in its
		// range, so the opaque fill on its own hid the image. 35% of it shows the
		// highlight and keeps black on white inside the image at 7:1 or more. The
		// section-player spec section-annotation-highlight-images reads the pixels.
		const screen =
			css.split("@media not print {")[1]?.split("\n      }\n")[0] ?? "";
		for (const color of ["yellow", "green", "blue", "pink", "orange"]) {
			const fill = new RegExp(
				`::highlight\\(pie-annotation-${color}\\) \\{\\n\\s+background-color: (var\\([^;]+\\));`,
			).exec(css)?.[1];
			expect(fill, color).toBeTruthy();
			expect(screen).toContain(
				`:is(img, video, canvas, iframe, object, embed)::highlight(pie-annotation-${color}) {\n          background-color: color-mix(in srgb, ${fill} 35%, transparent);`,
			);
		}
	});

	test("lightens the annotation underline for dark themes", () => {
		const { styleStore } = setupHighlightDom();
		new HighlightCoordinator();

		const css = styleStore.get("pie-highlight-styles-v2").textContent as string;

		// Light is #4221d5 and ignores the theme accent: an accent is picked
		// against the app's own background, so inheriting it left the mark
		// illegible on whichever background it was not picked for.
		const lightValue = "var(--pie-annotation-underline, #4221d5)";
		expect(css).toContain(`text-decoration: underline 2px solid ${lightValue}`);

		// Dark defaults to #9c89ec, which clears WCAG AA/AAA on black (7.20:1)
		// where #4221d5 does not (2.41:1). It uses its OWN token so overriding one
		// state never silently moves the other. Neither state consults pie-primary,
		// so a host-set accent cannot drag either one off its intended value.
		const darkValue = "var(--pie-annotation-underline-dark, #9c89ec)";
		const osDarkBlock =
			css
				.split("@media (prefers-color-scheme: dark) {")[1]
				?.split("}\n\n")[0] ?? "";
		expect(osDarkBlock).toContain(darkValue);
		// An app that forces dark itself is signalled by data-theme, not by the OS
		// media query, so that path has to be covered too.
		expect(css).toContain(
			`[data-theme="dark"] ::highlight(pie-annotation-underline) {`,
		);
		expect(
			css.split('[data-theme="dark"] ::highlight(pie-annotation-underline) {')[1],
		).toContain(darkValue);

		// The old fallback must be gone; it was unreachable whenever a host set
		// pie-primary, which is exactly when the dark treatment is needed.
		expect(css).not.toContain("#4da6ff");

		// The two states must not share a token, or overriding the light underline
		// would move the dark one with it.
		expect(css).not.toContain("var(--pie-annotation-underline, #9c89ec)");

		// The dark state must never fall through to the accent.
		expect(css).not.toContain(
			"--pie-annotation-underline-dark, var(--pie-primary",
		);

		// A declared theme has to beat the OS preference: the media query reports
		// what the machine prefers, not what the page is showing, so without this an
		// app set to light on a dark-preferring machine renders the dark underline.
		// Attribute selectors outrank the bare ::highlight() rules, since a media
		// query adds no specificity.
		expect(css).toContain(
			'[data-theme="light"] ::highlight(pie-annotation-underline) {',
		);
		expect(
			css.split('[data-theme="light"] ::highlight(pie-annotation-underline) {')[1],
		).toContain(lightValue);

		// Any OTHER declared theme is a host/DaisyUI palette with its own
		// coordinated colours, so there the underline does follow the accent.
		const otherThemeSelector =
			'[data-theme]:not([data-theme="light"]):not([data-theme="dark"]) ::highlight(pie-annotation-underline) {';
		expect(css).toContain(otherThemeSelector);
		expect(css.split(otherThemeSelector)[1]).toContain(
			"var(--pie-annotation-underline, var(--pie-primary, #4221d5))",
		);
	});

	test("updates all tts contrast variables from custom color", () => {
		const { rootVars } = setupHighlightDom();
		const coordinator = new HighlightCoordinator();

		coordinator.updateTTSHighlightStyle("#ffcc00", 0.3);

		expect(rootVars.get("--pie-tts-word-highlight")).toBe(
			"rgba(255, 204, 0, 0.3)",
		);
		// The band rises from 55% of the word until it shows against the page.
		expect(rootVars.get("--pie-tts-sentence-highlight")).toBe(
			"rgba(255, 204, 0, 0.52)",
		);
		expect(rootVars.get("--pie-tts-line-highlight")).toBe(
			rootVars.get("--pie-tts-sentence-highlight"),
		);
		expect(rootVars.get("--pie-tts-word-underline")).toBe(
			"rgba(17, 24, 39, 0.55)",
		);
		expect(rootVars.get("--pie-tts-word-shadow")).toBe(
			"rgba(17, 24, 39, 0.22)",
		);
		coordinator.destroy();
	});

	test("a custom color ends with the coordinator that set it", () => {
		const { rootVars } = setupHighlightDom();
		const coordinator = new HighlightCoordinator();
		coordinator.updateTTSHighlightStyle("#ffcc00", 0.3);

		coordinator.destroy();
		new HighlightCoordinator();

		expect(rootVars.get("--pie-tts-word-highlight")).not.toStartWith(
			"rgba(255, 204, 0,",
		);
	});

	test("falls back to high-contrast underline in low-contrast theme colors", () => {
		const { rootVars } = setupHighlightDom();
		stubGlobal(
			"getComputedStyle",
			() =>
				({
					getPropertyValue: (name: string) => {
						if (name === "--pie-background") return "#fffaf0";
						if (name === "--pie-text") return "#f5f5f5";
						if (name === "--pie-tts-highlight-accent") return "#fff7b3";
						return "";
					},
				}) as CSSStyleDeclaration,
		);

		new HighlightCoordinator();

		expect(rootVars.get("--pie-tts-word-highlight")).toContain(
			"rgba(255, 247, 179,",
		);
		expect(rootVars.get("--pie-tts-word-underline")).toContain("rgba(0, 0, 0,");
	});

	test("does not recurse infinitely on unresolved computed color syntax", () => {
		const { mockDocument } = setupHighlightDom();
		stubGlobal("getComputedStyle", (el: unknown) => {
			if (el !== mockDocument.documentElement) {
				return { color: "oklch(0.72 0.13 95)" } as CSSStyleDeclaration;
			}
			return {
				getPropertyValue: (name: string) => {
					if (name === "--pie-background") return "#ffffff";
					if (name === "--pie-text") return "#111827";
					if (name === "--pie-tts-highlight-accent") return "oklch(0.72 0.13 95)";
					return "";
				},
			} as CSSStyleDeclaration;
		});

		expect(() => new HighlightCoordinator()).not.toThrow();
	});

	test("marks MathML islands for coarse TTS region highlighting", () => {
		if (!GlobalRegistrator.isRegistered) {
			GlobalRegistrator.register();
		}
		try {
			stubGlobal("CSS", { highlights: new Map() });
			stubGlobal("Highlight", MockHighlight);
			stubGlobal("MutationObserver", undefined);
			const coordinator = new HighlightCoordinator();
			const root = document.createElement("div");
			root.innerHTML = `
				<span>solve</span>
				<math xmlns="http://www.w3.org/1998/Math/MathML"><msup><mi>x</mi><mn>2</mn></msup></math>
			`;
			document.body.appendChild(root);
			const math = root.querySelector("math");
			const range = document.createRange();
			range.selectNodeContents(root);

			coordinator.highlightTTSSentence([range]);

			expect(math?.getAttribute("data-pie-tts-sentence-element")).toBe("true");
			coordinator.clearTTSSentence();
			expect(math?.hasAttribute("data-pie-tts-sentence-element")).toBe(false);
			root.remove();
		} finally {
			if (GlobalRegistrator.isRegistered) {
				GlobalRegistrator.unregister();
			}
		}
	});

	test("marks explicit TTS sentence element targets and clears them", () => {
		if (!GlobalRegistrator.isRegistered) {
			GlobalRegistrator.register();
		}
		try {
			stubGlobal("CSS", { highlights: new Map() });
			stubGlobal("Highlight", MockHighlight);
			stubGlobal("MutationObserver", undefined);
			const coordinator = new HighlightCoordinator();
			const root = document.createElement("div");
			root.innerHTML = `
				<section id="first">First visible block</section>
				<section id="second">Second visible block</section>
			`;
			document.body.appendChild(root);
			const first = root.querySelector("#first")!;
			const second = root.querySelector("#second")!;

			coordinator.highlightTTSSentenceElements([first, second]);

			expect(first.getAttribute("data-pie-tts-sentence-element")).toBe("true");
			expect(second.getAttribute("data-pie-tts-sentence-element")).toBe("true");
			coordinator.clearTTSSentence();
			expect(first.hasAttribute("data-pie-tts-sentence-element")).toBe(false);
			expect(second.hasAttribute("data-pie-tts-sentence-element")).toBe(false);
			root.remove();
		} finally {
			if (GlobalRegistrator.isRegistered) {
				GlobalRegistrator.unregister();
			}
		}
	});

	test("does NOT escalate a TTS word range to the enclosing MathJax container", () => {
		if (!GlobalRegistrator.isRegistered) {
			GlobalRegistrator.register();
		}
		try {
			stubGlobal("CSS", { highlights: new Map() });
			stubGlobal("Highlight", MockHighlight);
			stubGlobal("MutationObserver", undefined);
			const coordinator = new HighlightCoordinator();
			const root = document.createElement("div");
			root.innerHTML = `
				<mjx-container>
					<mjx-assistive-mml>
						<math xmlns="http://www.w3.org/1998/Math/MathML"><mi>x</mi></math>
					</mjx-assistive-mml>
				</mjx-container>
			`;
			document.body.appendChild(root);
			const math = root.querySelector("math");
			const container = root.querySelector("mjx-container");
			const range = document.createRange();
			range.selectNodeContents(math!);

			coordinator.highlightTTSWord([range]);

			// The word layer must never paint the whole equation: escalating a
			// multi-node word range to the <mjx-container> is the whole-expression
			// flash we removed. Math is tracked per token by the pipeline; the word
			// fallback selector only covers replaced elements (svg/img/canvas).
			expect(container?.hasAttribute("data-pie-tts-word-element")).toBe(false);
			root.remove();
		} finally {
			if (GlobalRegistrator.isRegistered) {
				GlobalRegistrator.unregister();
			}
		}
	});

	test("highlightTTSWordElement marks exactly the token, never the enclosing expression", () => {
		if (!GlobalRegistrator.isRegistered) {
			GlobalRegistrator.register();
		}
		try {
			stubGlobal("CSS", { highlights: new Map() });
			stubGlobal("Highlight", MockHighlight);
			stubGlobal("MutationObserver", undefined);
			const coordinator = new HighlightCoordinator();
			const root = document.createElement("div");
			// MathJax CHTML: tokens wrap a font-driven <mjx-c>, never a text node.
			root.innerHTML = `
				<mjx-container>
					<mjx-math aria-hidden="true"><mjx-mi><mjx-c></mjx-c></mjx-mi><mjx-mo><mjx-c></mjx-c></mjx-mo><mjx-mn><mjx-c></mjx-c></mjx-mn></mjx-math>
				</mjx-container>
			`;
			document.body.appendChild(root);
			const container = root.querySelector("mjx-container")!;
			const firstToken = root.querySelector("mjx-mi")!;
			const operator = root.querySelector("mjx-mo")!;

			coordinator.highlightTTSWordElement(operator);

			// The resolved token is painted...
			expect(operator.getAttribute("data-pie-tts-word-element")).toBe("true");
			// ...and crucially the whole expression is NOT escalated. This is the
			// regression: MathJax math used to highlight as a full block because the
			// active token escalated up to its <mjx-container>.
			expect(container.hasAttribute("data-pie-tts-word-element")).toBe(false);

			// Advancing to the next token clears the previous token mark.
			coordinator.highlightTTSWordElement(firstToken);
			expect(operator.hasAttribute("data-pie-tts-word-element")).toBe(false);
			expect(firstToken.getAttribute("data-pie-tts-word-element")).toBe("true");
			expect(container.hasAttribute("data-pie-tts-word-element")).toBe(false);

			coordinator.clearTTSWord();
			expect(firstToken.hasAttribute("data-pie-tts-word-element")).toBe(false);
			root.remove();
		} finally {
			if (GlobalRegistrator.isRegistered) {
				GlobalRegistrator.unregister();
			}
		}
	});
});
