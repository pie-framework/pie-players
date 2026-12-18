/**
 * ServerTTSProvider - Client-side TTS provider that calls server API
 *
 * Provides high-quality TTS by calling a server-side API that uses
 * providers like AWS Polly, Google Cloud TTS, etc.
 * Returns audio with precise word-level timing (speech marks).
 *
 * Layout: config types; the asset-URL and auth helpers that guard fetches of
 * server-returned URLs; wire types; mode resolvers; the `pie` and `custom`
 * transport adapters (`ADAPTERS`); `ServerTTSProviderImpl`, which owns one
 * playback (synthesis, audio element, word highlighting); and
 * `ServerTTSProvider`, which picks the adapter, runs the optional endpoint probe
 * and hands out implementations.
 */

import type {
	ITTSProvider,
	ITTSProviderImplementation,
	SpeedRateBucket,
	TTSConfig,
	TTSPlaybackStart,
	TTSProviderCapabilities,
	TTSProviderOptions,
	TTSSpeechSegment,
} from "@pie-players/pie-tts";
import {
	normalizeParsedSpeechMarks,
	normalizeSpeechMarks,
	resolveSpeedRateBucket,
} from "@pie-players/pie-tts";
import { languageTagWithoutVariants } from "@pie-players/pie-players-shared/i18n/language-tags";
import {
	createPieLogger,
	isTtsDebugEnabled,
} from "@pie-players/pie-players-shared/pie";

// Debug lines need PIE_TTS_DEBUG=1 or globalThis.__PIE_TTS_DEBUG__ = true.
const logger = createPieLogger("server-tts-provider", isTtsDebugEnabled);

// Telemetry names the tool by its canonical id, as the toolkit does.
const TOOL_ID = "textToSpeech";

// Word-highlight polling period; `startWordHighlighting` gives the reasons.
const HIGHLIGHT_INTERVAL_MS = 50;
// How long the endpoint probe waits before reporting the server unreachable.
const ENDPOINT_PROBE_TIMEOUT_MS = 5000;

/**
 * The provider options the server provider reads. `contentLanguage`, set per
 * speak, names the language synthesized: it wins over `language`, and a
 * `lang_id` the host sets wins over it.
 */
export interface ServerTTSProviderOptions extends TTSProviderOptions {
	/** Polly engine, on the pie transport, when `engine` is not set. */
	engine?: "standard" | "neural";
	/** Output sample rate, on the pie transport. */
	sampleRate?: number;
	/** Audio format, on the pie transport. */
	format?: "mp3" | "ogg" | "pcm";
	/** Speech mark types requested, on the pie transport. */
	speechMarkTypes?: Array<"word" | "sentence" | "ssml">;
	/**
	 * Speed bucket, on the custom transport; derived from `rate` when unset or
	 * not one of the three buckets.
	 */
	speedRate?: SpeedRateBucket;
	/**
	 * Language id, on the custom transport. Without it, the language a speak
	 * names, then `language`, then en-US.
	 */
	lang_id?: string;
	/** Server-side caching, on the custom transport. Defaults to true. */
	cache?: boolean;
}

/**
 * Configuration for ServerTTSProvider
 */
export interface ServerTTSProviderConfig extends TTSConfig {
	providerOptions?: ServerTTSProviderOptions;

	/** API endpoint base URL (e.g., '/api/tts' or 'https://api.example.com/tts') */
	apiEndpoint: string;

	/** Provider to use on server ('polly', 'google', 'elevenlabs', etc.) */
	provider?: string;

	/** Authentication token or API key */
	authToken?: string;

	/** Custom headers for API requests */
	headers?: Record<string, string>;

	/** Language code */
	language?: string;

	/** Polly engine selection when provider is AWS Polly */
	engine?: "standard" | "neural";

	/**
	 * Transport mode determines request/response translation strategy.
	 * - pie: POST {apiEndpoint}/synthesize, expects inline base64 audio + speech marks
	 * - custom: POST root endpoint, expects audioContent URL + JSONL speech mark URL
	 */
	transportMode?: "pie" | "custom";

	/**
	 * Endpoint mode for synthesis requests.
	 * - synthesizePath: append /synthesize to apiEndpoint
	 * - rootPost: POST directly to apiEndpoint
	 */
	endpointMode?: "synthesizePath" | "rootPost";

	/**
	 * The probe `initialize()` runs before it resolves; a failed probe rejects it.
	 * - voices: GET {apiEndpoint}/voices, trying the provider's own route first
	 * - endpoint: OPTIONS on the resolved synthesis endpoint
	 * - none: no probe, so an unreachable server fails at the first synthesis
	 *
	 * @default "none"
	 */
	endpointValidationMode?: "voices" | "endpoint" | "none";

	/**
	 * Send the synthesis request's `Authorization` header, whether it comes from
	 * `headers` or `authToken`, with the custom-transport speech-mark and audio
	 * fetches. Defaults to false for compatibility.
	 */
	includeAuthOnAssetFetch?: boolean;

	/**
	 * Origins that are trusted to receive the provider's `Authorization`
	 * header (and any `authToken`-derived credentials). When an asset URL
	 * returned by the TTS server falls outside this list, auth is scrubbed
	 * before the fetch. Malformed or non-http(s) URLs are always rejected
	 * and the fetch is skipped.
	 *
	 * Defaults to the origin of `apiEndpoint` so same-origin / same-host
	 * responses keep working without explicit configuration.
	 */
	assetOrigins?: string[];

	/**
	 * Fetch `credentials` mode for requests to the TTS server, so a
	 * cookie-authenticated endpoint on another origin receives its cookies.
	 * Speech-mark and audio fetches use it only for an origin trusted with auth
	 * (see `assetOrigins`); others keep the browser default. Unset leaves every
	 * fetch on the browser default, `"same-origin"`.
	 */
	credentials?: "omit" | "same-origin" | "include";
}

type TelemetryReporter = (
	eventName: string,
	payload?: Record<string, unknown>,
) => void | Promise<void>;

/**
 * Parse a TTS asset URL (speech marks or audio). Rejects anything that is
 * not an absolute http(s) URL; relative URLs are resolved against
 * `apiEndpoint` when it is itself absolute.
 */
function parseAssetUrl(
	rawUrl: string,
	config: ServerTTSProviderConfig,
): URL | null {
	if (typeof rawUrl !== "string" || rawUrl.length === 0) {
		return null;
	}
	try {
		const base =
			typeof config.apiEndpoint === "string" &&
			/^https?:\/\//i.test(config.apiEndpoint)
				? config.apiEndpoint
				: undefined;
		const parsed = base ? new URL(rawUrl, base) : new URL(rawUrl);
		if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
			return null;
		}
		return parsed;
	} catch {
		return null;
	}
}

/**
 * Decide whether a parsed asset URL is allowed to receive the provider's
 * `Authorization` header. Defaults to the origin of `apiEndpoint` when
 * `assetOrigins` is not configured.
 */
