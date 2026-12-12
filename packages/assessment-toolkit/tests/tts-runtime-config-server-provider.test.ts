import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { ServerTTSProvider } from "@pie-players/tts-client-server";

import {
	buildRuntimeTTSConfig,
	resolveTTSRuntimeSettings,
} from "../src/services/tts-runtime-config";

const API_ENDPOINT = "https://tts.example.test/synthesize";
const MARKS_URL = "https://cdn.example.test/marks.jsonl";
const AUDIO_URL = "https://cdn.example.test/audio.mp3";

type RecordedRequest = {
	url: string;
	headers: Record<string, string>;
	credentials?: RequestCredentials;
};

class PlayingAudio {
	onplay: (() => void) | null = null;
	onplaying: (() => void) | null = null;
	onended: (() => void) | null = null;
	onerror: ((event: unknown) => void) | null = null;
	onpause: (() => void) | null = null;
	volume = 1;
	constructor(public src: string) {}
	play(): Promise<void> {
		queueMicrotask(() => {
			this.onplay?.();
			this.onplaying?.();
			this.onended?.();
		});
		return Promise.resolve();
	}
	pause(): void {}
}

const originalFetch = globalThis.fetch;
const originalAudio = (globalThis as { Audio?: unknown }).Audio;
let requests: RecordedRequest[] = [];

beforeEach(() => {
	requests = [];
	globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
		const url = String(input);
		requests.push({
			url,
			headers: { ...((init?.headers as Record<string, string>) || {}) },
			credentials: init?.credentials,
		});
		if (url === API_ENDPOINT) {
			return Response.json({ audioContent: AUDIO_URL, word: MARKS_URL });
		}
		if (url === MARKS_URL) {
			return new Response(
				'{"time":0,"type":"word","start":0,"end":5,"value":"Hello"}\n',
			);
		}
		if (url === AUDIO_URL) {
			return new Response(new Blob(["audio"], { type: "audio/mpeg" }));
		}
		return new Response("not found", { status: 404 });
	}) as typeof fetch;
	(globalThis as { Audio?: unknown }).Audio = PlayingAudio;
});

afterEach(() => {
	globalThis.fetch = originalFetch;
	(globalThis as { Audio?: unknown }).Audio = originalAudio;
});

const speakWithSettings = async (settings: Record<string, unknown>) => {
	const config = buildRuntimeTTSConfig(
		resolveTTSRuntimeSettings({
			backend: "server",
			serverProvider: "custom",
			transportMode: "custom",
			endpointMode: "rootPost",
			endpointValidationMode: "none",
			apiEndpoint: API_ENDPOINT,
			includeAuthOnAssetFetch: true,
			headers: { Authorization: "Bearer host-token", "X-Tenant": "district-7" },
			...settings,
		}),
	);
	const implementation = await new ServerTTSProvider().initialize(config);
	await implementation.speak("Hello");
	return {
		synthesis: requests.find((request) => request.url === API_ENDPOINT),
		marks: requests.find((request) => request.url === MARKS_URL),
		audio: requests.find((request) => request.url === AUDIO_URL),
	};
};

describe("runtime TTS config reaching ServerTTSProvider", () => {
	test("sends host headers with the synthesis request", async () => {
		const { synthesis } = await speakWithSettings({});

		expect(synthesis?.headers).toMatchObject({
			Authorization: "Bearer host-token",
			"X-Tenant": "district-7",
		});
	});

	test("trusts the configured asset origins with the authorization header", async () => {
		const { marks, audio } = await speakWithSettings({
			assetOrigins: ["https://cdn.example.test"],
		});

		expect(marks?.headers).toEqual({ Authorization: "Bearer host-token" });
		expect(audio?.headers).toEqual({ Authorization: "Bearer host-token" });
	});

	test("sends the configured credentials mode with every fetch", async () => {
		const { synthesis, marks, audio } = await speakWithSettings({
			assetOrigins: ["https://cdn.example.test"],
			credentials: "include",
		});

		expect(synthesis?.credentials).toBe("include");
		expect(marks?.credentials).toBe("include");
		expect(audio?.credentials).toBe("include");
	});

	test("leaves the credentials mode to the browser when unset", async () => {
		const { synthesis, audio } = await speakWithSettings({});

		expect(synthesis?.credentials).toBeUndefined();
		expect(audio?.credentials).toBeUndefined();
	});

	test("speaks the custom transport for a custom server provider by default", async () => {
		const { synthesis, audio } = await speakWithSettings({
			transportMode: undefined,
			endpointMode: undefined,
		});

		expect(synthesis).toBeDefined();
		expect(audio).toBeDefined();
	});

	test("keeps the authorization header off an asset origin outside the list", async () => {
		const { marks, audio } = await speakWithSettings({});

		expect(marks).toBeDefined();
		expect(marks?.headers.Authorization).toBeUndefined();
		expect(audio).toBeDefined();
		expect(audio?.headers.Authorization).toBeUndefined();
	});
});

describe("how read-aloud reads an answer blank", () => {
	test.each(["say", "pause"] as const)(
		"carries %s from the tool config to the service",
		(answerBlanks) => {
			expect(
				buildRuntimeTTSConfig(resolveTTSRuntimeSettings({ answerBlanks }))
					.answerBlanks,
			).toBe(answerBlanks);
		},
	);

	test("leaves the default, saying the word, to the service", () => {
		expect(
			"answerBlanks" in buildRuntimeTTSConfig(resolveTTSRuntimeSettings({})),
		).toBe(false);
	});
});
