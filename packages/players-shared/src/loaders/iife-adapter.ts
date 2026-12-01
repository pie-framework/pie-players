/**
 * IIFE backend adapter for the ElementLoader primitive.
 *
 * Loads PIE elements from IIFE bundles served by the bundle host,
 * then registers them with `customElements`. On any per-tag failure
 * (missing package, non-constructor element class, define failure),
 * throws `AdapterFailure` with a structured `reasons` map that the
 * primitive unpacks into `ElementLoaderError.reasons`.
 *
 * This adapter deliberately does *not* gate its own promise on
 * `customElements.whenDefined` — the primitive performs that verification
 * uniformly for every backend, so the adapter's job is narrowly:
 *
 *   1. Fetch the bundle.
 *   2. Extract per-tag element classes from `window.pie.default`.
 *   3. Validate each class is a custom-element constructor.
 *   4. Call `customElements.define` via `defineCustomElementSafely`.
 *   5. Collect structured per-tag reasons for anything that failed.
 *   6. Resolve (everything OK) or throw `AdapterFailure` (anything failed).
 */

import type { InstrumentationProvider } from "../instrumentation/types.js";
import { isInstrumentationProvider } from "../instrumentation/provider-guards.js";
import {
	DEFAULT_IIFE_BUNDLE_RETRY_CONFIG,
	type IifeBundleRetryConfig,
} from "../loader-config.js";
import { defineCustomElementSafely } from "../pie/custom-element-define.js";
import { writeRegistryEntry } from "../pie/registry.js";
import { validateCustomElementTag } from "../pie/tag-names.js";
import {
	BundleType,
	isCustomElementConstructor,
	Status,
} from "../pie/types.js";
import {
	encodeElementPackageSpecs,
	getPackageWithoutVersion,
	parsePackageName,
} from "../pie/utils.js";
import {
	BundleIntegrityError,
	type BundleIntegrityFailure,
	diagnoseIntegrity,
	indexIntegrity,
	integrityEventTarget,
	integrityRefusal,
	type IntegrityMap,
	lookupIntegrity,
	reportBundleIntegrityFailure,
	reportBundleIntegrityUnchecked,
} from "./bundle-integrity.js";
import type { ElementMap } from "./ElementLoader.js";
import {
	AdapterFailure,
	type BackendContext,
	type ElementLoaderBackend,
	type ElementTag,
	type RegistrationFailureReason,
} from "./element-loader-types.js";

/**
 * Bundle-build retry status emitted while a bundle is being built or after
 * it completes. Hosts that display a "bundle is building…" UI subscribe via
 * `onBundleRetryStatus` and read each transition. `failed` ends the retries
 * early: the bundle host answered with a client error or a failed compile,
 * which retrying cannot change, and `reason` carries its message.
 */
export type IifeBundleRetryStatus = {
	state: "retrying" | "completed" | "timeout" | "failed" | "cancelled";
	url: string;
	attempt: number;
	elapsedMs: number;
	timeoutMs: number;
	retryDelayMs?: number;
	reason?: string;
};

export type IifeBackendConfig = {
	kind: "iife";
	/** Base URL of the bundle host. */
	bundleHost: string;
	/** Bundle variant to request (player / client-player / editor). */
	bundleType?: BundleType;
	/** Whether the registered entries should carry their controller exports. */
	needsControllers?: boolean;
	/** Explicit bundle override (hash + optional URL) supplied by the host. */
	bundleInfo?: { hash?: string; url?: string };
	/**
	 * SRI metadata by bundle URL. The adapter looks its bundle URL up as built,
	 * then without the `elements` query it appends. A matching entry goes on
	 * the bundle's `<script>` with `crossorigin="anonymous"`, so the bundle
	 * host must answer with `Access-Control-Allow-Origin`. Once it holds an
	 * entry, a bundle it has no hash for loads and reports
	 * `pie-bundle-integrity-unchecked`.
	 */
	integrity?: IntegrityMap;
	/**
	 * Refuse, before requesting it, a bundle `integrity` has no hash for.
	 * Defaults to false.
	 */
	requireIntegrity?: boolean;
	/** Debug flag hook. */
	debugEnabled?: () => boolean;
	/**
	 * Retry policy for transient bundle load failures.
	 *
	 * When the bundle host is building a bundle on demand, the first
	 * few `<script src>` requests can fail. This policy polls until the
	 * bundle is available or `timeoutMs` elapses. Default matches
	 * `DEFAULT_IIFE_BUNDLE_RETRY_CONFIG`.
	 */
	bundleRetry?: IifeBundleRetryConfig;
	/**
	 * Callback invoked with retry status transitions. Lets hosts render
	 * "bundle still building, retrying in Ns" messaging without touching
	 * internal adapter state.
	 */
	onBundleRetryStatus?: (status: IifeBundleRetryStatus) => void;
	/**
	 * If true and `instrumentationProvider` is set and ready, retry
	 * lifecycle events (`pie-iife-bundle-retry*`) are emitted.
	 */
	trackPageActions?: boolean;
	/**
	 * Instrumentation provider used to emit retry lifecycle telemetry.
	 */
	instrumentationProvider?: InstrumentationProvider;
};

