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
	TTSProviderCapabilities,
} from "@pie-players/pie-tts";
import { TTSService } from "../src/services/TTSService";
import { spellOutLetterRuns } from "../src/services/tts/spelled-letters";

const spelled = (text: string, locale = "en-US") =>
	spellOutLetterRuns(text, locale)?.text ?? null;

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
	});

	test("are read as written outside English", () => {
		expect(spelled("h a y", "es-ES")).toBeNull();
		expect(spelled("h a y", "en_US")).toBe("H. A. Y.");
	});

	test("map every character of the initials back to the spelling", () => {
		const text = "is h a y.";
		const result = spellOutLetterRuns(text, "en-US");
		if (!result) throw new Error("expected a spelling");
		const sources = [...result.text].map(
			(_, index) => text[result.sourceIndexOf(index)],
		);
		expect(result.text).toBe("is H. A. Y.");
		expect(sources.join("")).toBe("is hh aa y.");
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
	constructor(private impl: ITTSProviderImplementation) {}
	async initialize(_config: TTSConfig): Promise<ITTSProviderImplementation> {
		return this.impl;
	}
	getCapabilities(): TTSProviderCapabilities {
		return { supportsWordBoundary: true };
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

describe("read-aloud of spelled-out words", () => {
	const newService = async () => {
		const impl = new WordReportingImpl();
		const service = new TTSService();
		await service.initialize(new WordReportingProvider(impl));
		const highlighted: string[] = [];
		service.setHighlightCoordinator({
			highlightTTSWord: (ranges: Range[]) => {
				highlighted.push(ranges.join(""));
			},
			highlightTTSSentence: () => {},
			clearTTS: () => {},
		} as any);
		return { impl, service, highlighted };
	};

	test("gives the provider initials and highlights the letters they stand for", async () => {
		const { impl, service, highlighted } = await newService();
		const element = document.createElement("div");
		element.textContent = "Spell it h a y.";
		document.body.append(element);

		await service.speak(element);

		expect(impl.speakCalls).toEqual(["Spell it H. A. Y."]);
		expect(highlighted).toEqual(["Spell", "it", "h", "a", "y."]);
	});

	test("reads a screen-reader alternate's spelling by letter name", async () => {
		const { impl, service } = await newService();
		const root = render(
			`<ul><li>${choice("hay")}</li><li>${choice("hai")}</li><li>${choice("hae")}</li></ul>`,
		);

		await service.speak(root);

		expect(impl.speakCalls).toEqual(["H. A. Y.", "H. A. I.", "H. A. E."]);
	});
});
