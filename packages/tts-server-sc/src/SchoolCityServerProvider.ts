/**
 * SchoolCity server-side TTS provider
 *
 * The service answers a signed synthesis POST with two asset URLs, one for the
 * audio and one for its speech marks. Every returned URL passes the asset
 * policy in this module (scheme, cloud-metadata and private-host checks, the
 * origin allow-list, redirects followed by hand) before it is fetched, since
 * the URLs come from upstream and the fetch runs server-side.
 * @module @pie-players/tts-server-sc
 */

import { createHmac } from "node:crypto";

import { getDomain } from "tldts";

import {
	isCloudMetadataHostname,
	isPrivateHostname,
} from "@pie-players/pie-players-shared/security/private-hosts";
import {
	BaseTTSProvider,
	type GetVoicesOptions,
	normalizeSpeechMarks,
	resolveSpeedRateBucket,
	resolveTTSErrorCodeForHttpStatus,
	type ServerProviderCapabilities,
	type SpeechMark,
	type SpeedRateBucket,
	type SynthesizeRequest,
	type SynthesizeResponse,
	TTSError,
	TTSErrorCode,
	type TTSServerConfig,
	type Voice,
} from "@pie-players/tts-server-core";

import { schoolCityVoices } from "./sc-voices.js";

type SchoolCitySynthesizeRequest = {
	text: string;
	speedRate: SpeedRateBucket;
	lang_id: string;
	cache: boolean;
	voice?: string;
};

type SchoolCitySynthesizeResponse = {
	audioContent?: unknown;
	word?: unknown;
	message?: unknown;
	error?: unknown;
};

type FetchLike = typeof fetch;

export interface SchoolCityProviderConfig extends TTSServerConfig {
	/** The synthesis endpoint, POSTed to directly; also anchors the default asset policy. */
	baseUrl: string;
	/** Secret that signs the HS256 bearer JWT sent with each request. */
	apiKey: string;
	/** The JWT `iss` claim. */
	issuer: string;
	defaultLanguage?: string;
	defaultSpeedRate?: SpeedRateBucket;
	defaultCache?: boolean;
	/** Abort timeout, applied to the synthesis call with its marks fetch and again to the audio fetch. */
	requestTimeoutMs?: number;
	fetchImpl?: FetchLike;
	/**
	 * Explicit allow-list of origins that upstream-returned `audioContent`
	 * and `word` URLs may use. When provided, only exact origin matches
	 * are accepted — this is the tightest setting and recommended for
	 * production (gives an auditable, typo-resistant declaration of
	 * which CDNs the provider is permitted to reach).
	 *
	 * When omitted, the provider falls back to a zero-config default:
	 * allow `baseUrl`'s origin plus any hostname on the same registrable
	 * domain (eTLD+1) as `baseUrl`. This matches the common "service at
	 * `x.vendor.tld`, CDN at `y.vendor.tld`" deployment pattern without
	 * weakening the private-host / metadata / scheme / redirect defenses
	 * (all of which remain active regardless of this setting).
	 *
	 * To force strict single-origin behavior (no registrable-domain
	 * fallback), pass `assetOrigins: [baseUrl]`.
	 */
	assetOrigins?: string[];
	/**
	 * When true (default), asset URLs whose host is `localhost` or an IP
	 * literal outside public unicast space (loopback, RFC 1918, link-local,
	 * unique-local, carrier-grade NAT, multicast, documentation, reserved,
	 * NAT64, 6to4, Teredo, per the IANA special-purpose registries) are
	 * rejected as a defense against SSRF. Only the literal host is checked,
	 * never the address a name resolves to. Set to `false` only for deployments where the SchoolCity
	 * service legitimately lives on a private network (on-prem CDN,
	 * in-cluster K8s service, VPC endpoint, air-gapped install). When you
	 * disable this guard, always also pass an explicit `assetOrigins`
	 * allow-list so a compromised upstream response cannot redirect the
	 * fetch to arbitrary internal hosts.
	 *
	 * Cloud-metadata / IMDS endpoints (169.254.169.254, fd00:ec2::254,
	 * metadata.google.internal, metadata.azure.internal,
	 * metadata.packet.net, metadata.oci.oraclecloud.com) are always
	 * blocked regardless of this flag — there is no legitimate TTS-asset
	 * use case for those, and they are the primary SSRF payoff target.
	 */
	blockPrivateAssetHosts?: boolean;
	/**
	 * Maximum number of HTTP redirects to follow when dereferencing
	 * upstream-returned asset URLs. Defaults to 2.
	 */
	maxAssetRedirects?: number;
}

