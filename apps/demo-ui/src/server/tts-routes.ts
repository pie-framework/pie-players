/**
 * The demo TTS route handlers. section-demos and assessment-demos serve them
 * from `src/routes/api/tts/{synthesize,voices,polly/voices,google/voices}`,
 * where each `+server.ts` re-exports one.
 *
 * The routes are unauthenticated, for local development and e2e specs only: see
 * "Demo endpoints" in `docs/tools-and-accommodations/tool_host_contract.md`.
 *
 * Credentials come from `.env` and nowhere else. Polly needs `AWS_REGION`,
 * `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` (and `AWS_SESSION_TOKEN` for
 * temporary keys); Google needs `GOOGLE_API_KEY` or
 * `GOOGLE_APPLICATION_CREDENTIALS`. Without them a route answers 503 with a
 * message naming the variables. The AWS SDK's default credential chain is not
 * consulted: the assessment demos switch to Polly when its voices route
 * answers, so an AWS profile or SSO session on the developer's machine would
 * otherwise turn Polly on, billed to that account, with nothing set for the
 * demos.
 */

import type {
	GetVoicesOptions,
	SynthesizeResponse,
} from "@pie-players/tts-server-core";
import type { GoogleCloudTTSProvider } from "@pie-players/tts-server-google";
import {
	type PollyProviderConfig,
	PollyServerProvider,
} from "@pie-players/tts-server-polly";
import { mapTtsFailure, TtsNotConfiguredError } from "./tts-error-response";

if (typeof window !== "undefined") {
	throw new Error(
		"[tts-routes] @pie-players/demo-ui/server/tts-routes is server-only and cannot be imported in browser code",
	);
}

type PollyEngine = NonNullable<PollyProviderConfig["engine"]>;
type PollyOutputFormat = "mp3" | "ogg" | "pcm";
type PollySpeechMarkType = "word" | "sentence" | "ssml";

const POLLY_ENGINES: readonly string[] = ["neural", "standard"];
const POLLY_FORMATS: readonly string[] = ["mp3", "ogg", "pcm"];
const POLLY_SPEECH_MARK_TYPES: readonly string[] = ["word", "sentence", "ssml"];

const MAX_TEXT_LENGTH = 3000;

const POLLY_NOT_CONFIGURED =
	"AWS credentials not configured. Please set AWS_REGION, AWS_ACCESS_KEY_ID, and AWS_SECRET_ACCESS_KEY in .env file. See docs/accessibility/aws-polly-setup-guide.md";
const GOOGLE_NOT_CONFIGURED =
	"Google Cloud credentials not configured. Set GOOGLE_API_KEY (simpler, for testing) or GOOGLE_APPLICATION_CREDENTIALS (the path to a service account JSON file).";

// Load the Google provider lazily via a variable specifier + `@vite-ignore`
// so its native `google-gax` dependency (which uses top-level `__dirname`)
// stays external instead of being bundled into the ESM server build, where
// `__dirname` is undefined.
const GOOGLE_TTS_PROVIDER_PACKAGE = "@pie-players/tts-server-google";

/** Where the handlers get uninitialized providers; a test supplies fakes. */
export interface TtsProviderSources {
	polly(): PollyServerProvider;
	google(): Promise<GoogleCloudTTSProvider>;
}

const VENDOR_SOURCES: TtsProviderSources = {
	polly: () => new PollyServerProvider(),
	google: async () => {
		const { GoogleCloudTTSProvider } = await import(
			/* @vite-ignore */ GOOGLE_TTS_PROVIDER_PACKAGE
		);
		return new GoogleCloudTTSProvider();
	},
};

/**
 * Runs `init` once and hands every caller its promise, so concurrent first
 * requests share one provider. A rejected promise is dropped, so the request
 * after a failure tries again rather than failing until the server restarts.
 */
function cachedInit<T>(init: () => Promise<T>): () => Promise<T> {
	let pending: Promise<T> | undefined;
	return () => {
		if (!pending) {
			const attempt = init();
			pending = attempt;
			attempt.catch(() => {
				if (pending === attempt) pending = undefined;
			});
		}
		return pending;
	};
}

const isPollyEngine = (value: unknown): value is PollyEngine =>
	typeof value === "string" && POLLY_ENGINES.includes(value);

/** A query parameter, `undefined` when absent or empty. */
const param = (url: URL, name: string): string | undefined =>
	url.searchParams.get(name) || undefined;

const clientError = (message: string): Response =>
	Response.json({ error: message }, { status: 400 });

/**
 * The client-safe answer for a failure. Only a fault is logged: credentials
 * that are simply absent are the expected state in CI and most checkouts.
 */
function failureResponse(err: unknown, context: string): Response {
	const { status, message, logAsFault } = mapTtsFailure(err);
	if (logAsFault) console.error(`[TTS API] ${context}:`, err);
	return Response.json({ error: message }, { status });
}

/** The quality a Google voices request filters on, from its `voiceType`. */
function googleQuality(
	voiceType: string | undefined,
): GetVoicesOptions["quality"] {
	switch (voiceType) {
		case "wavenet":
			return "neural";
		case "studio":
			return "premium";
		case "standard":
			return "standard";
		default:
			return undefined;
	}
}

/**
 * The three handlers over one set of providers: one Polly provider per engine,
 * since an engine is fixed when its provider initializes, and one Google
 * provider.
 */
