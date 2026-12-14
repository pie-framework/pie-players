import { afterEach, describe, expect, test } from "bun:test";
import {
	collectVisibleTextAndMap,
	isElementHiddenForTTS,
	isElementSuppressedForTTS,
	isNodeExcludedFromSpeech,
	isNodeSuppressedForTTS,
	normalizeTextForSpeech,
	normalizeTextPartsWithMap,
	TTS_SUPPRESS_ATTRIBUTE,
} from "../src/services/tts/text-processing";

const originalDocument = (globalThis as any).document;
const originalNodeFilter = (globalThis as any).NodeFilter;
const originalWindow = (globalThis as any).window;

/**
 * A content root over `nodes`, each text node under its own copy of its parent
 * element, shaped as far as the flat-tree walk reads it.
 */
const mockContent = (
	nodes: Array<{ textContent: string; parentElement: Element }>,
): Element => {
	(globalThis as any).document = {};
	return {
		childNodes: nodes.map(({ textContent, parentElement }) => {
			const parent: Record<string, unknown> = {
				...(parentElement as object),
				nodeType: 1,
			};
			const text = {
				nodeType: 3,
				textContent,
				data: textContent,
				parentNode: parent,
				parentElement: parent,
			};
			parent.childNodes = [text];
			return parent;
		}),
	} as unknown as Element;
};

const makeElement = (attrs: {
	hidden?: boolean;
	ariaHidden?: string;
	inert?: boolean;
	classes?: string[];
}) =>
	({
		hidden: attrs.hidden || false,
		getAttribute: (name: string) =>
			name === "aria-hidden" ? attrs.ariaHidden || null : null,
		hasAttribute: (name: string) => (name === "inert" ? !!attrs.inert : false),
		classList: {
			contains: (value: string) => (attrs.classes || []).includes(value),
		},
	}) as unknown as Element;

describe("tts text-processing", () => {
	afterEach(() => {
		(globalThis as any).document = originalDocument;
		(globalThis as any).NodeFilter = originalNodeFilter;
		(globalThis as any).window = originalWindow;
	});

	test("normalizes whitespace consistently", () => {
		expect(normalizeTextForSpeech("  A\n\nB\t C  ")).toBe("A B C");
	});

	test("reads punctuation after a space with the word before it, keeping its map", () => {
		const first = { data: "and wild " } as Text;
		const second = { data: " . It is .5 m , ok" } as Text;
		const { text, map } = normalizeTextPartsWithMap([
			{ node: first, start: 0, text: first.data },
			{ node: second, start: 0, text: second.data },
		]);
		expect(text).toBe("and wild. It is .5 m, ok");
		expect(map.get(text.indexOf("."))).toEqual({ node: second, offset: 1 });
		expect(map.get(text.indexOf(","))).toEqual({ node: second, offset: 14 });
	});

	test("excludes hidden helper content from visible extraction", () => {
		const visibleParent = makeElement({});
		const hiddenParent = makeElement({ ariaHidden: "true" });
		const nodes = [
			{
				textContent: "Multiple ",
				parentElement: visibleParent,
			},
			{
				textContent: "choice ",
				parentElement: hiddenParent,
			},
			{
				textContent: "question",
				parentElement: visibleParent,
			},
		];
		(globalThis as any).window = undefined;

		const { text } = collectVisibleTextAndMap(mockContent(nodes));
		expect(text).toBe("Multiple question");
	});

	test("inserts boundary spacing for glued alphanumeric node edges", () => {
		const parent = makeElement({});
		const nodes = [
			{ textContent: "dioxid", parentElement: parent },
			{ textContent: "eB", parentElement: parent },
			{ textContent: "oxygen", parentElement: parent },
		];
		(globalThis as any).window = undefined;

		const { text } = collectVisibleTextAndMap(mockContent(nodes), {
			boundarySpacingMode: "alnum",
		});
		expect(text).toBe("dioxid eB oxygen");
	});

	test("marks visually hidden class names as hidden", () => {
		(globalThis as any).window = undefined;
		expect(isElementHiddenForTTS(makeElement({ classes: ["sr-only"] }))).toBe(
			true,
		);
	});
});

