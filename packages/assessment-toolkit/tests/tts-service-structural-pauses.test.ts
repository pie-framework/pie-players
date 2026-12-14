import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { PlaybackState, TTSService } from "../src/services/TTSService";
import { collectVisibleTextAndMap } from "../src/services/tts/text-processing";
import { contentWith as contentOf } from "./fixtures/read-aloud-content";
import type {
	ITTSProvider,
	ITTSProviderImplementation,
	TTSSpeechSegment,
	TTSConfig,
	TTSProviderCapabilities,
} from "@pie-players/pie-tts";

let realDocument: Document;

beforeAll(() => {
	if (!GlobalRegistrator.isRegistered) {
		GlobalRegistrator.register();
	}
	realDocument = document;
});

afterAll(() => {
	if (GlobalRegistrator.isRegistered) {
		GlobalRegistrator.unregister();
	}
});

// Several tests swap `globalThis.document` for a stub before they speak.
const contentWith = (text: string): Element => contentOf(text, realDocument);

// A position map over one text node, so visible index i is the node's offset i.
const visibleMapOver = (text: string) => {
	const node = realDocument.createTextNode(text);
	realDocument.body.append(node);
	return new Map(
		Array.from(text, (_, offset) => [offset, { node, offset }] as const),
	);
};

// The generated math speech chunks for `markup`, each with its pause after it,
// with every equation spoken as "x".
const mathChunksOf = async (markup: string): Promise<Array<[string, number]>> => {
	const service = new TTSService();
	(service as any).generatedMathSpeechResolver = async () => ({
		speechText: "x",
		usedMathSpeech: true,
		usedFallback: false,
	});
	const root = realDocument.createElement("div");
	root.innerHTML = markup;
	realDocument.body.append(root);
	try {
		const { speechChunks } = await (
			service as any
		).resolveGeneratedSpeechContent(root, "", "en-US");
		return speechChunks.map(
			(chunk: { speechText: string; pauseMsAfter?: number }) => [
				chunk.speechText,
				chunk.pauseMsAfter ?? 0,
			],
		);
	} finally {
		root.remove();
	}
};

// The speech plan for `markup`, laid out in the real DOM so blocks are told
// from inline markup by their computed display, as in a browser.
const speechPlanOf = (markup: string): TTSSpeechSegment[] => {
	const service = new TTSService();
	const root = realDocument.createElement("div");
	root.innerHTML = markup;
	realDocument.body.append(root);
	try {
		const { text } = collectVisibleTextAndMap(
			root,
			(service as any).getTextProcessingOptions("en-US"),
		);
		return (service as any).createSpeechPlan(root, text, 0, "en-US");
	} finally {
		root.remove();
	}
};

class MockTTSImpl implements ITTSProviderImplementation {
	public speakCalls: string[] = [];
	public segmentCalls: TTSSpeechSegment[][] = [];
	public stopCalls = 0;
	public settingsUpdates: Partial<TTSConfig>[] = [];
	public onWordBoundary?: (
		word: string,
		position: number,
		length?: number,
	) => void;

	constructor(private supportsSegments = true) {}

	async speak(text: string): Promise<void> {
		this.speakCalls.push(text);
		this.onWordBoundary?.("word", 0, 4);
	}

	async speakSegments(segments: TTSSpeechSegment[]): Promise<void> {
		if (!this.supportsSegments) {
			throw new Error("speakSegments is not supported by this mock");
		}
		this.segmentCalls.push(segments);
		const first = segments[0];
		if (first) {
			this.onWordBoundary?.("word", first.startOffset, 4);
		}
	}

	pause(): void {}
	resume(): void {}
	stop(): void {
		this.stopCalls += 1;
	}
	updateSettings(settings: Partial<TTSConfig>): void {
		this.settingsUpdates.push(settings);
	}
}

class PlaybackStartAwareMockTTSImpl extends MockTTSImpl {
	onPlaybackStart: ITTSProviderImplementation["onPlaybackStart"] = undefined;
	private resolveSpeech: (() => void) | null = null;
	private rejectSpeech: ((error: Error) => void) | null = null;

	constructor() {
		super(false);
	}

	override async speak(text: string): Promise<void> {
		this.speakCalls.push(text);
		await new Promise<void>((resolve, reject) => {
			this.resolveSpeech = resolve;
			this.rejectSpeech = reject;
		});
	}

	start(): void {
		this.onPlaybackStart?.();
	}

	finish(): void {
		this.resolveSpeech?.();
		this.resolveSpeech = null;
		this.rejectSpeech = null;
	}

	fail(error: Error): void {
		this.rejectSpeech?.(error);
		this.resolveSpeech = null;
		this.rejectSpeech = null;
	}
}

const waitForSpeakCall = async (impl: MockTTSImpl): Promise<void> => {
	for (let attempt = 0; attempt < 50; attempt++) {
		if (impl.speakCalls.length > 0) return;
		await Promise.resolve();
	}
	throw new Error("TTS provider was not called");
};

const waitForSettingsUpdateCount = async (
	impl: MockTTSImpl,
	count: number,
): Promise<void> => {
	for (let attempt = 0; attempt < 50; attempt++) {
		if (impl.settingsUpdates.length >= count) return;
		await Promise.resolve();
	}
	throw new Error(`TTS provider did not receive ${count} settings update(s)`);
};

// Stubs the visible text the generated-speech path collects from the content
// element. The guard fails the test when the seam is renamed, so the stub cannot
// silently miss.
const stubGeneratedVisibleText = (
	service: TTSService,
	visibleText: string,
): void => {
	expect(typeof (service as any).resolveGeneratedSpeechContent).toBe(
		"function",
	);
	(service as any).resolveGeneratedSpeechContent = async () => ({
		contentToSpeak: visibleText,
		speechText: visibleText,
		visibleText,
		highlightText: visibleText,
		normalizedText: visibleText,
		containsMathMarkup: false,
		speechMatchesVisibleText: true,
	});
};

class MockTTSProvider implements ITTSProvider {
	readonly providerId: string;

	constructor(
		private impl: ITTSProviderImplementation,
		providerId = "mock",
		private supportsWordBoundary = true,
	) {
		this.providerId = providerId;
	}

	async initialize(_config: TTSConfig): Promise<ITTSProviderImplementation> {
		return this.impl;
	}
	getCapabilities(): TTSProviderCapabilities {
		return {
			supportsWordBoundary: this.supportsWordBoundary,
		};
	}
	destroy(): void {}
}

