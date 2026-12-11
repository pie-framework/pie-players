import { GlobalRegistrator } from "@happy-dom/global-registrator";
import type { ITTSProvider, TTSProviderCapabilities } from "@pie-players/pie-tts";
import {
	afterAll,
	afterEach,
	beforeAll,
	beforeEach,
	describe,
	expect,
	spyOn,
	test,
} from "bun:test";
import { ToolkitCoordinator } from "../src/services/ToolkitCoordinator.js";
import { ToolRegistry } from "../src/services/ToolRegistry.js";
import { TTSService } from "../src/services/TTSService.js";
import {
	BrowserTTSProvider,
	browserFallbackConfig,
} from "../src/services/tts/browser-provider.js";
import { contentWith } from "./fixtures/read-aloud-content.js";

beforeAll(() => {
	if (!GlobalRegistrator.isRegistered) {
		GlobalRegistrator.register();
	}
});

afterAll(() => {
	if (GlobalRegistrator.isRegistered) {
		GlobalRegistrator.unregister();
	}
});

/**
 * Browser speech standing in for another provider, and browser speech of an
 * SSML document. A vendor voice such as Polly's "Joanna" resolves to no browser
 * voice, and the Web Speech API reads SSML tags aloud.
 */

type Boundary = { name: string; charIndex: number; charLength: number };

class FakeUtterance {
	text: string;
	voice: SpeechSynthesisVoice | null = null;
	lang = "";
	rate = 1;
	pitch = 1;
	volume = 1;
	onstart: (() => void) | null = null;
	onend: (() => void) | null = null;
	onerror: ((event: { error: string }) => void) | null = null;
	onpause: (() => void) | null = null;
	onresume: (() => void) | null = null;
	onboundary: ((event: Boundary) => void) | null = null;
	constructor(text: string) {
		this.text = text;
	}
}

const globals = globalThis as Record<string, unknown>;
const saved = {
	speechSynthesis: globals.speechSynthesis,
	SpeechSynthesisUtterance: globals.SpeechSynthesisUtterance,
};

let spoken: FakeUtterance[] = [];
let boundariesFor: (utterance: FakeUtterance) => Boundary[] = () => [];
let logSpy: ReturnType<typeof spyOn>;
let warnSpy: ReturnType<typeof spyOn>;

beforeEach(() => {
	spoken = [];
	boundariesFor = () => [];
	const synth = {
		getVoices: () => [
			{
				name: "Test Voice",
				voiceURI: "test-voice",
				lang: "en-US",
				default: true,
				localService: true,
			},
		],
		speak: (utterance: FakeUtterance) => {
			spoken.push(utterance);
			utterance.onstart?.();
			for (const boundary of boundariesFor(utterance)) {
				utterance.onboundary?.(boundary);
			}
			utterance.onend?.();
		},
		cancel: () => {},
		pause: () => {},
		resume: () => {},
	};
	// The registered window is `globalThis`, so this is `window.speechSynthesis`.
	globals.speechSynthesis = synth;
	globals.SpeechSynthesisUtterance = FakeUtterance;
	logSpy = spyOn(console, "log").mockImplementation(() => {});
	warnSpy = spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
	logSpy.mockRestore();
	warnSpy.mockRestore();
	for (const [key, value] of Object.entries(saved)) {
		if (value === undefined) delete globals[key];
		else globals[key] = value;
	}
});

const wordAt = (text: string, word: string): Boundary => ({
	name: "word",
	charIndex: text.indexOf(word),
	charLength: word.length,
});

describe("browserFallbackConfig", () => {
	test("keeps portable settings and drops the voice and vendor options", () => {
		const telemetry = () => {};
		expect(
			browserFallbackConfig({
				voice: "Joanna",
				rate: 1.2,
				pitch: 0.9,
				volume: 0.7,
				mathTokenHighlighting: false,
				answerBlanks: "pause",
				providerOptions: {
					engine: "neural",
					speechMarkTypes: ["word"],
					lang_id: "en",
					highlightMode: "word",
					locale: "en-US",
					mathSpeech: { domain: "clearspeak" },
					__pieTelemetry: telemetry,
				},
			}),
		).toEqual({
			rate: 1.2,
			pitch: 0.9,
			volume: 0.7,
			mathTokenHighlighting: false,
			answerBlanks: "pause",
			providerOptions: {
				highlightMode: "word",
				locale: "en-US",
				mathSpeech: { domain: "clearspeak" },
				__pieTelemetry: telemetry,
			},
		});
	});
});