/** One synthesis as the service returns it, with the speech marks already fetched. */
export interface SchoolCitySynthesizeAssetsResult {
	/** URL of the synthesized audio. */
	audioContent: string;
	/** URL of the speech-marks document. */
	word: string;
	speechMarks: SpeechMark[];
}

const DEFAULT_LANGUAGE = "en-US";
const DEFAULT_SPEED_RATE: SpeedRateBucket = "medium";
const DEFAULT_CACHE = true;
const DEFAULT_REQUEST_TIMEOUT_MS = 15000;
const DEFAULT_MAX_ASSET_REDIRECTS = 2;
const BEARER_TOKEN_LIFETIME_SECONDS = 5 * 60;

const toBase64Url = (value: string): string =>
	Buffer.from(value, "utf8").toString("base64url");

interface ResolvedAssetPolicy {
	/** Explicit origin allow-list (empty when host did not configure one). */
	explicitOrigins: Set<string>;
	/** Origin of `baseUrl`; always permitted. */
	baseUrlOrigin: string | null;
	/**
	 * Registrable domain (eTLD+1) of `baseUrl`. Present only when
	 * `explicitOrigins` is empty and `baseUrl`'s hostname has a recognised
	 * public suffix. When present, any URL whose hostname resolves to the
	 * same registrable domain is permitted in addition to `baseUrlOrigin`.
	 */
	baseUrlRegistrableDomain: string | null;
}

const resolveAssetPolicy = (
	config: SchoolCityProviderConfig,
	baseUrl: string,
): ResolvedAssetPolicy => {
	const explicitOrigins = new Set<string>();
	if (Array.isArray(config.assetOrigins)) {
		for (const raw of config.assetOrigins) {
			if (typeof raw !== "string" || raw.length === 0) continue;
			try {
				explicitOrigins.add(new URL(raw).origin);
			} catch {
				// Ignore malformed origins; they simply won't match.
			}
		}
	}

	let baseUrlOrigin: string | null = null;
	let baseUrlHostname: string | null = null;
	if (baseUrl) {
		try {
			const parsed = new URL(baseUrl);
			baseUrlOrigin = parsed.origin;
			baseUrlHostname = parsed.hostname;
		} catch {
			// baseUrl validated at initialize(); unreachable in practice.
		}
	}

	// Only derive a registrable-domain fallback when the host did NOT pass
	// an explicit allow-list. Explicit config always wins and stays strict.
	const baseUrlRegistrableDomain =
		explicitOrigins.size === 0 && baseUrlHostname
			? getDomain(baseUrlHostname)
			: null;

	return {
		explicitOrigins,
		baseUrlOrigin,
		baseUrlRegistrableDomain,
	};
};

const describePolicy = (policy: ResolvedAssetPolicy): string[] => {
	const descriptions: string[] = [];
	for (const origin of policy.explicitOrigins) descriptions.push(origin);
	if (policy.explicitOrigins.size === 0) {
		if (policy.baseUrlOrigin) descriptions.push(policy.baseUrlOrigin);
		if (policy.baseUrlRegistrableDomain) {
			descriptions.push(`*.${policy.baseUrlRegistrableDomain}`);
		}
	}
	return descriptions;
};