function isOriginTrustedForAuth(
	url: URL,
	config: ServerTTSProviderConfig,
): boolean {
	const configured = Array.isArray(config.assetOrigins)
		? config.assetOrigins
				.filter(
					(value): value is string =>
						typeof value === "string" && value.length > 0,
				)
				.map((value) => {
					try {
						return new URL(value).origin;
					} catch {
						return value;
					}
				})
		: [];
	if (configured.length === 0) {
		if (
			typeof config.apiEndpoint === "string" &&
			/^https?:\/\//i.test(config.apiEndpoint)
		) {
			try {
				return new URL(config.apiEndpoint).origin === url.origin;
			} catch {
				return false;
			}
		}
		// Relative apiEndpoint (e.g. "/api/tts") implies same-origin usage;
		// only same-origin assets should carry auth.
		return (
			typeof window !== "undefined" &&
			typeof window.location?.origin === "string" &&
			window.location.origin === url.origin
		);
	}
	return configured.includes(url.origin);
}

/**
 * Strip auth-carrying headers when the target origin is not trusted.
 */
function scrubAuthHeaders(
	headers: Record<string, string>,
): Record<string, string> {
	const cleaned: Record<string, string> = {};
	for (const [key, value] of Object.entries(headers)) {
		const lower = key.toLowerCase();
		if (
			lower === "authorization" ||
			lower === "proxy-authorization" ||
			lower === "cookie" ||
			lower.startsWith("x-auth-")
		) {
			continue;
		}
		cleaned[key] = value;
	}
	return cleaned;
}

/**
 * The `credentials` init for a fetch, spread into it. A cookie leaves the page
 * for an untrusted asset origin only as the browser default would send it.
 */
function fetchCredentials(
	config: ServerTTSProviderConfig,
	trustedForAuth = true,
): Pick<RequestInit, "credentials"> {
	if (!config.credentials) return {};
	if (!trustedForAuth && config.credentials === "include") return {};
	return { credentials: config.credentials };
}

/**
 * The headers a custom-transport speech-mark or audio fetch starts from: the
 * synthesis request's `Authorization` header under `includeAuthOnAssetFetch`,
 * nothing otherwise.
 */
function assetFetchHeaders(
	requestHeaders: Record<string, string>,
	config: ServerTTSProviderConfig,
): Record<string, string> {
	const assetHeaders: Record<string, string> = {};
	if (!config.includeAuthOnAssetFetch) return assetHeaders;
	for (const [key, value] of Object.entries(requestHeaders)) {
		if (key.toLowerCase() === "authorization") {
			assetHeaders[key] = value;
		}
	}
	return assetHeaders;
}

const getTelemetryReporter = (
	config: ServerTTSProviderConfig,
): TelemetryReporter | undefined => {
	const reporter = config.providerOptions?.__pieTelemetry;
	return typeof reporter === "function" ? reporter : undefined;
};

/** The payload of a `pie-tool-backend-call-*` telemetry event. */
const backendTelemetry = (
	config: ServerTTSProviderConfig,
	operation: string,
	extra?: Record<string, unknown>,
): Record<string, unknown> => ({
	toolId: TOOL_ID,
	backend: config.provider || "server",
	operation,
	...extra,
});

/**
 * Word timing from speech marks
 */
interface WordTiming {
	time: number; // Milliseconds from audio start
	wordIndex: number;
	charIndex: number; // Character position in text
	length: number; // Word length in characters
	word: string;
}

interface WireSpeechMark {
	time: number;
	type: string;
	start: number;
	end: number;
	value: string;
}

/**
 * Server API response for synthesis
 */
interface SynthesizeAPIResponse {
	audio: string; // Base64 encoded audio
	contentType: string;
	speechMarks: WireSpeechMark[];
	metadata: {
		providerId: string;
		voice: string;
		duration: number;
		charCount: number;
		cached: boolean;
	};
}

interface CustomTransportResponse {
	audioContent: string;
	word?: string;
	speechMarks?: Array<{
		time?: number;
		type?: string;
		start?: number;
		end?: number;
		value?: string;
	}>;
}

type NormalizedAudioSource =
	| {
			kind: "base64";
			data: string;
			contentType: string;
	  }
	| {
			kind: "url";
			url: string;
	  };

interface NormalizedSynthesisResult {
	audio: NormalizedAudioSource;
	speechMarks: WireSpeechMark[];
}

interface TransportAdapter {
	id: "pie" | "custom";
	/**
	 * Whether `speakSegments` joins a read's segments into one request, its
	 * structural pauses as SSML `<break>`s and its text XML-escaped. Without it,
	 * each segment is its own request, the next fetched while one plays.
	 */
	composesBreaks: boolean;
	resolveSynthesisUrl: (config: ServerTTSProviderConfig) => string;
	buildRequestBody: (text: string, config: ServerTTSProviderConfig) => unknown;
	parseResponse: (
		response: Response,
		config: ServerTTSProviderConfig,
		headers: Record<string, string>,
		signal: AbortSignal,
		text: string,
	) => Promise<NormalizedSynthesisResult>;
}

const MAX_TEXT_LENGTH_BY_MODE: Record<TransportAdapter["id"], number> = {
	pie: 3000,
	custom: 3000,
};

/**
 * Server providers whose SSML support is reliable enough to receive generated
 * SSML (AWS Polly, Google Cloud TTS). This is an allow-list rather than a
 * deny-list: the `custom` transport (and unknown providers) report
 * `supportsSSML: false` so the toolkit falls back to plain text. Some custom
 * backends advertise SSML support server-side but mis-voice or ignore parts of
 * it, so we stay conservative at the client boundary.
 */
const SSML_CAPABLE_PIE_PROVIDERS = new Set(["polly", "google"]);

const resolveSupportsSSML = (
	config: ServerTTSProviderConfig | null,
): boolean => {
	if (!config) return false;
	if (resolveTransportMode(config) !== "pie") return false;
	// The pie transport defaults to Polly when no provider is named.
	const provider = (config.provider || "polly").toLowerCase();
	return SSML_CAPABLE_PIE_PROVIDERS.has(provider);
};

// A loop, not `/\/+$/`, which backtracks quadratically on long runs of "/".
const trimTrailingSlash = (value: string): string => {
	let end = value.length;
	while (end > 0 && value[end - 1] === "/") end--;
	return value.slice(0, end);
};

// Polly and Google probe their provider route first, then the generic
// `${apiEndpoint}/voices` the integration guides have hosts create.
const resolveVoicesValidationUrls = (
	config: ServerTTSProviderConfig,
): string[] => {
	const base = trimTrailingSlash(config.apiEndpoint);
	const provider = (config.provider || "").toLowerCase();
	if (provider === "polly" || provider === "google") {
		return [`${base}/${provider}/voices`, `${base}/voices`];
	}
	return [`${base}/voices`];
};

const resolveTransportMode = (
	config: ServerTTSProviderConfig,
): TransportAdapter["id"] => {
	if (config.transportMode === "custom") return "custom";
	if (config.transportMode === "pie") return "pie";
	return config.provider === "custom" ? "custom" : "pie";
};