describe("TTSService structural pauses", () => {
	test("creates boundaries for each sibling list item", () => {
		const service = new TTSService();
		(service as any).ttsConfig = {
			providerOptions: {
				structuralPauses: {
					baseMs: 280,
					units: { section: 1 },
					minMs: 0,
					maxMs: 2000,
				},
			},
		};

		const originalDocument = (globalThis as any).document;
		const originalNodeFilter = (globalThis as any).NodeFilter;
		const originalWindow = (globalThis as any).window;

		// Shaped as far as the flat-tree walk reads it.
		const makeElement = (tag: string, parent: any = null) => {
			const element: any = {
				nodeType: 1,
				tagName: tag,
				localName: tag.toLowerCase(),
				parentNode: parent,
				parentElement: parent,
				childNodes: [],
				hidden: false,
				getAttribute: () => null,
				hasAttribute: () => false,
				classList: { contains: () => false },
			};
			parent?.childNodes.push(element);
			return element as Element;
		};
		const root = makeElement("DIV");
		const items = [
			"A. Chlorophyll and carbon dioxide ",
			"B. Oxygen and glucose ",
			"C. Carbon dioxide and energy ",
			"D. Oxygen and starch",
		];
		for (const textContent of items) {
			const li: any = makeElement("LI", root);
			li.childNodes.push({
				nodeType: 3,
				textContent,
				data: textContent,
				parentNode: li,
				parentElement: li,
			});
		}
		(globalThis as any).document = {};
		(globalThis as any).window = undefined;

		try {
			const text =
				"A. Chlorophyll and carbon dioxide B. Oxygen and glucose C. Carbon dioxide and energy D. Oxygen and starch";
			const segments = (service as any).createSpeechPlan(root, text, 0, "en-US");
			expect(segments.map((s: any) => s.text)).toEqual([
				"A. Chlorophyll and carbon dioxide",
				"B. Oxygen and glucose",
				"C. Carbon dioxide and energy",
				"D. Oxygen and starch",
			]);
		} finally {
			(globalThis as any).document = originalDocument;
			(globalThis as any).NodeFilter = originalNodeFilter;
			(globalThis as any).window = originalWindow;
		}
	});

	// Inline markup starts a new text node in the same block. Cutting there paused
	// the speech before an underlined word, mid-sentence.
	test("keeps inline markup in a block in one segment", () => {
		const segments = speechPlanOf(
			"<div>A mother bear has <u>cubs</u>. They are <i>small</i>. The mother gives them food.</div>",
		);
		expect(segments.map((segment) => segment.text)).toEqual([
			"A mother bear has cubs. They are small. The mother gives them food.",
		]);
	});

	test("cuts where the text enters another block, and only there", () => {
		const segments = speechPlanOf(
			"<p>A mother bear has <u>cubs</u>. They are small.</p><p>What are <i>cubs</i>?</p>",
		);
		expect(segments.map((segment) => segment.text)).toEqual([
			"A mother bear has cubs. They are small.",
			"What are cubs?",
		]);
		expect(segments[0].pauseMsAfter).toBeGreaterThan(0);
	});

	test("cuts at the first word of a block that opens with collapsed whitespace", () => {
		const segments = speechPlanOf("<p>one </p><p>\n<b>two</b> three</p>");
		expect(segments.map((segment) => segment.text)).toEqual([
			"one",
			"two three",
		]);
	});

	test("pauses at a <br>, and speaks the lines it breaks apart", () => {
		const segments = speechPlanOf(
			"<div>A mother bear has <u>cubs</u>. They are small. The mother gives them food.<br /><br />What are <i>cubs</i>?</div>",
		);
		expect(segments.map((segment) => segment.text)).toEqual([
			"A mother bear has cubs. They are small. The mother gives them food.",
			"What are cubs?",
		]);
		expect(segments[0].pauseMsAfter).toBeGreaterThan(0);
	});

	test("pauses at a <br> that ends a line without punctuation", () => {
		const segments = speechPlanOf(
			"<div>Roses are red<br />Violets are blue</div>",
		);
		expect(segments.map((segment) => segment.text)).toEqual([
			"Roses are red",
			"Violets are blue",
		]);
		expect(segments[0].pauseMsAfter).toBeGreaterThan(0);
	});

	// An empty answer blank has no text, so the speech ran through it: "I am going
	// to the car" (PIE-1778). Its screen-reader text stays unspoken.
	const emptyBlank =
		'<span data-tts-break-ms="600"><span aria-hidden="true">&nbsp;</span><span class="sr-only">(blank)</span></span>';

	test("pauses for its authored time at an empty data-tts-break-ms element", () => {
		const segments = speechPlanOf(
			`<p>I am going to ${emptyBlank} the car.</p>`,
		);
		expect(segments.map((segment) => segment.text)).toEqual([
			"I am going to",
			"the car.",
		]);
		expect(segments[0].pauseMsAfter).toBe(600);
	});

	test("separates the words around an empty data-tts-break-ms element", () => {
		const segments = speechPlanOf(`<p>going to${emptyBlank}the car.</p>`);
		expect(segments.map((segment) => segment.text)).toEqual([
			"going to",
			"the car.",
		]);
	});

	test("adds no pause for a hidden empty data-tts-break-ms element", () => {
		const segments = speechPlanOf(
			'<p>I am going to <span aria-hidden="true" data-tts-break-ms="600"></span> the car.</p>',
		);
		expect(segments.map((segment) => segment.text)).toEqual([
			"I am going to the car.",
		]);
	});

	test("speaks punctuation after an empty data-tts-break-ms element before the pause", () => {
		const segments = speechPlanOf(
			`<p>I am going to ${emptyBlank}, then home. Next ${emptyBlank}.</p>`,
		);
		expect(segments.map((segment) => segment.text)).toEqual([
			"I am going to,",
			"then home. Next.",
		]);
		expect(segments[0].pauseMsAfter).toBe(600);
	});

	test("keeps a straight quote after an empty data-tts-break-ms element with the words before it", () => {
		const segments = speechPlanOf(
			`<p>He said "go to ${emptyBlank}" loudly, "${emptyBlank} now".</p>`,
		);
		expect(segments.map((segment) => segment.text)).toEqual([
			'He said "go to "',
			'loudly, "',
			'now".',
		]);
	});

	test("leaves a possessive or a decimal after an empty data-tts-break-ms element to the words after it", () => {
		const segments = speechPlanOf(
			`<p>The ${emptyBlank}'s owner is ${emptyBlank}.5 metres tall.</p>`,
		);
		expect(segments.map((segment) => segment.text)).toEqual([
			"The",
			"'s owner is",
			".5 metres tall.",
		]);
	});

	test("keeps a spaced period after an empty data-tts-break-ms element with the words before it", () => {
		const segments = speechPlanOf(
			`<p>I am going to${emptyBlank} . Next one.</p>`,
		);
		expect(segments.map((segment) => segment.text)).toEqual([
			"I am going to.",
			"Next one.",
		]);
	});

	test("speaks no punctuation alone between empty data-tts-break-ms elements", () => {
		const segments = speechPlanOf(
			`<p>The colors are ${emptyBlank}, ${emptyBlank}, and ${emptyBlank}.</p>`,
		);
		expect(segments.map((segment) => segment.text)).toEqual([
			"The colors are,,",
			"and.",
		]);
		expect(segments[0].pauseMsAfter).toBe(600);
	});

	// mc-populated-blank draws a space on each side of its blank and splits the
	// template's `<p>` around it, so a sentence that ends at the blank leaves
	// ` .` after it, which a voice reads as "dot" (PIE-1821).
	const blankSentence = (blank: string) =>
		`<div><p style="display:inline">The coach spoke, and wild </p>${blank} .<p style="display:inline"></p></div>`;

	test("reads a spaced period after an empty blank with the words before it", () => {
		const segments = speechPlanOf(blankSentence(emptyBlank));
		expect(segments.map((segment) => segment.text)).toEqual([
			"The coach spoke, and wild.",
		]);
	});

	test("reads a spaced period after a filled blank with its answer", () => {
		const segments = speechPlanOf(
			blankSentence("<span><span>gesticulating</span></span>"),
		);
		expect(segments.map((segment) => segment.text)).toEqual([
			"The coach spoke, and wild gesticulating.",
		]);
	});

	test("maps a period it reads with the word before it to that period", () => {
		const root = realDocument.createElement("div");
		root.innerHTML = "<p>Bees live in a hive . It is .5 metres tall.</p>";
		realDocument.body.append(root);
		try {
			const { text, map } = collectVisibleTextAndMap(root);
			expect(text).toBe("Bees live in a hive. It is .5 metres tall.");
			const node = root.querySelector("p")?.firstChild as Text;
			expect(map.get(text.indexOf("."))).toEqual({ node, offset: 20 });
			expect(map.get(text.indexOf("It"))).toEqual({ node, offset: 22 });
		} finally {
			root.remove();
		}
	});

	test("keeps a block holding only a mark as its own segment", () => {
		const segments = speechPlanOf(
			`<p>Where is my hat${emptyBlank}</p><div>.</div><div>?</div><div>!</div><ul><li>3</li><li>?</li></ul>`,
		);
		expect(segments.map((segment) => segment.text)).toEqual([
			"Where is my hat",
			".",
			"?",
			"!",
			"3",
			"?",
		]);
		expect(segments[0].pauseMsAfter).toBe(600);
		expect(segments[1].pauseMsAfter).toBeGreaterThan(0);
	});

	test("pauses once, for the longer time, at two boundaries with only space between them", () => {
		const segments = speechPlanOf(
			`<p><span data-tts-break-ms="180">will</span> ${emptyBlank}go</p>`,
		);
		expect(segments.map((segment) => segment.text)).toEqual(["will", "go"]);
		expect(segments[0].pauseMsAfter).toBe(600);
	});

	test("pauses at blocks and an empty data-tts-break-ms element in generated math speech", async () => {
		const chunks = await mathChunksOf(
			`<p>Let <math><mi>x</mi></math> be a number.</p><p>I am going to ${emptyBlank} the car.</p>`,
		);
		expect(chunks.map(([text]) => text)).toEqual([
			"Let",
			"x",
			"be a number.",
			"I am going to",
			"the car.",
		]);
		expect(chunks[2][1]).toBeGreaterThan(0);
		expect(chunks[3][1]).toBe(600);
		expect(chunks[4][1]).toBe(0);
	});

	test("pauses before a block's first equation in generated math speech", async () => {
		// MathJax CHTML draws glyphs with CSS, so its output holds no spoken text.
		const equation = (mi: string) =>
			`<mjx-container><mjx-math aria-hidden="true"><mjx-mi><mjx-c></mjx-c></mjx-mi></mjx-math><mjx-assistive-mml style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(1px,1px,1px,1px)"><math><mi>${mi}</mi></math></mjx-assistive-mml></mjx-container>`;
		const chunks = await mathChunksOf(
			`<p>Ana ate part of a pizza.</p><p>${equation("a")} of the pizza is left.</p><div>${equation("b")}</div><div>${equation("c")}</div>`,
		);
		expect(chunks.map(([text]) => text)).toEqual([
			"Ana ate part of a pizza.",
			"x",
			"of the pizza is left.",
			"x",
			"x",
		]);
		expect(chunks[0][1]).toBeGreaterThan(0);
		expect(chunks[1][1]).toBe(0);
		expect(chunks[2][1]).toBeGreaterThan(0);
		expect(chunks[3][1]).toBeGreaterThan(0);
	});

	test("speaks a period after an empty data-tts-break-ms element before the pause in generated math speech", async () => {
		const chunks = await mathChunksOf(
			`<p>Solve <math><mi>x</mi></math> by ${emptyBlank}. Then stop.</p>`,
		);
		expect(chunks.map(([text]) => text)).toEqual([
			"Solve",
			"x",
			"by.",
			"Then stop.",
		]);
		expect(chunks[2][1]).toBe(600);
	});

	// A filled blank is an inline-grid box whose answer `<p>` lays out as a block.
	test("reads a filled blank inside the sentence", () => {
		const segments = speechPlanOf(
			'<div>I am going to <span style="display:inline-grid"><span style="display:flex"><p>drive</p></span></span> the car.</div>',
		);
		expect(segments.map((segment) => segment.text)).toEqual([
			"I am going to drive the car.",
		]);
	});

	test("pauses between the blocks of an inline-block box holding several", () => {
		const segments = speechPlanOf(
			'<div><span style="display:inline-block"><p>Para one.</p><p>Para two.</p></span></div>',
		);
		expect(segments.map((segment) => segment.text)).toEqual([
			"Para one.",
			"Para two.",
		]);
		expect(segments[0].pauseMsAfter).toBeGreaterThan(0);
	});

	test("uses speech plan for generated content and scales pauses by rate", async () => {
		const impl = new MockTTSImpl(true);
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl), {
			rate: 2,
			providerOptions: {
				structuralPauses: {
					baseMs: 320,
					units: { section: 1 },
				},
			},
		});

		const pauseMs = (service as any).resolvePauseMsFromUnits(1);
		expect(pauseMs).toBe(160);

		(service as any).createSpeechPlan = () =>
			[
				{ text: "Title", startOffset: 0, pauseMsAfter: pauseMs },
				{ text: "Body", startOffset: 6, pauseMsAfter: 0 },
			] as TTSSpeechSegment[];

		await service.speak(contentWith("Title Body"));

		expect(impl.segmentCalls).toHaveLength(1);
		expect(impl.segmentCalls[0]).toEqual([
			{ text: "Title", startOffset: 0, pauseMsAfter: 160 },
			{ text: "Body", startOffset: 6, pauseMsAfter: 0 },
		]);
		expect(impl.speakCalls).toHaveLength(0);
		expect(service.getState()).toBe("idle" as PlaybackState);
	});

	test("preserves authored SSML breaks and bypasses generated speech plan", async () => {
		const impl = new MockTTSImpl(true);
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl));
		service.setCatalogResolver({
			getAlternative: () => ({
				content: '<speak>Hello<break time="300ms"/>world</speak>',
				language: "en-US",
				type: "spoken",
				identifier: "demo",
			}),
		} as any);

		(service as any).createSpeechPlan = () => {
			throw new Error(
				"Speech plan should not be used for authored SSML content",
			);
		};

		await service.speak(contentWith("Hello world"), {
			catalogId: "demo",
			language: "en-US",
		});

		expect(impl.speakCalls).toEqual([
			'<speak>Hello<break time="300ms"/>world</speak>',
		]);
		expect(impl.segmentCalls).toHaveLength(0);
	});

	test("applies per-segment offsets when provider lacks speakSegments support", async () => {
		const impl = new MockTTSImpl(false);
		(impl as any).speakSegments = undefined;
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl));

		(service as any).buildPositionMap = () => {};
		// "Option B" starts at visible index 12.
		(service as any).normalizedToDOM = visibleMapOver("Choose from Option B");
		(service as any).createSpeechPlan = () =>
			[
				{ text: "Option B", startOffset: 12, pauseMsAfter: 0 },
			] as TTSSpeechSegment[];
		const highlightedWords: string[] = [];
		service.setHighlightCoordinator({
			highlightTTSWord: (ranges: Range[]) => {
				highlightedWords.push(ranges.join(""));
			},
			highlightTTSSentence: () => {},
			clearTTS: () => {},
			clearTTSWord: () => {},
		} as any);

		await service.speak(contentWith("Prompt Option B"));

		expect(impl.speakCalls).toEqual(["Option B"]);
		expect(highlightedWords).toEqual(["Opti"]);
	});

	test("highlights each word a plan-speaking provider reports at its plan offset", async () => {
		const impl = new MockTTSImpl(true);
		impl.speakSegments = async (segments: TTSSpeechSegment[]) => {
			for (const segment of segments) {
				let local = 0;
				for (const word of segment.text.split(" ")) {
					impl.onWordBoundary?.(word, segment.startOffset + local, word.length);
					local += word.length + 1;
				}
			}
		};
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl));

		(service as any).buildPositionMap = () => {};
		(service as any).normalizedToDOM = visibleMapOver("Choose from Option B");
		(service as any).createSpeechPlan = () =>
			[
				{ text: "Choose from", startOffset: 0, pauseMsAfter: 120 },
				{ text: "Option B", startOffset: 12, pauseMsAfter: 0 },
			] as TTSSpeechSegment[];
		const highlightedWords: string[] = [];
		service.setHighlightCoordinator({
			highlightTTSWord: (ranges: Range[]) => {
				highlightedWords.push(ranges.join(""));
			},
			highlightTTSSentence: () => {},
			clearTTS: () => {},
			clearTTSWord: () => {},
		} as any);

		await service.speak(contentWith("Choose from Option B"));

		expect(highlightedWords).toEqual(["Choose", "from", "Option", "B"]);
	});

	test("defaults to sentence highlight mode when the provider reports no word boundaries", async () => {
		const impl = new MockTTSImpl(true);
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl, "browser", false));
		expect((service as any).resolveHighlightMode()).toBe("sentence");
	});

	test("takes the provider's default highlight mode over its word-boundary support", async () => {
		const provider = new MockTTSProvider(new MockTTSImpl(true), "browser", true);
		const capabilities = provider.getCapabilities();
		provider.getCapabilities = () => ({
			...capabilities,
			defaultHighlightMode: "sentence",
		});
		const service = new TTSService();
		await service.initialize(provider);
		expect((service as any).resolveHighlightMode()).toBe("sentence");
	});

	test("keeps start-aware browser playback loading until native speech starts", async () => {
		const impl = new PlaybackStartAwareMockTTSImpl();
		(impl as any).speakSegments = undefined;
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl, "browser", false));
		let initialHighlightCalls = 0;
		(service as any).prepareHighlightsForSpeak = ({
			runId,
		}: {
			runId: number;
		}) => {
			(service as any).runWhenPlaybackStarts(runId, () => {
				initialHighlightCalls += 1;
			});
		};

		const states: PlaybackState[] = [];
		service.onStateChange((state) => states.push(state));
		const playback = service.speak(contentWith("Hello world"));
		await waitForSpeakCall(impl);

		expect(service.getState()).toBe(PlaybackState.LOADING);
		expect(states).not.toContain(PlaybackState.PLAYING);
		expect(initialHighlightCalls).toBe(0);

		impl.start();
		expect(service.getState()).toBe(PlaybackState.PLAYING);
		expect(initialHighlightCalls).toBe(1);

		impl.finish();
		await playback;
		expect(service.getState()).toBe(PlaybackState.IDLE);
	});

	test("clears deferred browser sentence highlighting when native speech fails to start", async () => {
		const impl = new PlaybackStartAwareMockTTSImpl();
		(impl as any).speakSegments = undefined;
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl, "browser", false));
		stubGeneratedVisibleText(service, "First sentence.");
		(service as any).buildPositionMap = () => {
			const textNode = { textContent: "First sentence." } as Text;
			(service as any).normalizedToDOM = new Map();
			for (let index = 0; index < "First sentence.".length; index++) {
				(service as any).normalizedToDOM.set(index, {
					node: textNode,
					offset: index,
				});
			}
		};
		(service as any).createSpeechPlan = () =>
			[
				{ text: "First sentence.", startOffset: 0, pauseMsAfter: 0 },
			] as TTSSpeechSegment[];

		let sentenceHighlights = 0;
		let clearCalls = 0;
		const originalDocument = (globalThis as any).document;
		(globalThis as any).document = {
			createRange: () => ({
				selectNodeContents: () => {},
				setStart: () => {},
				setEnd: () => {},
			}),
		};
		service.setHighlightCoordinator({
			highlightTTSWord: () => {},
			highlightTTSSentence: () => {
				sentenceHighlights += 1;
			},
			clearTTS: () => {
				clearCalls += 1;
			},
			clearTTSWord: () => {},
		} as any);

		try {
			const playback = service.speak(contentWith("First sentence."));
			await waitForSpeakCall(impl);

			expect(service.getState()).toBe(PlaybackState.LOADING);
			expect(sentenceHighlights).toBe(0);

			impl.fail(
				new Error("Browser speech synthesis ended before audio started"),
			);
			await expect(playback).rejects.toThrow("ended before audio started");
			expect(service.getState()).toBe(PlaybackState.ERROR);
			expect(sentenceHighlights).toBe(0);
			expect(clearCalls).toBeGreaterThan(0);
		} finally {
			(globalThis as any).document = originalDocument;
		}
	});

	test("keeps non-browser provider on word highlight when supported", async () => {
		const impl = new MockTTSImpl(true);
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl, "server-tts", true));
		expect((service as any).resolveHighlightMode()).toBe("word");
	});

	test("tracks sentence highlight progressively for browser plan segments", async () => {
		const impl = new MockTTSImpl(true);
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl, "browser", false));
		stubGeneratedVisibleText(service, "First segment Second segment");
		(service as any).buildPositionMap = () => {
			const textA = { textContent: "First segment" } as Text;
			const textB = { textContent: "Second segment" } as Text;
			(service as any).normalizedToDOM = new Map();
			for (let i = 0; i < "First segment".length; i++) {
				(service as any).normalizedToDOM.set(i, { node: textA, offset: i });
			}
			for (let i = 0; i < "Second segment".length; i++) {
				(service as any).normalizedToDOM.set("First segment ".length + i, {
					node: textB,
					offset: i,
				});
			}
		};
		(service as any).createSpeechPlan = () =>
			[
				{ text: "First segment", startOffset: 0, pauseMsAfter: 0 },
				{
					text: "Second segment",
					startOffset: "First segment ".length,
					pauseMsAfter: 0,
				},
			] as TTSSpeechSegment[];
		const sentenceCalls: Range[][] = [];
		const originalDocument = (globalThis as any).document;
		(globalThis as any).document = {
			createRange: () => ({
				selectNodeContents: () => {},
				setStart: () => {},
				setEnd: () => {},
			}),
		};
		service.setHighlightCoordinator({
			highlightTTSWord: () => {},
			highlightTTSSentence: (ranges: Range[]) => {
				sentenceCalls.push(ranges);
			},
			clearTTS: () => {},
			clearTTSWord: () => {},
		} as any);

		try {
			await service.speak(contentWith("First segment Second segment"));
		} finally {
			(globalThis as any).document = originalDocument;
		}

		expect(impl.segmentCalls).toHaveLength(0);
		expect(impl.speakCalls).toEqual(["First segment", "Second segment"]);
		expect(sentenceCalls).toHaveLength(2);
	});

	test("seekForward restarts playback from the next sentence segment", async () => {
		const impl = new MockTTSImpl(true);
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl));

		(service as any).state = "playing";
		(service as any).currentText = "First sentence. Second sentence.";
		(service as any).seekSegments = [
			{ text: "First sentence.", startOffset: 0, pauseMsAfter: 0 },
			{ text: "Second sentence.", startOffset: 16, pauseMsAfter: 0 },
		] as TTSSpeechSegment[];
		(service as any).currentBoundaryOffset = 0;
		let restartedSegments: TTSSpeechSegment[] = [];
		(service as any).speakWithPlan = async (segments: TTSSpeechSegment[]) => {
			restartedSegments = segments;
		};

		await service.seekForward();

		expect(impl.stopCalls).toBe(1);
		expect(restartedSegments).toEqual([
			{ text: "Second sentence.", startOffset: 16, pauseMsAfter: 0 },
		]);
	});

	test("a seek under a pause moves the cursor and stays paused until resume", async () => {
		const impl = new MockTTSImpl(false);
		(impl as any).speakSegments = undefined;
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl));
		(service as any).state = PlaybackState.PAUSED;
		(service as any).currentText = "First. Second. Third.";
		(service as any).seekSegments = [
			{ text: "First.", startOffset: 0, pauseMsAfter: 0 },
			{ text: "Second.", startOffset: 7, pauseMsAfter: 0 },
			{ text: "Third.", startOffset: 15, pauseMsAfter: 0 },
		] as TTSSpeechSegment[];
		(service as any).currentBoundaryOffset = 0;

		const firstSeek = service.seekForward();
		const secondSeek = service.seekForward();
		await firstSeek;
		await Promise.resolve();

		expect(service.getState()).toBe(PlaybackState.PAUSED);
		expect(impl.speakCalls).toEqual([]);

		service.resume();
		await secondSeek;

		expect(impl.speakCalls).toEqual(["Third."]);
		expect(service.getState()).toBe(PlaybackState.IDLE);
	});

	test("keeps a start-aware seek replacement loading and unhighlighted until native start", async () => {
		const impl = new PlaybackStartAwareMockTTSImpl();
		(impl as any).speakSegments = undefined;
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl, "browser", false));
		(service as any).state = PlaybackState.PLAYING;
		(service as any).currentText = "First sentence. Second sentence.";
		(service as any).seekSegments = [
			{ text: "First sentence.", startOffset: 0, pauseMsAfter: 0 },
			{ text: "Second sentence.", startOffset: 16, pauseMsAfter: 0 },
		] as TTSSpeechSegment[];
		(service as any).activeHighlightMode = "sentence";

		let clearCalls = 0;
		let sentenceHighlights = 0;
		(service as any).highlightSentenceSegment = () => {
			sentenceHighlights += 1;
		};
		service.setHighlightCoordinator({
			clearTTS: () => {
				clearCalls += 1;
			},
		} as any);

		const replacement = service.seekForward();
		await waitForSpeakCall(impl);

		expect(service.getState()).toBe(PlaybackState.LOADING);
		expect(clearCalls).toBe(1);
		expect(sentenceHighlights).toBe(0);

		impl.start();
		expect(service.getState()).toBe(PlaybackState.PLAYING);
		expect(sentenceHighlights).toBe(1);

		impl.finish();
		await replacement;
		expect(service.getState()).toBe(PlaybackState.IDLE);
	});

	test("cleans up a start-aware seek replacement that fails before native start", async () => {
		const impl = new PlaybackStartAwareMockTTSImpl();
		(impl as any).speakSegments = undefined;
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl, "browser", false));
		(service as any).state = PlaybackState.PLAYING;
		(service as any).currentText = "First sentence. Second sentence.";
		(service as any).seekSegments = [
			{ text: "First sentence.", startOffset: 0, pauseMsAfter: 0 },
			{ text: "Second sentence.", startOffset: 16, pauseMsAfter: 0 },
		] as TTSSpeechSegment[];
		(service as any).activeHighlightMode = "sentence";
		let sentenceHighlights = 0;
		(service as any).highlightSentenceSegment = () => {
			sentenceHighlights += 1;
		};

		const replacement = service.seekForward();
		await waitForSpeakCall(impl);
		expect(service.getState()).toBe(PlaybackState.LOADING);

		impl.fail(new Error("native replacement failed before start"));
		await expect(replacement).rejects.toThrow("failed before start");
		expect(service.getState()).toBe(PlaybackState.ERROR);
		expect(sentenceHighlights).toBe(0);
		expect((service as any).playbackStartDeferredRunId).toBeNull();
	});

	test("tracks seek offset and segment index from speakSegments boundary callbacks", async () => {
		const impl = new MockTTSImpl(true);
		impl.speakSegments = async (segments: TTSSpeechSegment[]) => {
			impl.segmentCalls.push(segments);
			const second = segments[1];
			if (second) {
				impl.onWordBoundary?.("word", second.startOffset, 4);
			}
		};
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl));
		(service as any).seekSegments = [
			{ text: "First sentence.", startOffset: 0, pauseMsAfter: 0 },
			{ text: "Second sentence.", startOffset: 16, pauseMsAfter: 0 },
			{ text: "Third sentence.", startOffset: 33, pauseMsAfter: 0 },
		] as TTSSpeechSegment[];

		await (service as any).speakWithPlan(
			(service as any).seekSegments,
			(service as any).speakRunId,
			{ highlightMode: "word" },
		);

		expect((service as any).currentBoundaryOffset).toBe(16);
		expect((service as any).getCurrentSeekSegmentIndex()).toBe(1);
	});

	test("seekForward uses boundary-updated position after segmented playback", async () => {
		const impl = new MockTTSImpl(true);
		impl.speakSegments = async (segments: TTSSpeechSegment[]) => {
			impl.segmentCalls.push(segments);
			const second = segments[1];
			if (second) {
				impl.onWordBoundary?.("word", second.startOffset, 4);
			}
		};
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl));
		(service as any).state = "playing";
		(service as any).currentText =
			"First sentence. Second sentence. Third sentence.";
		(service as any).seekSegments = [
			{ text: "First sentence.", startOffset: 0, pauseMsAfter: 0 },
			{ text: "Second sentence.", startOffset: 16, pauseMsAfter: 0 },
			{ text: "Third sentence.", startOffset: 33, pauseMsAfter: 0 },
		] as TTSSpeechSegment[];

		await (service as any).speakWithPlan(
			(service as any).seekSegments,
			(service as any).speakRunId,
			{ highlightMode: "word" },
		);

		let restartedSegments: TTSSpeechSegment[] = [];
		(service as any).speakWithPlan = async (segments: TTSSpeechSegment[]) => {
			restartedSegments = segments;
		};

		await service.seekForward();

		expect(impl.stopCalls).toBe(1);
		expect(restartedSegments).toEqual([
			{ text: "Third sentence.", startOffset: 33, pauseMsAfter: 0 },
		]);
	});

	test("seekForward replay keeps word highlighting active", async () => {
		const impl = new MockTTSImpl(false);
		(impl as any).speakSegments = undefined;
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl, "server-tts", true));
		(service as any).state = PlaybackState.PLAYING;
		(service as any).currentText = "First sentence. Next sentence.";
		(service as any).currentContentElement = {} as Element;
		(service as any).activeHighlightMode = "word";
		(service as any).seekSegments = [
			{ text: "First sentence.", startOffset: 0, pauseMsAfter: 0 },
			{ text: "Next sentence.", startOffset: 16, pauseMsAfter: 0 },
		] as TTSSpeechSegment[];
		(service as any).currentBoundaryOffset = 0;
		(service as any).normalizedToDOM = visibleMapOver(
			"First sentence. Next sentence.",
		);
		const highlightedWords: string[] = [];
		service.setHighlightCoordinator({
			highlightTTSWord: (ranges: Range[]) => {
				highlightedWords.push(ranges.join(""));
			},
			highlightTTSSentence: () => {},
			clearTTS: () => {},
			clearTTSWord: () => {},
		} as any);

		await service.seekForward();

		expect(impl.stopCalls).toBe(1);
		expect(impl.speakCalls).toEqual(["Next sentence."]);
		expect(highlightedWords).toEqual(["Next"]);
	});

	test("seekForward replay does not double-count speakSegments word offsets", async () => {
		const impl = new MockTTSImpl(true);
		impl.speakSegments = async (segments: TTSSpeechSegment[]) => {
			impl.segmentCalls.push(segments);
			impl.onWordBoundary?.("Next", 16, 4);
		};
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl, "browser", true));
		(service as any).state = PlaybackState.PLAYING;
		(service as any).currentText = "First sentence. Next sentence.";
		(service as any).currentContentElement = {} as Element;
		(service as any).activeHighlightMode = "word";
		(service as any).seekSegments = [
			{ text: "First sentence.", startOffset: 0, pauseMsAfter: 0 },
			{ text: "Next sentence.", startOffset: 16, pauseMsAfter: 0 },
		] as TTSSpeechSegment[];
		(service as any).currentBoundaryOffset = 0;
		(service as any).normalizedToDOM = visibleMapOver(
			"First sentence. Next sentence.",
		);
		const highlightedWords: string[] = [];
		service.setHighlightCoordinator({
			highlightTTSWord: (ranges: Range[]) => {
				highlightedWords.push(ranges.join(""));
			},
			highlightTTSSentence: () => {},
			clearTTS: () => {},
			clearTTSWord: () => {},
		} as any);
		(service as any).configureWordBoundaryHighlighting({
			highlightMode: "word",
			wordBoundaryOffset: 0,
		});

		await service.seekForward();

		expect(impl.segmentCalls).toEqual([
			[{ text: "Next sentence.", startOffset: 16, pauseMsAfter: 0 }],
		]);
		expect(highlightedWords).toEqual(["Next"]);
	});

	test("setPlaybackRate updates settings and restarts active planned playback", async () => {
		const impl = new MockTTSImpl(true);
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl, "browser", true));
		(service as any).state = PlaybackState.PLAYING;
		(service as any).currentText =
			"First sentence. Second sentence. Third sentence.";
		(service as any).seekSegments = [
			{ text: "First sentence.", startOffset: 0, pauseMsAfter: 0 },
			{ text: "Second sentence.", startOffset: 16, pauseMsAfter: 0 },
			{ text: "Third sentence.", startOffset: 33, pauseMsAfter: 0 },
		] as TTSSpeechSegment[];
		(service as any).currentBoundaryOffset = 16;
		let restartedSegments: TTSSpeechSegment[] = [];
		(service as any).speakWithPlan = async (segments: TTSSpeechSegment[]) => {
			restartedSegments = segments;
		};

		await (service as any).setPlaybackRate(1.25);

		expect(impl.settingsUpdates).toContainEqual({ rate: 1.25 });
		expect(impl.stopCalls).toBe(1);
		expect(restartedSegments).toEqual([
			{ text: "Second sentence.", startOffset: 16, pauseMsAfter: 0 },
			{ text: "Third sentence.", startOffset: 33, pauseMsAfter: 0 },
		]);
	});

	test("setPlaybackRate does not restart active playback when the rate is unchanged", async () => {
		const impl = new MockTTSImpl(false);
		(impl as any).speakSegments = undefined;
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl, "browser", true));
		(service as any).state = PlaybackState.PLAYING;
		(service as any).currentText = "First sentence. Second sentence.";
		(service as any).seekSegments = [
			{ text: "First sentence.", startOffset: 0, pauseMsAfter: 0 },
			{ text: "Second sentence.", startOffset: 16, pauseMsAfter: 0 },
		] as TTSSpeechSegment[];

		await service.setPlaybackRate(1);

		expect(impl.settingsUpdates).toHaveLength(0);
		expect(impl.stopCalls).toBe(0);
		expect(impl.speakCalls).toHaveLength(0);
		expect(service.getState()).toBe(PlaybackState.PLAYING);
	});

	test("setPlaybackRate while paused writes the rate to the provider and keeps the run paused without restarting it", async () => {
		const impl = new MockTTSImpl(false);
		(impl as any).speakSegments = undefined;
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl, "browser", true));
		(service as any).state = PlaybackState.PAUSED;
		(service as any).currentText = "First sentence. Second sentence.";
		(service as any).seekSegments = [
			{ text: "First sentence.", startOffset: 0, pauseMsAfter: 0 },
			{ text: "Second sentence.", startOffset: 16, pauseMsAfter: 0 },
		] as TTSSpeechSegment[];
		(service as any).activePlaybackRate = 1;

		await service.setPlaybackRate(1.25);

		expect(impl.settingsUpdates).toContainEqual({ rate: 1.25 });
		expect(impl.stopCalls).toBe(0);
		expect(impl.speakCalls).toHaveLength(0);
		expect(service.getState()).toBe(PlaybackState.PAUSED);
	});

	test("setPlaybackRate while paused does not restart a plan-speaking provider whose playback reports no plan range", async () => {
		const impl = new MockTTSImpl(true);
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl, "browser", true));
		(service as any).state = PlaybackState.PAUSED;
		(service as any).currentText = "First sentence. Second sentence.";
		(service as any).seekSegments = [
			{ text: "First sentence.", startOffset: 0, pauseMsAfter: 0 },
			{ text: "Second sentence.", startOffset: 16, pauseMsAfter: 0 },
		] as TTSSpeechSegment[];
		(service as any).activePlaybackRate = 1;
		(service as any).playbackSynthesizedAhead = false;

		await service.setPlaybackRate(1.25);

		expect(impl.settingsUpdates).toContainEqual({ rate: 1.25 });
		expect(impl.stopCalls).toBe(0);
		expect(impl.segmentCalls).toHaveLength(0);
		expect(service.getState()).toBe(PlaybackState.PAUSED);
	});

	test("a seek whose restart fails moves to error and rethrows", async () => {
		const impl = new MockTTSImpl(true);
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl));
		(service as any).state = PlaybackState.PLAYING;
		(service as any).currentText = "First sentence. Second sentence.";
		(service as any).seekSegments = [
			{ text: "First sentence.", startOffset: 0, pauseMsAfter: 0 },
			{ text: "Second sentence.", startOffset: 16, pauseMsAfter: 0 },
		] as TTSSpeechSegment[];
		(service as any).currentBoundaryOffset = 0;
		const failure = new Error("restart failed");
		(service as any).speakWithPlan = async () => {
			throw failure;
		};

		await expect(service.seekForward()).rejects.toBe(failure);

		expect(service.getState()).toBe(PlaybackState.ERROR);
		expect((service as any).lastError).toBe("restart failed");
	});

	test("coalesces overlapping identical rate writes into one update and restart", async () => {
		const impl = new MockTTSImpl(false);
		(impl as any).speakSegments = undefined;
		let releaseSettingsWrite = null as (() => void) | null;
		impl.updateSettings = (settings: Partial<TTSConfig>) => {
			impl.settingsUpdates.push(settings);
			return new Promise<void>((resolve) => {
				releaseSettingsWrite = resolve;
			});
		};
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl, "browser", true));
		(service as any).state = PlaybackState.PLAYING;
		(service as any).currentText = "First sentence.";
		(service as any).seekSegments = [
			{ text: "First sentence.", startOffset: 0, pauseMsAfter: 0 },
		] as TTSSpeechSegment[];
		let replacementCalls = 0;
		(service as any).speakWithPlan = async () => {
			replacementCalls += 1;
		};

		const first = service.setPlaybackRate(1.25);
		await waitForSettingsUpdateCount(impl, 1);
		const duplicate = service.setPlaybackRate(1.25);
		releaseSettingsWrite?.();
		await Promise.all([first, duplicate]);

		expect(impl.settingsUpdates).toEqual([{ rate: 1.25 }]);
		expect(impl.stopCalls).toBe(1);
		expect(replacementCalls).toBe(1);
	});

	test("serializes distinct rate writes and only restarts the latest target", async () => {
		const impl = new MockTTSImpl(false);
		(impl as any).speakSegments = undefined;
		const releaseSettingsWrites: Array<() => void> = [];
		impl.updateSettings = (settings: Partial<TTSConfig>) => {
			impl.settingsUpdates.push(settings);
			return new Promise<void>((resolve) => {
				releaseSettingsWrites.push(resolve);
			});
		};
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl, "browser", true));
		(service as any).state = PlaybackState.PLAYING;
		(service as any).currentText = "First sentence.";
		(service as any).seekSegments = [
			{ text: "First sentence.", startOffset: 0, pauseMsAfter: 0 },
		] as TTSSpeechSegment[];
		let replacementCalls = 0;
		(service as any).speakWithPlan = async () => {
			replacementCalls += 1;
		};

		const superseded = service.setPlaybackRate(1.25);
		await waitForSettingsUpdateCount(impl, 1);
		const latest = service.setPlaybackRate(1.5);
		releaseSettingsWrites[0]?.();
		await waitForSettingsUpdateCount(impl, 2);
		expect(impl.stopCalls).toBe(0);

		releaseSettingsWrites[1]?.();
		await Promise.all([superseded, latest]);

		expect(impl.settingsUpdates).toEqual([{ rate: 1.25 }, { rate: 1.5 }]);
		expect(impl.stopCalls).toBe(1);
		expect(replacementCalls).toBe(1);
		expect((service as any).ttsConfig.rate).toBe(1.5);
	});

	test("restarts the final target in a rapid A-B-A rate sequence without rewriting it", async () => {
		const impl = new MockTTSImpl(false);
		(impl as any).speakSegments = undefined;
		let releaseFirstWrite = null as (() => void) | null;
		impl.updateSettings = (settings: Partial<TTSConfig>) => {
			impl.settingsUpdates.push(settings);
			return new Promise<void>((resolve) => {
				releaseFirstWrite = resolve;
			});
		};
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl, "browser", true));
		(service as any).state = PlaybackState.PLAYING;
		(service as any).currentText = "First sentence.";
		(service as any).seekSegments = [
			{ text: "First sentence.", startOffset: 0, pauseMsAfter: 0 },
		] as TTSSpeechSegment[];
		(service as any).activePlaybackRate = 1;
		let replacementCalls = 0;
		(service as any).speakWithPlan = async () => {
			replacementCalls += 1;
		};

		const firstA = service.setPlaybackRate(1.25);
		await waitForSettingsUpdateCount(impl, 1);
		const supersededB = service.setPlaybackRate(1.5);
		const finalA = service.setPlaybackRate(1.25);
		releaseFirstWrite?.();
		await Promise.all([firstA, supersededB, finalA]);

		expect(impl.settingsUpdates).toEqual([{ rate: 1.25 }]);
		expect(impl.stopCalls).toBe(1);
		expect(replacementCalls).toBe(1);
		expect((service as any).ttsConfig.rate).toBe(1.25);
	});

	test("does not restart a newer speak run when an older rate write completes", async () => {
		const impl = new PlaybackStartAwareMockTTSImpl();
		(impl as any).speakSegments = undefined;
		let releaseSettingsWrite = null as (() => void) | null;
		impl.updateSettings = (settings: Partial<TTSConfig>) => {
			impl.settingsUpdates.push(settings);
			return new Promise<void>((resolve) => {
				releaseSettingsWrite = resolve;
			});
		};
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl, "browser", true));
		(service as any).state = PlaybackState.PLAYING;
		(service as any).currentText = "Older sentence.";
		(service as any).seekSegments = [
			{ text: "Older sentence.", startOffset: 0, pauseMsAfter: 0 },
		] as TTSSpeechSegment[];

		const rateWrite = service.setPlaybackRate(1.25);
		await waitForSettingsUpdateCount(impl, 1);
		const newerSpeak = service.speak(contentWith("Newer sentence."));
		await waitForSpeakCall(impl);
		expect(service.getState()).toBe(PlaybackState.LOADING);
		// The newer speak stopped the older playback; the rate write stops nothing.
		const stopsBeforeRateWrite = impl.stopCalls;

		releaseSettingsWrite?.();
		await rateWrite;
		expect(impl.stopCalls).toBe(stopsBeforeRateWrite);
		expect(impl.speakCalls).toEqual(["Newer sentence."]);
		expect(service.getState()).toBe(PlaybackState.LOADING);

		impl.start();
		impl.finish();
		await newerSpeak;
		expect(service.getState()).toBe(PlaybackState.IDLE);
	});

	test("keeps a changed-rate browser replacement loading until native start", async () => {
		const impl = new PlaybackStartAwareMockTTSImpl();
		(impl as any).speakSegments = undefined;
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl, "browser", true));
		(service as any).state = PlaybackState.PLAYING;
		(service as any).currentText = "First sentence.";
		(service as any).seekSegments = [
			{ text: "First sentence.", startOffset: 0, pauseMsAfter: 0 },
		] as TTSSpeechSegment[];

		const replacement = service.setPlaybackRate(1.25);
		await waitForSpeakCall(impl);

		expect(impl.settingsUpdates).toContainEqual({ rate: 1.25 });
		expect(impl.stopCalls).toBe(1);
		expect(service.getState()).toBe(PlaybackState.LOADING);

		impl.start();
		expect(service.getState()).toBe(PlaybackState.PLAYING);
		impl.finish();
		await replacement;
		expect(service.getState()).toBe(PlaybackState.IDLE);
	});

	test("setPlaybackRate restarts active non-segmented playback with updated settings", async () => {
		const impl = new MockTTSImpl(false);
		(impl as any).speakSegments = undefined;
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl, "server-tts", true));
		(service as any).state = PlaybackState.PLAYING;
		(service as any).currentText = "First sentence. Second sentence.";
		(service as any).currentContentElement = {} as Element;
		(service as any).activeHighlightMode = "word";
		(service as any).seekSegments = [
			{ text: "First sentence.", startOffset: 0, pauseMsAfter: 0 },
			{ text: "Second sentence.", startOffset: 16, pauseMsAfter: 0 },
		] as TTSSpeechSegment[];
		(service as any).currentBoundaryOffset = 16;

		await service.setPlaybackRate(1.25);

		expect(impl.settingsUpdates).toContainEqual({ rate: 1.25 });
		expect(impl.stopCalls).toBe(1);
		expect(impl.speakCalls).toEqual(["Second sentence."]);
	});

	test("seekBackward is a no-op at first sentence boundary", async () => {
		const impl = new MockTTSImpl(true);
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl));

		(service as any).state = "playing";
		(service as any).currentText = "Only sentence.";
		(service as any).seekSegments = [
			{ text: "Only sentence.", startOffset: 0, pauseMsAfter: 0 },
		] as TTSSpeechSegment[];
		(service as any).currentBoundaryOffset = 0;

		await service.seekBackward();

		expect(impl.stopCalls).toBe(0);
	});

	test("word mode keeps sentence highlight at grammatical segment boundaries", async () => {
		const impl = new MockTTSImpl(true);
		impl.speakSegments = async (segments: TTSSpeechSegment[]) => {
			impl.segmentCalls.push(segments);
			impl.onWordBoundary?.("First", 0, 5);
			impl.onWordBoundary?.("segment", 2, 7);
			impl.onWordBoundary?.("Second", 15, 6);
		};
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl, "server-tts", true));
		stubGeneratedVisibleText(service, "First segment. Second segment.");
		(service as any).buildPositionMap = () => {
			const node = { textContent: "First segment. Second segment." } as Text;
			(service as any).normalizedToDOM = new Map();
			for (let i = 0; i < node.textContent!.length; i++) {
				(service as any).normalizedToDOM.set(i, { node, offset: i });
			}
		};
		// Playback chunk intentionally spans two grammatical sentences to mimic
		// paragraph-level structural planning.
		(service as any).createSpeechPlan = () =>
			[
				{
					text: "First segment. Second segment.",
					startOffset: 0,
					pauseMsAfter: 0,
				},
			] as TTSSpeechSegment[];
		(service as any).findHighlightRange = () => ({
			node: { textContent: "First" } as Text,
			start: 0,
			end: 5,
		});
		const sentenceCalls: Range[][] = [];
		const originalDocument = (globalThis as any).document;
		(globalThis as any).document = {
			createRange: () => ({
				selectNodeContents: () => {},
				setStart: () => {},
				setEnd: () => {},
			}),
		};
		service.setHighlightCoordinator({
			highlightTTSWord: () => {},
			highlightTTSSentence: (ranges: Range[]) => sentenceCalls.push(ranges),
			clearTTS: () => {},
			clearTTSWord: () => {},
		} as any);

		try {
			await service.speak(contentWith("First segment. Second segment."));
		} finally {
			(globalThis as any).document = originalDocument;
		}

		expect(sentenceCalls).toHaveLength(2);
		expect(impl.segmentCalls).toHaveLength(1);
	});

	test("sentence highlight also splits on structural boundaries without punctuation", async () => {
		const impl = new MockTTSImpl(true);
		impl.speakSegments = async (segments: TTSSpeechSegment[]) => {
			impl.segmentCalls.push(segments);
			// Boundary within the second structural segment (word-level callback in chunk scope).
			impl.onWordBoundary?.("photosynthesis", 18, 13);
		};
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl, "server-tts", true));
		stubGeneratedVisibleText(
			service,
			"Photosynthesis The process converts light to energy",
		);
		(service as any).buildPositionMap = () => {
			const node = {
				textContent: "Photosynthesis The process converts light to energy",
			} as Text;
			(service as any).normalizedToDOM = new Map();
			for (let i = 0; i < node.textContent!.length; i++) {
				(service as any).normalizedToDOM.set(i, { node, offset: i });
			}
		};
		// Structural plan marks title/body boundary despite no punctuation delimiter.
		(service as any).createSpeechPlan = () =>
			[
				{ text: "Photosynthesis", startOffset: 0, pauseMsAfter: 0 },
				{
					text: "The process converts light to energy",
					startOffset: 14,
					pauseMsAfter: 0,
				},
			] as TTSSpeechSegment[];
		(service as any).findHighlightRange = () => ({
			node: { textContent: "Photosynthesis" } as Text,
			start: 0,
			end: 13,
		});
		const sentenceCalls: Range[][] = [];
		const originalDocument = (globalThis as any).document;
		(globalThis as any).document = {
			createRange: () => ({
				selectNodeContents: () => {},
				setStart: () => {},
				setEnd: () => {},
			}),
		};
		service.setHighlightCoordinator({
			highlightTTSWord: () => {},
			highlightTTSSentence: (ranges: Range[]) => sentenceCalls.push(ranges),
			clearTTS: () => {},
			clearTTSWord: () => {},
		} as any);

		try {
			await service.speak(
				contentWith("Photosynthesis The process converts light to energy"),
			);
		} finally {
			(globalThis as any).document = originalDocument;
		}

		expect(sentenceCalls).toHaveLength(2);
		expect(impl.segmentCalls).toHaveLength(1);
	});

	test("preserves plain authored catalog speech when it diverges from DOM", async () => {
		const impl = new MockTTSImpl(true);
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl, "server-tts", true));
		(service as any).createSpeechPlan = () =>
			[
				{ text: "A. Chlorophyll", startOffset: 0, pauseMsAfter: 0 },
				{ text: "B. Oxygen", startOffset: 15, pauseMsAfter: 0 },
			] as TTSSpeechSegment[];
		service.setCatalogResolver({
			getAlternative: () => ({
				content: "Choice one. Choice two.",
				language: "en-US",
				type: "spoken",
				identifier: "choices",
			}),
		} as any);

		// With no DOM to walk, the catalog path takes the visible text from the input.
		await service.speak(contentWith("A. Chlorophyll B. Oxygen"), {
			catalogId: "choices",
		});

		expect(impl.speakCalls).toEqual(["Choice one. Choice two."]);
		expect(impl.segmentCalls).toHaveLength(0);
	});

	test("speaks generated math speech as one payload instead of visible structural segments", async () => {
		const impl = new MockTTSImpl(true);
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl, "server-tts", true));
		(service as any).resolveSpeechContent = async () => ({
			contentToSpeak: "Solve one half now.",
			speechText: "Solve one half now.",
			visibleText: "Solve 1 2 now.",
			highlightText: "Solve 1 2 now.",
			normalizedText: "Solve 1 2 now.",
			usedCatalogSpoken: false,
			speechSource: "dom-or-input",
			containsMathMarkup: true,
			speechMatchesVisibleText: false,
		});
		(service as any).createSpeechPlan = () =>
			[
				{ text: "Solve 1 2", startOffset: 0, pauseMsAfter: 200 },
				{ text: "now.", startOffset: 10, pauseMsAfter: 0 },
			] as TTSSpeechSegment[];
		(service as any).buildPositionMap = () => {};

		await service.speak(contentWith("Solve 1 2 now."));

		expect(impl.speakCalls).toEqual(["Solve one half now."]);
		expect(impl.segmentCalls).toHaveLength(0);
	});

	test("seekForward replays generated math speech from the next chunk with a provider that takes no plan", async () => {
		const impl = new MockTTSImpl(true);
		(impl as any).speakSegments = undefined;
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl, "server-tts", true));
		let releaseFirstSpeak = null as (() => void) | null;
		let firstSpeakStarted: (() => void) | null = null;
		const firstSpeakStartedPromise = new Promise<void>((resolve) => {
			firstSpeakStarted = resolve;
		});
		impl.speak = async (text: string) => {
			impl.speakCalls.push(text);
			if (impl.speakCalls.length === 1) {
				firstSpeakStarted?.();
				await new Promise<void>((resolve) => {
					releaseFirstSpeak = resolve;
				});
			}
		};
		impl.stop = () => {
			impl.stopCalls += 1;
			releaseFirstSpeak?.();
		};
		(service as any).resolveSpeechContent = async () => ({
			contentToSpeak: "Solve one half now.",
			speechText: "Solve one half now.",
			visibleText: "Solve 1 2 now.",
			highlightText: "Solve 1 2 now.",
			normalizedText: "Solve 1 2 now.",
			usedCatalogSpoken: false,
			speechSource: "dom-or-input",
			containsMathMarkup: true,
			speechMatchesVisibleText: false,
			speechChunks: [
				{
					speechText: "Solve",
					visibleText: "Solve",
					sourceElement: null,
					speechMatchesVisibleText: true,
				},
				{
					speechText: "one half",
					visibleText: "1 2",
					sourceElement: null,
					speechMatchesVisibleText: false,
				},
				{
					speechText: "now.",
					visibleText: "now.",
					sourceElement: null,
					speechMatchesVisibleText: true,
				},
			],
		});
		(service as any).buildPositionMap = () => {};

		const speakPromise = service.speak(contentWith("Solve 1 2 now."));
		await firstSpeakStartedPromise;

		await service.seekForward();
		releaseFirstSpeak?.();
		await speakPromise;

		expect(impl.stopCalls).toBe(1);
		expect(impl.speakCalls).toEqual(["Solve", "one half", "now."]);
	});

	test("setPlaybackRate restarts generated math speech at the current chunk with a provider that takes no plan", async () => {
		const impl = new MockTTSImpl(true);
		(impl as any).speakSegments = undefined;
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl, "server-tts", true));
		let releaseFirstSpeak = null as (() => void) | null;
		let firstSpeakStarted: (() => void) | null = null;
		const firstSpeakStartedPromise = new Promise<void>((resolve) => {
			firstSpeakStarted = resolve;
		});
		impl.speak = async (text: string) => {
			impl.speakCalls.push(text);
			if (impl.speakCalls.length === 1) {
				firstSpeakStarted?.();
				await new Promise<void>((resolve) => {
					releaseFirstSpeak = resolve;
				});
			}
		};
		impl.stop = () => {
			impl.stopCalls += 1;
			releaseFirstSpeak?.();
		};
		(service as any).resolveSpeechContent = async () => ({
			contentToSpeak: "Solve one half now.",
			speechText: "Solve one half now.",
			visibleText: "Solve 1 2 now.",
			highlightText: "Solve 1 2 now.",
			normalizedText: "Solve 1 2 now.",
			usedCatalogSpoken: false,
			speechSource: "dom-or-input",
			containsMathMarkup: true,
			speechMatchesVisibleText: false,
			speechChunks: [
				{
					speechText: "Solve",
					visibleText: "Solve",
					sourceElement: null,
					speechMatchesVisibleText: true,
				},
				{
					speechText: "one half",
					visibleText: "1 2",
					sourceElement: null,
					speechMatchesVisibleText: false,
				},
				{
					speechText: "now.",
					visibleText: "now.",
					sourceElement: null,
					speechMatchesVisibleText: true,
				},
			],
		});
		(service as any).buildPositionMap = () => {};

		const speakPromise = service.speak(contentWith("Solve 1 2 now."));
		await firstSpeakStartedPromise;

		await service.setPlaybackRate(1.5);
		releaseFirstSpeak?.();
		await speakPromise;

		expect(impl.settingsUpdates).toContainEqual({ rate: 1.5 });
		expect(impl.stopCalls).toBe(1);
		expect(impl.speakCalls).toEqual(["Solve", "Solve", "one half", "now."]);
	});

	const mathChunks = () => [
		{
			speechText: "Solve",
			visibleText: "Solve",
			sourceElement: null,
			speechMatchesVisibleText: true,
		},
		{
			speechText: "one half.",
			visibleText: "1 2.",
			sourceElement: null,
			speechMatchesVisibleText: false,
			pauseMsAfter: 120,
		},
		{
			speechText: "Now pick one.",
			visibleText: "Now pick one.",
			sourceElement: null,
			speechMatchesVisibleText: true,
			pauseMsAfter: 80,
		},
	];
	const resolvedMath = (speechChunks: unknown[]) => async () => ({
		contentToSpeak: "Solve one half. Now pick one.",
		speechText: "Solve one half. Now pick one.",
		visibleText: "Solve 1 2. Now pick one.",
		highlightText: "Solve 1 2. Now pick one.",
		normalizedText: "Solve 1 2. Now pick one.",
		usedCatalogSpoken: false,
		speechSource: "dom-or-input",
		containsMathMarkup: true,
		speechMatchesVisibleText: false,
		speechChunks,
	});

	test("speaks generated math speech as one plan when the provider takes one", async () => {
		const impl = new MockTTSImpl(true);
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl, "server-tts", true));
		(service as any).resolveSpeechContent = resolvedMath(mathChunks());
		(service as any).buildPositionMap = () => {};

		await service.speak(contentWith("Solve 1 2. Now pick one."));

		expect(impl.speakCalls).toEqual([]);
		// The last chunk's pause is the service's to wait, not the provider's.
		expect(impl.segmentCalls).toEqual([
			[
				{ text: "Solve", startOffset: 0, pauseMsAfter: 0 },
				{ text: "one half.", startOffset: 6, pauseMsAfter: 120 },
				{ text: "Now pick one.", startOffset: 16, pauseMsAfter: 0 },
			],
		]);
	});

	test("keeps a speak per chunk when a chunk carries SSML", async () => {
		const impl = new MockTTSImpl(true);
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl, "server-tts", true));
		const chunks: unknown[] = mathChunks();
		const plain = mathChunks()[1];
		chunks[1] = {
			...plain,
			speechText: "<speak>one half.</speak>",
			plainFallback: plain,
		};
		(service as any).resolveSpeechContent = resolvedMath(chunks);
		(service as any).buildPositionMap = () => {};

		await service.speak(contentWith("Solve 1 2. Now pick one."));

		expect(impl.segmentCalls).toHaveLength(0);
		expect(impl.speakCalls).toEqual([
			"Solve",
			"<speak>one half.</speak>",
			"Now pick one.",
		]);
	});

	test("seekForward restarts a plan of generated math speech from the next chunk", async () => {
		const impl = new MockTTSImpl(true);
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl, "server-tts", true));
		let releaseFirstPlan = null as (() => void) | null;
		let firstPlanStarted: (() => void) | null = null;
		const firstPlanStartedPromise = new Promise<void>((resolve) => {
			firstPlanStarted = resolve;
		});
		impl.speakSegments = async (segments: TTSSpeechSegment[]) => {
			impl.segmentCalls.push(segments);
			if (impl.segmentCalls.length === 1) {
				// A word of the second chunk sounds, then the plan holds.
				impl.onWordBoundary?.("one", 6, 3);
				firstPlanStarted?.();
				await new Promise<void>((resolve) => {
					releaseFirstPlan = resolve;
				});
			}
		};
		impl.stop = () => {
			impl.stopCalls += 1;
			releaseFirstPlan?.();
		};
		(service as any).resolveSpeechContent = resolvedMath(mathChunks());
		(service as any).buildPositionMap = () => {};

		const speakPromise = service.speak(contentWith("Solve 1 2. Now pick one."));
		await firstPlanStartedPromise;

		await service.seekForward();
		releaseFirstPlan?.();
		await speakPromise;

		expect(impl.speakCalls).toEqual([]);
		expect(impl.segmentCalls.map((plan) => plan.map(({ text }) => text))).toEqual(
			[
				["Solve", "one half.", "Now pick one."],
				["Now pick one."],
			],
		);
		expect(impl.segmentCalls[1][0].startOffset).toBe(16);
	});

	test("keeps a speak per chunk with a provider that highlights sentences", async () => {
		// No word boundaries follow such a read from chunk to chunk: each chunk's
		// own start paints it.
		const impl = new MockTTSImpl(true);
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl, "browser", false));
		(service as any).resolveSpeechContent = resolvedMath(mathChunks());
		(service as any).buildPositionMap = () => {};

		await service.speak(contentWith("Solve 1 2. Now pick one."));

		expect(impl.segmentCalls).toEqual([]);
		expect(impl.speakCalls).toEqual(["Solve", "one half.", "Now pick one."]);
	});

	// The chunk texts each paint of a chunk region shows, in order.
	const paintsOf = (service: TTSService): string[][] => {
		const paints: string[][] = [];
		(service as any).paintChunkRegions = (chunks: Array<{ speechText: string }>) =>
			paints.push(chunks.map((chunk) => chunk.speechText));
		return paints;
	};

	test("paints each chunk of a plan as its word boundaries reach it", async () => {
		const impl = new MockTTSImpl(true);
		impl.speakSegments = async (segments: TTSSpeechSegment[]) => {
			impl.segmentCalls.push(segments);
			impl.onWordBoundary?.("Solve", 0, 5);
			impl.onWordBoundary?.("one", 6, 3);
			impl.onWordBoundary?.("half", 10, 4);
			impl.onWordBoundary?.("Now", 16, 3);
		};
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl, "server-tts", true));
		(service as any).resolveSpeechContent = resolvedMath(mathChunks());
		(service as any).buildPositionMap = () => {};
		const paints = paintsOf(service);

		await service.speak(contentWith("Solve 1 2. Now pick one."));

		expect(paints).toEqual([["Solve"], ["one half."], ["Now pick one."]]);
	});

	test("paints every chunk a playback without word boundaries voices", async () => {
		// A server response without speech marks: one clip for the whole plan.
		const impl = new PlaybackStartAwareMockTTSImpl();
		impl.speakSegments = async (segments: TTSSpeechSegment[]) => {
			impl.segmentCalls.push(segments);
			impl.onPlaybackStart?.({
				wordBoundaries: false,
				planRange: { start: 0, end: 29 },
			});
		};
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl, "server-tts", true));
		(service as any).resolveSpeechContent = resolvedMath(mathChunks());
		(service as any).buildPositionMap = () => {};
		const paints = paintsOf(service);

		await service.speak(contentWith("Solve 1 2. Now pick one."));

		expect(impl.segmentCalls).toHaveLength(1);
		expect(paints.at(-1)).toEqual(["Solve", "one half.", "Now pick one."]);
	});

	test("paints the chunk of each wordless clip a plan is voiced in", async () => {
		// One clip per segment, as the pie transport plays a plan.
		const impl = new PlaybackStartAwareMockTTSImpl();
		impl.speakSegments = async (segments: TTSSpeechSegment[]) => {
			impl.segmentCalls.push(segments);
			for (const segment of segments) {
				impl.onPlaybackStart?.({
					wordBoundaries: false,
					planRange: {
						start: segment.startOffset,
						end: segment.startOffset + segment.text.length,
					},
				});
			}
		};
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl, "server-tts", true));
		(service as any).resolveSpeechContent = resolvedMath(mathChunks());
		(service as any).buildPositionMap = () => {};
		const paints = paintsOf(service);

		await service.speak(contentWith("Solve 1 2. Now pick one."));

		expect(paints).toEqual([["Solve"], ["one half."], ["Now pick one."]]);
	});

	test("ignores slow superseded speech resolution before playback starts", async () => {
		const impl = new MockTTSImpl(true);
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl, "server-tts", true));
		let releaseFirstResolution = null as (() => void) | null;
		let resolutionCalls = 0;
		(service as any).resolveSpeechContent = async () => {
			resolutionCalls += 1;
			if (resolutionCalls === 1) {
				await new Promise<void>((resolve) => {
					releaseFirstResolution = resolve;
				});
				return {
					contentToSpeak: "stale math speech",
					speechText: "stale math speech",
					visibleText: "stale math",
					highlightText: "stale math",
					normalizedText: "stale math",
					usedCatalogSpoken: false,
					speechSource: "dom-or-input",
					containsMathMarkup: true,
					speechMatchesVisibleText: false,
				};
			}
			return {
				contentToSpeak: "new speech",
				speechText: "new speech",
				visibleText: "new speech",
				highlightText: "new speech",
				normalizedText: "new speech",
				usedCatalogSpoken: false,
				speechSource: "dom-or-input",
				containsMathMarkup: false,
				speechMatchesVisibleText: true,
			};
		};
		(service as any).buildPositionMap = () => {};

		const firstSpeak = service.speak(contentWith("stale math"));
		await Promise.resolve();
		await service.speak(contentWith("new speech"));
		releaseFirstResolution?.();
		await firstSpeak;

		const spoken = [
			...impl.speakCalls,
			...impl.segmentCalls.flat().map((segment) => segment.text),
		];
		expect(spoken).toEqual(["new speech"]);
	});

	test("clears stale word-boundary handlers before divergent math speech", async () => {
		const impl = new MockTTSImpl(true);
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl, "server-tts", true));
		let staleBoundaryCalled = false;
		impl.onWordBoundary = () => {
			staleBoundaryCalled = true;
		};
		(service as any).resolveSpeechContent = async () => ({
			contentToSpeak: "x squared",
			speechText: "x squared",
			visibleText: "x 2",
			highlightText: "x 2",
			normalizedText: "x 2",
			usedCatalogSpoken: false,
			speechSource: "dom-or-input",
			containsMathMarkup: true,
			speechMatchesVisibleText: false,
		});
		(service as any).buildPositionMap = () => {};

		await service.speak(contentWith("x 2"));

		expect(staleBoundaryCalled).toBe(false);
	});

	test("keeps authored catalog SSML ahead of automatic math speech", async () => {
		const impl = new MockTTSImpl(true);
		const service = new TTSService();
		await service.initialize(new MockTTSProvider(impl, "server-tts", true));
		service.setCatalogResolver({
			getAlternative: () => ({
				content: "<speak>Authored math speech wins.</speak>",
				language: "en-US",
				type: "spoken",
				identifier: "math",
			}),
		} as any);

		await service.speak(contentWith("x 2"), {
			catalogId: "math",
			language: "en-US",
		});

		expect(impl.speakCalls).toEqual([
			"<speak>Authored math speech wins.</speak>",
		]);
	});
});

