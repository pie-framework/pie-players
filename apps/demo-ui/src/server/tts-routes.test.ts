import {
	afterEach,
	beforeEach,
	describe,
	expect,
	mock,
	spyOn,
	test,
} from "bun:test";
import type { GoogleCloudTTSProvider } from "@pie-players/tts-server-google";
import type { PollyServerProvider } from "@pie-players/tts-server-polly";
import { createTtsRouteHandlers } from "./tts-routes";

const CREDENTIAL_VARIABLES = [
	"AWS_REGION",
	"AWS_ACCESS_KEY_ID",
	"AWS_SECRET_ACCESS_KEY",
	"AWS_SESSION_TOKEN",
	"GOOGLE_API_KEY",
	"GOOGLE_APPLICATION_CREDENTIALS",
	"GOOGLE_CLOUD_PROJECT",
] as const;

const savedEnvironment = new Map<string, string | undefined>();

beforeEach(() => {
	for (const name of CREDENTIAL_VARIABLES) {
		savedEnvironment.set(name, process.env[name]);
		delete process.env[name];
	}
	spyOn(console, "log").mockImplementation(() => {});
});

afterEach(() => {
	mock.restore();
	for (const [name, value] of savedEnvironment) {
		if (value === undefined) delete process.env[name];
		else process.env[name] = value;
	}
});

function configurePolly() {
	process.env.AWS_REGION = "us-east-1";
	process.env.AWS_ACCESS_KEY_ID = "test-key";
	process.env.AWS_SECRET_ACCESS_KEY = "test-secret";
}

/** Providers that record what the handlers ask of them and call no vendor. */
function fakeSources() {
	const polly: Array<{
		config?: Record<string, unknown>;
		voiceRequests: unknown[];
		synthesisRequests: Record<string, unknown>[];
	}> = [];
	const google: Array<{
		config?: Record<string, unknown>;
		voiceRequests: unknown[];
	}> = [];
	const sources = {
		polly: () => {
			const record = {
				config: undefined as Record<string, unknown> | undefined,
				voiceRequests: [] as unknown[],
				synthesisRequests: [] as Record<string, unknown>[],
			};
			polly.push(record);
			return {
				initialize: async (config: Record<string, unknown>) => {
					record.config = config;
				},
				getVoices: async (options: unknown) => {
					record.voiceRequests.push(options);
					return [{ id: "Joanna" }];
				},
				synthesize: async (request: Record<string, unknown>) => {
					record.synthesisRequests.push(request);
					return {
						audio: Buffer.from("audio"),
						contentType: "audio/mpeg",
						speechMarks: [],
						metadata: { providerId: "aws-polly" },
					};
				},
			} as unknown as PollyServerProvider;
		},
		google: async () => {
			const record = {
				config: undefined as Record<string, unknown> | undefined,
				voiceRequests: [] as unknown[],
			};
			google.push(record);
			return {
				initialize: async (config: Record<string, unknown>) => {
					record.config = config;
				},
				getVoices: async (options: unknown) => {
					record.voiceRequests.push(options);
					return [{ id: "en-US-Wavenet-A" }];
				},
			} as unknown as GoogleCloudTTSProvider;
		},
	};
	return { sources, polly, google };
}

const voicesRequest = (query = "") => ({
	url: new URL(`http://demo.test/api/tts/polly/voices${query}`),
});

const synthesisRequest = (body: unknown) => ({
	request: new Request("http://demo.test/api/tts/synthesize", {
		method: "POST",
		body: JSON.stringify(body),
	}),
});

describe("missing credentials", () => {
	test("each provider answers 503 naming its variables, logging no fault", async () => {
		const errors = spyOn(console, "error").mockImplementation(() => {});
		const { sources } = fakeSources();
		const handlers = createTtsRouteHandlers(sources);

		const polly = await handlers.pollyVoicesHandler(voicesRequest());
		expect(polly.status).toBe(503);
		expect((await polly.json()).error).toContain("AWS_ACCESS_KEY_ID");

		const google = await handlers.googleVoicesHandler(voicesRequest());
		expect(google.status).toBe(503);
		expect((await google.json()).error).toContain("GOOGLE_API_KEY");

		const synthesis = await handlers.synthesizeHandler(
			synthesisRequest({ text: "Hello" }),
		);
		expect(synthesis.status).toBe(503);
		expect(errors).not.toHaveBeenCalled();
	});

	test("a failed initialization is not kept: the next request tries again", async () => {
		const { sources, polly } = fakeSources();
		const handlers = createTtsRouteHandlers(sources);

		expect((await handlers.pollyVoicesHandler(voicesRequest())).status).toBe(
			503,
		);
		configurePolly();
		const retried = await handlers.pollyVoicesHandler(voicesRequest());

		expect(retried.status).toBe(200);
		expect(await retried.json()).toEqual({ voices: [{ id: "Joanna" }] });
		expect(polly).toHaveLength(1);
		expect(polly[0]?.config).toMatchObject({
			region: "us-east-1",
			credentials: { accessKeyId: "test-key", secretAccessKey: "test-secret" },
		});
	});
});

