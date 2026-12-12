import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { afterAll, afterEach, beforeAll, expect, test } from "bun:test";
import { TTSService } from "../src/services/TTSService";
import { BrowserTTSProvider } from "../src/services/tts/browser-provider";

beforeAll(() => {
	if (!GlobalRegistrator.isRegistered) GlobalRegistrator.register();
});
afterAll(() => {
	if (GlobalRegistrator.isRegistered) GlobalRegistrator.unregister();
});

const saved = {
	speechSynthesis: (globalThis as any).speechSynthesis,
	utterance: (globalThis as any).SpeechSynthesisUtterance,
};
afterEach(() => {
	(globalThis as any).speechSynthesis = saved.speechSynthesis;
	(globalThis as any).SpeechSynthesisUtterance = saved.utterance;
	(window as any).speechSynthesis = saved.speechSynthesis;
	document.body.replaceChildren();
});

/** A speech engine that reports each word of an utterance as a boundary. */
const installEngine = () => {
	const utterances: string[] = [];
	class Utterance {
		lang = "";
		rate = 1;
		pitch = 1;
		volume = 1;
		voice: unknown = null;
		onstart: (() => void) | null = null;
		onend: (() => void) | null = null;
		onerror: ((event: unknown) => void) | null = null;
		onpause: (() => void) | null = null;
		onresume: (() => void) | null = null;
		onboundary: ((event: unknown) => void) | null = null;
		constructor(public text: string) {}
	}
	const synth = {
		speaking: false,
		paused: false,
		pending: false,
		getVoices: () => [],
		speak: (utterance: Utterance) => {
			utterances.push(utterance.text);
			queueMicrotask(() => {
				utterance.onstart?.();
				for (const match of utterance.text.matchAll(/\S+/g)) {
					utterance.onboundary?.({
						name: "word",
						charIndex: match.index ?? 0,
						charLength: match[0].length,
					});
				}
				utterance.onend?.();
			});
		},
		cancel: () => {},
		pause: () => {},
		resume: () => {},
		addEventListener: () => {},
		removeEventListener: () => {},
	};
	(globalThis as any).speechSynthesis = synth;
	(window as any).speechSynthesis = synth;
	(globalThis as any).SpeechSynthesisUtterance = Utterance;
	return utterances;
};

test("the browser voice highlights each word across a read of several segments", async () => {
	const utterances = installEngine();
	const service = new TTSService();
	await service.initialize(new BrowserTTSProvider(), {
		providerOptions: { highlightMode: "word" },
	} as any);
	const words: string[] = [];
	service.setHighlightCoordinator({
		highlightTTSWord: (ranges: Range[]) => words.push(ranges.join("")),
		highlightTTSSentence: () => {},
		clearTTS: () => {},
		clearTTSWord: () => {},
	} as any);
	const root = document.createElement("div");
	root.innerHTML = "<p>I am here.</p><p>I am going to the store.</p>";
	document.body.append(root);

	await service.speak(root);

	// One utterance per segment, so the second segment's words sit past its start.
	expect(utterances).toEqual(["I am here.", "I am going to the store."]);
	expect(words).toEqual([
		"I",
		"am",
		"here.",
		"I",
		"am",
		"going",
		"to",
		"the",
		"store.",
	]);
});