export function createTtsRouteHandlers(
	sources: TtsProviderSources = VENDOR_SOURCES,
) {
	const initPolly = async (engine: PollyEngine) => {
		const region = process.env.AWS_REGION;
		const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
		const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
		if (!region || !accessKeyId || !secretAccessKey) {
			throw new TtsNotConfiguredError(POLLY_NOT_CONFIGURED);
		}
		const polly = sources.polly();
		await polly.initialize({
			region,
			credentials: {
				accessKeyId,
				secretAccessKey,
				sessionToken: process.env.AWS_SESSION_TOKEN || undefined,
			},
			engine,
			defaultVoice: "Joanna",
		});
		console.log(
			`[TTS API] Polly provider initialized successfully (${engine})`,
		);
		return polly;
	};
	const pollyByEngine: Record<PollyEngine, () => Promise<PollyServerProvider>> =
		{
			neural: cachedInit(() => initPolly("neural")),
			standard: cachedInit(() => initPolly("standard")),
		};

	const googleProvider = cachedInit(async () => {
		const apiKey = process.env.GOOGLE_API_KEY;
		const serviceAccountPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
		if (!apiKey && !serviceAccountPath) {
			throw new TtsNotConfiguredError(GOOGLE_NOT_CONFIGURED);
		}
		const google = await sources.google();
		await google.initialize({
			projectId: process.env.GOOGLE_CLOUD_PROJECT || "pie-tts-project",
			credentials: apiKey ? { apiKey } : serviceAccountPath,
			defaultVoice: "en-US-Wavenet-A",
			voiceType: "wavenet",
		});
		console.log("[TTS API] Google provider initialized successfully");
		return google;
	});

	/**
	 * `POST /api/tts/synthesize`: `{ text, voice?, language?, rate?, pitch?,
	 * includeSpeechMarks?, provider?: "polly" | "google" }`, plus `engine`,
	 * `sampleRate`, `format` and `speechMarkTypes` for Polly. Answers
	 * `{ audio, contentType, speechMarks, metadata }` with the audio in base64.
	 */
	const synthesizeHandler = async ({
		request,
	}: {
		request: Request;
	}): Promise<Response> => {
		try {
			const {
				text,
				voice,
				language,
				rate,
				pitch,
				includeSpeechMarks = true,
				provider = "polly",
				engine,
				sampleRate,
				format,
				speechMarkTypes,
			} = await request.json();

			if (!text || typeof text !== "string") {
				return clientError("Text is required and must be a string");
			}
			if (text.length > MAX_TEXT_LENGTH) {
				return clientError(`Text too long (max ${MAX_TEXT_LENGTH} characters)`);
			}
			if (provider !== "polly" && provider !== "google") {
				return clientError("Invalid provider. Must be 'polly' or 'google'");
			}

			const speech = {
				text,
				voice,
				language: language || "en-US",
				rate,
				pitch,
				includeSpeechMarks,
			};
			let result: SynthesizeResponse;
			if (provider === "google") {
				result = await (await googleProvider()).synthesize(speech);
			} else {
				const requestedSpeechMarkTypes = Array.isArray(speechMarkTypes)
					? speechMarkTypes.filter((entry): entry is PollySpeechMarkType =>
							POLLY_SPEECH_MARK_TYPES.includes(entry),
						)
					: [];
				const polly =
					await pollyByEngine[isPollyEngine(engine) ? engine : "neural"]();
				result = await polly.synthesize({
					...speech,
					sampleRate:
						typeof sampleRate === "number" && Number.isFinite(sampleRate)
							? sampleRate
							: undefined,
					format: POLLY_FORMATS.includes(format)
						? (format as PollyOutputFormat)
						: undefined,
					providerOptions:
						requestedSpeechMarkTypes.length > 0
							? { speechMarkTypes: requestedSpeechMarkTypes }
							: undefined,
				});
			}

			return Response.json({
				audio:
					result.audio instanceof Buffer
						? result.audio.toString("base64")
						: result.audio,
				contentType: result.contentType,
				speechMarks: result.speechMarks,
				metadata: result.metadata,
			});
		} catch (err) {
			return failureResponse(err, "Synthesis error");
		}
	};

	/**
	 * `GET /api/tts/polly/voices` and `GET /api/tts/voices`: Polly's voices for
	 * `engine` (`neural` or `standard`, else `quality` when it names one, else
	 * `neural`), filtered by `language` and `gender`. Any other engine is a 400.
	 */
	const pollyVoicesHandler = async ({
		url,
	}: {
		url: URL;
	}): Promise<Response> => {
		try {
			const engine = param(url, "engine") ?? param(url, "quality") ?? "neural";
			if (!isPollyEngine(engine)) {
				return clientError(
					`Unsupported Polly engine "${engine}". Use "neural" or "standard".`,
				);
			}
			const polly = await pollyByEngine[engine]();
			const voices = await polly.getVoices({
				language: param(url, "language"),
				gender: param(url, "gender") as GetVoicesOptions["gender"],
				quality: engine,
			});
			return Response.json({ voices });
		} catch (err) {
			return failureResponse(err, "Polly voices error");
		}
	};

	/**
	 * `GET /api/tts/google/voices`: Google's voices, filtered by `language`,
	 * `gender` and `voiceType` (`wavenet`, `studio` or `standard`).
	 */
	const googleVoicesHandler = async ({
		url,
	}: {
		url: URL;
	}): Promise<Response> => {
		try {
			const google = await googleProvider();
			const voices = await google.getVoices({
				language: param(url, "language"),
				gender: param(url, "gender") as GetVoicesOptions["gender"],
				quality: googleQuality(param(url, "voiceType")),
			});
			return Response.json({ voices });
		} catch (err) {
			return failureResponse(err, "Google voices error");
		}
	};

	return { synthesizeHandler, pollyVoicesHandler, googleVoicesHandler };
}

export const { synthesizeHandler, pollyVoicesHandler, googleVoicesHandler } =
	createTtsRouteHandlers();