const resolveEndpointMode = (
	config: ServerTTSProviderConfig,
	mode: TransportAdapter["id"],
): NonNullable<ServerTTSProviderConfig["endpointMode"]> => {
	if (config.endpointMode) return config.endpointMode;
	return mode === "custom" ? "rootPost" : "synthesizePath";
};

const resolveValidationMode = (
	config: ServerTTSProviderConfig,
): NonNullable<ServerTTSProviderConfig["endpointValidationMode"]> =>
	config.endpointValidationMode === "voices" ||
	config.endpointValidationMode === "endpoint"
		? config.endpointValidationMode
		: "none";

const SPEED_RATE_BUCKETS: ReadonlySet<unknown> = new Set<SpeedRateBucket>([
	"slow",
	"medium",
	"fast",
]);

const resolveSpeedRate = (config: ServerTTSProviderConfig): SpeedRateBucket => {
	const speedRate = config.providerOptions?.speedRate;
	if (SPEED_RATE_BUCKETS.has(speedRate)) return speedRate as SpeedRateBucket;
	return resolveSpeedRateBucket(config.rate);
};

/**
 * The language a speak named for its content, if any, without variant or
 * private-use subtags: voices are keyed by language and region, so
 * `en-GB-x-gulf` is read by an `en-GB` voice.
 */
const contentLanguageOf = (
	config: ServerTTSProviderConfig,
): string | undefined => {
	const language = config.providerOptions?.contentLanguage;
	return typeof language === "string" && language.trim()
		? languageTagWithoutVariants(language)
		: undefined;
};

const parseInlineSpeechMarks = (
	input: CustomTransportResponse["speechMarks"],
): NormalizedSynthesisResult["speechMarks"] => {
	if (!Array.isArray(input)) return [];
	const marks: NormalizedSynthesisResult["speechMarks"] = [];
	let fallbackIndex = 0;
	for (const entry of input) {
		if (!entry || typeof entry !== "object") continue;
		const type = typeof entry.type === "string" ? entry.type : "word";
		// As in the JSONL format, a mark without a time cannot be scheduled.
		if (typeof entry.time !== "number" || !Number.isFinite(entry.time)) continue;
		const time = entry.time;
		const value = typeof entry.value === "string" ? entry.value : "";
		const explicitStart =
			typeof entry.start === "number" && Number.isFinite(entry.start)
				? entry.start
				: null;
		const explicitEnd =
			typeof entry.end === "number" && Number.isFinite(entry.end)
				? entry.end
				: null;
		const start = explicitStart ?? fallbackIndex;
		const end = explicitEnd ?? start + Math.max(1, value.length || 1);
		fallbackIndex = Math.max(fallbackIndex, end + 1);
		marks.push({ time, type, start, end, value });
	}
	return marks.sort((left, right) => {
		if (left.time !== right.time) return left.time - right.time;
		if (left.start !== right.start) return left.start - right.start;
		return left.end - right.end;
	});
};

const pieAdapter: TransportAdapter = {
	id: "pie",
	// The pie servers put a request's rate and pitch in a prosody envelope
	// around plain text only, so a composed SSML request would lose them.
	composesBreaks: false,
	resolveSynthesisUrl: (config) => {
		const endpointMode = resolveEndpointMode(config, "pie");
		const base = trimTrailingSlash(config.apiEndpoint);
		return endpointMode === "rootPost" ? base : `${base}/synthesize`;
	},
	buildRequestBody: (text, config) => {
		const providerOptions = config.providerOptions || {};
		const engine =
			typeof config.engine === "string"
				? config.engine
				: typeof providerOptions.engine === "string"
					? providerOptions.engine
					: undefined;
		const sampleRate =
			typeof providerOptions.sampleRate === "number" &&
			Number.isFinite(providerOptions.sampleRate)
				? providerOptions.sampleRate
				: undefined;
		const format =
			providerOptions.format === "mp3" ||
			providerOptions.format === "ogg" ||
			providerOptions.format === "pcm"
				? providerOptions.format
				: undefined;
		const speechMarkTypes = Array.isArray(providerOptions.speechMarkTypes)
			? providerOptions.speechMarkTypes.filter(
					(entry): entry is "word" | "sentence" | "ssml" =>
						entry === "word" || entry === "sentence" || entry === "ssml",
				)
			: undefined;
		return {
			text,
			provider: config.provider || "polly",
			voice: config.voice,
			language: contentLanguageOf(config) ?? config.language,
			rate: config.rate,
			...(config.pitch !== undefined ? { pitch: config.pitch } : {}),
			engine,
			sampleRate,
			format,
			speechMarkTypes,
			includeSpeechMarks: true,
		};
	},
	parseResponse: async (response, _config, _headers, _signal, text) => {
		const data: SynthesizeAPIResponse = await response.json();
		return {
			audio: {
				kind: "base64",
				data: data.audio,
				contentType: data.contentType,
			},
			speechMarks: Array.isArray(data.speechMarks)
				? normalizeParsedSpeechMarks(data.speechMarks, text)
				: [],
		};
	},
};

const customAdapter: TransportAdapter = {
	id: "custom",
	// SchoolCity, whose wire format this is, wraps the text in its own `<speak>`
	// and prosody, keeps `<break>`s and reads `&amp;` and `&lt;` as written.
	composesBreaks: true,
	resolveSynthesisUrl: (config) => {
		const endpointMode = resolveEndpointMode(config, "custom");
		const base = trimTrailingSlash(config.apiEndpoint);
		return endpointMode === "synthesizePath" ? `${base}/synthesize` : base;
	},
	buildRequestBody: (text, config) => {
		const providerOptions = config.providerOptions || {};
		// A host's `lang_id` names a locale from the service's own roster, which a
		// content tag such as `es` is not: SchoolCity reads one it lacks as en-US.
		const pinned =
			typeof providerOptions.lang_id === "string" &&
			providerOptions.lang_id.trim()
				? providerOptions.lang_id
				: undefined;
		const langId =
			pinned ?? contentLanguageOf(config) ?? (config.language || "en-US");
		const cache =
			typeof providerOptions.cache === "boolean" ? providerOptions.cache : true;
		return {
			text,
			speedRate: resolveSpeedRate(config),
			// Both spellings: servers that bind JSON camelCase never see `lang_id`.
			lang_id: langId,
			langId,
			cache,
		};
	},
	parseResponse: async (response, config, headers, signal, text) => {
		const data: CustomTransportResponse = await response.json();
		const marksHeaders = assetFetchHeaders(headers, config);
		let speechMarks: NormalizedSynthesisResult["speechMarks"] = [];
		const inlineSpeechMarks = parseInlineSpeechMarks(data.speechMarks);
		if (inlineSpeechMarks.length > 0) {
			speechMarks = normalizeParsedSpeechMarks(inlineSpeechMarks, text);
		} else if (typeof data.word === "string" && data.word.length > 0) {
			const marksUrl = parseAssetUrl(data.word, config);
			if (marksUrl !== null) {
				const marksTrusted = isOriginTrustedForAuth(marksUrl, config);
				const effectiveMarksHeaders = marksTrusted
					? marksHeaders
					: scrubAuthHeaders(marksHeaders);
				const marksResponse = await fetch(marksUrl.toString(), {
					headers: effectiveMarksHeaders,
					...fetchCredentials(config, marksTrusted),
					signal,
					// Fail loud on redirects; the origin allow-list decision
					// is made pre-redirect and a silent hop could leak auth
					// to an unlisted origin.
					redirect: "error",
				});
				if (marksResponse.ok) {
					const marksRaw = await marksResponse.text();
					speechMarks = normalizeSpeechMarks(marksRaw, text);
				}
			}
		}
		const parsedAudioUrl = parseAssetUrl(data.audioContent, config);
		if (parsedAudioUrl === null) {
			throw new Error("TTS server returned an invalid audio URL");
		}
		return {
			audio: {
				kind: "url",
				url: parsedAudioUrl.toString(),
			},
			speechMarks,
		};
	},
};

