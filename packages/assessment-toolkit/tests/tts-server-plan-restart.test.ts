import { GlobalRegistrator } from "@happy-dom/global-registrator";
import {
	afterAll,
	afterEach,
	beforeAll,
	beforeEach,
	describe,
	expect,
	test,
} from "bun:test";
import { ServerTTSProvider } from "@pie-players/tts-client-server";
import { PlaybackState, TTSService } from "../src/services/TTSService";
import type { HighlightCoordinatorApi } from "../src/services/interfaces";

const API_ENDPOINT = "https://tts.example.test/api/tts";
const MARKS_URL = "https://cdn.example.test/marks.jsonl";
const AUDIO_URL = "https://cdn.example.test/audio.mp3";

const PASSAGE =
	"<p>One one.</p><p>Two two.</p><p>Three three.</p><p>Four four.</p><p>Five five.</p>";

// Plays until the test ends it, its clock held at 0.5 s, so of a request's
// word marks only the first, at 0 ms, is ever reached.
class HeldAudio {
	static instances: HeldAudio[] = [];
	onplay: (() => void) | null = null;
	onplaying: (() => void) | null = null;
	onended: (() => void) | null = null;
	onerror: ((event: unknown) => void) | null = null;
	onpause: (() => void) | null = null;
	volume = 1;
	playbackRate = 1;
	currentTime = 0.5;
	paused = true;
	constructor(public src: string) {
		HeldAudio.instances.push(this);
	}
	play(): Promise<void> {
		this.paused = false;
		queueMicrotask(() => {
			this.onplay?.();
			this.onplaying?.();
		});
		return Promise.resolve();
	}
	pause(): void {
		this.paused = true;
		this.onpause?.();
	}
	end(): void {
		if (this.paused) return;
		this.paused = true;
		this.onended?.();
	}
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const waitFor = async (check: () => boolean, timeoutMs = 2000) => {
	const deadline = Date.now() + timeoutMs;
	while (!check()) {
		if (Date.now() > deadline) throw new Error("waitFor timed out");
		await sleep(5);
	}
};

const wordMarks = (text: string) =>
	Array.from(text.matchAll(/<break[^>]*\/>|[^\s<]+/g), (match, index) => ({
		time: index === 0 ? 0 : 100_000,
		type: "word",
		start: match.index,
		end: match.index + match[0].length,
		value: match[0],
	}));

interface SynthesisRequest {
	text: string;
	// The pie transport sends `rate`, the custom transport a `speedRate` bucket.
	speed: unknown;
}

let requests: SynthesisRequest[] = [];
// While set, a synthesis request waits, as on a slow server, until it is
// aborted or released.
let holdSynthesis = false;
let heldReleases: Array<() => void> = [];
let lastCustomText = "";
const originalFetch = globalThis.fetch;
const originalAudio = (globalThis as { Audio?: unknown }).Audio;

const holdRequest = (init?: RequestInit) =>
	new Promise<void>((resolve, reject) => {
		heldReleases.push(resolve);
		init?.signal?.addEventListener("abort", () =>
			reject(new DOMException("aborted", "AbortError")),
		);
	});

const releaseHeldRequests = () => {
	holdSynthesis = false;
	for (const release of heldReleases.splice(0)) release();
};

beforeAll(() => {
	if (!GlobalRegistrator.isRegistered) GlobalRegistrator.register();
});

afterAll(() => {
	if (GlobalRegistrator.isRegistered) GlobalRegistrator.unregister();
});

beforeEach(() => {
	requests = [];
	holdSynthesis = false;
	heldReleases = [];
	HeldAudio.instances = [];
	globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
		const url = String(input);
		if (url === `${API_ENDPOINT}/synthesize`) {
			const body = JSON.parse(String(init?.body));
			requests.push({ text: body.text, speed: body.rate });
			if (holdSynthesis) await holdRequest(init);
			return Response.json({
				audio: btoa("audio"),
				contentType: "audio/mpeg",
				speechMarks: wordMarks(body.text),
			});
		}
		if (url === API_ENDPOINT) {
			const body = JSON.parse(String(init?.body));
			requests.push({ text: body.text, speed: body.speedRate });
			if (holdSynthesis) await holdRequest(init);
			lastCustomText = body.text;
			return Response.json({ audioContent: AUDIO_URL, word: MARKS_URL });
		}
		if (url === MARKS_URL) {
			return new Response(
				wordMarks(lastCustomText)
					.map((mark) => JSON.stringify(mark))
					.join("\n"),
			);
		}
		if (url === AUDIO_URL) {
			return new Response(new Blob(["audio"], { type: "audio/mpeg" }));
		}
		return new Response("not found", { status: 404 });
	}) as typeof fetch;
	(globalThis as { Audio?: unknown }).Audio = HeldAudio;
});

afterEach(() => {
	globalThis.fetch = originalFetch;
	(globalThis as { Audio?: unknown }).Audio = originalAudio;
	document.body.replaceChildren();
});

const coordinator = {
	highlightTTSWord: () => {},
	highlightTTSWordElement: () => {},
	highlightTTSSentence: () => {},
	highlightTTSSentenceElements: () => {},
	clearTTS: () => {},
	clearTTSWord: () => {},
} as unknown as HighlightCoordinatorApi;