/**
 * Bundle-script loader seam. Default implementation injects a `<script>` tag
 * into the document head. Tests replace it with a scripted stub via
 * `IifeBackendTestSeams.replaceLoadBundleScript`.
 *
 * @internal
 */
export type IifeBundleScriptLoader = (
	url: string,
	doc: Document,
	integrity?: string,
) => Promise<void>;

/**
 * Test-only seam exposed via `IifeBackend.__seams`. Lets contract tests
 * inject scripted bundle-load behaviour without going through the network
 * or the document. Not part of the runtime API; production code must not
 * touch this field.
 *
 * @internal
 */
export type IifeBackendTestSeams = {
	replaceLoadBundleScript(fn: IifeBundleScriptLoader): void;
	restore(): void;
};

export type IifeBackend = ElementLoaderBackend & {
	/** @internal Test-only seam — see {@link IifeBackendTestSeams}. */
	readonly __seams: IifeBackendTestSeams;
};

/**
 * The legacy IIFE bundle global is keyed by unversioned package name. Two
 * distinct specs for one package therefore cannot coexist in a single bundle:
 * one constructor would silently be reused for both requested versioned tags.
 */
export function findIifeElementMapConflict(elements: ElementMap): string | undefined {
	const specsByPackageName = new Map<string, Set<string>>();

	for (const packageSpecValue of Object.values(elements)) {
		const packageSpec = String(packageSpecValue);
		const packageName = parsePackageName(packageSpec).name;
		const specs = specsByPackageName.get(packageName) ?? new Set<string>();
		specs.add(packageSpec);
		specsByPackageName.set(packageName, specs);
	}

	const conflictingPackages = [...specsByPackageName.entries()]
		.filter(([, specs]) => specs.size > 1)
		.map(([packageName]) => packageName)
		.sort();

	return conflictingPackages.length > 0
		? `IIFE bundles cannot load multiple package specs for: ${conflictingPackages.join(", ")}`
		: undefined;
}