const ADAPTERS: Record<TransportAdapter["id"], TransportAdapter> = {
	pie: pieAdapter,
	custom: customAdapter,
};

/**
 * The most spoken characters a read's first composed request carries. Synthesis
 * time grows with length (SchoolCity: about 0.5 s for one word, 0.7 s for a
 * paragraph, 3 s for 2800 characters), so a short first request starts playback
 * about as soon as a single segment did; the rest is fetched while it plays.
 */
const FIRST_BATCH_SPOKEN_CHARS = 500;

/**
 * One request of a read: the text sent, and for each of its UTF-16 units the
 * segment and the index in that segment's text it voices, or -1 for markup.
 */
interface SegmentBatch {
	text: string;
	segmentAt: number[];
	localAt: number[];
	/** Spoken characters, markup and escapes not counted. */
	spoken: number;
	/** The plan offsets the batch voices, reported at its playback start. */
	planRange: { start: number; end: number };
	/** The pause after the batch's last segment, waited between clips. */
	pauseMsAfter: number;
}

const newBatch = (): SegmentBatch => ({
	text: "",
	segmentAt: [],
	localAt: [],
	spoken: 0,
	planRange: { start: 0, end: 0 },
	pauseMsAfter: 0,
});

const appendMarkup = (batch: SegmentBatch, markup: string): void => {
	batch.text += markup;
	for (let index = 0; index < markup.length; index++) {
		batch.segmentAt.push(-1);
		batch.localAt.push(-1);
	}
};

// `&` and `<` are the characters XML text must escape; SchoolCity drops them
// unescaped.
const escapedLength = (text: string): number => {
	let length = text.length;
	for (const char of text) {
		if (char === "&") length += 4;
		else if (char === "<") length += 3;
	}
	return length;
};

const appendSegmentText = (
	batch: SegmentBatch,
	segmentIndex: number,
	segment: TTSSpeechSegment,
	escaped: boolean,
): void => {
	const { text, startOffset } = segment;
	if (batch.spoken === 0) batch.planRange.start = startOffset;
	batch.planRange.end = startOffset + text.trimEnd().length;
	for (let index = 0; index < text.length; index++) {
		const char = text[index];
		const written = !escaped
			? char
			: char === "&"
				? "&amp;"
				: char === "<"
					? "&lt;"
					: char;
		batch.text += written;
		for (let unit = 0; unit < written.length; unit++) {
			batch.segmentAt.push(segmentIndex);
			batch.localAt.push(index);
		}
	}
	batch.spoken += text.length;
};

const pauseMsOf = (segment: TTSSpeechSegment): number => {
	const pause = Math.round(Number(segment.pauseMsAfter) || 0);
	return pause > 0 ? pause : 0;
};

/**
 * The requests a read takes. With `composesBreaks`, consecutive segments share
 * a request up to `limit` characters, the first request up to
 * {@link FIRST_BATCH_SPOKEN_CHARS} spoken ones, each pause a `<break>` between
 * them. Without it, or for a segment whose escaped text alone exceeds the
 * limit, a segment is sent as written. Segments with no text add only their
 * pause.
 */
function planSegmentBatches(
	segments: TTSSpeechSegment[],
	composesBreaks: boolean,
	limit: number,
): SegmentBatch[] {
	const batches: SegmentBatch[] = [];
	let current: SegmentBatch | null = null;
	let pendingPauseMs = 0;
	for (let segmentIndex = 0; segmentIndex < segments.length; segmentIndex++) {
		const segment = segments[segmentIndex];
		const pauseMs = pauseMsOf(segment);
		if (!segment.text.trim()) {
			if (current) pendingPauseMs = Math.max(pendingPauseMs, pauseMs);
			continue;
		}
		const escaped = composesBreaks && escapedLength(segment.text) <= limit;
		const length = escaped ? escapedLength(segment.text) : segment.text.length;
		if (current && composesBreaks) {
			const separator =
				pendingPauseMs > 0 ? ` <break time="${pendingPauseMs}ms"/> ` : " ";
			const fitsLimit =
				current.text.length + separator.length + length <= limit;
			const fitsFirst =
				batches.length > 0 ||
				current.spoken + segment.text.length <= FIRST_BATCH_SPOKEN_CHARS;
			if (fitsLimit && fitsFirst) {
				appendMarkup(current, separator);
				appendSegmentText(current, segmentIndex, segment, escaped);
				pendingPauseMs = pauseMs;
				continue;
			}
		}
		if (current) {
			current.pauseMsAfter = pendingPauseMs;
			batches.push(current);
		}
		current = newBatch();
		appendSegmentText(current, segmentIndex, segment, escaped);
		pendingPauseMs = pauseMs;
	}
	if (current) batches.push(current);
	return batches;
}

/**
 * Word timings in plan offsets: each mark's request-text range moved to the
 * segment text it voices. Marks on markup, such as the word marks SchoolCity
 * returns for its `<break>`s, are dropped; a mark that runs past its word's
 * segment keeps the part in that segment.
 */
function timingsInPlan(
	timings: WordTiming[],
	batch: SegmentBatch,
	segments: TTSSpeechSegment[],
): WordTiming[] {
	const mapped: WordTiming[] = [];
	for (const timing of timings) {
		const end = Math.min(
			batch.text.length,
			timing.charIndex + Math.max(1, timing.length),
		);
		let first = -1;
		let last = -1;
		for (let index = Math.max(0, timing.charIndex); index < end; index++) {
			const segmentIndex = batch.segmentAt[index];
			if (
				segmentIndex < 0 ||
				(first >= 0 && segmentIndex !== batch.segmentAt[first])
			) {
				if (first >= 0) break;
				continue;
			}
			if (first < 0) first = index;
			last = index;
		}
		if (first < 0) continue;
		const segment = segments[batch.segmentAt[first]];
		const localStart = batch.localAt[first];
		const localEnd = batch.localAt[last] + 1;
		mapped.push({
			time: timing.time,
			wordIndex: mapped.length,
			charIndex: segment.startOffset + localStart,
			length: localEnd - localStart,
			word: segment.text.slice(localStart, localEnd),
		});
	}
	return mapped;
}

