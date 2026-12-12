import { GlobalRegistrator } from "@happy-dom/global-registrator";
import {
	afterAll,
	afterEach,
	beforeAll,
	describe,
	expect,
	test,
} from "bun:test";
import type {
	ITTSProvider,
	ITTSProviderImplementation,
	TTSConfig,
	TTSPlaybackStart,
	TTSProviderCapabilities,
	TTSSpeechSegment,
} from "@pie-players/pie-tts";
import { AccessibilityCatalogResolver } from "../src/services/AccessibilityCatalogResolver";
import { TTSService } from "../src/services/TTSService";
import { spellOutLetterRuns } from "../src/services/tts/spelled-letters";

const spelled = (text: string, locale = "en-US") =>
	spellOutLetterRuns(text, locale, () => true)?.text ?? null;

describe("spelled-out words", () => {
	test("are written as initials, so each letter is read by name", () => {
		expect(spelled("h a y")).toBe("H. A. Y.");
		expect(spelled("Pick h a i or h a e")).toBe("Pick H. A. I. or H. A. E.");
	});

	test("keep the period of a sentence they end", () => {
		expect(spelled("The word is f e d.")).toBe("The word is F. E. D.");
	});

	test("are found only where letters stand alone", () => {
		expect(spelled("a cat")).toBeNull();
		expect(spelled("Am I a match?")).toBeNull();
		expect(spelled("U.S. a b")).toBe("U.S. A. B.");
		expect(spelled("H. A. Y.")).toBeNull();
		expect(spelled("He is a U.S. citizen.")).toBeNull();
		expect(spelled("Buy a T-shirt.")).toBeNull();
		expect(spelled("Did I e-mail you?")).toBeNull();
	});

	test("are spelled whole beside quotes and apostrophes", () => {
		expect(spelled("h a y\u2019s")).toBe("H. A. Y.\u2019s");
		expect(spelled("'h a y'")).toBe("'H. A. Y.'");
		expect(spelled("\u2018h a y\u2019")).toBe("\u2018H. A. Y.\u2019");
		expect(spelled("don't a b")).toBe("don't A. B.");
	});

	test("are only the runs the caller marks as spellings", () => {
		expect(
			spellOutLetterRuns(
				"Take vitamin D a day, h a y",
				"en-US",
				(start) => start > 20,
			)?.text,
		).toBe("Take vitamin D a day, H. A. Y.");
		expect(spellOutLetterRuns("h a y", "en-US", () => false)).toBeNull();
	});

	test("are spelled apart from shown letters beside them", () => {
		expect(
			spellOutLetterRuns("I have a h a y.", "en-US", (start) => start > 8)
				?.text,
		).toBe("I have a H. A. Y.");
		expect(
			spellOutLetterRuns("the d o g a bone", "en-US", (start) => start < 10)
				?.text,
		).toBe("the D. O. G. a bone");
	});

	test("are read as written outside English, and any English tag reads", () => {
		expect(spelled("h a y", "es-ES")).toBeNull();
		expect(spelled("h a y", "en_US")).toBe("H. A. Y.");
		expect(spelled("h a y", "en_US_POSIX")).toBe("H. A. Y.");
		expect(spelled("h a y", " en-US.UTF-8")).toBe("H. A. Y.");
	});

	test("map every character of the initials back to the spelling", () => {
		const text = "is h a y.";
		const result = spellOutLetterRuns(text, "en-US", () => true);
		if (!result) throw new Error("expected a spelling");
		const sources = [...result.text].map(
			(_, index) => text[result.sourceIndexOf(index)],
		);
		expect(result.text).toBe("is H. A. Y.");
		expect(sources.join("")).toBe("is hh aa y.");
	});

	test("map letters outside the Basic Multilingual Plane unit by unit", () => {
		const text = "\u{1D465} \u{1D466} then q";
		const result = spellOutLetterRuns(text, "en-US", () => true);
		if (!result) throw new Error("expected a spelling");
		const then = result.text.indexOf("then");
		expect(
			text.slice(result.sourceIndexOf(then), result.sourceIndexOf(then + 4)),
		).toBe("then");
		expect(result.sourceIndexOf(result.text.length)).toBe(text.length);
	});
});

/** A provider that reports every word it is given as a boundary. */
class WordReportingImpl implements ITTSProviderImplementation {
	speakCalls: string[] = [];
	onWordBoundary?: (word: string, position: number, length?: number) => void;
	async speak(text: string): Promise<void> {
		this.speakCalls.push(text);
		for (const match of text.matchAll(/\S+/g)) {
			this.onWordBoundary?.(match[0], match.index ?? 0, match[0].length);
		}
	}
	pause(): void {}
	resume(): void {}
	stop(): void {}
	updateSettings(): void {}
}

