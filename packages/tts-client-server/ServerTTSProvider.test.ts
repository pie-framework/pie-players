import { describe, expect, test, vi, beforeEach, afterEach } from "vitest";
import { ServerTTSProvider } from "./src/ServerTTSProvider";

class MockAudio {
	static instances: MockAudio[] = [];
	static autoEnd = true;
	static playError: Error | null = null;
	src = "";
	currentTime = 0;
	playbackRate = 1;
	volume = 1;
	paused = true;
	ended = false;
	onplay: (() => void) | null = null;
	onplaying: (() => void) | null = null;
	onended: (() => void) | null = null;
	onerror: ((event: Event) => void) | null = null;
	onpause: (() => void) | null = null;

	constructor(src: string) {
		this.src = src;
		MockAudio.instances.push(this);
	}

	play(): Promise<void> {
		if (MockAudio.playError) return Promise.reject(MockAudio.playError);
		this.paused = false;
		this.onplay?.();
		this.onplaying?.();
		setTimeout(() => {
			if (MockAudio.autoEnd && !this.paused) {
				this.ended = true;
				this.onended?.();
			}
		}, 0);
		return Promise.resolve();
	}

	pause(): void {
		this.paused = true;
		this.onpause?.();
	}
}

const createJSONResponse = (data: unknown, status = 200): Response =>
	new Response(JSON.stringify(data), {
		status,
		headers: { "Content-Type": "application/json" },
	});