/** Release a rejected response without waiting for its underlying stream. */
function cancelResponseBody(response: Response): void {
	try {
		void response.body?.cancel().catch(() => {});
	} catch {
		// Cleanup must not replace the status-only failure.
	}
}

/**
 * A fixed-message error that keeps the original's standard name, such as
 * `NotAllowedError` for blocked autoplay, so hosts can still branch on it. The
 * original message and cause are dropped: they can carry signed URLs.
 */
function redactedError(message: string, original: unknown): Error {
	const error = new Error(message);
	const name = (original as { name?: unknown } | null)?.name;
	if (typeof name === "string" && /^[A-Z][A-Za-z]*Error$/.test(name)) {
		error.name = name;
	}
	return error;
}

/**
 * Provider implementation that handles audio playback
 */
class ServerTTSProviderImpl implements ITTSProviderImplementation {
	private config: ServerTTSProviderConfig;
	private adapter: TransportAdapter;
	private currentAudio: HTMLAudioElement | null = null;
	private pausedState = false;
	private wordTimings: WordTiming[] = [];
	private highlightInterval: number | null = null;
	/**
	 * Index of the word timing most recently handed to `onWordBoundary`, or -1
	 * before the first. It survives pause/resume so resuming continues from the
	 * spoken position instead of replaying the passage from its first word.
	 */
	private highlightCursor = -1;
	// Set while a synthesis request is in flight.
	private activeSynthesisController: AbortController | null = null;
	// Starts the current audio element; a pause before it sounds leaves the
	// start to resume.
	private startCurrentAudio: (() => void) | null = null;
	private settleActivePlayback: ((error?: Error) => void) | null = null;
	// Ends the pause `speakSegments` waits between two clips.
	private settleGap: (() => void) | null = null;
	private synthesisRunId = 0;
	private readonly telemetryReporter: TelemetryReporter | undefined;

	public onPlaybackStart?: (playback?: TTSPlaybackStart) => void;
	public onWordBoundary?: (
		word: string,
		position: number,
		length?: number,
	) => void;

	constructor(config: ServerTTSProviderConfig, adapter: TransportAdapter) {
		this.config = config;
		this.adapter = adapter;
		this.telemetryReporter = getTelemetryReporter(config);
	}

	private async emitTelemetry(
		eventName: string,
		payload?: Record<string, unknown>,
	): Promise<void> {
		try {
			await this.telemetryReporter?.(eventName, payload);
		} catch {
			logger.warn("telemetry callback failed");
		}
	}

	private assertSynthesisActive(signal: AbortSignal, runId: number): void {
		if (signal.aborted || runId !== this.synthesisRunId) {
			throw new DOMException("TTS request was aborted", "AbortError");
		}
	}

	async speak(text: string): Promise<void> {
		this.stop();

		const runId = ++this.synthesisRunId;
		const synthesisController = new AbortController();
		this.activeSynthesisController = synthesisController;

		let synthesized: { audioUrl: string; wordTimings: WordTiming[] };
		try {
			synthesized = await this.synthesizeSpeech(
				text,
				synthesisController.signal,
				runId,
			);
		} catch (error) {
			// A stop or a newer speak aborted this synthesis: not a failure.
			if (runId !== this.synthesisRunId || synthesisController.signal.aborted) {
				return;
			}
			throw error;
		} finally {
			if (this.activeSynthesisController === synthesisController) {
				this.activeSynthesisController = null;
			}
		}
		const { audioUrl, wordTimings } = synthesized;
		if (runId !== this.synthesisRunId) {
			URL.revokeObjectURL(audioUrl);
			return;
		}
		return this.playClip(audioUrl, wordTimings, runId);
	}

	/**
	 * Speak a speech plan in as few requests as the transport allows (see
	 * `TransportAdapter.composesBreaks`), each played as one clip while the next
	 * is fetched. Word boundaries index the plan: a segment's text starts at its
	 * `startOffset`.
	 */
	async speakSegments(segments: TTSSpeechSegment[]): Promise<void> {
		this.stop();
		const batches = planSegmentBatches(
			segments,
			this.adapter.composesBreaks,
			MAX_TEXT_LENGTH_BY_MODE[this.adapter.id],
		);
		if (batches.length === 0) return;
		logger.debug("speaking plan", {
			segments: segments.length,
			requests: batches.length,
		});

		const runId = ++this.synthesisRunId;
		// One controller for the run: a pause between clips holds the next one,
		// and a stop aborts the request being prefetched.
		const runController = new AbortController();
		this.activeSynthesisController = runController;
		const syntheses: Array<
			Promise<{ audioUrl: string; wordTimings: WordTiming[] }>
		> = [];
		const synthesisOf = (index: number) => {
			let synthesis = syntheses[index];
			if (!synthesis) {
				synthesis = this.synthesizeSpeech(
					batches[index].text,
					runController.signal,
					runId,
				);
				// Awaited when its clip is due; a run that ends first never asks.
				synthesis.catch(() => {});
				syntheses[index] = synthesis;
			}
			return synthesis;
		};
		let handedOff = -1;
		try {
			for (let index = 0; index < batches.length; index++) {
				let synthesized: { audioUrl: string; wordTimings: WordTiming[] };
				try {
					synthesized = await synthesisOf(index);
				} catch (error) {
					if (runId !== this.synthesisRunId || runController.signal.aborted) {
						return;
					}
					throw error;
				}
				if (runId !== this.synthesisRunId) return;
				if (index + 1 < batches.length) synthesisOf(index + 1);
				handedOff = index;
				await this.playClip(
					synthesized.audioUrl,
					timingsInPlan(synthesized.wordTimings, batches[index], segments),
					runId,
					batches[index].planRange,
				);
				if (runId !== this.synthesisRunId) return;
				const pauseMs = batches[index].pauseMsAfter;
				if (pauseMs > 0 && index + 1 < batches.length) {
					await this.waitGap(pauseMs);
					if (runId !== this.synthesisRunId) return;
				}
			}
		} finally {
			runController.abort();
			if (this.activeSynthesisController === runController) {
				this.activeSynthesisController = null;
			}
			for (let index = handedOff + 1; index < syntheses.length; index++) {
				syntheses[index]?.then(
					({ audioUrl }) => URL.revokeObjectURL(audioUrl),
					() => {},
				);
			}
		}
	}

	/** Wait `pauseMs` between two clips; a stop ends the wait. */
	private waitGap(pauseMs: number): Promise<void> {
		return new Promise((resolve) => {
			const settle = () => {
				clearTimeout(timer);
				if (this.settleGap === settle) this.settleGap = null;
				resolve();
			};
			const timer = setTimeout(settle, pauseMs);
			this.settleGap = settle;
		});
	}