class WordReportingProvider implements ITTSProvider {
	readonly providerId = "word-reporting";
	constructor(
		private impl: ITTSProviderImplementation,
		private capabilities: TTSProviderCapabilities,
	) {}
	async initialize(_config: TTSConfig): Promise<ITTSProviderImplementation> {
		return this.impl;
	}
	getCapabilities(): TTSProviderCapabilities {
		return this.capabilities;
	}
	destroy(): void {}
}

const SR_ONLY_CSS =
	".sr-only{position:absolute;display:block;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}";

const render = (markup: string): HTMLElement => {
	const style = document.createElement("style");
	style.textContent = SR_ONLY_CSS;
	const root = document.createElement("div");
	root.innerHTML = markup;
	document.body.append(style, root);
	return root;
};

// A highlight of an alternate's words paints the pair, so it shows the word.
const pair = (word: string) => `${word}${word.split("").join(" ")}`;

const choice = (word: string) =>
	`<span class="lrn-qe-aria-label-widget"><span aria-hidden="true">${word}</span><span class="sr-only">${word.split("").join(" ")}</span></span>`;

beforeAll(() => {
	if (!GlobalRegistrator.isRegistered) GlobalRegistrator.register();
});

afterEach(() => {
	document.body.replaceChildren();
});

afterAll(() => {
	if (GlobalRegistrator.isRegistered) GlobalRegistrator.unregister();
});

class SegmentReportingImpl extends WordReportingImpl {
	segmentCalls: string[] = [];
	async speakSegments(segments: TTSSpeechSegment[]): Promise<void> {
		for (const segment of segments) {
			this.segmentCalls.push(segment.text);
			for (const match of segment.text.matchAll(/\S+/g)) {
				this.onWordBoundary?.(
					match[0],
					segment.startOffset + (match.index ?? 0),
					match[0].length,
				);
			}
		}
	}
}

/**
 * A provider that plays each segment as one clip without speech marks, the way
 * a server read does when its responses carry none.
 */
class WordlessClipImpl extends WordReportingImpl {
	segmentCalls: string[] = [];
	onPlaybackStart?: (playback?: TTSPlaybackStart) => void;
	onClip?: (index: number) => Promise<void>;
	private run = 0;
	async speakSegments(segments: TTSSpeechSegment[]): Promise<void> {
		const run = ++this.run;
		for (const [index, segment] of segments.entries()) {
			if (run !== this.run) return;
			this.segmentCalls.push(segment.text);
			this.onPlaybackStart?.({
				planRange: {
					start: segment.startOffset,
					end: segment.startOffset + segment.text.trimEnd().length,
				},
				wordBoundaries: false,
			});
			await this.onClip?.(index);
		}
	}
	stop(): void {
		this.run++;
	}
}