describe("ServerTTSProvider", () => {
	const originalFetch = globalThis.fetch;
	const originalAudio = (globalThis as Record<string, unknown>).Audio;
	const originalCreateObjectURL = URL.createObjectURL;
	const originalRevokeObjectURL = URL.revokeObjectURL;

	beforeEach(() => {
		MockAudio.instances = [];
		MockAudio.autoEnd = true;
		MockAudio.playError = null;
		(globalThis as Record<string, unknown>).Audio = MockAudio;
		URL.createObjectURL = vi.fn(() => "blob:mock-audio");
		URL.revokeObjectURL = vi.fn();
	});

	afterEach(() => {
		globalThis.fetch = originalFetch;
		if (originalAudio) {
			(globalThis as Record<string, unknown>).Audio = originalAudio;
		} else {
			delete (globalThis as Record<string, unknown>).Audio;
		}
		URL.createObjectURL = originalCreateObjectURL;
		URL.revokeObjectURL = originalRevokeObjectURL;
		vi.restoreAllMocks();
		vi.clearAllMocks();
	});

	test("does not log spoken text or response bodies on synthesis failure", async () => {
		const spokenSecret = "student private accommodation text";
		const responseSecret = "upstream echoed a confidential request body";
		globalThis.fetch = vi.fn(
			async () =>
				new Response(JSON.stringify({ message: responseSecret }), {
					status: 429,
					headers: { "Content-Type": "application/json" },
				}),
		) as unknown as typeof fetch;
		const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
		const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

		const provider = new ServerTTSProvider();
		const impl = await provider.initialize({ apiEndpoint: "/api/tts" } as any);
		await expect(impl.speak(spokenSecret)).rejects.toThrow(
			"Server returned 429",
		);

		const serializedLogs = JSON.stringify([
			errorSpy.mock.calls,
			warnSpy.mock.calls,
		]);
		expect(serializedLogs).not.toContain(spokenSecret);
		expect(serializedLogs).not.toContain(responseSecret);
		expect(serializedLogs).not.toContain("textPreview");
		expect(serializedLogs).not.toContain("responseBody");
	});

	test("does not wait for failed response-body cancellation before reporting the error", async () => {
		const order: string[] = [];
		const cancel = vi.fn(() => {
			order.push("cancel");
			return new Promise<void>(() => {});
		});
		const telemetry = vi.fn((eventName: string) => {
			if (eventName === "pie-tool-backend-call-error") {
				order.push("telemetry");
			}
		});
		globalThis.fetch = vi.fn(
			async () =>
				new Response(
					new ReadableStream({
						cancel,
					}),
					{ status: 503 },
				),
		) as unknown as typeof fetch;
		vi.spyOn(console, "error").mockImplementation(() => {});

		const provider = new ServerTTSProvider();
		const impl = await provider.initialize({
			apiEndpoint: "/api/tts",
			providerOptions: { __pieTelemetry: telemetry },
		} as any);
		await expect(impl.speak("hello")).rejects.toThrow("Server returned 503");

		expect(cancel).toHaveBeenCalledOnce();
		expect(order).toEqual(["cancel", "telemetry"]);
	});

	test("redacts network failure details from public errors and telemetry", async () => {
		const networkSecret = "signed-network-token-123";
		const spokenSecret = "private student response";
		const telemetry = vi.fn();
		globalThis.fetch = vi.fn(async () => {
			throw new Error(
				`request to https://tts.example/synthesize?token=${networkSecret} failed`,
			);
		}) as unknown as typeof fetch;

		const provider = new ServerTTSProvider();
		const impl = await provider.initialize({
			apiEndpoint: "https://tts.example",
			providerOptions: { __pieTelemetry: telemetry },
		} as any);
		await expect(impl.speak(spokenSecret)).rejects.toThrow(
			"TTS synthesis network request failed",
		);

		const serializedTelemetry = JSON.stringify(telemetry.mock.calls);
		expect(serializedTelemetry).not.toContain(networkSecret);
		expect(serializedTelemetry).not.toContain(spokenSecret);
		expect(serializedTelemetry).toContain(
			"TTS synthesis network request failed",
		);
	});

	test("does not log telemetry reporter exception details", async () => {
		const reporterSecret = "telemetry-reporter-secret";
		const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
		globalThis.fetch = vi.fn(async () =>
			createJSONResponse({
				audio: btoa("audio-bytes"),
				contentType: "audio/mpeg",
				speechMarks: [],
			}),
		) as unknown as typeof fetch;

		const provider = new ServerTTSProvider();
		const impl = await provider.initialize({
			apiEndpoint: "/api/tts",
			providerOptions: {
				__pieTelemetry: async () => {
					throw new Error(reporterSecret);
				},
			},
		} as any);
		await impl.speak("hello");

		expect(JSON.stringify(warnSpy.mock.calls)).not.toContain(reporterSecret);
		expect(warnSpy).toHaveBeenCalledWith(
			"[server-tts-provider]",
			"telemetry callback failed",
		);
	});

	test("does not expose signed endpoint URLs when validation fails", async () => {
		const endpointSecret = "signed-endpoint-token";
		const telemetry = vi.fn();
		globalThis.fetch = vi.fn(
			async () => new Response(null, { status: 503 }),
		) as unknown as typeof fetch;

		const provider = new ServerTTSProvider();
		await expect(
			provider.initialize({
				apiEndpoint: `https://tts.example/api?token=${endpointSecret}`,
				endpointValidationMode: "voices",
				providerOptions: { __pieTelemetry: telemetry },
			} as any),
		).rejects.toThrow("Server TTS API is not available");

		expect(JSON.stringify(telemetry.mock.calls)).not.toContain(endpointSecret);
	});

	test("stays cancelled when response parsing completes after stop", async () => {
		let releaseResponse!: (data: unknown) => void;
		let parsingStarted!: () => void;
		const parsing = new Promise<void>((resolve) => {
			parsingStarted = resolve;
		});
		globalThis.fetch = vi.fn(
			async () =>
				({
					ok: true,
					status: 200,
					json: async () => {
						parsingStarted();
						return new Promise((resolve) => {
							releaseResponse = resolve;
						});
					},
				}) as Response,
		) as unknown as typeof fetch;
		const provider = new ServerTTSProvider();
		const impl = await provider.initialize({ apiEndpoint: "/api/tts" } as any);

		const speakPromise = impl.speak("content being parsed");
		await parsing;
		impl.stop();
		releaseResponse({
			audio: btoa("audio-bytes"),
			contentType: "audio/mpeg",
			speechMarks: [],
		});

		await expect(speakPromise).resolves.toBeUndefined();
		expect(URL.createObjectURL).not.toHaveBeenCalled();
	});

	test("stays cancelled when success telemetry completes after stop", async () => {
		let releaseTelemetry!: () => void;
		let telemetryStarted!: () => void;
		const pendingTelemetry = new Promise<void>((resolve) => {
			telemetryStarted = resolve;
		});
		const telemetry = vi.fn(
			async (eventName: string, payload?: Record<string, unknown>) => {
				if (
					eventName === "pie-tool-backend-call-success" &&
					payload?.operation === "synthesize-speech"
				) {
					telemetryStarted();
					await new Promise<void>((resolve) => {
						releaseTelemetry = resolve;
					});
				}
			},
		);
		globalThis.fetch = vi.fn(async () =>
			createJSONResponse({
				audio: btoa("audio-bytes"),
				contentType: "audio/mpeg",
				speechMarks: [],
			}),
		) as unknown as typeof fetch;
		const provider = new ServerTTSProvider();
		const impl = await provider.initialize({
			apiEndpoint: "/api/tts",
			providerOptions: { __pieTelemetry: telemetry },
		} as any);

		const speakPromise = impl.speak("content awaiting telemetry");
		await pendingTelemetry;
		impl.stop();
		releaseTelemetry();

		await expect(speakPromise).resolves.toBeUndefined();
		expect(URL.createObjectURL).not.toHaveBeenCalled();
		expect(MockAudio.instances).toHaveLength(0);
	});

	test("settles active playback when stopped", async () => {
		MockAudio.autoEnd = false;
		globalThis.fetch = vi.fn(async () =>
			createJSONResponse({
				audio: btoa("audio-bytes"),
				contentType: "audio/mpeg",
				speechMarks: [],
			}),
		) as unknown as typeof fetch;
		const provider = new ServerTTSProvider();
		const impl = await provider.initialize({ apiEndpoint: "/api/tts" } as any);

		const speakPromise = impl.speak("long playback");
		await vi.waitFor(() => expect(MockAudio.instances).toHaveLength(1));
		impl.stop();

		await expect(speakPromise).resolves.toBeUndefined();
		expect(MockAudio.instances[0]?.paused).toBe(true);
		expect(MockAudio.instances[0]?.src).toBe("");
		expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:mock-audio");
	});

	test("redacts playback-start failures and releases synthesized audio", async () => {
		const playbackSecret = "signed-playback-url-token";
		MockAudio.playError = new Error(
			`media failed at https://cdn.example/audio?token=${playbackSecret}`,
		);
		globalThis.fetch = vi.fn(async () =>
			createJSONResponse({
				audio: btoa("audio-bytes"),
				contentType: "audio/mpeg",
				speechMarks: [],
			}),
		) as unknown as typeof fetch;
		const provider = new ServerTTSProvider();
		const impl = await provider.initialize({ apiEndpoint: "/api/tts" } as any);

		let caught: unknown;
		try {
			await impl.speak("private playback content");
		} catch (error) {
			caught = error;
		}

		expect((caught as Error).message).toBe("Failed to start audio playback");
		expect((caught as Error).message).not.toContain(playbackSecret);
		expect(MockAudio.instances[0]?.paused).toBe(true);
		expect(MockAudio.instances[0]?.src).toBe("");
		expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:mock-audio");
	});

	test("keeps the error name of a blocked playback start", async () => {
		MockAudio.playError = new DOMException(
			"play() failed at https://cdn.example/audio?token=secret",
			"NotAllowedError",
		);
		globalThis.fetch = vi.fn(async () =>
			createJSONResponse({
				audio: btoa("audio-bytes"),
				contentType: "audio/mpeg",
				speechMarks: [],
			}),
		) as unknown as typeof fetch;
		const provider = new ServerTTSProvider();
		const impl = await provider.initialize({ apiEndpoint: "/api/tts" } as any);

		const caught = await impl.speak("hello").catch((error: unknown) => error);

		expect((caught as Error).name).toBe("NotAllowedError");
		expect((caught as Error).message).toBe("Failed to start audio playback");
		expect((caught as Error).cause).toBeUndefined();
	});

	test("keeps the error name of a failed synthesis request", async () => {
		globalThis.fetch = vi.fn(async () => {
			throw new TypeError("request to https://tts.example?token=secret failed");
		}) as unknown as typeof fetch;
		const provider = new ServerTTSProvider();
		const impl = await provider.initialize({
			apiEndpoint: "https://tts.example",
		} as any);

		const caught = await impl.speak("hello").catch((error: unknown) => error);

		expect((caught as Error).name).toBe("TypeError");
		expect((caught as Error).message).toBe(
			"TTS synthesis network request failed",
		);
	});

	test("uses PIE transport defaults with /synthesize endpoint", async () => {
		const fetchMock = vi.fn(async () =>
			createJSONResponse({
				audio: btoa("audio-bytes"),
				contentType: "audio/mpeg",
				speechMarks: [
					{ time: 0, type: "word", start: 0, end: 5, value: "hello" },
				],
				metadata: {
					providerId: "polly",
					voice: "Joanna",
					duration: 1,
					charCount: 5,
					cached: false,
				},
			}),
		);
		globalThis.fetch = fetchMock as unknown as typeof fetch;

		const provider = new ServerTTSProvider();
		const impl = await provider.initialize({
			apiEndpoint: "/api/tts",
			provider: "polly",
		} as any);
		await impl.speak("hello");

		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect(fetchMock.mock.calls[0]?.[0]).toBe("/api/tts/synthesize");
		const options = fetchMock.mock.calls[0]?.[1] as RequestInit;
		const body = JSON.parse(String(options.body));
		expect(body.provider).toBe("polly");
		expect(body.includeSpeechMarks).toBe(true);
	});

	test("preserves speech mark word values in boundary callbacks", async () => {
		const provider = new ServerTTSProvider();
		const impl = await provider.initialize({ apiEndpoint: "/api/tts" } as any);
		const timings = (impl as any).parseSpeechMarks([
			{ time: 0, type: "word", start: 42, end: 43, value: "X" },
		]);

		expect(timings).toEqual([
			{ time: 0, wordIndex: 0, charIndex: 42, length: 1, word: "X" },
		]);
	});

	test("reports playback start from the active audio element", async () => {
		globalThis.fetch = vi.fn(async () =>
			createJSONResponse({
				audio: btoa("audio-bytes"),
				contentType: "audio/mpeg",
				speechMarks: [],
				metadata: {
					providerId: "polly",
					voice: "Joanna",
					duration: 1,
					charCount: 5,
					cached: false,
				},
			}),
		) as unknown as typeof fetch;
		const provider = new ServerTTSProvider();
		const impl = await provider.initialize({ apiEndpoint: "/api/tts" } as any);
		const starts: string[] = [];
		impl.onPlaybackStart = () => starts.push("start");

		await impl.speak("hello");

		expect(starts).toEqual(["start"]);
	});

	test("reports at playback start whether the response sends word boundaries", async () => {
		let marks: unknown[] = [];
		globalThis.fetch = vi.fn(async () =>
			createJSONResponse({ audio: btoa("audio-bytes"), speechMarks: marks }),
		) as unknown as typeof fetch;
		const provider = new ServerTTSProvider();
		const impl = await provider.initialize({ apiEndpoint: "/api/tts" } as any);
		const starts: unknown[] = [];
		impl.onPlaybackStart = (playback) => starts.push(playback);

		await impl.speak("hello");
		marks = [{ time: 0, type: "word", start: 0, end: 5, value: "hello" }];
		await impl.speak("hello");

		expect(starts).toEqual([
			{ wordBoundaries: false },
			{ wordBoundaries: true },
		]);
		expect(provider.getCapabilities().supportsWordBoundary).toBe(true);
	});

	test("reports playback start when the audio sounds, not when play is requested", async () => {
		globalThis.fetch = vi.fn(async () =>
			createJSONResponse({ audio: btoa("audio-bytes"), speechMarks: [] }),
		) as unknown as typeof fetch;
		class BufferingAudio extends MockAudio {
			play(): Promise<void> {
				this.paused = false;
				this.onplay?.();
				return Promise.resolve();
			}
		}
		(globalThis as Record<string, unknown>).Audio = BufferingAudio;
		const provider = new ServerTTSProvider();
		const impl = await provider.initialize({ apiEndpoint: "/api/tts" } as any);
		const starts: string[] = [];
		impl.onPlaybackStart = () => starts.push("start");

		const speaking = impl.speak("hello");
		await vi.waitFor(() => expect(MockAudio.instances).toHaveLength(1));
		await new Promise((resolve) => setTimeout(resolve, 5));
		expect(starts).toEqual([]);

		const audio = MockAudio.instances[0];
		audio?.onplaying?.();
		expect(starts).toEqual(["start"]);
		audio?.onended?.();
		await speaking;
	});

	test("a superseded audio's error neither fails its speak nor clears the next one", async () => {
		globalThis.fetch = vi.fn(async () =>
			createJSONResponse({ audio: btoa("audio-bytes"), speechMarks: [] }),
		) as unknown as typeof fetch;
		class HeldAudio extends MockAudio {
			play(): Promise<void> {
				this.paused = false;
				this.onplay?.();
				this.onplaying?.();
				return Promise.resolve();
			}
		}
		(globalThis as Record<string, unknown>).Audio = HeldAudio;
		const provider = new ServerTTSProvider();
		const impl = await provider.initialize({ apiEndpoint: "/api/tts" } as any);

		const first = impl.speak("first");
		await vi.waitFor(() => expect(MockAudio.instances).toHaveLength(1));
		const firstAudio = MockAudio.instances[0];
		const second = impl.speak("second");
		await vi.waitFor(() => expect(MockAudio.instances).toHaveLength(2));
		const secondAudio = MockAudio.instances[1];

		// The first element reports its error after the second speak took over.
		firstAudio?.onerror?.(new Event("error"));
		await expect(first).resolves.toBeUndefined();
		expect((impl as any).pausedState).toBe(false);
		expect((impl as any).currentAudio).toBe(secondAudio);

		secondAudio?.onended?.();
		await expect(second).resolves.toBeUndefined();
	});

	test("sends pitch on the pie transport only when set, and plays at the set volume", async () => {
		const fetchMock = vi.fn(async () =>
			createJSONResponse({
				audio: btoa("audio-bytes"),
				contentType: "audio/mpeg",
				speechMarks: [],
				metadata: {
					providerId: "polly",
					voice: "Joanna",
					duration: 1,
					charCount: 5,
					cached: false,
				},
			}),
		);
		globalThis.fetch = fetchMock as unknown as typeof fetch;
		const provider = new ServerTTSProvider();
		const impl = await provider.initialize({ apiEndpoint: "/api/tts" } as any);
		const bodyOf = (call: number) => {
			const options = fetchMock.mock.calls[call]?.[1] as
				| RequestInit
				| undefined;
			return JSON.parse(String(options?.body));
		};

		await impl.speak("hello");
		expect(bodyOf(0)).not.toHaveProperty("pitch");
		expect(MockAudio.instances[0]?.volume).toBe(1);

		impl.updateSettings({ pitch: 1.4, volume: 0.6 });
		await impl.speak("hello");
		expect(bodyOf(1).pitch).toBe(1.4);
		expect(MockAudio.instances[1]?.volume).toBe(0.6);
	});

	test("does not media-rescale initially synthesized server audio", async () => {
		const fetchMock = vi.fn(async () =>
			createJSONResponse({
				audio: btoa("audio-bytes"),
				contentType: "audio/mpeg",
				speechMarks: [
					{ time: 1000, type: "word", start: 0, end: 5, value: "hello" },
				],
				metadata: {
					providerId: "polly",
					voice: "Joanna",
					duration: 1,
					charCount: 5,
					cached: false,
				},
			}),
		);
		globalThis.fetch = fetchMock as unknown as typeof fetch;
		const provider = new ServerTTSProvider();
		const impl = await provider.initialize({
			apiEndpoint: "/api/tts",
			rate: 0.8,
		} as any);

		await impl.speak("hello");

		expect(MockAudio.instances[0]?.playbackRate).toBe(1);
	});

	test("anchors pie transport marks to the spoken text", async () => {
		// Offsets in UTF-8 bytes, as a Polly-backed server built before marks
		// were anchored server-side returns them.
		globalThis.fetch = vi.fn(async () =>
			createJSONResponse({
				audio: btoa("audio-bytes"),
				contentType: "audio/mpeg",
				speechMarks: [
					{ time: 0, type: "word", start: 0, end: 3, value: "Él" },
					{ time: 300, type: "word", start: 4, end: 10, value: "comió" },
					{ time: 600, type: "word", start: 11, end: 15, value: "más" },
				],
			}),
		) as unknown as typeof fetch;
		const impl = await new ServerTTSProvider().initialize({
			apiEndpoint: "/api/tts",
		} as any);

		let timings: Array<{ charIndex: number; length: number }> = [];
		impl.onPlaybackStart = () => {
			timings = (impl as any).wordTimings;
		};
		await impl.speak("Él comió más");

		expect(
			timings.map((timing: { charIndex: number; length: number }) => [
				timing.charIndex,
				timing.length,
			]),
		).toEqual([
			[0, 2],
			[3, 5],
			[9, 3],
		]);
	});

	test("anchors custom transport inline marks to the spoken text", async () => {
		// Offsets in UTF-8 bytes: the ç and the em dash each push every later
		// word to the right.
		globalThis.fetch = vi.fn(async (input: RequestInfo | URL) =>
			String(input) === "https://tts.custom.example/v1"
				? createJSONResponse({
						audioContent: "https://tts.custom.example/audio.mp3",
						speechMarks: [
							{ time: 0, type: "word", start: 0, end: 3, value: "Old" },
							{ time: 300, type: "word", start: 4, end: 12, value: "façades" },
							{ time: 600, type: "word", start: 17, end: 21, value: "city" },
							{ time: 900, type: "word", start: 22, end: 27, value: "where" },
						],
					})
				: new Response(new Blob(["mp3-bytes"]), { status: 200 }),
		) as unknown as typeof fetch;
		const impl = await new ServerTTSProvider().initialize({
			apiEndpoint: "https://tts.custom.example/v1",
			transportMode: "custom",
			endpointMode: "rootPost",
		} as any);

		let timings: Array<{ charIndex: number; length: number }> = [];
		impl.onPlaybackStart = () => {
			timings = (impl as any).wordTimings;
		};
		await impl.speak("Old façades — city where");

		expect(
			timings.map((timing: { charIndex: number; length: number }) => [
				timing.charIndex,
				timing.length,
			]),
		).toEqual([
			[0, 3],
			[4, 7],
			[14, 4],
			[19, 5],
		]);
	});

	test("supports custom transport with root POST and JSONL marks", async () => {
		const fetchMock = vi.fn(
			async (input: RequestInfo | URL, init?: RequestInit) => {
				const url = String(input);
				if (url === "https://tts.custom.example/v1") {
					return createJSONResponse({
						audioContent: "https://cdn.custom.example/audio.mp3",
						word: "https://cdn.custom.example/marks.jsonl",
					});
				}
				if (url === "https://cdn.custom.example/marks.jsonl") {
					return new Response(
						'{"time":0,"type":"word","start":0,"end":4,"value":"Read"}\n',
						{ status: 200, headers: { "Content-Type": "text/plain" } },
					);
				}
				if (url === "https://cdn.custom.example/audio.mp3") {
					expect(init?.headers).toMatchObject({
						Authorization: "Bearer token-123",
					});
					return new Response(new Blob(["mp3-bytes"]), { status: 200 });
				}
				return new Response("not-found", { status: 404 });
			},
		);
		globalThis.fetch = fetchMock as unknown as typeof fetch;

		const provider = new ServerTTSProvider();
		const impl = await provider.initialize({
			apiEndpoint: "https://tts.custom.example/v1",
			transportMode: "custom",
			endpointMode: "rootPost",
			authToken: "token-123",
			includeAuthOnAssetFetch: true,
			assetOrigins: [
				"https://tts.custom.example",
				"https://cdn.custom.example",
			],
			language: "en-US",
			rate: 1.5,
			providerOptions: { cache: true },
		} as any);
		await impl.speak("Read this text");

		expect(fetchMock).toHaveBeenCalledTimes(3);
		const synthCall = fetchMock.mock.calls[0];
		if (!synthCall) throw new Error("expected a synthesize fetch call");
		expect(String(synthCall[0])).toBe("https://tts.custom.example/v1");
		const synthBody = JSON.parse(String((synthCall[1] as RequestInit).body));
		expect(synthBody.speedRate).toBe("fast");
		expect(synthBody.lang_id).toBe("en-US");
		expect(synthBody.cache).toBe(true);
	});

	test("sends the custom transport language as both lang_id and langId", async () => {
		const fetchMock = vi.fn(async (input: RequestInfo | URL) =>
			String(input) === "https://tts.custom.example/v1"
				? createJSONResponse({
						audioContent: "https://tts.custom.example/audio.mp3",
						speechMarks: [
							{ time: 0, type: "word", start: 0, end: 4, value: "Leer" },
						],
					})
				: new Response(new Blob(["mp3-bytes"]), { status: 200 }),
		);
		globalThis.fetch = fetchMock as unknown as typeof fetch;

		const provider = new ServerTTSProvider();
		const impl = await provider.initialize({
			apiEndpoint: "https://tts.custom.example/v1",
			transportMode: "custom",
			endpointMode: "rootPost",
			language: "en-US",
			providerOptions: { lang_id: "es-MX" },
		} as any);
		await impl.speak("Leer");

		const options = fetchMock.mock.calls[0]?.[1] as RequestInit;
		const synthBody = JSON.parse(String(options.body));
		expect(synthBody.lang_id).toBe("es-MX");
		expect(synthBody.langId).toBe("es-MX");
	});

	test("sends a speedRate bucket on the custom transport, deriving one from rate for any other value", async () => {
		const fetchMock = vi.fn(async (input: RequestInfo | URL) =>
			String(input) === "https://tts.custom.example/v1"
				? createJSONResponse({
						audioContent: "https://tts.custom.example/audio.mp3",
						speechMarks: [],
					})
				: new Response(new Blob(["mp3-bytes"]), { status: 200 }),
		);
		globalThis.fetch = fetchMock as unknown as typeof fetch;

		const sentSpeedRate = async (speedRate: unknown) => {
			fetchMock.mockClear();
			const impl = await new ServerTTSProvider().initialize({
				apiEndpoint: "https://tts.custom.example/v1",
				transportMode: "custom",
				endpointMode: "rootPost",
				rate: 0.8,
				providerOptions: { speedRate },
			} as any);
			await impl.speak("Read");
			const options = fetchMock.mock.calls[0]?.[1] as RequestInit;
			return JSON.parse(String(options.body)).speedRate;
		};

		expect(await sentSpeedRate("fast")).toBe("fast");
		expect(await sentSpeedRate("normal")).toBe("slow");
		expect(await sentSpeedRate(undefined)).toBe("slow");
	});

	test("sends the language a speak names on the custom transport, then the configured one again", async () => {
		const fetchMock = vi.fn(async (input: RequestInfo | URL) =>
			String(input) === "https://tts.custom.example/v1"
				? createJSONResponse({
						audioContent: "https://tts.custom.example/audio.mp3",
						speechMarks: [],
					})
				: new Response(new Blob(["mp3-bytes"]), { status: 200 }),
		);
		globalThis.fetch = fetchMock as unknown as typeof fetch;

		const provider = new ServerTTSProvider();
		const impl = await provider.initialize({
			apiEndpoint: "https://tts.custom.example/v1",
			transportMode: "custom",
			endpointMode: "rootPost",
			language: "en-US",
		} as any);
		const updateSettings = (impl as any).updateSettings.bind(impl);
		const sentLanguage = (call: number) => {
			const options = fetchMock.mock.calls[call]?.[1] as
				| RequestInit
				| undefined;
			return JSON.parse(String(options?.body)).lang_id;
		};

		updateSettings({ providerOptions: { contentLanguage: "es-MX" } });
		await impl.speak("Leer");
		expect(sentLanguage(0)).toBe("es-MX");

		updateSettings({ providerOptions: { contentLanguage: undefined } });
		await impl.speak("Read");
		expect(sentLanguage(2)).toBe("en-US");
	});

	test("keeps a host's lang_id over the language a speak names", async () => {
		const fetchMock = vi.fn(async (input: RequestInfo | URL) =>
			String(input) === "https://tts.custom.example/v1"
				? createJSONResponse({
						audioContent: "https://tts.custom.example/audio.mp3",
						speechMarks: [],
					})
				: new Response(new Blob(["mp3-bytes"]), { status: 200 }),
		);
		globalThis.fetch = fetchMock as unknown as typeof fetch;

		const provider = new ServerTTSProvider();
		const impl = await provider.initialize({
			apiEndpoint: "https://tts.custom.example/v1",
			transportMode: "custom",
			endpointMode: "rootPost",
			language: "en-US",
			providerOptions: { lang_id: "es-MX" },
		} as any);
		(impl as any).updateSettings({
			providerOptions: { contentLanguage: "en-US" },
		});
		await impl.speak("Leer");

		const options = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined;
		expect(JSON.parse(String(options?.body)).lang_id).toBe("es-MX");
	});

	test("sends the language a speak names on the pie transport", async () => {
		const fetchMock = vi.fn(async () =>
			createJSONResponse({
				audio: btoa("audio-bytes"),
				contentType: "audio/mpeg",
				speechMarks: [],
			}),
		);
		globalThis.fetch = fetchMock as unknown as typeof fetch;

		const provider = new ServerTTSProvider();
		const impl = await provider.initialize({
			apiEndpoint: "/api/tts",
			provider: "polly",
			language: "en-US",
		} as any);
		(impl as any).updateSettings({
			providerOptions: { contentLanguage: "es-MX" },
		});
		await impl.speak("hola");

		const options = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined;
		expect(JSON.parse(String(options?.body)).language).toBe("es-MX");
	});

	test("sends a content language without its variant subtags", async () => {
		const fetchMock = vi.fn(async () =>
			createJSONResponse({
				audio: btoa("audio-bytes"),
				contentType: "audio/mpeg",
				speechMarks: [],
			}),
		);
		globalThis.fetch = fetchMock as unknown as typeof fetch;

		const provider = new ServerTTSProvider();
		const impl = await provider.initialize({
			apiEndpoint: "/api/tts",
			provider: "polly",
			language: "en-US",
		} as any);
		(impl as any).updateSettings({
			providerOptions: { contentLanguage: "en-GB-x-gulf" },
		});
		await impl.speak("colour");

		const options = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined;
		expect(JSON.parse(String(options?.body)).language).toBe("en-GB");
	});

	describe("custom transport asset auth", () => {
		const credentialsSeen: Record<string, RequestCredentials | undefined> = {};
		const speakAndCaptureHeaders = async (
			config: Record<string, unknown>,
		): Promise<Record<string, Record<string, string>>> => {
			const captured: Record<string, Record<string, string>> = {};
			for (const key of Object.keys(credentialsSeen))
				delete credentialsSeen[key];
			const fetchMock = vi.fn(
				async (input: RequestInfo | URL, init?: RequestInit) => {
					const url = String(input);
					const headers = { ...(init?.headers as Record<string, string>) };
					credentialsSeen[new URL(url).pathname] = init?.credentials;
					if (url === "https://tts.custom.example/v1") {
						captured.synthesize = headers;
						return createJSONResponse({
							audioContent: "https://cdn.custom.example/audio.mp3",
							word: "https://cdn.custom.example/marks.jsonl",
						});
					}
					if (url === "https://cdn.custom.example/marks.jsonl") {
						captured.marks = headers;
						return new Response(
							'{"time":0,"type":"word","start":0,"end":4,"value":"Read"}\n',
							{ status: 200, headers: { "Content-Type": "text/plain" } },
						);
					}
					if (url === "https://cdn.custom.example/audio.mp3") {
						captured.audio = headers;
						return new Response(new Blob(["mp3-bytes"]), { status: 200 });
					}
					return new Response("not-found", { status: 404 });
				},
			);
			globalThis.fetch = fetchMock as unknown as typeof fetch;

			const provider = new ServerTTSProvider();
			const impl = await provider.initialize({
				apiEndpoint: "https://tts.custom.example/v1",
				transportMode: "custom",
				endpointMode: "rootPost",
				assetOrigins: [
					"https://tts.custom.example",
					"https://cdn.custom.example",
				],
				...config,
			} as any);
			await impl.speak("Read this text");
			return captured;
		};

		test("sends the Authorization header of the synthesize request with the marks and audio fetches", async () => {
			const captured = await speakAndCaptureHeaders({
				headers: { Authorization: "Bearer t", "X-Tenant": "district-7" },
				includeAuthOnAssetFetch: true,
			});

			expect(captured.synthesize).toMatchObject({
				Authorization: "Bearer t",
				"X-Tenant": "district-7",
			});
			expect(captured.marks).toEqual({ Authorization: "Bearer t" });
			expect(captured.audio).toEqual({ Authorization: "Bearer t" });
		});

		test("sends an authToken with the marks and audio fetches", async () => {
			const captured = await speakAndCaptureHeaders({
				authToken: "t",
				includeAuthOnAssetFetch: true,
			});

			expect(captured.synthesize).toMatchObject({ Authorization: "Bearer t" });
			expect(captured.marks).toEqual({ Authorization: "Bearer t" });
			expect(captured.audio).toEqual({ Authorization: "Bearer t" });
		});

		test("keeps asset fetches unauthenticated without includeAuthOnAssetFetch", async () => {
			const captured = await speakAndCaptureHeaders({
				headers: { Authorization: "Bearer t" },
				authToken: "t",
			});

			expect(captured.synthesize).toMatchObject({ Authorization: "Bearer t" });
			expect(captured.marks).toEqual({});
			expect(captured.audio).toEqual({});
		});

		test("scrubs auth from asset fetches to an origin outside assetOrigins", async () => {
			const captured = await speakAndCaptureHeaders({
				headers: { Authorization: "Bearer t" },
				includeAuthOnAssetFetch: true,
				assetOrigins: ["https://tts.custom.example"],
			});

			expect(captured.synthesize).toMatchObject({ Authorization: "Bearer t" });
			expect(captured.marks).toEqual({});
			expect(captured.audio).toEqual({});
		});

		test("applies the credentials mode to the synthesize, marks and audio fetches", async () => {
			await speakAndCaptureHeaders({ credentials: "include" });

			expect(credentialsSeen).toEqual({
				"/v1": "include",
				"/marks.jsonl": "include",
				"/audio.mp3": "include",
			});
		});

		test("sends no cookies to an asset origin outside assetOrigins", async () => {
			await speakAndCaptureHeaders({
				credentials: "include",
				assetOrigins: ["https://tts.custom.example"],
			});

			expect(credentialsSeen).toEqual({
				"/v1": "include",
				"/marks.jsonl": undefined,
				"/audio.mp3": undefined,
			});
		});

		test("leaves the credentials mode to the browser when unset", async () => {
			await speakAndCaptureHeaders({});

			expect(Object.values(credentialsSeen)).toEqual([
				undefined,
				undefined,
				undefined,
			]);
		});
	});

	test("updates custom transport speedRate for active inline speed changes", async () => {
		const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
			const url = String(input);
			if (url === "https://tts.custom.example/v1") {
				return createJSONResponse({
					audioContent: "https://cdn.custom.example/audio.mp3",
					word: "https://cdn.custom.example/marks.jsonl",
				});
			}
			if (url === "https://cdn.custom.example/marks.jsonl") {
				return new Response(
					'{"time":0,"type":"word","start":0,"end":4,"value":"Read"}\n',
					{ status: 200, headers: { "Content-Type": "text/plain" } },
				);
			}
			if (url === "https://cdn.custom.example/audio.mp3") {
				return new Response(new Blob(["mp3-bytes"]), { status: 200 });
			}
			return new Response("not-found", { status: 404 });
		});
		globalThis.fetch = fetchMock as unknown as typeof fetch;

		const provider = new ServerTTSProvider();
		const impl = await provider.initialize({
			apiEndpoint: "https://tts.custom.example/v1",
			transportMode: "custom",
			endpointMode: "rootPost",
			assetOrigins: [
				"https://tts.custom.example",
				"https://cdn.custom.example",
			],
			providerOptions: { speedRate: "medium", cache: true },
		} as any);

		await impl.speak("Read this text");
		// The inline tool's default Fast (1.25) and Slow (0.8), then Normal.
		impl.updateSettings({ rate: 1.25 } as any);
		await impl.speak("Read this text again");
		impl.updateSettings({ rate: 0.8 } as any);
		await impl.speak("Read this text slowly");
		impl.updateSettings({ rate: 1 } as any);
		await impl.speak("Read this text normally");

		const synthesisBodies = fetchMock.mock.calls
			.filter(([input]) => String(input) === "https://tts.custom.example/v1")
			.map(([, init]) => JSON.parse(String((init as RequestInit).body)));
		expect(synthesisBodies.map((body) => body.speedRate)).toEqual([
			"medium",
			"fast",
			"slow",
			"medium",
		]);
	});

	test("a stopped synthesis aborts its request and resolves without reporting an error", async () => {
		let aborted = false;
		const fetchMock = vi.fn(
			async (
				_input: RequestInfo | URL,
				init?: RequestInit,
			): Promise<Response> =>
				new Promise((_resolve, reject) => {
					if (init?.signal?.aborted) {
						aborted = true;
						reject(new DOMException("Aborted", "AbortError"));
						return;
					}
					init?.signal?.addEventListener("abort", () => {
						aborted = true;
						reject(new DOMException("Aborted", "AbortError"));
					});
				}),
		);
		globalThis.fetch = fetchMock as unknown as typeof fetch;

		const events: string[] = [];
		const provider = new ServerTTSProvider();
		const impl = await provider.initialize({
			apiEndpoint: "/api/tts",
			providerOptions: {
				__pieTelemetry: (eventName: string) => {
					events.push(eventName);
				},
			},
		} as any);
		const speakPromise = impl.speak("long running synthesis");
		await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledOnce());
		impl.stop();
		await expect(speakPromise).resolves.toBeUndefined();
		expect(aborted).toBe(true);
		expect(events).toContain("pie-tool-backend-call-start");
		expect(events).not.toContain("pie-tool-backend-call-error");
	});

	test("telemetry names the tool textToSpeech on every backend call", async () => {
		let fail = false;
		globalThis.fetch = vi.fn(async () =>
			fail
				? createJSONResponse({ message: "unavailable" }, 500)
				: createJSONResponse({
						audio: btoa("audio-bytes"),
						contentType: "audio/mpeg",
						speechMarks: [],
						metadata: {
							providerId: "polly",
							voice: "Joanna",
							duration: 1,
							charCount: 5,
							cached: false,
						},
					}),
		) as unknown as typeof fetch;
		const events: Array<[string, unknown]> = [];
		const provider = new ServerTTSProvider();
		const impl = await provider.initialize({
			apiEndpoint: "/api/tts",
			endpointValidationMode: "voices",
			providerOptions: {
				__pieTelemetry: (
					eventName: string,
					payload?: Record<string, unknown>,
				) => {
					events.push([eventName, payload?.toolId]);
				},
			},
		} as any);
		await impl.speak("hello");
		fail = true;
		await impl.speak("hello").catch(() => {});

		expect(new Set(events.map(([name]) => name))).toEqual(
			new Set([
				"pie-tool-backend-call-start",
				"pie-tool-backend-call-success",
				"pie-tool-backend-call-error",
			]),
		);
		expect(new Set(events.map(([, toolId]) => toolId))).toEqual(
			new Set(["textToSpeech"]),
		);
	});

	describe("a pause before the audio sounds", () => {
		const synthesized = () =>
			createJSONResponse({
				audio: btoa("audio-bytes"),
				contentType: "audio/mpeg",
				speechMarks: [],
				metadata: {
					providerId: "polly",
					voice: "Joanna",
					duration: 1,
					charCount: 5,
					cached: false,
				},
			});

		test("during synthesis holds the audio until resume", async () => {
			let respond: (() => void) | null = null;
			globalThis.fetch = vi.fn(
				() =>
					new Promise<Response>((resolve) => {
						respond = () => resolve(synthesized());
					}),
			) as unknown as typeof fetch;
			const provider = new ServerTTSProvider();
			const impl = await provider.initialize({
				apiEndpoint: "/api/tts",
			} as any);
			const starts: string[] = [];
			impl.onPlaybackStart = () => starts.push("start");

			const speaking = impl.speak("hello");
			await vi.waitFor(() => expect(respond).not.toBeNull());
			impl.pause();
			respond?.();
			await vi.waitFor(() => expect(MockAudio.instances).toHaveLength(1));
			await new Promise((resolve) => setTimeout(resolve, 5));

			expect(MockAudio.instances[0]?.paused).toBe(true);
			expect(starts).toEqual([]);
			expect((impl as any).pausedState).toBe(true);

			impl.resume();
			await speaking;
			expect(starts).toEqual(["start"]);
		});

		test("while the audio buffers does not fail the speak", async () => {
			globalThis.fetch = vi.fn(async () =>
				synthesized(),
			) as unknown as typeof fetch;
			// A browser rejects a pending play with an AbortError when the element
			// is paused before it starts.
			class BufferingAudio extends MockAudio {
				private pendingPlay: ((error?: Error) => void) | null = null;
				play(): Promise<void> {
					if (this.pendingPlay) return super.play();
					return new Promise((resolve, reject) => {
						this.pendingPlay = (error) => (error ? reject(error) : resolve());
					});
				}
				pause(): void {
					super.pause();
					this.pendingPlay?.(new DOMException("interrupted", "AbortError"));
				}
			}
			(globalThis as Record<string, unknown>).Audio = BufferingAudio;
			const provider = new ServerTTSProvider();
			const impl = await provider.initialize({
				apiEndpoint: "/api/tts",
			} as any);

			const speaking = impl.speak("hello");
			await vi.waitFor(() => expect(MockAudio.instances).toHaveLength(1));
			impl.pause();
			await new Promise((resolve) => setTimeout(resolve, 5));
			impl.resume();

			await expect(speaking).resolves.toBeUndefined();
		});
	});

	test("probes nothing at initialize unless endpointValidationMode names a probe", async () => {
		const fetchMock = vi.fn(async () =>
			createJSONResponse({ voices: [] }, 200),
		);
		globalThis.fetch = fetchMock as unknown as typeof fetch;

		for (const config of [
			{ apiEndpoint: "/api/tts", provider: "polly" },
			{ apiEndpoint: "/api/tts", transportMode: "custom" },
			{ apiEndpoint: "/api/tts", endpointValidationMode: "none" },
		]) {
			await new ServerTTSProvider().initialize(config as any);
		}

		expect(fetchMock).not.toHaveBeenCalled();
	});

	test("probes the synthesis endpoint for endpointValidationMode endpoint", async () => {
		const fetchMock = vi.fn(async () => new Response(null, { status: 405 }));
		globalThis.fetch = fetchMock as unknown as typeof fetch;

		await new ServerTTSProvider().initialize({
			apiEndpoint: "/api/tts",
			endpointValidationMode: "endpoint",
		} as any);

		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect(String(fetchMock.mock.calls[0]?.[0])).toBe("/api/tts/synthesize");
		expect((fetchMock.mock.calls[0] as unknown[])?.[1]).toMatchObject({
			method: "OPTIONS",
		});
	});

	test("validates provider-specific voices endpoint for Polly", async () => {
		const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
			const url = String(input);
			if (url === "/api/tts/polly/voices") {
				return createJSONResponse({ voices: [] }, 200);
			}
			return new Response("not-found", { status: 404 });
		});
		globalThis.fetch = fetchMock as unknown as typeof fetch;

		const provider = new ServerTTSProvider();
		await provider.initialize({
			apiEndpoint: "/api/tts",
			provider: "polly",
			endpointValidationMode: "voices",
		} as any);

		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect(String(fetchMock.mock.calls[0]?.[0])).toBe("/api/tts/polly/voices");
	});

	test("validates provider-specific voices endpoint for Google", async () => {
		const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
			const url = String(input);
			if (url === "/api/tts/google/voices") {
				return createJSONResponse({ voices: [] }, 200);
			}
			return new Response("not-found", { status: 404 });
		});
		globalThis.fetch = fetchMock as unknown as typeof fetch;

		const provider = new ServerTTSProvider();
		await provider.initialize({
			apiEndpoint: "/api/tts",
			provider: "google",
			endpointValidationMode: "voices",
		} as any);

		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect(String(fetchMock.mock.calls[0]?.[0])).toBe("/api/tts/google/voices");
	});

	test("falls back to the generic voices endpoint when the provider route is absent", async () => {
		const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
			const url = String(input);
			if (url === "/api/tts/voices") {
				return createJSONResponse({ voices: [] }, 200);
			}
			return new Response("not-found", { status: 404 });
		});
		globalThis.fetch = fetchMock as unknown as typeof fetch;

		const provider = new ServerTTSProvider();
		await provider.initialize({
			apiEndpoint: "/api/tts",
			provider: "polly",
			endpointValidationMode: "voices",
		} as any);

		expect(fetchMock.mock.calls.map((call) => String(call[0]))).toEqual([
			"/api/tts/polly/voices",
			"/api/tts/voices",
		]);
	});

	test("does not try the generic voices endpoint after a non-404 failure", async () => {
		const fetchMock = vi.fn(
			async () => new Response("unauthorized", { status: 401 }),
		);
		globalThis.fetch = fetchMock as unknown as typeof fetch;

		const provider = new ServerTTSProvider();
		await expect(
			provider.initialize({
				apiEndpoint: "/api/tts",
				provider: "google",
				endpointValidationMode: "voices",
			} as any),
		).rejects.toThrow();
		expect(fetchMock).toHaveBeenCalledTimes(1);
	});

	describe("getCapabilities supportsSSML", () => {
		const capabilitiesFor = async (config: Record<string, unknown>) => {
			const provider = new ServerTTSProvider();
			await provider.initialize(config as any);
			return provider.getCapabilities();
		};

		test("reports SSML support for Polly on the pie transport", async () => {
			const caps = await capabilitiesFor({
				apiEndpoint: "/api/tts",
				provider: "polly",
			});
			expect(caps.supportsSSML).toBe(true);
		});

		test("reports SSML support for Google on the pie transport", async () => {
			const caps = await capabilitiesFor({
				apiEndpoint: "/api/tts",
				provider: "google",
			});
			expect(caps.supportsSSML).toBe(true);
		});

		test("defaults to SSML support (pie transport defaults to Polly)", async () => {
			const caps = await capabilitiesFor({ apiEndpoint: "/api/tts" });
			expect(caps.supportsSSML).toBe(true);
		});

		test("does not report SSML support on the custom transport", async () => {
			const caps = await capabilitiesFor({
				apiEndpoint: "/api/tts",
				provider: "custom",
				transportMode: "custom",
			});
			expect(caps.supportsSSML).toBe(false);
		});

		test("stays conservative for unknown pie providers", async () => {
			const caps = await capabilitiesFor({
				apiEndpoint: "/api/tts",
				provider: "elevenlabs",
			});
			expect(caps.supportsSSML).toBe(false);
		});
	});

	describe("word highlighting", () => {
		type Tick = () => void;

		const originalWindow = (globalThis as Record<string, unknown>).window;

		/**
		 * Captures the interval callback instead of scheduling it, so a test can
		 * decide exactly which playback positions the loop observes.
		 */
		const stubWindowTimers = (): Tick[] => {
			const ticks: Tick[] = [];
			(globalThis as Record<string, unknown>).window = {
				setInterval: (fn: Tick) => {
					ticks.push(fn);
					return ticks.length;
				},
			};
			return ticks;
		};

		afterEach(() => {
			if (originalWindow === undefined) {
				delete (globalThis as Record<string, unknown>).window;
			} else {
				(globalThis as Record<string, unknown>).window = originalWindow;
			}
		});

		const startHighlighting = async (
			timings: Array<{ time: number; charIndex: number; word: string }>,
		) => {
			const provider = new ServerTTSProvider();
			const impl = (await provider.initialize({
				apiEndpoint: "/api/tts",
			} as any)) as any;
			const audio = { currentTime: 0, playbackRate: 1 };
			impl.currentAudio = audio;
			impl.wordTimings = timings.map((t, index) => ({
				time: t.time,
				wordIndex: index,
				charIndex: t.charIndex,
				length: t.word.length,
				word: t.word,
			}));
			const boundaries: Array<{ word: string; charIndex: number }> = [];
			impl.onWordBoundary = (word: string, charIndex: number) => {
				boundaries.push({ word, charIndex });
			};
			const ticks = stubWindowTimers();
			impl.startWordHighlighting();
			return { impl, audio, boundaries, tick: () => ticks[0]?.() };
		};

		const denseTimings = [
			{ time: 0, charIndex: 0, word: "the" },
			{ time: 30, charIndex: 4, word: "quick" },
			{ time: 60, charIndex: 10, word: "brown" },
			{ time: 90, charIndex: 16, word: "fox" },
		];

		test("reports the word that is current, not one word per tick", async () => {
			const { audio, boundaries, tick } = await startHighlighting(denseTimings);

			audio.currentTime = 0.095;
			tick();

			expect(boundaries).toEqual([{ word: "fox", charIndex: 16 }]);
		});

		test("reports each word once when ticks keep pace with the timings", async () => {
			const { audio, boundaries, tick } = await startHighlighting(denseTimings);

			for (const ms of [0, 30, 60, 90]) {
				audio.currentTime = ms / 1000;
				tick();
			}

			expect(boundaries.map((b) => b.word)).toEqual([
				"the",
				"quick",
				"brown",
				"fox",
			]);
		});

		test("does not re-report the current word on a tick that crossed nothing", async () => {
			const { audio, boundaries, tick } = await startHighlighting(denseTimings);

			audio.currentTime = 0.065;
			tick();
			tick();
			audio.currentTime = 0.07;
			tick();

			expect(boundaries).toEqual([{ word: "brown", charIndex: 10 }]);
		});

		test("resumes from the spoken position instead of replaying the passage", async () => {
			const { impl, audio, boundaries, tick } =
				await startHighlighting(denseTimings);

			audio.currentTime = 0.065;
			tick();
			expect(boundaries.map((b) => b.word)).toEqual(["brown"]);

			// pause() then resume() tears the interval down and starts a new one.
			impl.stopWordHighlighting();
			const ticks: Tick[] = stubWindowTimers();
			impl.startWordHighlighting();
			ticks[0]?.();

			expect(boundaries.map((b) => b.word)).toEqual(["brown"]);
		});

		test("re-reports an earlier word after the audio seeks backwards", async () => {
			const { audio, boundaries, tick } = await startHighlighting(denseTimings);

			audio.currentTime = 0.095;
			tick();
			audio.currentTime = 0.035;
			tick();

			expect(boundaries.map((b) => b.word)).toEqual(["fox", "quick"]);
		});

		test("stays silent before the first word's time has arrived", async () => {
			const { audio, boundaries, tick } = await startHighlighting([
				{ time: 250, charIndex: 0, word: "later" },
			]);

			audio.currentTime = 0.1;
			tick();

			expect(boundaries).toEqual([]);
		});

		test("scans forward from the cursor rather than from the first timing", async () => {
			const { impl } = await startHighlighting(denseTimings);

			// Given a cursor already past a word, an earlier timing whose time has
			// also arrived must not be revisited.
			expect(impl.resolveCurrentWordIndex(95, 2)).toBe(3);
			expect(impl.resolveCurrentWordIndex(95, -1)).toBe(3);
			expect(impl.resolveCurrentWordIndex(35, 1)).toBe(1);
			// A cursor left over from a longer previous passage is discarded.
			expect(impl.resolveCurrentWordIndex(95, 9)).toBe(3);
		});

		test("keeps spoken text out of the console", async () => {
			const consoleLog = vi.spyOn(console, "log").mockImplementation(() => {});
			const consoleInfo = vi
				.spyOn(console, "info")
				.mockImplementation(() => {});
			const { audio, tick } = await startHighlighting(denseTimings);

			audio.currentTime = 0.095;
			tick();

			expect(consoleLog).not.toHaveBeenCalled();
			expect(consoleInfo).not.toHaveBeenCalled();
			consoleLog.mockRestore();
			consoleInfo.mockRestore();
		});
	});

	describe("speakSegments", () => {
		type Timing = { word: string; charIndex: number; length: number };

		// A mark per word of the request text, and one per `<break>`, as
		// SchoolCity returns them.
		const marksFor = (text: string) =>
			Array.from(text.matchAll(/<break[^>]*\/>|[^\s<]+/g), (match, index) => ({
				time: index * 100,
				type: "word",
				start: match.index,
				end: match.index + match[0].length,
				value: match[0],
			}));

		const abortable = (hold: Promise<void>, signal?: AbortSignal | null) =>
			new Promise<void>((resolve, reject) => {
				hold.then(resolve);
				signal?.addEventListener("abort", () =>
					reject(new DOMException("aborted", "AbortError")),
				);
			});

		/**
		 * A server on the given transport. `reply` may hold or fail the request
		 * with the given index; the requested texts are recorded in order.
		 */
		const serve = (
			transport: "custom" | "pie",
			reply?: (index: number) => Promise<void> | Response | undefined,
			marks: (text: string) => unknown[] = marksFor,
		) => {
			const requests: Array<{ text: string; signal?: AbortSignal | null }> = [];
			globalThis.fetch = vi.fn(
				async (input: RequestInfo | URL, init?: RequestInit) => {
					const url = String(input);
					if (url.includes("/audio-")) {
						return new Response(new Blob(["mp3"]), { status: 200 });
					}
					const { text } = JSON.parse(String(init?.body));
					const index = requests.length;
					requests.push({ text, signal: init?.signal });
					const outcome = reply?.(index);
					if (outcome instanceof Response) return outcome;
					if (outcome) await abortable(outcome, init?.signal);
					return transport === "custom"
						? createJSONResponse({
								audioContent: `https://tts.example/audio-${index}.mp3`,
								speechMarks: marks(text),
							})
						: createJSONResponse({
								audio: btoa("audio-bytes"),
								contentType: "audio/mpeg",
								speechMarks: marks(text),
							});
				},
			) as unknown as typeof fetch;
			return requests;
		};

		const initialize = async (transport: "custom" | "pie") => {
			const impl = (await new ServerTTSProvider().initialize(
				(transport === "custom"
					? {
							apiEndpoint: "https://tts.example/v1",
							transportMode: "custom",
							endpointMode: "rootPost",
						}
					: { apiEndpoint: "/api/tts" }) as any,
			)) as any;
			const clips: Timing[][] = [];
			const ranges: unknown[] = [];
			impl.onPlaybackStart = (playback?: { planRange?: unknown }) => {
				ranges.push(playback?.planRange);
				clips.push(
					impl.wordTimings.map(({ word, charIndex, length }: Timing) => ({
						word,
						charIndex,
						length,
					})),
				);
			};
			return { impl, clips, ranges };
		};

		const endClip = (index: number) => {
			const audio = MockAudio.instances[index];
			if (!audio) throw new Error(`no clip ${index}`);
			audio.ended = true;
			audio.onended?.();
		};

		// Segments laid out one space apart, as a plan's offsets run.
		const plan = (
			texts: string[],
			pauseMsAfter = 0,
		): Array<{ text: string; startOffset: number; pauseMsAfter: number }> => {
			let startOffset = 0;
			return texts.map((text) => {
				const segment = { text, startOffset, pauseMsAfter };
				startOffset += text.length + 1;
				return segment;
			});
		};

		test("reads a plan in one custom-transport request, its pauses as breaks and its text escaped", async () => {
			const requests = serve("custom");
			const { impl, clips, ranges } = await initialize("custom");

			await impl.speakSegments([
				{ text: "Pick the fruit.", startOffset: 0, pauseMsAfter: 280 },
				{ text: "apple", startOffset: 16, pauseMsAfter: 180 },
				{ text: "pear & peach", startOffset: 22, pauseMsAfter: 0 },
			]);

			expect(requests.map((request) => request.text)).toEqual([
				'Pick the fruit. <break time="280ms"/> apple <break time="180ms"/> pear &amp; peach',
			]);
			expect(MockAudio.instances).toHaveLength(1);
			// Plan offsets, the break marks dropped and the escape read back.
			expect(clips).toEqual([
				[
					{ word: "Pick", charIndex: 0, length: 4 },
					{ word: "the", charIndex: 5, length: 3 },
					{ word: "fruit.", charIndex: 9, length: 6 },
					{ word: "apple", charIndex: 16, length: 5 },
					{ word: "pear", charIndex: 22, length: 4 },
					{ word: "&", charIndex: 27, length: 1 },
					{ word: "peach", charIndex: 29, length: 5 },
				],
			]);
			expect(ranges).toEqual([{ start: 0, end: 34 }]);
		});

		test("places marks counted in UTF-8 bytes of an SSML envelope on a plan's words", async () => {
			// SchoolCity counts bytes of the request inside its own envelope, so
			// each accented letter or dash moves every later offset.
			const envelope = '<speak><prosody rate="medium">';
			const bytes = (value: string) => new TextEncoder().encode(value).length;
			serve("custom", undefined, (text) =>
				marksFor(text).map((mark) => {
					const start = bytes(envelope) + bytes(text.slice(0, mark.start));
					return { ...mark, start, end: start + bytes(mark.value) };
				}),
			);
			const { impl, clips } = await initialize("custom");

			await impl.speakSegments([
				{ text: "Old façades — a city.", startOffset: 0, pauseMsAfter: 280 },
				{ text: "Belén & Ana", startOffset: 22, pauseMsAfter: 0 },
			]);

			expect(clips).toEqual([
				[
					{ word: "Old", charIndex: 0, length: 3 },
					{ word: "façades", charIndex: 4, length: 7 },
					{ word: "—", charIndex: 12, length: 1 },
					{ word: "a", charIndex: 14, length: 1 },
					{ word: "city.", charIndex: 16, length: 5 },
					{ word: "Belén", charIndex: 22, length: 5 },
					{ word: "&", charIndex: 28, length: 1 },
					{ word: "Ana", charIndex: 30, length: 3 },
				],
			]);
		});

		test("splits a long read under the limit, a short first request, and fetches the next while one plays", async () => {
			const requests = serve("custom");
			const { impl, clips } = await initialize("custom");
			MockAudio.autoEnd = false;
			const segments = plan(
				Array.from(
					{ length: 150 },
					(_, index) => `Sentence ${index} reads on for a while.`,
				),
				20,
			);

			const speaking = impl.speakSegments(segments);
			await vi.waitFor(() => expect(requests).toHaveLength(2));
			expect(MockAudio.instances).toHaveLength(1);
			for (let clip = 0; ; clip++) {
				await vi.waitFor(() =>
					expect(MockAudio.instances.length).toBeGreaterThan(clip),
				);
				endClip(clip);
				if (clip + 1 === requests.length) break;
			}
			await speaking;

			const spokenText = (text: string) =>
				text.replace(/ <break time="20ms"\/> /g, " ");
			expect(requests.length).toBeGreaterThanOrEqual(3);
			expect(spokenText(requests[0].text).length).toBeLessThanOrEqual(500);
			for (const { text } of requests) {
				expect(text.length).toBeLessThanOrEqual(3000);
			}
			expect(requests.map(({ text }) => spokenText(text)).join(" ")).toBe(
				segments.map((segment) => segment.text).join(" "),
			);
			// The second clip's words index the plan, not its own request.
			const secondStart = segments.find((segment) =>
				requests[1].text.startsWith(segment.text),
			);
			expect(secondStart?.startOffset).toBeGreaterThan(0);
			expect(clips[1][0].charIndex).toBe(secondStart?.startOffset);
		});

		test("requests each segment as written on the pie transport, the next fetched while one plays", async () => {
			const requests = serve("pie");
			const { impl, clips, ranges } = await initialize("pie");
			MockAudio.autoEnd = false;

			const speaking = impl.speakSegments([
				{ text: "pear & peach", startOffset: 0, pauseMsAfter: 0 },
				{ text: "apple", startOffset: 13, pauseMsAfter: 0 },
			]);
			await vi.waitFor(() => expect(requests).toHaveLength(2));
			expect(MockAudio.instances).toHaveLength(1);
			endClip(0);
			await vi.waitFor(() => expect(MockAudio.instances).toHaveLength(2));
			endClip(1);
			await speaking;

			expect(requests.map(({ text }) => text)).toEqual([
				"pear & peach",
				"apple",
			]);
			expect(clips).toEqual([
				[
					{ word: "pear", charIndex: 0, length: 4 },
					{ word: "&", charIndex: 5, length: 1 },
					{ word: "peach", charIndex: 7, length: 5 },
				],
				[{ word: "apple", charIndex: 13, length: 5 }],
			]);
			expect(ranges).toEqual([
				{ start: 0, end: 12 },
				{ start: 13, end: 18 },
			]);
		});

		test("waits a request's last pause between two clips", async () => {
			serve("pie");
			const { impl } = await initialize("pie");
			const starts: number[] = [];
			impl.onPlaybackStart = () => starts.push(Date.now());

			await impl.speakSegments(plan(["First.", "Second."], 60));

			expect(starts).toHaveLength(2);
			expect(starts[1] - starts[0]).toBeGreaterThanOrEqual(50);
		});

		test("a pause between two clips holds the next one until resume", async () => {
			serve("pie");
			const { impl, clips } = await initialize("pie");

			const speaking = impl.speakSegments(plan(["First.", "Second."], 150));
			await vi.waitFor(() => expect(MockAudio.instances[0]?.ended).toBe(true), {
				interval: 5,
			});
			impl.pause();
			await vi.waitFor(() => expect(MockAudio.instances).toHaveLength(2));
			await new Promise((resolve) => setTimeout(resolve, 10));

			expect(MockAudio.instances[1]?.paused).toBe(true);
			expect(clips).toHaveLength(1);

			impl.resume();
			await speaking;
			expect(clips).toHaveLength(2);
		});

		test("a stop ends the run and aborts the request being prefetched", async () => {
			const requests = serve("custom", (index) =>
				index === 1 ? new Promise<void>(() => {}) : undefined,
			);
			const { impl } = await initialize("custom");
			MockAudio.autoEnd = false;

			const speaking = impl.speakSegments(
				plan(
					Array.from(
						{ length: 40 },
						(_, index) => `Sentence ${index} goes on.`,
					),
				),
			);
			await vi.waitFor(() => expect(requests).toHaveLength(2));
			impl.stop();
			await speaking;

			expect(requests[1].signal?.aborted).toBe(true);
			expect(MockAudio.instances).toHaveLength(1);
			expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:mock-audio");
		});

		test("a failed request fails the read", async () => {
			vi.spyOn(console, "error").mockImplementation(() => {});
			serve("custom", (index) =>
				index === 1 ? new Response("unavailable", { status: 503 }) : undefined,
			);
			const { impl } = await initialize("custom");

			await expect(
				impl.speakSegments(
					plan(
						Array.from(
							{ length: 40 },
							(_, index) => `Sentence ${index} goes on.`,
						),
					),
				),
			).rejects.toThrow("Server returned 503");
			expect(MockAudio.instances).toHaveLength(1);
		});

		test("sends a segment as written when escaping it would pass the limit", async () => {
			const requests = serve("custom");
			const { impl } = await initialize("custom");
			const text = `${"a".repeat(2980)} & ${"&".repeat(17)}`;

			await impl.speakSegments([{ text, startOffset: 0, pauseMsAfter: 0 }]);

			expect(requests.map((request) => request.text)).toEqual([text]);
		});
	});
});