	/**
	 * Play one synthesized clip, reporting `wordTimings` as its words sound and
	 * `planRange`, in a plan run, at its start. Resolves when it ends or a stop
	 * or newer speak supersedes it; a pause before it sounds holds it until
	 * resume.
	 */
	private playClip(
		audioUrl: string,
		wordTimings: WordTiming[],
		runId: number,
		planRange?: TTSPlaybackStart["planRange"],
	): Promise<void> {
		this.wordTimings = wordTimings;
		this.highlightCursor = -1;

		return new Promise((resolve, reject) => {
			const audio = new Audio(audioUrl);
			this.currentAudio = audio;
			let settled = false;
			const settle = (error?: Error): void => {
				if (settled) return;
				settled = true;
				audio.onplaying = null;
				audio.onended = null;
				audio.onerror = null;
				audio.onpause = null;
				audio.pause();
				audio.src = "";
				URL.revokeObjectURL(audioUrl);
				if (this.currentAudio === audio) {
					this.clearCurrentAudio();
					this.pausedState = false;
					this.startCurrentAudio = null;
				}
				if (this.settleActivePlayback === settle) {
					this.settleActivePlayback = null;
				}
				if (error) reject(error);
				else resolve();
			};
			this.settleActivePlayback = settle;

			if (this.config.volume !== undefined) {
				audio.volume = Math.max(0, Math.min(1, this.config.volume));
			}

			// A stop or a newer speak supersedes this audio: its late events must
			// neither clear the current audio's state nor fail the current speak.
			const superseded = () =>
				runId !== this.synthesisRunId || this.currentAudio !== audio;

			// `playing`, not `play`: `play` fires when playback is requested, before
			// the audio has buffered and sounds.
			audio.onplaying = () => {
				if (superseded()) return;
				this.pausedState = false;
				try {
					this.onPlaybackStart?.({
						wordBoundaries: this.wordTimings.length > 0,
						...(planRange ? { planRange: { ...planRange } } : {}),
					});
				} catch {
					logger.warn("playback-start callback failed");
				}

				if (this.onWordBoundary && this.wordTimings.length > 0) {
					this.startWordHighlighting();
				}
			};

			audio.onended = () => settle();

			audio.onerror = () => {
				settle(
					superseded()
						? undefined
						: new Error("Failed to play audio from server"),
				);
			};

			audio.onpause = () => {
				if (superseded()) return;
				this.stopWordHighlighting();
				this.pausedState = true;
			};

			const start = () => {
				audio.play().catch((error: unknown) => {
					// A pause before the audio sounds aborts its play; resume starts it.
					const aborted =
						(error as { name?: unknown } | null)?.name === "AbortError";
					if (aborted && this.pausedState && this.currentAudio === audio) {
						return;
					}
					settle(
						superseded()
							? undefined
							: redactedError("Failed to start audio playback", error),
					);
				});
			};
			this.startCurrentAudio = start;
			// A pause during synthesis holds the audio until resume.
			if (!this.pausedState) start();
		});
	}

	/**
	 * Call server API to synthesize speech
	 */
	private async synthesizeSpeech(
		text: string,
		signal: AbortSignal,
		runId: number,
	): Promise<{ audioUrl: string; wordTimings: WordTiming[] }> {
		const synthStartedAt = Date.now();
		await this.emitTelemetry(
			"pie-tool-backend-call-start",
			backendTelemetry(this.config, "synthesize-speech"),
		);
		this.assertSynthesisActive(signal, runId);
		const headers: Record<string, string> = {
			"Content-Type": "application/json",
			...this.config.headers,
		};

		if (this.config.authToken) {
			headers["Authorization"] = `Bearer ${this.config.authToken}`;
		}

		const synthUrl = this.adapter.resolveSynthesisUrl(this.config);
		const requestBody = this.adapter.buildRequestBody(text, this.config);
		const response = await (async () => {
			try {
				return await fetch(synthUrl, {
					method: "POST",
					headers,
					body: JSON.stringify(requestBody),
					signal,
					...fetchCredentials(this.config),
				});
			} catch (error) {
				this.assertSynthesisActive(signal, runId);
				await this.emitTelemetry(
					"pie-tool-backend-call-error",
					backendTelemetry(this.config, "synthesize-speech", {
						duration: Date.now() - synthStartedAt,
						errorType: "TTSBackendNetworkError",
						message: "TTS synthesis network request failed",
					}),
				);
				this.assertSynthesisActive(signal, runId);
				throw redactedError("TTS synthesis network request failed", error);
			}
		})();

		if (!response.ok) {
			// A provider can echo request text or signed URLs in its body. Do not
			// read it, or wait for a stalled stream before reporting the status.
			cancelResponseBody(response);
			const errorMessage = `Server returned ${response.status}`;
			await this.emitTelemetry(
				"pie-tool-backend-call-error",
				backendTelemetry(this.config, "synthesize-speech", {
					duration: Date.now() - synthStartedAt,
					statusCode: response.status,
					errorType: "TTSBackendRequestError",
					message: errorMessage,
				}),
			);
			this.assertSynthesisActive(signal, runId);
			logger.error("synthesize request failed", {
				status: response.status,
				backend: this.config.provider || "server",
				textLength: text.length,
			});
			throw new Error(errorMessage);
		}

		let normalized: NormalizedSynthesisResult;
		try {
			normalized = await this.adapter.parseResponse(
				response,
				this.config,
				headers,
				signal,
				text,
			);
		} catch {
			this.assertSynthesisActive(signal, runId);
			const message = "TTS synthesis response could not be processed";
			await this.emitTelemetry(
				"pie-tool-backend-call-error",
				backendTelemetry(this.config, "synthesize-speech", {
					duration: Date.now() - synthStartedAt,
					errorType: "TTSBackendResponseError",
					message,
				}),
			);
			this.assertSynthesisActive(signal, runId);
			throw new Error(message);
		}
		this.assertSynthesisActive(signal, runId);

		let audioBlob: Blob;
		if (normalized.audio.kind === "base64") {
			audioBlob = this.base64ToBlob(
				normalized.audio.data,
				normalized.audio.contentType,
			);
		} else {
			const audioAssetUrl = normalized.audio.url;
			const assetFetchStartedAt = Date.now();
			await this.emitTelemetry(
				"pie-tool-backend-call-start",
				backendTelemetry(this.config, "fetch-synthesized-audio-asset"),
			);
			this.assertSynthesisActive(signal, runId);
			const assetHeaders = assetFetchHeaders(headers, this.config);
			const parsedAssetUrl = parseAssetUrl(audioAssetUrl, this.config);
			if (parsedAssetUrl === null) {
				await this.emitTelemetry(
					"pie-tool-backend-call-error",
					backendTelemetry(this.config, "fetch-synthesized-audio-asset", {
						duration: Date.now() - assetFetchStartedAt,
						errorType: "TTSAssetInvalidUrl",
						message: "TTS asset URL rejected (non-http(s) or malformed)",
					}),
				);
				throw new Error("TTS asset URL rejected (non-http(s) or malformed)");
			}
			const assetTrusted = isOriginTrustedForAuth(parsedAssetUrl, this.config);
			const effectiveAssetHeaders = assetTrusted
				? assetHeaders
				: scrubAuthHeaders(assetHeaders);
			const audioResponse = await (async () => {
				try {
					return await fetch(parsedAssetUrl.toString(), {
						headers: effectiveAssetHeaders,
						signal,
						...fetchCredentials(this.config, assetTrusted),
						redirect: "error",
					});
				} catch (error) {
					this.assertSynthesisActive(signal, runId);
					await this.emitTelemetry(
						"pie-tool-backend-call-error",
						backendTelemetry(this.config, "fetch-synthesized-audio-asset", {
							duration: Date.now() - assetFetchStartedAt,
							errorType: "TTSAssetNetworkError",
							message: "TTS synthesized audio request failed",
						}),
					);
					this.assertSynthesisActive(signal, runId);
					throw redactedError("TTS synthesized audio request failed", error);
				}
			})();
			if (!audioResponse.ok) {
				cancelResponseBody(audioResponse);
				await this.emitTelemetry(
					"pie-tool-backend-call-error",
					backendTelemetry(this.config, "fetch-synthesized-audio-asset", {
						duration: Date.now() - assetFetchStartedAt,
						statusCode: audioResponse.status,
						errorType: "TTSAssetFetchError",
						message: `Failed to download synthesized audio (${audioResponse.status})`,
					}),
				);
				throw new Error(
					`Failed to download synthesized audio (${audioResponse.status})`,
				);
			}
			try {
				audioBlob = await audioResponse.blob();
			} catch {
				this.assertSynthesisActive(signal, runId);
				const message = "TTS synthesized audio response could not be read";
				await this.emitTelemetry(
					"pie-tool-backend-call-error",
					backendTelemetry(this.config, "fetch-synthesized-audio-asset", {
						duration: Date.now() - assetFetchStartedAt,
						errorType: "TTSAssetResponseError",
						message,
					}),
				);
				this.assertSynthesisActive(signal, runId);
				throw new Error(message);
			}
			await this.emitTelemetry(
				"pie-tool-backend-call-success",
				backendTelemetry(this.config, "fetch-synthesized-audio-asset", {
					duration: Date.now() - assetFetchStartedAt,
				}),
			);
		}

		const wordTimings = this.parseSpeechMarks(normalized.speechMarks);
		await this.emitTelemetry(
			"pie-tool-backend-call-success",
			backendTelemetry(this.config, "synthesize-speech", {
				duration: Date.now() - synthStartedAt,
			}),
		);

		this.assertSynthesisActive(signal, runId);
		const audioUrl = URL.createObjectURL(audioBlob);
		return { audioUrl, wordTimings };
	}