describe("Polly voices", () => {
	test("concurrent first requests share one provider per engine", async () => {
		configurePolly();
		const { sources, polly } = fakeSources();
		const handlers = createTtsRouteHandlers(sources);

		await Promise.all([
			handlers.pollyVoicesHandler(voicesRequest()),
			handlers.pollyVoicesHandler(voicesRequest("?engine=neural")),
			handlers.synthesizeHandler(synthesisRequest({ text: "Hello" })),
		]);
		await handlers.pollyVoicesHandler(voicesRequest("?engine=standard"));

		expect(polly.map((record) => record.config?.engine)).toEqual([
			"neural",
			"standard",
		]);
	});

	test.each([
		["", "neural"],
		["?engine=standard", "standard"],
		["?quality=standard", "standard"],
		["?engine=neural&quality=standard", "neural"],
	])("%s lists the %s engine's voices", async (query, engine) => {
		configurePolly();
		const { sources, polly } = fakeSources();
		const handlers = createTtsRouteHandlers(sources);

		const response = await handlers.pollyVoicesHandler(
			voicesRequest(`${query}${query ? "&" : "?"}language=en-GB&gender=female`),
		);

		expect(response.status).toBe(200);
		expect(polly[0]?.config?.engine).toBe(engine);
		expect(polly[0]?.voiceRequests).toEqual([
			{ language: "en-GB", gender: "female", quality: engine },
		]);
	});

	test("an engine Polly does not offer is a 400", async () => {
		configurePolly();
		const { sources, polly } = fakeSources();
		const handlers = createTtsRouteHandlers(sources);

		const response = await handlers.pollyVoicesHandler(
			voicesRequest("?quality=premium"),
		);

		expect(response.status).toBe(400);
		expect((await response.json()).error).toContain('"premium"');
		expect(polly).toHaveLength(0);
	});
});

describe("Google voices", () => {
	test.each([
		["wavenet", "neural"],
		["studio", "premium"],
		["standard", "standard"],
		["unknown", undefined],
	])("voiceType %s filters on quality %s", async (voiceType, quality) => {
		process.env.GOOGLE_API_KEY = "test-api-key";
		const { sources, google } = fakeSources();
		const handlers = createTtsRouteHandlers(sources);

		const response = await handlers.googleVoicesHandler(
			voicesRequest(`?voiceType=${voiceType}`),
		);

		expect(response.status).toBe(200);
		expect(google[0]?.config).toMatchObject({
			credentials: { apiKey: "test-api-key" },
		});
		expect(google[0]?.voiceRequests).toEqual([
			{ language: undefined, gender: undefined, quality },
		]);
	});
});

describe("synthesis", () => {
	test.each([
		[{}, "Text is required and must be a string"],
		[{ text: 42 }, "Text is required and must be a string"],
		[{ text: "a".repeat(3001) }, "Text too long (max 3000 characters)"],
		[
			{ text: "Hello", provider: "azure" },
			"Invalid provider. Must be 'polly' or 'google'",
		],
	])("%j is a 400", async (body, error) => {
		const { sources } = fakeSources();
		const handlers = createTtsRouteHandlers(sources);

		const response = await handlers.synthesizeHandler(synthesisRequest(body));

		expect(response.status).toBe(400);
		expect(await response.json()).toEqual({ error });
	});

	test("passes Polly's options through and answers the audio in base64", async () => {
		configurePolly();
		const { sources, polly } = fakeSources();
		const handlers = createTtsRouteHandlers(sources);

		const response = await handlers.synthesizeHandler(
			synthesisRequest({
				text: "Hello",
				voice: "Matthew",
				engine: "standard",
				format: "ogg",
				sampleRate: 22050,
				speechMarkTypes: ["word", "viseme", "sentence"],
			}),
		);

		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({
			audio: Buffer.from("audio").toString("base64"),
			contentType: "audio/mpeg",
			speechMarks: [],
			metadata: { providerId: "aws-polly" },
		});
		expect(polly[0]?.config?.engine).toBe("standard");
		expect(polly[0]?.synthesisRequests).toEqual([
			{
				text: "Hello",
				voice: "Matthew",
				language: "en-US",
				rate: undefined,
				pitch: undefined,
				includeSpeechMarks: true,
				sampleRate: 22050,
				format: "ogg",
				providerOptions: { speechMarkTypes: ["word", "sentence"] },
			},
		]);
	});

	test("drops Polly options it does not recognize", async () => {
		configurePolly();
		const { sources, polly } = fakeSources();
		const handlers = createTtsRouteHandlers(sources);

		await handlers.synthesizeHandler(
			synthesisRequest({
				text: "Hello",
				engine: "generative",
				format: "wav",
				sampleRate: "fast",
				speechMarkTypes: ["viseme"],
			}),
		);

		expect(polly[0]?.config?.engine).toBe("neural");
		expect(polly[0]?.synthesisRequests[0]).toMatchObject({
			sampleRate: undefined,
			format: undefined,
			providerOptions: undefined,
		});
	});
});