describe("punctuation alone after an equation", () => {
	test("is read with the equation, never on its own", async () => {
		expect(
			await mathChunksOf(
				"<p>The expanded form of a number is <math><mn>50</mn><mo>+</mo><mn>8</mn></math>. Select the standard form.</p>",
			),
		).toEqual([
			["The expanded form of a number is", 0],
			["x.", 0],
			["Select the standard form.", 0],
		]);
	});

	test("keeps a closing bracket and the period with the equation", async () => {
		expect(
			await mathChunksOf(
				"<p>The sum (<math><mn>50</mn></math>). Select one.</p>",
			),
		).toEqual([
			["The sum (", 0],
			["x).", 0],
			["Select one.", 0],
		]);
	});

	test("keeps a block of punctuation alone, as an answer choice, apart", async () => {
		const chunks = await mathChunksOf(
			"<ul><li><math><mn>3</mn></math></li><li>?</li><li>None</li></ul>",
		);
		expect(chunks.map(([text]) => text)).toEqual(["x", "?", "None"]);
		expect(chunks[0][1]).toBeGreaterThan(0);
		expect(chunks[1][1]).toBeGreaterThan(0);
		expect(
			(
				await mathChunksOf(
					"<table><tr><td><math><mn>5</mn></math></td><td>—</td><td>Yes</td></tr></table>",
				)
			).map(([text]) => text),
		).toEqual(["x", "—", "Yes"]);
	});

	test("keeps a block of punctuation alone apart, whatever element draws it", async () => {
		const chunks = await mathChunksOf(
			'<div><div class="choice"><math><mn>3</mn></math></div><div class="choice">?</div><div>None</div></div>',
		);
		expect(chunks.map(([text]) => text)).toEqual(["x", "?", "None"]);
		expect(chunks[0][1]).toBeGreaterThan(0);
	});

	test("joins a period to an equation drawn without text, as an SVG", async () => {
		const mathml = "&lt;math&gt;&lt;mn&gt;5&lt;/mn&gt;&lt;/math&gt;";
		expect(
			await mathChunksOf(
				`<p><span data-mathml="${mathml}"><svg></svg></span>.</p><p>Select one.</p>`,
			),
		).toEqual([
			["x.", expect.any(Number)],
			["Select one.", 0],
		]);
	});

	test("joins a period to an equation displayed as a block", async () => {
		expect(
			(
				await mathChunksOf(
					'<p>So <math display="block" style="display:block"><mn>5</mn></math>.</p>',
				)
			).map(([text]) => text),
		).toEqual(["So", "x."]);
	});

	test("joins a period to an equation a block wraps", async () => {
		expect(
			(
				await mathChunksOf(
					'<p>Solve <span style="display:block"><math><mn>5</mn></math></span>.</p>',
				)
			).map(([text]) => text),
		).toEqual(["Solve", "x."]);
	});

	test("leaves a dash between equations, which may be an operator, spoken", async () => {
		expect(
			(
				await mathChunksOf(
					"<p>Find <math><mn>3</mn></math> - <math><mn>5</mn></math>.</p>",
				)
			).map(([text]) => text),
		).toEqual(["Find", "x", "-", "x."]);
	});

	test("joins sentence-final punctuation of any script", async () => {
		const service = new TTSService();
		(service as any).generatedMathSpeechResolver = async () => ({
			speechText: "五",
			usedMathSpeech: true,
			usedFallback: false,
		});
		const root = realDocument.createElement("div");
		root.innerHTML =
			'<p lang="zh">答案是<math><mn>5</mn></math>。选择正确答案。</p>';
		realDocument.body.append(root);
		try {
			const { speechChunks } = await (
				service as any
			).resolveGeneratedSpeechContent(root, "", "zh-CN");
			expect(
				speechChunks.map((chunk: { speechText: string }) => chunk.speechText),
			).toEqual(["答案是", "五。", "选择正确答案。"]);
		} finally {
			root.remove();
		}
	});

	test("is read before the pause an answer blank after the equation makes", async () => {
		expect(
			await mathChunksOf(
				'<p>Is <math><mn>3</mn></math> <span data-tts-break-ms="600"><span aria-hidden="true">&nbsp;</span></span>. Select one.</p>',
			),
		).toEqual([
			["Is", 0],
			["x.", 600],
			["Select one.", 0],
		]);
	});

	test("highlights with the prose it joins", async () => {
		const service = new TTSService();
		(service as any).generatedMathSpeechResolver = async () => ({
			speechText: "x",
			usedMathSpeech: true,
			usedFallback: false,
		});
		const root = realDocument.createElement("div");
		root.innerHTML = "<p>Is <math><mi>x</mi></math> <label>true</label>?</p>";
		realDocument.body.append(root);
		try {
			const { speechChunks } = await (
				service as any
			).resolveGeneratedSpeechContent(root, "", "en-US");
			const last = speechChunks[speechChunks.length - 1];
			expect(last.speechText).toBe("true?");
			expect(last.regionRange?.toString()).toBe("true?");
		} finally {
			root.remove();
		}
	});
});