const isUrlAllowedByPolicy = (
	parsed: URL,
	policy: ResolvedAssetPolicy,
): boolean => {
	if (policy.explicitOrigins.size > 0) {
		return policy.explicitOrigins.has(parsed.origin);
	}
	if (policy.baseUrlOrigin && parsed.origin === policy.baseUrlOrigin) {
		return true;
	}
	if (policy.baseUrlRegistrableDomain) {
		const parsedRegistrable = getDomain(parsed.hostname);
		if (
			parsedRegistrable !== null &&
			parsedRegistrable === policy.baseUrlRegistrableDomain
		) {
			return true;
		}
	}
	// Fall back to "baseUrl origin only" when PSL lookup yields no
	// registrable domain for baseUrl (e.g. IP literal, single-label host).
	return (
		policy.explicitOrigins.size === 0 &&
		policy.baseUrlOrigin !== null &&
		policy.baseUrlRegistrableDomain === null &&
		parsed.origin === policy.baseUrlOrigin
	);
};

const validateAssetUrl = (
	rawUrl: string,
	config: SchoolCityProviderConfig,
	baseUrl: string,
): URL => {
	let parsed: URL;
	try {
		parsed = new URL(rawUrl);
	} catch {
		throw new TTSError(
			TTSErrorCode.PROVIDER_ERROR,
			"SchoolCity returned a malformed asset URL",
			{ url: rawUrl },
			"schoolcity-tts",
		);
	}
	if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
		throw new TTSError(
			TTSErrorCode.PROVIDER_ERROR,
			`SchoolCity asset URL uses unsupported protocol: ${parsed.protocol}`,
			{ url: rawUrl },
			"schoolcity-tts",
		);
	}
	// Cloud-metadata / IMDS is always blocked, even when the private-host
	// guard is intentionally disabled for internal-network deployments: it has
	// no TTS-asset use and hands out credentials and instance tokens.
	if (isCloudMetadataHostname(parsed.hostname)) {
		throw new TTSError(
			TTSErrorCode.PROVIDER_ERROR,
			"SchoolCity asset URL resolves to a cloud metadata endpoint",
			{ url: rawUrl, hostname: parsed.hostname },
			"schoolcity-tts",
		);
	}
	if (
		config.blockPrivateAssetHosts !== false &&
		isPrivateHostname(parsed.hostname)
	) {
		throw new TTSError(
			TTSErrorCode.PROVIDER_ERROR,
			"SchoolCity asset URL resolves to a private/internal host",
			{ url: rawUrl, hostname: parsed.hostname },
			"schoolcity-tts",
		);
	}
	const policy = resolveAssetPolicy(config, baseUrl);
	if (!isUrlAllowedByPolicy(parsed, policy)) {
		throw new TTSError(
			TTSErrorCode.PROVIDER_ERROR,
			`SchoolCity asset URL origin is not allow-listed: ${parsed.origin}`,
			{ url: rawUrl, allowed: describePolicy(policy) },
			"schoolcity-tts",
		);
	}
	return parsed;
};

const fetchAssetWithManualRedirects = async (
	initialUrl: URL,
	config: SchoolCityProviderConfig,
	baseUrl: string,
	fetchImpl: FetchLike,
	init: RequestInit,
): Promise<Response> => {
	const maxRedirects = Math.max(
		0,
		Math.floor(config.maxAssetRedirects ?? DEFAULT_MAX_ASSET_REDIRECTS),
	);
	let current = initialUrl;
	for (let hop = 0; hop <= maxRedirects; hop += 1) {
		const response = await fetchImpl(current.toString(), {
			...init,
			redirect: "manual",
		});
		const status = response.status;
		const isRedirect = status >= 300 && status < 400 && status !== 304;
		if (!isRedirect) {
			return response;
		}
		const location = response.headers.get("location");
		if (!location) {
			return response;
		}
		if (hop === maxRedirects) {
			throw new TTSError(
				TTSErrorCode.PROVIDER_ERROR,
				"SchoolCity asset redirect chain exceeded limit",
				{ limit: maxRedirects, lastUrl: current.toString() },
				"schoolcity-tts",
			);
		}
		let nextUrl: URL;
		try {
			nextUrl = new URL(location, current);
		} catch {
			throw new TTSError(
				TTSErrorCode.PROVIDER_ERROR,
				"SchoolCity asset redirect target is malformed",
				{ from: current.toString(), location },
				"schoolcity-tts",
			);
		}
		current = validateAssetUrl(nextUrl.toString(), config, baseUrl);
	}
	// Unreachable: loop either returns or throws.
	throw new TTSError(
		TTSErrorCode.PROVIDER_ERROR,
		"SchoolCity asset fetch terminated unexpectedly",
		undefined,
		"schoolcity-tts",
	);
};