describe("read-aloud of spelled-out words", () => {
	const newService = async (
		impl: WordReportingImpl = new WordReportingImpl(),
		capabilities: TTSProviderCapabilities = { supportsWordBoundary: true },
		highlight = true,
	) => {
		const service = new TTSService();
		await service.initialize(new WordReportingProvider(impl, capabilities));
		const highlighted: string[] = [];
		const sentences: string[] = [];
		if (highlight) {
			service.setHighlightCoordinator({
				highlightTTSWord: (ranges: Range[]) => {
					highlighted.push(ranges.join(""));
				},
				highlightTTSSentence: (ranges: Range[]) => {
					sentences.push(ranges.join(""));
				},
				clearTTS: () => {},
				clearTTSWord: () => {},
			} as any);
		}
		return { impl, service, highlighted, sentences };
	};

	test("reads a screen-reader alternate's spelling by letter name", async () => {
		const { impl, service } = await newService();
		const root = render(
			`<ul><li>${choice("hay")}</li><li>${choice("hai")}</li><li>${choice("hae")}</li></ul>`,
		);

		await service.speak(root);

		expect(impl.speakCalls).toEqual(["H. A. Y.", "H. A. I.", "H. A. E."]);
	});

	test("reads shown text as written, single letters and all", async () => {
		const { impl, service } = await newService();
		const element = render("Take vitamin D a day. Spell it h a y.");

		await service.speak(element);

		expect(impl.speakCalls).toEqual(["Take vitamin D a day. Spell it h a y."]);
	});

	test("spells an alternate beside shown one-letter words", async () => {
		const { impl, service } = await newService();
		const blank = (word: string) =>
			`<span class="cloze-marker pie-blank-slot"><span aria-hidden="true">${word}</span><span class="sr-only">${word.split("").join(" ")}</span></span>`;
		const root = render(
			`<p>I have a ${blank("hay")}.</p><p>Give the ${blank("dog")} a bone.</p>`,
		);

		await service.speak(root);

		expect(impl.speakCalls.join(" ")).toBe(
			"I have a H. A. Y. Give the D. O. G. a bone.",
		);
	});

	test("highlights the shown word an alternate's initials stand for", async () => {
		const { impl, service, highlighted } = await newService();
		const root = render(`<p>Spell ${choice("hay")} now.</p>`);

		await service.speak(root);

		expect(impl.speakCalls).toEqual(["Spell H. A. Y. now."]);
		expect(highlighted).toEqual([
			"Spell",
			pair("hay"),
			pair("hay"),
			pair("hay"),
			"now.",
		]);
	});

	test("spells an alternate on a provider given the read's segments", async () => {
		const impl = new SegmentReportingImpl();
		const { service, highlighted } = await newService(impl, {
			supportsWordBoundary: true,
			defaultHighlightMode: "word",
		});
		const root = render(
			`<p>First ${choice("hay")}.</p><p>Then ${choice("fed")}.</p>`,
		);

		await service.speak(root);

		expect(impl.segmentCalls.join(" ")).toContain("H. A. Y.");
		expect(impl.segmentCalls.join(" ")).toContain("F. E. D.");
		expect(highlighted).toEqual([
			"First",
			pair("hay"),
			pair("hay"),
			`${pair("hay")}.`,
			"Then",
			pair("fed"),
			pair("fed"),
			`${pair("fed")}.`,
		]);
	});

	test("highlights and seeks a wordless clip after an alternate in the read's own text", async () => {
		const impl = new WordlessClipImpl();
		const { service, sentences } = await newService(impl, {
			supportsWordBoundary: true,
			defaultHighlightMode: "word",
		});
		const root = render(
			`<p>Pick ${choice("hay")}, ${choice("dog")} or ${choice("cat")}.</p><p>Go.</p><p>Then press next.</p><p>Last one.</p>`,
		);
		let seeked = false;
		impl.onClip = async (index) => {
			if (index !== 1 || seeked) return;
			seeked = true;
			await service.seekForward();
		};

		await service.speak(root);
		await new Promise((resolve) => setTimeout(resolve, 50));

		expect(impl.segmentCalls[0]).toContain("H. A. Y.");
		expect([...new Set(sentences)]).toEqual([
			`Pick ${pair("hay")}, ${pair("dog")} or ${pair("cat")}.`,
			"Go.",
			"Then press next.",
			"Last one.",
		]);
		// The seek during "Go." restarts at the paragraph after it.
		expect(impl.segmentCalls.slice(1, 3)).toEqual(["Go.", "Then press next."]);
	});

	test("highlights each word on a provider given the read's segments", async () => {
		const impl = new SegmentReportingImpl();
		const { service, highlighted } = await newService(impl, {
			supportsWordBoundary: true,
			defaultHighlightMode: "word",
		});
		const root = render("<p>First one two.</p><p>Then three four.</p>");

		await service.speak(root);

		expect(highlighted).toEqual([
			"First",
			"one",
			"two.",
			"Then",
			"three",
			"four.",
		]);
	});

	test("spells an alternate in a read without highlighting", async () => {
		const { impl, service } = await newService(undefined, undefined, false);
		const root = render(`<p>Spell ${choice("hay")}</p>`);

		await service.speak(root);

		expect(impl.speakCalls).toEqual(["Spell H. A. Y."]);
	});

	test("splits initials that outgrow the provider's limit", async () => {
		const { impl, service, highlighted } = await newService(undefined, {
			supportsWordBoundary: true,
			maxTextLength: 12,
		});
		const root = render(`<p>Say ${choice("hay")}!</p>`);

		await service.speak(root);

		expect(impl.speakCalls.join(" ")).toContain("H. A.");
		expect(impl.speakCalls.every((call) => call.length <= 12)).toBe(true);
		expect(highlighted).toEqual([
			"Say",
			pair("hay"),
			pair("hay"),
			`${pair("hay")}!`,
		]);
	});

	test("spells an alternate in text read between catalog nodes", async () => {
		const { impl, service } = await newService();
		const context = {
			ownerKind: "itemModel",
			itemId: "item-1",
			canonicalItemId: "item-1",
			modelId: "q1",
		} as const;
		const resolver = new AccessibilityCatalogResolver();
		resolver.registerCatalogs(context, [
			{
				identifier: "q1-prompt",
				cards: [
					{ catalog: "spoken", language: "en-US", content: "the prompt" },
				],
			},
		]);
		service.setCatalogResolver(resolver);
		const root = render(
			`<p><span data-catalog-idref="q1-prompt">Prompt</span> Spell ${choice("hay")} or D a day.</p>`,
		);

		await service.speak(root, { language: "en-US", catalogContext: context });

		expect(impl.speakCalls).toEqual([
			"the prompt",
			"Spell H. A. Y. or D a day.",
		]);
	});

	test("reads content whose language tag is unusual", async () => {
		const { impl, service } = await newService();
		const root = render(`<p lang="en_US_POSIX">Spell ${choice("hay")}</p>`);

		await service.speak(root);

		expect(impl.speakCalls).toEqual(["Spell H. A. Y."]);
	});
});