export function createIifeBackend(config: IifeBackendConfig): IifeBackend {
	const bundleType = config.bundleType ?? BundleType.clientPlayer;
	const needsControllers = config.needsControllers ?? true;

	let loadBundleScript: IifeBundleScriptLoader = defaultLoadBundleScript;
	const inFlightBundleLoads = new Map<string, Promise<void>>();
	const integrityIndex = indexIntegrity(config.integrity);

	const __seams: IifeBackendTestSeams = {
		replaceLoadBundleScript(fn) {
			loadBundleScript = fn;
			inFlightBundleLoads.clear();
		},
		restore() {
			loadBundleScript = defaultLoadBundleScript;
			inFlightBundleLoads.clear();
		},
	};

	async function ensureBundleLoaded(
		url: string,
		doc: Document,
		integrity: string | undefined,
	): Promise<void> {
		const existing = inFlightBundleLoads.get(url);
		if (existing) return existing;
		const promise = loadBundleScriptWithRetry(url, doc, integrity).finally(() => {
			inFlightBundleLoads.delete(url);
		});
		inFlightBundleLoads.set(url, promise);
		return promise;
	}

	/**
	 * Wrap the single-shot script loader with poll-until-ready retry.
	 *
	 * The bundle host may return a transient failure while it
	 * builds a bundle on demand. Retry with fixed-interval polling until
	 * the bundle is ready or the cumulative deadline elapses. Emits
	 * retry lifecycle events to the host via `onBundleRetryStatus` and to
	 * the instrumentation provider (if configured and ready).
	 *
	 * A failed load with a hash is digested once more: bytes that do not
	 * match end the retries, since an immutable bundle will not change.
	 */
	async function loadBundleScriptWithRetry(
		url: string,
		doc: Document,
		integrity: string | undefined,
	): Promise<void> {
		const { retryDelayMs, timeoutMs } = resolveBundleRetryConfig(
			config.bundleRetry,
		);
		const startedAt = Date.now();
		let attempt = 0;
		while (true) {
			attempt += 1;
			try {
				await loadBundleScript(url, doc, integrity);
				const elapsedMs = Date.now() - startedAt;
				if (attempt > 1) {
					config.onBundleRetryStatus?.({
						state: "completed",
						url,
						attempt,
						elapsedMs,
						timeoutMs,
					});
					trackRetryEvent("pie-iife-bundle-retry-success", {
						url,
						attempt,
						elapsedMs,
						timeoutMs,
					});
				}
				return;
			} catch (error) {
				if (integrity) {
					const diagnosis = await diagnoseIntegrity(
						url,
						integrity,
						doc.defaultView as Window | null,
					);
					if (diagnosis.verdict === "mismatch") {
						const failure: BundleIntegrityFailure = {
							url,
							cause: "mismatch",
							expected: integrity,
							actual: diagnosis.actual,
						};
						reportIntegrityFailure(failure, doc);
						throw new BundleIntegrityError(failure);
					}
				}
				const answer = await probeBundleResponse(
					url,
					doc.defaultView as Window | null,
				);
				const elapsedMs = Date.now() - startedAt;
				const remainingMs = timeoutMs - elapsedMs;
				const reason = answer?.reason ?? errorMessage(error);
				if (answer?.definitive) {
					config.onBundleRetryStatus?.({
						state: "failed",
						url,
						attempt,
						elapsedMs,
						timeoutMs,
						reason,
					});
					trackRetryError(new Error(reason), {
						url,
						attempt,
						elapsedMs,
						timeoutMs,
						lastError: reason,
					});
					throw new Error(reason);
				}
				if (remainingMs <= 0) {
					const timeoutError = new Error(
						`IIFE bundle load timed out after ${timeoutMs}ms (last: ${reason}): ${url}`,
					);
					config.onBundleRetryStatus?.({
						state: "timeout",
						url,
						attempt,
						elapsedMs,
						timeoutMs,
						reason,
					});
					trackRetryEvent("pie-iife-bundle-retry-timeout", {
						url,
						attempt,
						elapsedMs,
						timeoutMs,
						lastError: reason,
					});
					trackRetryError(timeoutError, {
						url,
						attempt,
						elapsedMs,
						timeoutMs,
						lastError: reason,
					});
					throw timeoutError;
				}
				const nextDelay = Math.min(retryDelayMs, remainingMs);
				config.onBundleRetryStatus?.({
					state: "retrying",
					url,
					attempt,
					elapsedMs,
					timeoutMs,
					retryDelayMs: nextDelay,
					reason,
				});
				trackRetryEvent("pie-iife-bundle-retry", {
					url,
					attempt,
					elapsedMs,
					retryDelayMs: nextDelay,
					timeoutMs,
					lastError: reason,
				});
				await waitMs(nextDelay);
			}
		}
	}

	function getInstrumentationProvider(): InstrumentationProvider | undefined {
		if (!config.trackPageActions) return undefined;
		const provider = config.instrumentationProvider;
		if (!isInstrumentationProvider(provider)) return undefined;
		if (!provider.isReady()) return undefined;
		return provider;
	}

	function reportIntegrityFailure(
		failure: BundleIntegrityFailure,
		doc: Document,
	): void {
		reportBundleIntegrityFailure(failure, {
			target: integrityEventTarget(doc),
			provider: getInstrumentationProvider(),
			component: "iife-adapter",
		});
	}

	function trackRetryEvent(
		eventName: string,
		attributes: Record<string, unknown>,
	): void {
		const provider = getInstrumentationProvider();
		if (!provider) return;
		try {
			provider.trackEvent(eventName, attributes);
		} catch {
			// Swallow: instrumentation must never break loading.
		}
	}

	function trackRetryError(
		error: Error,
		attributes: Record<string, unknown>,
	): void {
		const provider = getInstrumentationProvider();
		if (!provider) return;
		try {
			provider.trackError(error, {
				...attributes,
				component: "iife-adapter",
				errorType: "IifeBundleRetryError",
			});
		} catch {
			// Swallow: instrumentation must never break loading.
		}
	}

	async function load(
		elements: ElementMap,
		context: BackendContext,
	): Promise<void> {
		if (!elements || Object.keys(elements).length === 0) return;

		const conflict = findIifeElementMapConflict(elements);
		if (conflict) {
			throw failureForEveryTag(elements, (tag) => ({
				kind: "backend-rejected",
				tag,
				cause: conflict,
			}));
		}

		const { url: bundleUrl, baseUrl } = buildBundleUrl(
			elements,
			bundleType,
			config,
		);
		const lookup = lookupIntegrity(integrityIndex, [bundleUrl, baseUrl]);
		const refusal = integrityRefusal(
			lookup,
			bundleUrl,
			config.requireIntegrity ?? false,
		);
		if (refusal) {
			reportIntegrityFailure(refusal, context.doc);
			throw failureForEveryTag(elements, (tag) => ({
				kind: "integrity-failed",
				tag,
				...refusal,
			}));
		}
		if (lookup.status === "missing" && integrityIndex.size > 0) {
			reportBundleIntegrityUnchecked(bundleUrl, {
				target: integrityEventTarget(context.doc),
				provider: getInstrumentationProvider(),
				component: "iife-adapter",
			});
		}
		try {
			await ensureBundleLoaded(
				bundleUrl,
				context.doc,
				lookup.status === "found" ? lookup.integrity : undefined,
			);
		} catch (err) {
			if (err instanceof BundleIntegrityError) {
				throw failureForEveryTag(elements, (tag) => ({
					kind: "integrity-failed",
					tag,
					...err.failure,
				}));
			}
			const cause = errorMessage(err);
			throw failureForEveryTag(elements, (tag) => ({
				kind: "bundle-load-failed",
				tag,
				url: bundleUrl,
				cause,
			}));
		}

		const pieModule = readPieModule();
		if (!pieModule) {
			throw failureForEveryTag(elements, (tag) => ({
				kind: "bundle-load-failed",
				tag,
				url: bundleUrl,
				cause: "window.pie.default missing after bundle load",
			}));
		}

		const reasons = new Map<ElementTag, RegistrationFailureReason>();
		const isEditorBundle = bundleType === BundleType.editor;

		for (const [tag, packageVersion] of Object.entries(elements)) {
			const packageName = getPackageWithoutVersion(packageVersion);
			const elementData = pieModule[packageName];
			if (!elementData) {
				reasons.set(tag, {
					kind: "package-not-in-bundle",
					tag,
					packageName,
					availablePackages: Object.keys(pieModule),
				});
				continue;
			}

			const ElementClass = isEditorBundle
				? (elementData.Configure ?? createEmptyConfigure())
				: elementData.Element;

			if (!ElementClass) {
				reasons.set(tag, {
					kind: "no-element-class",
					tag,
					packageName,
				});
				continue;
			}

			if (!isCustomElementConstructor(ElementClass)) {
				reasons.set(tag, {
					kind: "not-a-constructor",
					tag,
					packageName,
				});
				continue;
			}

			let actualTag: string;
			try {
				actualTag = validateCustomElementTag(
					tag,
					`element tag for ${packageName}`,
				);
			} catch (err) {
				reasons.set(tag, {
					kind: "define-failed",
					tag,
					cause: errorMessage(err),
				});
				continue;
			}

			try {
				// `customElements` rejects a constructor already defined under
				// another tag, so each versioned tag gets its own subclass.
				defineCustomElementSafely(
					actualTag,
					class extends ElementClass {},
					`element tag for ${packageName}`,
				);
			} catch (err) {
				reasons.set(tag, {
					kind: "define-failed",
					tag,
					cause: errorMessage(err),
				});
				continue;
			}

			writeRegistryEntry({
				package: packageVersion,
				status: Status.loaded,
				tagName: actualTag,
				element: ElementClass,
				controller: needsControllers ? (elementData.controller ?? null) : null,
				config: elementData.config ?? null,
				bundleType,
			});
		}

		if (reasons.size > 0) {
			throw new AdapterFailure(reasons);
		}
	}

	return {
		load,
		get __seams() {
			return __seams;
		},
	};
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** A failure of the whole request, reported once per tag. */
function failureForEveryTag(
	elements: ElementMap,
	reasonFor: (tag: ElementTag) => RegistrationFailureReason,
): AdapterFailure {
	const reasons = new Map<ElementTag, RegistrationFailureReason>();
	for (const tag of Object.keys(elements)) {
		reasons.set(tag, reasonFor(tag));
	}
	return new AdapterFailure(reasons);
}

function errorMessage(err: unknown): string {
	return err instanceof Error ? err.message : String(err);
}

function defaultLoadBundleScript(
	url: string,
	doc: Document,
	integrity?: string,
): Promise<void> {
	return new Promise((resolve, reject) => {
		const script = doc.createElement("script");
		if (integrity) {
			// SRI on a cross-origin script needs a CORS request.
			script.integrity = integrity;
			script.crossOrigin = "anonymous";
		}
		script.src = url;
		script.defer = true;
		script.setAttribute("data-pie-bundle", "true");
		script.onload = () => resolve();
		script.onerror = () =>
			reject(new Error(`Failed to load IIFE bundle from: ${url}`));
		doc.head.appendChild(script);
	});
}

/** Client errors a later request can still turn around. */
const TRANSIENT_CLIENT_STATUSES = new Set([408, 425, 429]);

const MAX_BUNDLE_MESSAGE_LENGTH = 300;

/**
 * What the bundle host answered for a bundle `<script>` that failed to load.
 * A `<script>` error carries no status, and the browser blocks a JSON error
 * body as script, so the adapter requests the URL again with `fetch`.
 *
 * The answer is definitive, ending the retries, for a client error or a body
 * reporting a failed compile; a server error otherwise may be the host still
 * building or briefly down, so it is retried as before, now under the host's
 * message. `undefined` when the answer is unreadable (no `fetch`, a network
 * failure, a host without CORS headers), which leaves the retry as it was.
 */
async function probeBundleResponse(
	url: string,
	scope: Pick<Window, "fetch"> | null | undefined,
): Promise<{ definitive: boolean; reason: string } | undefined> {
	if (typeof scope?.fetch !== "function") return undefined;
	let response: Response;
	let body: string;
	try {
		// A stored error answer would hide a build that has since finished.
		response = await scope.fetch(url, {
			mode: "cors",
			credentials: "omit",
			cache: "no-store",
		});
		if (response.ok) return undefined;
		body = await response.text();
	} catch {
		return undefined;
	}
	const { message, compileFailed } = readBundleHostError(body);
	const { status } = response;
	const clientError =
		status >= 400 && status < 500 && !TRANSIENT_CLIENT_STATUSES.has(status);
	return {
		definitive: clientError || compileFailed,
		reason: message ? `HTTP ${status}: ${message}` : `HTTP ${status}`,
	};
}

/**
 * The message in a bundle host's JSON error body, its `message` or for a
 * failed compile the first of its `errors`, and whether it reports one.
 */
function readBundleHostError(body: string): {
	message?: string;
	compileFailed: boolean;
} {
	let parsed: unknown;
	try {
		parsed = JSON.parse(body);
	} catch {
		return { compileFailed: false };
	}
	if (!parsed || typeof parsed !== "object") return { compileFailed: false };
	const { message, errors, compilationSuccessful } = parsed as {
		message?: unknown;
		errors?: unknown;
		compilationSuccessful?: unknown;
	};
	const compileFailed = compilationSuccessful === false;
	if (typeof message === "string" && message.trim()) {
		return { message: truncate(message.trim()), compileFailed };
	}
	const errorMessages = Array.isArray(errors)
		? errors
				.map((entry) =>
					typeof entry === "string"
						? entry
						: (entry as { message?: unknown } | null)?.message,
				)
				.filter((entry): entry is string => typeof entry === "string")
		: [];
	const prefix = compileFailed ? "bundle compilation failed" : "";
	if (errorMessages.length === 0) {
		return { message: prefix || undefined, compileFailed };
	}
	const more =
		errorMessages.length > 1 ? ` (and ${errorMessages.length - 1} more)` : "";
	const first = `${truncate(errorMessages[0].trim())}${more}`;
	return { message: prefix ? `${prefix}: ${first}` : first, compileFailed };
}

function truncate(text: string): string {
	return text.length > MAX_BUNDLE_MESSAGE_LENGTH
		? `${text.slice(0, MAX_BUNDLE_MESSAGE_LENGTH)}…`
		: text;
}

function readPieModule(): Record<string, any> | undefined {
	const maybeWindow = (
		globalThis as { window?: { pie?: { default?: unknown } } }
	).window;
	const pieDefault = maybeWindow?.pie?.default;
	if (!pieDefault || typeof pieDefault !== "object") return undefined;
	return pieDefault as Record<string, any>;
}

/**
 * The bundle URL the adapter loads, and the URL it builds that on before
 * appending the `elements` query, which the bundle host ignores for the bytes
 * it serves and which integrity entries may leave out.
 */
function buildBundleUrl(
	elements: ElementMap,
	bundleType: BundleType,
	config: IifeBackendConfig,
): { url: string; baseUrl: string } {
	const elementTags = Object.keys(elements).sort().join(",");

	if (config.bundleInfo?.url) {
		const separator = config.bundleInfo.url.includes("?") ? "&" : "?";
		return {
			url: elementTags
				? `${config.bundleInfo.url}${separator}elements=${encodeURIComponent(elementTags)}`
				: config.bundleInfo.url,
			baseUrl: config.bundleInfo.url,
		};
	}

	// The two encoders here are deliberately different: the path takes
	// per-spec encoding because a scoped spec's `/` and `@` must stay literal
	// for the route to match, while the `elements=` value is an ordinary query
	// parameter. See `encodeElementPackageSpec`.
	const packageVersions = encodeElementPackageSpecs(Object.values(elements));
	const host = normalizeBundleHost(config.bundleHost);
	const base = `${host}${packageVersions}/${bundleType}`;
	return {
		url: elementTags ? `${base}?elements=${encodeURIComponent(elementTags)}` : base,
		baseUrl: base,
	};
}

function normalizeBundleHost(host: string): string {
	return `${host.trim().replace(/\/+$/, "")}/`;
}

function resolveBundleRetryConfig(
	configured: IifeBundleRetryConfig | undefined,
): Required<IifeBundleRetryConfig> {
	const retryDelayMs =
		typeof configured?.retryDelayMs === "number" && configured.retryDelayMs > 0
			? configured.retryDelayMs
			: DEFAULT_IIFE_BUNDLE_RETRY_CONFIG.retryDelayMs;
	const timeoutMs =
		typeof configured?.timeoutMs === "number" && configured.timeoutMs > 0
			? configured.timeoutMs
			: DEFAULT_IIFE_BUNDLE_RETRY_CONFIG.timeoutMs;
	return { retryDelayMs, timeoutMs };
}

function waitMs(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

function createEmptyConfigure(): CustomElementConstructor {
	// Minimal configure fallback used for editor bundles that omit a Configure
	// export. Intentionally silent; the host will see a blank configuration UI
	// rather than a hard failure.
	return class EmptyConfigureElement extends HTMLElement {
		private _model: unknown;
		private _configuration: unknown;
		get model() {
			return this._model;
		}
		set model(v: unknown) {
			this._model = v;
		}
		get configuration() {
			return this._configuration;
		}
		set configuration(v: unknown) {
			this._configuration = v;
		}
	};
}