const parseResponseBody = async (
	response: Response,
): Promise<Record<string, unknown>> => {
	const raw = await response.text();
	if (!raw) return {};
	try {
		return JSON.parse(raw) as Record<string, unknown>;
	} catch {
		return { message: raw };
	}
};

// A loop, not `/\/+$/`, which backtracks quadratically on long runs of "/".
const normalizeEndpoint = (value: string): string => {
	let end = value.length;
	while (end > 0 && value[end - 1] === "/") end--;
	return value.slice(0, end);
};

const toSpeedRate = (
	request: SynthesizeRequest,
	fallback: SpeedRateBucket,
): SpeedRateBucket => {
	const explicit = request.providerOptions?.speedRate;
	if (explicit === "slow" || explicit === "medium" || explicit === "fast") {
		return explicit;
	}
	return resolveSpeedRateBucket(request.rate, fallback);
};

const toLanguage = (request: SynthesizeRequest, fallback: string): string => {
	const langId = request.providerOptions?.lang_id;
	if (typeof langId === "string" && langId.trim()) {
		return langId.trim();
	}
	if (typeof request.language === "string" && request.language.trim()) {
		return request.language.trim();
	}
	return fallback;
};

const toCacheFlag = (
	request: SynthesizeRequest,
	fallback: boolean,
): boolean => {
	const cache = request.providerOptions?.cache;
	return typeof cache === "boolean" ? cache : fallback;
};

/**
 * SC wraps incoming content in its own SSML envelope.
 * If caller provides full <speak>...</speak>, send only inner body to avoid nested roots.
 */
const normalizeTextForSchoolCity = (input: string): string => {
	const text = String(input || "").trim();
	if (!text) return text;
	const fullSpeak = /^\s*<speak[\s\S]*<\/speak>\s*$/i;
	if (!fullSpeak.test(text)) return text;
	const withoutOpen = text.replace(/^\s*<speak[^>]*>/i, "");
	return withoutOpen.replace(/<\/speak>\s*$/i, "").trim();
};

export class SchoolCityServerProvider extends BaseTTSProvider {
	readonly providerId = "schoolcity-tts";
	readonly providerName = "SchoolCity TTS";
	readonly version = "1.0.0";

	private baseUrl = "";
	private apiKey = "";
	private issuer = "";
	private defaultLanguage = DEFAULT_LANGUAGE;
	private defaultSpeedRate = DEFAULT_SPEED_RATE;
	private defaultCache = DEFAULT_CACHE;
	private requestTimeoutMs = DEFAULT_REQUEST_TIMEOUT_MS;
	private fetchImpl: FetchLike = fetch;

	private get schoolCityConfig(): SchoolCityProviderConfig {
		return this.config as SchoolCityProviderConfig;
	}

	async initialize(config: SchoolCityProviderConfig): Promise<void> {
		if (!config.baseUrl?.trim()) {
			throw new TTSError(
				TTSErrorCode.INITIALIZATION_ERROR,
				"SchoolCity baseUrl is required",
				undefined,
				this.providerId,
			);
		}
		if (!config.apiKey?.trim()) {
			throw new TTSError(
				TTSErrorCode.INITIALIZATION_ERROR,
				"SchoolCity apiKey is required",
				undefined,
				this.providerId,
			);
		}
		if (!config.issuer?.trim()) {
			throw new TTSError(
				TTSErrorCode.INITIALIZATION_ERROR,
				"SchoolCity issuer is required",
				undefined,
				this.providerId,
			);
		}

		this.config = config;
		this.baseUrl = normalizeEndpoint(config.baseUrl);
		this.apiKey = config.apiKey;
		this.issuer = config.issuer;
		this.defaultLanguage = config.defaultLanguage || DEFAULT_LANGUAGE;
		this.defaultSpeedRate = config.defaultSpeedRate || DEFAULT_SPEED_RATE;
		this.defaultCache = config.defaultCache ?? DEFAULT_CACHE;
		this.requestTimeoutMs =
			config.requestTimeoutMs || DEFAULT_REQUEST_TIMEOUT_MS;
		this.fetchImpl = config.fetchImpl || fetch;
		this.initialized = true;
	}