	/**
	 * Convert base64 to Blob
	 */
	private base64ToBlob(base64: string, contentType: string): Blob {
		const byteCharacters = atob(base64);
		const byteNumbers = new Array(byteCharacters.length);

		for (let i = 0; i < byteCharacters.length; i++) {
			byteNumbers[i] = byteCharacters.charCodeAt(i);
		}

		const byteArray = new Uint8Array(byteNumbers);
		return new Blob([byteArray], { type: contentType });
	}

	/**
	 * Parse speech marks into word timings
	 */
	private parseSpeechMarks(
		marks: SynthesizeAPIResponse["speechMarks"],
	): WordTiming[] {
		return marks
			.filter((mark) => mark.type === "word")
			.map((mark, index) => ({
				time: mark.time,
				wordIndex: index,
				charIndex: mark.start,
				length: mark.end - mark.start,
				word: mark.value,
			}));
	}

	/**
	 * Start word highlighting synchronized with audio playback
	 */
	private startWordHighlighting(): void {
		this.stopWordHighlighting();

		if (
			!this.currentAudio ||
			!this.onWordBoundary ||
			this.wordTimings.length === 0
		) {
			logger.debug("cannot start word highlighting", {
				hasAudio: !!this.currentAudio,
				hasCallback: !!this.onWordBoundary,
				wordTimingsCount: this.wordTimings.length,
			});
			return;
		}

		logger.debug("starting word highlighting", {
			wordTimingsCount: this.wordTimings.length,
			playbackRate: this.currentAudio.playbackRate,
		});

		// A 50ms interval, chosen over the two alternatives: 50ms is below the
		// perceptual threshold for word-level sync at a fifth of the wake-ups a
		// 60Hz `requestAnimationFrame` loop would spend on the same job, and
		// `timeupdate` fires at browser discretion — commonly 150-250ms — so it
		// would need a timer behind it to interpolate anyway. The interval also
		// degrades better while the tab is hidden: browsers clamp it to roughly
		// 1s where they suspend rAF outright, and because a tick resolves
		// straight to the word that is current, one clamped tick resyncs the
		// highlight rather than replaying a backlog.
		this.highlightInterval = window.setInterval(() => {
			if (!this.currentAudio) {
				this.stopWordHighlighting();
				return;
			}

			const currentTimeMs = this.currentAudio.currentTime * 1000;
			const index = this.resolveCurrentWordIndex(
				currentTimeMs,
				this.highlightCursor,
			);
			if (index < 0 || index === this.highlightCursor) {
				return;
			}

			// Report only the word that is current now. Words a tick crossed over
			// are deliberately skipped rather than fired in order: the callback
			// names the word being spoken and its consumer repaints a single range
			// per call, so replaying the backlog would paint highlights the learner
			// never sees and leave the last paint behind the audio. Firing one word
			// per tick capped highlighting at 20 words/second, which is how the
			// highlight used to drift off the spoken word and never catch up.
			this.highlightCursor = index;
			const timing = this.wordTimings[index];
			logger.debug("word boundary", {
				wordIndex: timing.wordIndex,
				charIndex: timing.charIndex,
				length: timing.length,
				timingMs: timing.time,
				currentTimeMs,
			});
			this.onWordBoundary?.(timing.word, timing.charIndex, timing.length);
		}, HIGHLIGHT_INTERVAL_MS);
	}

	/**
	 * Index of the last timing whose start time has arrived at `currentTimeMs`,
	 * or -1 when playback has not reached the first word yet.
	 *
	 * The scan resumes at `cursor`, so a tick costs the number of words it
	 * crossed instead of the length of the passage. A backward jump — a seek, or
	 * a replay on the same element — invalidates the cursor, and only then does
	 * the scan restart from the beginning.
	 */
	private resolveCurrentWordIndex(
		currentTimeMs: number,
		cursor: number,
	): number {
		const timings = this.wordTimings;
		let index = cursor < timings.length ? cursor : -1;
		if (index >= 0 && currentTimeMs < timings[index].time) {
			index = -1;
		}
		while (
			index + 1 < timings.length &&
			timings[index + 1].time <= currentTimeMs
		) {
			index++;
		}
		return index;
	}