const makeSuppressElement = (value: string | null) =>
	({
		nodeType: 1,
		hidden: false,
		getAttribute: (name: string) =>
			name === TTS_SUPPRESS_ATTRIBUTE ? value : null,
		hasAttribute: () => false,
		classList: { contains: () => false },
	}) as unknown as Element;

const captureWarnings = async (run: () => void | Promise<void>) => {
	const warnings: string[] = [];
	const original = console.warn;
	console.warn = (...args: unknown[]) => {
		warnings.push(args.map(String).join(" "));
	};
	try {
		await run();
	} finally {
		console.warn = original;
	}
	return warnings;
};

describe("read-aloud suppression", () => {
	afterEach(() => {
		(globalThis as any).document = originalDocument;
		(globalThis as any).NodeFilter = originalNodeFilter;
		(globalThis as any).window = originalWindow;
	});

	test("suppresses machine read-aloud for the values that name it", () => {
		(globalThis as any).window = undefined;
		expect(
			isElementSuppressedForTTS(makeSuppressElement("computer-read-aloud")),
		).toBe(true);
		expect(isElementSuppressedForTTS(makeSuppressElement("all"))).toBe(true);
		expect(isElementSuppressedForTTS(makeSuppressElement("  ALL  "))).toBe(
			true,
		);
	});

	test("leaves content speakable when only assistive technology is suppressed", () => {
		(globalThis as any).window = undefined;
		// `screen-reader` asks the host to hide the node from AT. It says nothing
		// about machine read-aloud, so TTS still speaks it.
		expect(
			isElementSuppressedForTTS(makeSuppressElement("screen-reader")),
		).toBe(false);
	});

	test("ignores the attribute when it is absent", () => {
		(globalThis as any).window = undefined;
		expect(isElementSuppressedForTTS(makeSuppressElement(null))).toBe(false);
	});

	test("fails closed on a value it does not recognize, and says why once", async () => {
		(globalThis as any).window = undefined;
		const warnings = await captureWarnings(() => {
			expect(
				isElementSuppressedForTTS(makeSuppressElement("computer-readaloud")),
			).toBe(true);
			// Second call, same value: already reported.
			expect(
				isElementSuppressedForTTS(makeSuppressElement("computer-readaloud")),
			).toBe(true);
		});
		expect(warnings).toHaveLength(1);
		expect(warnings[0]).toContain("computer-readaloud");
	});

	test("treats a valueless attribute as full suppression", async () => {
		(globalThis as any).window = undefined;
		const warnings = await captureWarnings(() => {
			expect(isElementSuppressedForTTS(makeSuppressElement(""))).toBe(true);
		});
		expect(warnings).toHaveLength(1);
	});

	test("suppression is inherited by descendants", () => {
		(globalThis as any).window = undefined;
		const suppressed = makeSuppressElement("all");
		const child = {
			nodeType: 1,
			hidden: false,
			getAttribute: () => null,
			hasAttribute: () => false,
			classList: { contains: () => false },
			parentNode: suppressed,
			parentElement: suppressed,
		} as unknown as Element;
		expect(isNodeSuppressedForTTS(child)).toBe(true);
		expect(isNodeExcludedFromSpeech(child)).toBe(true);
	});

	test("drops suppressed text from collected speech text", () => {
		const visibleParent = makeSuppressElement(null);
		const suppressedParent = makeSuppressElement("all");
		const nodes = [
			{ textContent: "Which word rhymes with ", parentElement: visibleParent },
			{ textContent: "cake", parentElement: suppressedParent },
			{ textContent: " ?", parentElement: visibleParent },
		];
		(globalThis as any).window = undefined;

		const { text } = collectVisibleTextAndMap(mockContent(nodes));
		expect(text).toBe("Which word rhymes with?");
	});
});