const firstWord = (request: SynthesisRequest | undefined) =>
	request?.text.trim().split(/[\s<]/)[0];

const createService = async (transportMode: "pie" | "custom") => {
	const service = new TTSService();
	await service.initialize(new ServerTTSProvider(), {
		apiEndpoint: API_ENDPOINT,
		transportMode,
		endpointMode: transportMode === "pie" ? "synthesizePath" : "rootPost",
		endpointValidationMode: "none",
	} as never);
	service.setHighlightCoordinator(coordinator);
	return service;
};

const read = (service: TTSService, html: string) => {
	const element = document.createElement("div");
	element.innerHTML = html;
	document.body.append(element);
	return service.speak(element).catch(() => {});
};

/** Start reading the passage and wait until its first word has sounded. */
const startReading = async (transportMode: "pie" | "custom") => {
	const service = await createService(transportMode);
	const reading = read(service, PASSAGE);
	await waitFor(
		() =>
			service.getState() === PlaybackState.PLAYING &&
			HeldAudio.instances.length > 0,
	);
	// Room for the first word mark and, on the pie transport, the prefetch of
	// the next paragraph.
	await sleep(120);
	return {
		service,
		finish: async () => {
			service.stop();
			await reading;
		},
	};
};

/** End clips until the read asks for audio past `count` requests, or runs out. */
const playUntilRequestAfter = async (count: number) => {
	for (let step = 0; step < 6 && requests.length === count; step++) {
		await sleep(60);
		if (requests.length > count) break;
		HeldAudio.instances.at(-1)?.end();
	}
};

const speedOf = (transportMode: "pie" | "custom", rate: number) =>
	transportMode === "pie" ? rate : rate > 1 ? "fast" : "medium";

describe.each(["pie", "custom"] as const)(
	"a server read on the %s transport",
	(transportMode) => {
		test("a second seek while the first one's restart loads counts from its target", async () => {
			const { service, finish } = await startReading(transportMode);
			holdSynthesis = true;
			const before = requests.length;

			void service.seekForward();
			await waitFor(() => requests.length === before + 1);
			void service.seekForward();
			await waitFor(() => requests.length === before + 2);

			expect(firstWord(requests[before])).toBe("Two");
			expect(firstWord(requests[before + 1])).toBe("Three");
			await finish();
		});

		test("a speed change while a seek's restart loads restarts at the seek target", async () => {
			const { service, finish } = await startReading(transportMode);
			holdSynthesis = true;
			const before = requests.length;

			void service.seekForward();
			await waitFor(() => requests.length === before + 1);
			void service.setPlaybackRate(1.5);
			await waitFor(() => requests.length === before + 2);

			expect(firstWord(requests[before + 1])).toBe("Two");
			await finish();
		});

		test("a speed change while paused reaches the rest of the read", async () => {
			const { service, finish } = await startReading(transportMode);
			const speedBefore = requests[0]?.speed;
			service.pause();
			const before = requests.length;
			// Settles when the read it restarts ends, as during playback.
			void service.setPlaybackRate(1.5);
			await sleep(60);
			expect(service.getState()).toBe(PlaybackState.PAUSED);
			expect(requests.length).toBe(before);

			service.resume();
			await playUntilRequestAfter(before);

			const next = requests[before];
			expect(firstWord(next)).toBe("One");
			expect(next?.speed).not.toBe(speedBefore);
			expect(next?.speed).toBe(speedOf(transportMode, 1.5));
			await finish();
		});

		test("a speed change while paused before the read sounds reaches its first request", async () => {
			const service = await createService(transportMode);
			holdSynthesis = true;
			const reading = read(service, PASSAGE);
			await waitFor(() => requests.length === 1);
			service.pause();
			const before = requests.length;
			void service.setPlaybackRate(1.5);
			await sleep(60);
			expect(service.getState()).toBe(PlaybackState.PAUSED);

			releaseHeldRequests();
			service.resume();
			await playUntilRequestAfter(before);

			const next = requests[before];
			expect(firstWord(next)).toBe("One");
			expect(next?.speed).toBe(speedOf(transportMode, 1.5));
			service.stop();
			await reading;
		});

		test("a speed change while paused as a new read prepares restarts no earlier read", async () => {
			const { service, finish } = await startReading(transportMode);
			// A content step that takes a while, as generated math speech can.
			const internals = service as unknown as {
				resolveSpeechContent: (...args: unknown[]) => Promise<unknown>;
			};
			const resolveSpeechContent = internals.resolveSpeechContent.bind(service);
			internals.resolveSpeechContent = async (...args: unknown[]) => {
				await sleep(150);
				return resolveSpeechContent(...args);
			};
			const before = requests.length;

			void read(service, "<p>Bee bee.</p><p>Cee cee.</p>");
			await sleep(20);
			service.pause();
			void service.setPlaybackRate(1.5);
			await sleep(200);
			service.resume();
			await playUntilRequestAfter(before);

			expect(firstWord(requests[before])).toBe("Bee");
			expect(requests[before]?.speed).toBe(speedOf(transportMode, 1.5));
			expect(requests.slice(before).map(firstWord)).not.toContain("One");
			await finish();
		});
	},
);