	/**
	 * Stop word highlighting
	 */
	private stopWordHighlighting(): void {
		if (this.highlightInterval !== null) {
			clearInterval(this.highlightInterval);
			this.highlightInterval = null;
		}
	}

	/** Pause playback, or, while synthesis is in flight, hold its audio. */
	pause(): void {
		if (this.pausedState) return;
		if (this.currentAudio) {
			this.currentAudio.pause();
			this.stopWordHighlighting();
		} else if (!this.activeSynthesisController) {
			return;
		}
		this.pausedState = true;
	}

	resume(): void {
		if (!this.pausedState) return;
		this.pausedState = false;
		if (!this.currentAudio) return;
		this.startCurrentAudio?.();
		if (this.onWordBoundary && this.wordTimings.length > 0) {
			this.startWordHighlighting();
		}
	}

	private clearCurrentAudio(): void {
		this.stopWordHighlighting();
		this.currentAudio = null;
		this.wordTimings = [];
		this.highlightCursor = -1;
	}

	stop(): void {
		this.synthesisRunId += 1;
		this.startCurrentAudio = null;
		if (this.activeSynthesisController) {
			this.activeSynthesisController.abort();
			this.activeSynthesisController = null;
		}
		this.stopWordHighlighting();

		this.settleActivePlayback?.();
		this.settleGap?.();
		this.clearCurrentAudio();

		this.pausedState = false;
		this.wordTimings = [];
		this.highlightCursor = -1;
	}

	/**
	 * Store rate, pitch, voice and the per-speak language for the next
	 * synthesis, and volume for the next playback. Server-side synthesis bakes
	 * the first four into the audio and speech marks, so an active speed change
	 * is TTSService's job: it replays from the current segment.
	 */
	updateSettings(settings: Partial<ServerTTSProviderConfig>): void {
		if (settings.rate !== undefined) {
			this.config.rate = settings.rate;
			this.config.providerOptions = {
				...(this.config.providerOptions || {}),
				speedRate: resolveSpeedRateBucket(settings.rate),
			};
		}
		if (settings.pitch !== undefined) {
			this.config.pitch = settings.pitch;
		}
		if (settings.volume !== undefined) {
			this.config.volume = settings.volume;
		}
		if (settings.voice !== undefined) {
			this.config.voice = settings.voice;
		}
		// Only the per-speak language: the toolkit's other options would replace
		// the speed bucket a rate change set above.
		if (
			settings.providerOptions &&
			"contentLanguage" in settings.providerOptions
		) {
			this.config.providerOptions = {
				...this.config.providerOptions,
				contentLanguage: settings.providerOptions.contentLanguage,
			};
		}
	}
}

/**
 * Server TTS Provider
 *
 * Client-side provider that calls a server API for TTS synthesis.
 * The server handles provider selection (Polly, Google, etc.) and credential management.
 */
export class ServerTTSProvider implements ITTSProvider {
	readonly providerId = "server-tts";

	private config: ServerTTSProviderConfig | null = null;
	private adapter: TransportAdapter | null = null;
	private telemetryReporter: TelemetryReporter | undefined;

	private async emitTelemetry(
		eventName: string,
		payload?: Record<string, unknown>,
	): Promise<void> {
		try {
			await this.telemetryReporter?.(eventName, payload);
		} catch {
			logger.warn("telemetry callback failed");
		}
	}

	/**
	 * Initialize the server TTS provider.
	 *
	 * Makes no request unless `endpointValidationMode` names a probe, which
	 * adds 100-500ms.
	 */
	async initialize(config: TTSConfig): Promise<ITTSProviderImplementation> {
		const serverConfig = config as ServerTTSProviderConfig;

		if (!serverConfig.apiEndpoint) {
			throw new Error("apiEndpoint is required for ServerTTSProvider");
		}

		this.config = serverConfig;
		this.telemetryReporter = getTelemetryReporter(serverConfig);
		const transportMode = resolveTransportMode(serverConfig);
		this.adapter = ADAPTERS[transportMode];

		const validationMode = resolveValidationMode(serverConfig);
		if (validationMode !== "none") {
			const validationStartedAt = Date.now();
			await this.emitTelemetry(
				"pie-tool-backend-call-start",
				backendTelemetry(serverConfig, "validate-endpoint"),
			);
			const available = await this.testAPIAvailability(validationMode);
			if (!available) {
				await this.emitTelemetry(
					"pie-tool-backend-call-error",
					backendTelemetry(serverConfig, "validate-endpoint", {
						duration: Date.now() - validationStartedAt,
						errorType: "TTSEndpointValidationError",
						message: "Server TTS API is not available",
					}),
				);
				throw new Error("Server TTS API is not available");
			}
			await this.emitTelemetry(
				"pie-tool-backend-call-success",
				backendTelemetry(serverConfig, "validate-endpoint", {
					duration: Date.now() - validationStartedAt,
				}),
			);
		}

		return new ServerTTSProviderImpl(serverConfig, this.adapter);
	}

	/**
	 * Test if API endpoint is available (with timeout).
	 *
	 * @performance 100-500ms depending on network
	 */
	private async testAPIAvailability(
		mode: "voices" | "endpoint",
	): Promise<boolean> {
		if (!this.config || !this.adapter) return false;

		try {
			const headers: Record<string, string> = { ...this.config.headers };

			if (this.config.authToken) {
				headers["Authorization"] = `Bearer ${this.config.authToken}`;
			}

			const controller = new AbortController();
			const timeoutId = setTimeout(
				() => controller.abort(),
				ENDPOINT_PROBE_TIMEOUT_MS,
			);

			const validationUrls =
				mode === "voices"
					? resolveVoicesValidationUrls(this.config)
					: [this.adapter.resolveSynthesisUrl(this.config)];
			const method = mode === "voices" ? "GET" : "OPTIONS";
			try {
				let reachable = false;
				for (const validationUrl of validationUrls) {
					const response = await fetch(validationUrl, {
						method,
						headers,
						signal: controller.signal,
						...fetchCredentials(this.config),
					});
					// Some endpoints may not accept OPTIONS; treat 405 as reachable.
					reachable = response.ok || response.status === 405;
					if (reachable || response.status !== 404) break;
				}
				clearTimeout(timeoutId);
				return reachable;
			} catch {
				clearTimeout(timeoutId);
				return false;
			}
		} catch {
			return false;
		}
	}

	getCapabilities(): TTSProviderCapabilities {
		const mode = this.config ? resolveTransportMode(this.config) : "pie";
		return {
			// Word boundaries come from the server's speech marks; a response
			// without them reports so at its playback start.
			supportsWordBoundary: true,
			supportsSSML: resolveSupportsSSML(this.config),
			maxTextLength: MAX_TEXT_LENGTH_BY_MODE[mode],
		};
	}

	destroy(): void {
		this.config = null;
		this.adapter = null;
		this.telemetryReporter = undefined;
	}
}