describe("browser speech settings", () => {
	test("speaks at the configured pitch and volume, and at updated ones", async () => {
		const impl = await new BrowserTTSProvider().initialize({
			pitch: 0.8,
			volume: 0.5,
		});
		await impl.speak("First.");
		impl.updateSettings({ pitch: 1.4, volume: 0.9 });
		await impl.speak("Second.");

		expect(
			spoken.map(({ text, pitch, volume }) => ({ text, pitch, volume })),
		).toEqual([
			{ text: "First.", pitch: 0.8, volume: 0.5 },
			{ text: "Second.", pitch: 1.4, volume: 0.9 },
		]);
	});
});

describe("browser speech replacing another provider", () => {
	test("a Polly server backend with no tts provider speaks without the Polly voice", async () => {
		const coordinator = new ToolkitCoordinator({
			assessmentId: "polly-browser-fallback",
			eagerInit: false,
			toolRegistry: new ToolRegistry(),
			tools: {
				providers: {
					textToSpeech: {
						enabled: true,
						backend: "server",
						serverProvider: "polly",
						apiEndpoint: "/api/tts",
					},
				},
				placement: { item: ["textToSpeech"] },
			},
		});
		await coordinator.ensureTTSReady();

		await coordinator.ttsService.speak(contentWith("Hello there"));

		expect(spoken.map((utterance) => utterance.text)).toEqual(["Hello there"]);
	});
});

describe("a provider that fails to start", () => {
	test("rejects initialize and stays with its owner", async () => {
		let configuredDestroyed = 0;
		const configured: ITTSProvider = {
			providerId: "polly",
			initialize: async () => {
				throw new Error("init failed");
			},
			getCapabilities: () => ({}) as TTSProviderCapabilities,
			destroy() {
				configuredDestroyed += 1;
			},
		};
		const service = new TTSService();
		await expect(service.initialize(configured)).rejects.toThrow(
			"init failed",
		);
		await expect(service.speak(contentWith("Hello there"))).rejects.toThrow();
		expect(spoken).toEqual([]);

		service.releaseProvider();
		expect(configuredDestroyed).toBe(0);
	});
});

describe("browser speech of an SSML document", () => {
	const ssml =
		'<speak xml:lang="en-US">Question one.<break time="300ms"/>Pick a word.</speak>';

	test("voices the spoken text and reports boundaries in the document", async () => {
		boundariesFor = (utterance) => [wordAt(utterance.text, "Pick")];
		const impl = await new BrowserTTSProvider().initialize({
			providerOptions: { highlightMode: "word" },
		});
		const boundaries: unknown[] = [];
		impl.onWordBoundary = (word, position, length) => {
			boundaries.push({ word, position, length });
		};

		await impl.speak(ssml);

		expect(spoken.map((utterance) => utterance.text)).toEqual([
			"Question one. Pick a word.",
		]);
		expect(boundaries).toEqual([
			{ word: "Pick", position: ssml.indexOf("Pick"), length: 4 },
		]);
	});

	test("places a segment's boundaries after its start offset", async () => {
		boundariesFor = (utterance) => [wordAt(utterance.text, "word")];
		const impl = await new BrowserTTSProvider().initialize({
			providerOptions: { highlightMode: "word" },
		});
		const positions: number[] = [];
		impl.onWordBoundary = (_word, position) => {
			positions.push(position);
		};

		await impl.speakSegments?.([{ text: ssml, startOffset: 40 }]);

		expect(spoken.map((utterance) => utterance.text)).toEqual([
			"Question one. Pick a word.",
		]);
		expect(positions).toEqual([40 + ssml.indexOf("word")]);
	});

	test("passes text that only contains angle brackets through", async () => {
		const impl = await new BrowserTTSProvider().initialize({});

		await impl.speak("3 < 5 and 7 > 2");

		expect(spoken.map((utterance) => utterance.text)).toEqual([
			"3 < 5 and 7 > 2",
		]);
	});
});