	/** An HS256 JWT (RFC 7519) carrying the issuer, valid for five minutes. */
	private async toBearerToken(): Promise<string> {
		const issuedAt = Math.floor(Date.now() / 1000);
		const header = toBase64Url(JSON.stringify({ alg: "HS256" }));
		const payload = toBase64Url(
			JSON.stringify({
				iss: this.issuer,
				iat: issuedAt,
				exp: issuedAt + BEARER_TOKEN_LIFETIME_SECONDS,
			}),
		);
		const signature = createHmac("sha256", this.apiKey)
			.update(`${header}.${payload}`)
			.digest("base64url");
		return `${header}.${payload}.${signature}`;
	}

	private buildSchoolCityRequest(
		request: SynthesizeRequest,
	): SchoolCitySynthesizeRequest {
		const text = normalizeTextForSchoolCity(request.text);
		const speedRate = toSpeedRate(request, this.defaultSpeedRate);
		const lang_id = toLanguage(request, this.defaultLanguage);
		const cache = toCacheFlag(request, this.defaultCache);
		const payload: SchoolCitySynthesizeRequest = {
			text,
			speedRate,
			lang_id,
			cache,
		};
		if (request.voice) payload.voice = request.voice;
		return payload;
	}

	private withTimeout(): { signal: AbortSignal; clear: () => void } {
		const controller = new AbortController();
		const timeout = setTimeout(() => controller.abort(), this.requestTimeoutMs);
		return {
			signal: controller.signal,
			clear: () => clearTimeout(timeout),
		};
	}

	/**
	 * Run one synthesis and return the service's asset URLs, with the speech
	 * marks fetched and normalized unless the request opts out. `synthesize`
	 * builds on this and also downloads the audio.
	 */
	public async synthesizeWithAssets(
		request: SynthesizeRequest,
	): Promise<SchoolCitySynthesizeAssetsResult> {
		this.ensureInitialized();
		this.validateRequest(request, this.getCapabilities());
		const payload = this.buildSchoolCityRequest(request);
		const token = await this.toBearerToken();
		const timeout = this.withTimeout();
		try {
			const response = await this.fetchImpl(this.baseUrl, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					Authorization: `Bearer ${token}`,
				},
				body: JSON.stringify(payload),
				signal: timeout.signal,
			});
			const body = (await parseResponseBody(
				response,
			)) as SchoolCitySynthesizeResponse;
			if (!response.ok) {
				throw new TTSError(
					resolveTTSErrorCodeForHttpStatus(response.status),
					typeof body.message === "string"
						? body.message
						: `SchoolCity synthesis failed (${response.status})`,
					{ status: response.status, body },
					this.providerId,
				);
			}
			const audioContent =
				typeof body.audioContent === "string" ? body.audioContent : "";
			const word = typeof body.word === "string" ? body.word : "";
			if (!audioContent || !word) {
				const bodyKeys = Object.keys(body || {});
				const upstreamMessage =
					typeof body.message === "string"
						? body.message
						: typeof body.error === "string"
							? body.error
							: "";
				const missingParts = [
					audioContent ? null : "audioContent",
					word ? null : "word",
				]
					.filter(Boolean)
					.join(", ");
				const messageParts = [
					`SchoolCity 200 response missing ${missingParts}`,
					`bodyKeys=[${bodyKeys.join(",")}]`,
					upstreamMessage
						? `upstreamMessage=${JSON.stringify(upstreamMessage)}`
						: "",
					`textLength=${payload.text.length}`,
					`lang=${payload.lang_id}`,
				].filter(Boolean);
				throw new TTSError(
					TTSErrorCode.PROVIDER_ERROR,
					messageParts.join("; "),
					{
						body,
						bodyKeys,
						upstreamMessage,
						request: {
							lang_id: payload.lang_id,
							speedRate: payload.speedRate,
							cache: payload.cache,
							textLength: payload.text.length,
						},
					},
					this.providerId,
				);
			}

			let speechMarks: SpeechMark[] = [];
			if (request.includeSpeechMarks !== false) {
				const marksUrl = validateAssetUrl(
					word,
					this.schoolCityConfig,
					this.baseUrl,
				);
				const marksResponse = await fetchAssetWithManualRedirects(
					marksUrl,
					this.schoolCityConfig,
					this.baseUrl,
					this.fetchImpl,
					{ signal: timeout.signal },
				);
				if (!marksResponse.ok) {
					throw new TTSError(
						resolveTTSErrorCodeForHttpStatus(marksResponse.status),
						`SchoolCity marks fetch failed (${marksResponse.status})`,
						{ word, status: marksResponse.status },
						this.providerId,
					);
				}
				const marksRaw = await marksResponse.text();
				speechMarks = normalizeSpeechMarks(marksRaw, payload.text);
			}

			return {
				audioContent,
				word,
				speechMarks,
			};
		} catch (error) {
			if (error instanceof TTSError) throw error;
			const message =
				error instanceof Error
					? error.message
					: "Unknown SchoolCity synthesis error";
			throw new TTSError(
				TTSErrorCode.PROVIDER_ERROR,
				`SchoolCity synthesis failed: ${message}`,
				{ error },
				this.providerId,
			);
		} finally {
			timeout.clear();
		}
	}

	async synthesize(request: SynthesizeRequest): Promise<SynthesizeResponse> {
		const startedAt = Date.now();
		const { audioContent, speechMarks } =
			await this.synthesizeWithAssets(request);
		const audioUrl = validateAssetUrl(
			audioContent,
			this.schoolCityConfig,
			this.baseUrl,
		);
		const audioTimeout = this.withTimeout();
		let audioResponse: Response;
		try {
			audioResponse = await fetchAssetWithManualRedirects(
				audioUrl,
				this.schoolCityConfig,
				this.baseUrl,
				this.fetchImpl,
				{ signal: audioTimeout.signal },
			);
		} finally {
			audioTimeout.clear();
		}
		if (!audioResponse.ok) {
			throw new TTSError(
				resolveTTSErrorCodeForHttpStatus(audioResponse.status),
				`Failed to fetch SchoolCity audio asset (${audioResponse.status})`,
				{ audioContent, status: audioResponse.status },
				this.providerId,
			);
		}
		const arrayBuffer = await audioResponse.arrayBuffer();
		const audio = Buffer.from(arrayBuffer);
		return {
			audio,
			contentType: audioResponse.headers.get("content-type") || "audio/mpeg",
			speechMarks,
			metadata: {
				providerId: this.providerId,
				voice: request.voice || "default",
				duration: (Date.now() - startedAt) / 1000,
				charCount: request.text.length,
				cached: false,
				timestamp: new Date().toISOString(),
			},
		};
	}

	/**
	 * The service's locale roster, from the table it reads itself.
	 *
	 * Not a network call: the service has no voice or locale endpoint to ask, so
	 * `sc-voices.ts` transcribes the map behind `POST /` instead, letting callers
	 * discover its locales without hardcoding a `lang_id`.
	 */
	async getVoices(options?: GetVoicesOptions): Promise<Voice[]> {
		this.ensureInitialized();
		return schoolCityVoices(options);
	}

	getCapabilities(): ServerProviderCapabilities {
		return {
			standard: {
				supportsSSML: true,
				supportsPitch: false,
				supportsRate: true,
				supportsVolume: false,
				supportsMultipleVoices: true,
				maxTextLength: 3000,
			},
			extensions: {
				supportsSpeechMarks: true,
				supportedFormats: ["mp3"],
				supportsSampleRate: false,
				providerSpecific: {
					requestModel: "asset-urls",
					requiresSignedJwt: true,
				},
			},
		};
	}
}
