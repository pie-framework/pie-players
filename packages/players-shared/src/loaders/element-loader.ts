/**
 * ElementLoader primitive — the one place where "these tags are registered
 * with customElements" is decided.
 *
 * Owns the truthful promise contract end-to-end:
 *
 *     ensureRegistered(elements, options) resolves iff every requested tag
 *     is in `customElements` at the moment of resolution. On partial
 *     success it rejects with an `ElementLoaderError` carrying the set of
 *     unregistered tags and a per-tag `RegistrationFailureReason` map.
 *
 * The primitive delegates the actual fetch/register work to a backend
 * adapter (IIFE or ESM) and verifies the outcome via
 * `customElements.whenDefined`. An adapter cannot silently under-register
 * — the primitive will catch it and surface a timeout reason. A tag the
 * adapter reports a failed load for is not waited on.
 *
 * See packages/players-shared/tests/element-loader-contract.test.ts for
 * the executable specification of every failure mode this primitive is
 * required to catch.
 */

import { DEFAULT_IIFE_BUNDLE_RETRY_CONFIG } from "../loader-config.js";
import { pieRegistry } from "../pie/registry.js";
import { Status } from "../pie/types.js";
import { parsePackageName } from "../pie/utils.js";
import { parseVersionedTagName } from "../pie/versioned-tag.js";
import { describeBundleIntegrityFailure } from "./bundle-integrity.js";
import type { ElementMap } from "./ElementLoader.js";
import {
	AdapterFailure,
	type BackendContext,
	type ElementLoaderBackend,
	type ElementTag,
	type RegistrationFailureReason,
} from "./element-loader-types.js";
import {
	clearPackageMetadataRequests,
	createEsmBackend,
	describeMissingBrowserEsm,
	type EsmBackendConfig,
} from "./esm-adapter.js";
import {
	createIifeBackend,
	findIifeElementMapConflict,
	type IifeBackendConfig,
	iifeLoadBudgetMs,
} from "./iife-adapter.js";
import {
	assertElementPackagesAllowed,
	DEFAULT_ESM_ELEMENT_PACKAGE_POLICY,
	type ElementPackagePolicy,
} from "./element-package-policy.js";

export type {
	BackendContext,
	ElementLoaderBackend,
	ElementMap,
	ElementTag,
	MissingBrowserEsm,
	RegistrationFailureReason,
} from "./element-loader-types.js";
export { AdapterFailure } from "./element-loader-types.js";
export type { IifeBackendConfig } from "./iife-adapter.js";
export type { EsmBackendConfig } from "./esm-adapter.js";

/**
 * Aggregate error thrown by `ensureRegistered` when one or more requested
 * tags were not registered: their loads failed, or verification timed out.
 */
export class ElementLoaderError extends Error {
	override readonly name = "ElementLoaderError";
	readonly unregisteredTags: Set<ElementTag>;
	readonly reasons: Map<ElementTag, RegistrationFailureReason>;

	constructor(
		message: string,
		unregisteredTags: Set<ElementTag>,
		reasons: Map<ElementTag, RegistrationFailureReason>,
	) {
		super(message);
		this.unregisteredTags = unregisteredTags;
		this.reasons = reasons;
	}
}

/**
 * Recognizes an `ElementLoaderError` from any copy of this module: a player
 * that bundles its own copy throws errors another copy's `instanceof` rejects.
 */
function isElementLoaderError(error: unknown): error is ElementLoaderError {
	return (
		error instanceof ElementLoaderError ||
		(error instanceof Error &&
			error.name === "ElementLoaderError" &&
			(error as Partial<ElementLoaderError>).reasons instanceof Map)
	);
}

const describeRegistrationFailure = (
	reason: RegistrationFailureReason,
): string => {
	switch (reason.kind) {
		case "timeout":
			return `not defined within ${reason.timeoutMs} ms`;
		case "module-load-failed":
			return `${reason.specifier} failed to load: ${reason.cause}`;
		case "bundle-load-failed":
			return `${reason.url} failed to load: ${reason.cause}`;
		case "integrity-failed":
			return describeBundleIntegrityFailure(reason);
		case "define-failed":
		case "backend-rejected":
			return reason.cause;
		case "not-a-constructor":
			return `${reason.packageName ?? "its package"} exports no element constructor`;
		case "no-element-class":
			return `${reason.packageName} exports no element class`;
		case "package-not-in-bundle":
			return `${reason.packageName} is not in the bundle, which holds ${reason.availablePackages.join(", ") || "no packages"}`;
		case "no-browser-esm":
			return describeMissingBrowserEsm(reason);
		default: {
			// A reason from another copy of this module can carry a kind this
			// copy predates.
			const unknown = reason as { kind: string; cause?: unknown };
			return typeof unknown.cause === "string"
				? unknown.cause
				: `failed to register (${unknown.kind})`;
		}
	}
};

/**
 * An `ElementLoaderError`'s message: why the tags failed, each distinct
 * reason once, then the tags. A timeout names its tag, the only reason that
 * does not name its package.
 */
function registrationFailureMessage(
	unregistered: Set<ElementTag>,
	reasons: Map<ElementTag, RegistrationFailureReason>,
): string {
	const clauses = new Set<string>();
	for (const tag of unregistered) {
		const reason = reasons.get(tag);
		if (!reason) continue;
		clauses.add(
			reason.kind === "timeout"
				? `${tag} ${describeRegistrationFailure(reason)}`
				: describeRegistrationFailure(reason),
		);
	}
	return `Element registration failed: ${[...clauses].join("; ")} (missing tags: ${[...unregistered].join(", ")})`;
}

/**
 * Why each tag of an `ElementLoaderError` failed to register, one clause per
 * tag; `undefined` for any other error. Players report it as the `cause` of a
 * load error.
 */
export function describeRegistrationFailures(
	error: unknown,
): string | undefined {
	if (!isElementLoaderError(error)) return undefined;
	return [...error.reasons]
		.map(
			([tag, reason]) =>
				`${tag} (${reason.kind}): ${describeRegistrationFailure(reason)}`,
		)
		.join("; ");
}

/**
 * Thrown by `assertRegistered` when any requested tag is missing from
 * `customElements`. The message names, for each missing tag, the tags its
 * package (or, without one, its base tag) is registered under.
 */
export class ElementAssertionError extends Error {
	override readonly name = "ElementAssertionError";
	readonly expectedTags: readonly ElementTag[];
	readonly missingTags: readonly ElementTag[];
	/** The `window.PIE_REGISTRY` tags `customElements` holds. */
	readonly currentlyRegisteredTags: readonly ElementTag[];

	constructor(
		expected: ElementTag[],
		missing: ElementTag[],
		currentlyRegistered: ElementTag[],
		packages: ElementMap = {},
	) {
		super(
			buildAssertionMessage(expected, missing, currentlyRegistered, packages),
		);
		this.expectedTags = expected;
		this.missingTags = missing;
		this.currentlyRegisteredTags = currentlyRegistered;
	}
}

function buildAssertionMessage(
	expected: ElementTag[],
	missing: ElementTag[],
	registered: ElementTag[],
	packages: ElementMap,
): string {
	const details = missing.map((tag) => {
		const packageName = packageNameOf(packages[tag]);
		const baseName = parseVersionedTagName(tag).baseName;
		const related = packageName
			? registered.filter(
					(other) => registeredPackageName(other) === packageName,
				)
			: registered.filter(
					(other) => parseVersionedTagName(other).baseName === baseName,
				);
		if (!related.includes(baseName) && isRegistered(baseName)) {
			related.push(baseName);
		}
		const subject = packageName ?? baseName;
		return related.length > 0
			? `${subject} is registered as [${related.join(", ")}]`
			: `nothing is registered for ${subject}`;
	});
	return (
		`ElementLoader.assertRegistered: missing [${missing.join(", ")}] ` +
		`of [${expected.join(", ")}]; ${details.join("; ")}.`
	);
}

function packageNameOf(spec: string | undefined): string | undefined {
	if (!spec) return undefined;
	try {
		return parsePackageName(spec).name || undefined;
	} catch {
		return undefined;
	}
}

function registeredPackageName(tag: ElementTag): string | undefined {
	return packageNameOf(pieRegistry()[tag]?.package);
}

export type BackendOption =
	| IifeBackendConfig
	| EsmBackendConfig
	| ElementLoaderBackend;

export type EnsureRegisteredOptions = {
	backend: BackendOption;
	/**
	 * Host-controlled allow-list for executable `config.elements` packages.
	 * An ESM backend config defaults to `DEFAULT_ESM_ELEMENT_PACKAGE_POLICY`;
	 * IIFE and direct backends check nothing without one.
	 */
	elementPackagePolicy?: ElementPackagePolicy;
	doc?: Document;
	whenDefinedTimeoutMs?: number;
	/**
	 * Outer cumulative deadline for the backend's `load()` call.
	 *
	 * Closes the "promise never settles" seam for adapters whose underlying
	 * fetch can stall indefinitely (e.g. ESM `import()` against a frozen
	 * CDN). When the deadline elapses, the primitive synthesizes an
	 * `AdapterFailure` with `kind: "timeout"` reasons for every requested
	 * tag — surfacing as a normal `ElementLoaderError` to the caller.
	 *
	 * Defaults to `DEFAULT_IIFE_BUNDLE_RETRY_CONFIG.timeoutMs`. For an IIFE
	 * backend config it defaults to that config's retry window plus one
	 * attempt, so the adapter ends its own retries first and its reason,
	 * carrying the bundle host's answer, is the one reported.
	 */
	loadTimeoutMs?: number;
};

const DEFAULT_WHEN_DEFINED_TIMEOUT_MS = 5000;
const DEFAULT_LOAD_TIMEOUT_MS = DEFAULT_IIFE_BUNDLE_RETRY_CONFIG.timeoutMs;

function defaultLoadTimeoutMs(backend: BackendOption): number {
	return isIifeConfig(backend)
		? iifeLoadBudgetMs(backend.bundleRetry)
		: DEFAULT_LOAD_TIMEOUT_MS;
}

// Requests share a backend call by both the original map and the unresolved
// subset, so incremental registration does not change an in-flight identity.
const inFlightRequests = new Map<string, Promise<void>>();
const inFlightKeysByPromise = new Map<Promise<void>, Set<string>>();
// An ESM backend keeps page state that later loads build on (the import maps it
// injected, the shared dependency versions they fixed), so every load with the
// same config reuses one backend. IIFE backends are created per call.
const resolvedEsmBackends = new Map<string, ElementLoaderBackend>();
const resolvedBackendOverrides = new Map<string, ElementLoaderBackend>();

/**
 * Resolve iff every tag in `elements` is registered with `customElements`.
 * Reject with `ElementLoaderError` otherwise.
 *
 * The primitive is the sole authority on registration state:
 * - Empty element map resolves immediately (no backend call).
 * - Already-registered tags resolve immediately (no backend call). A request
 *   that loads other tags through an IIFE or ESM backend that loads controllers
 *   also loads its registered tags with no controller, so their controllers
 *   fill in.
 * - Concurrent identical requests share one backend call.
 * - After the adapter's `load` settles, a post-load verification pass
 *   (bounded `customElements.whenDefined`) checks every tag. Any missing
 *   tag becomes a rejection.
 * - Verification does not wait on a tag the adapter reports a failed load
 *   for, so when that covers every missing tag the rejection is immediate.
 */
export async function ensureRegistered(
	elements: ElementMap,
	options: EnsureRegisteredOptions,
): Promise<void> {
	if (!elements || Object.keys(elements).length === 0) return;
	// Enforce policy before the already-registered fast path: a matching tag in
	// the registry must not turn a disallowed authored package into valid input.
	assertElementPackagesAllowed(
		elements,
		options.elementPackagePolicy ??
			(isEsmConfig(options.backend)
				? DEFAULT_ESM_ELEMENT_PACKAGE_POLICY
				: undefined),
	);

	// Preserve the original request identity while tags register mid-flight.
	const originalDedupKey = buildDedupKey(options.backend, elements);
	const originalRequest = inFlightRequests.get(originalDedupKey);
	if (originalRequest) return originalRequest;

	if (Object.keys(elements).every(isRegistered)) return;
	const loadsControllers = backendLoadsControllers(options.backend);
	const unresolvedElements: ElementMap = {};
	for (const [tag, packageSpec] of Object.entries(elements)) {
		if (!isRegistered(tag) || (loadsControllers && awaitsController(tag))) {
			unresolvedElements[tag] = packageSpec;
		}
	}
	const tags = Object.keys(unresolvedElements);
	const timeoutMs =
		options.whenDefinedTimeoutMs ?? DEFAULT_WHEN_DEFINED_TIMEOUT_MS;
	const loadTimeoutMs =
		options.loadTimeoutMs ?? defaultLoadTimeoutMs(options.backend);

	const dedupKey = buildDedupKey(options.backend, unresolvedElements);
	const existing = inFlightRequests.get(dedupKey);
	if (existing) {
		aliasInFlightRequest(originalDedupKey, existing);
		return existing;
	}

	const backend = resolveBackend(options.backend);
	const doc = resolveDoc(options.doc);

	const loadElements = isIifeConfig(options.backend)
		? iifeLoadElements(elements, unresolvedElements)
		: unresolvedElements;

	const promise = runEnsureRegistered(
		loadElements,
		tags,
		backend,
		{ doc, whenDefinedTimeoutMs: timeoutMs },
		timeoutMs,
		loadTimeoutMs,
	);

	aliasInFlightRequest(originalDedupKey, promise);
	aliasInFlightRequest(dedupKey, promise);
	try {
		await promise;
	} finally {
		for (const key of inFlightKeysByPromise.get(promise) ?? []) {
			if (inFlightRequests.get(key) === promise) inFlightRequests.delete(key);
		}
		inFlightKeysByPromise.delete(promise);
	}
}

function aliasInFlightRequest(key: string, promise: Promise<void>): void {
	inFlightRequests.set(key, promise);
	const keys = inFlightKeysByPromise.get(promise) ?? new Set<string>();
	keys.add(key);
	inFlightKeysByPromise.set(promise, keys);
}

async function runEnsureRegistered(
	elements: ElementMap,
	tags: ElementTag[],
	backend: ElementLoaderBackend,
	context: BackendContext,
	timeoutMs: number,
	loadTimeoutMs: number,
): Promise<void> {
	let adapterError: Error | undefined;
	try {
		await raceWithLoadTimeout(
			backend.load(elements, context),
			tags,
			loadTimeoutMs,
		);
	} catch (err) {
		adapterError = err instanceof Error ? err : new Error(String(err));
	}

	// A tag whose load failed cannot register any more, so verification waits
	// only on the others. A timed-out load can still register, so its tag waits.
	const verification = await Promise.all(
		tags.map(async (tag) => {
			if (isRegistered(tag)) return { tag, ok: true as const };
			const adapterReason = extractAdapterReason(adapterError, tag);
			if (adapterReason && adapterReason.kind !== "timeout") {
				return { tag, ok: false as const };
			}
			try {
				await whenDefinedWithTimeout(tag, timeoutMs);
				return { tag, ok: true as const };
			} catch {
				return { tag, ok: false as const };
			}
		}),
	);

	const unregistered = new Set<ElementTag>();
	const reasons = new Map<ElementTag, RegistrationFailureReason>();
	for (const v of verification) {
		if (v.ok) continue;
		unregistered.add(v.tag);
		const adapterReason = extractAdapterReason(adapterError, v.tag);
		reasons.set(
			v.tag,
			adapterReason ?? { kind: "timeout", tag: v.tag, timeoutMs },
		);
	}

	if (unregistered.size > 0) {
		throw new ElementLoaderError(
			registrationFailureMessage(unregistered, reasons),
			unregistered,
			reasons,
		);
	}
}

/**
 * Race the backend's `load()` against a cumulative deadline.
 *
 * On timeout, synthesize an `AdapterFailure` whose `reasons` map carries
 * a `kind: "timeout"` entry per requested tag. The verification pass in
 * `runEnsureRegistered` will then produce a normal `ElementLoaderError`
 * with structured per-tag reasons — same surface shape as any other
 * adapter rejection.
 */
async function raceWithLoadTimeout(
	loadPromise: Promise<void>,
	tags: ElementTag[],
	loadTimeoutMs: number,
): Promise<void> {
	let timer: ReturnType<typeof setTimeout> | undefined;
	try {
		await Promise.race([
			loadPromise,
			new Promise<void>((_, reject) => {
				timer = setTimeout(() => {
					const reasons = new Map<ElementTag, RegistrationFailureReason>();
					for (const tag of tags) {
						reasons.set(tag, {
							kind: "timeout",
							tag,
							timeoutMs: loadTimeoutMs,
						});
					}
					reject(new AdapterFailure(reasons));
				}, loadTimeoutMs);
			}),
		]);
	} finally {
		if (timer) clearTimeout(timer);
	}
}

/**
 * Synchronously assert that every tag is already in `customElements`.
 * Throws `ElementAssertionError` with diagnostic detail otherwise.
 *
 * Used by hosts that opt into the "preloaded" strategy — they pre-register
 * elements out-of-band and want a loud failure if anything is missing. An
 * element map, tag to package spec, lets the error name what each missing
 * tag's package is registered as.
 */
export function assertRegistered(tags: ElementTag[] | ElementMap): void {
	const packages: ElementMap = Array.isArray(tags) ? {} : (tags ?? {});
	const expected = Array.isArray(tags) ? tags : Object.keys(packages);
	if (expected.length === 0) return;
	const missing = expected.filter((tag) => !isRegistered(tag));
	if (missing.length === 0) return;
	throw new ElementAssertionError(
		expected,
		missing,
		snapshotRegisteredTags(),
		packages,
	);
}

// ─── Internals ───────────────────────────────────────────────────────────────

function resolveBackend(backend: BackendOption): ElementLoaderBackend {
	if (isDirectBackend(backend)) return backend;
	if ("kind" in backend) {
		const backendKey = backendKeyOf(backend);
		const override = resolvedBackendOverrides.get(backendKey);
		if (override) return override;
		if (backend.kind === "iife") return createIifeBackend(backend);
		if (backend.kind === "esm") {
			const existing = resolvedEsmBackends.get(backendKey);
			if (existing) return existing;
			const created = createEsmBackend(backend);
			resolvedEsmBackends.set(backendKey, created);
			return created;
		}
	}
	throw new Error("ElementLoader: invalid backend option");
}

function isDirectBackend(
	backend: BackendOption,
): backend is ElementLoaderBackend {
	return (
		typeof (backend as { load?: unknown }).load === "function" &&
		!("kind" in backend)
	);
}

function resolveDoc(doc: Document | undefined): Document {
	if (doc) return doc;
	if (typeof document !== "undefined") return document;
	throw new Error(
		"ElementLoader: no Document available; pass options.doc explicitly",
	);
}

function buildDedupKey(backend: BackendOption, elements: ElementMap): string {
	const backendKey = backendKeyOf(backend);
	const entries = Object.entries(elements).sort(([a], [b]) =>
		a.localeCompare(b),
	);
	return `${backendKey}|${JSON.stringify(entries)}`;
}

const backendIds = new WeakMap<ElementLoaderBackend, string>();
let nextBackendId = 0;
const functionIds = new WeakMap<Function, string>();
let nextFunctionId = 0;
const opaqueObjectIds = new WeakMap<object, string>();
let nextOpaqueObjectId = 0;

function backendKeyOf(backend: BackendOption): string {
	if (isDirectBackend(backend)) {
		let id = backendIds.get(backend);
		if (!id) {
			id = `b${++nextBackendId}`;
			backendIds.set(backend, id);
		}
		return `backend#${id}`;
	}
	if ("kind" in backend) {
		if (backend.kind === "iife") {
			return `iife#${fingerprintValue({
				kind: "iife",
				bundleHost: backend.bundleHost,
				bundleType: backend.bundleType ?? "",
				needsControllers: backend.needsControllers ?? true,
				bundleInfo: backend.bundleInfo ?? null,
				integrity: backend.integrity ?? null,
				requireIntegrity: backend.requireIntegrity ?? false,
				debugEnabled: backend.debugEnabled ?? null,
				bundleRetry: backend.bundleRetry ?? null,
				onBundleRetryStatus: backend.onBundleRetryStatus ?? null,
				trackPageActions: backend.trackPageActions ?? false,
				instrumentationProvider: backend.instrumentationProvider ?? null,
			})}`;
		}
		if (backend.kind === "esm") {
			return `esm#${fingerprintValue({
				kind: "esm",
				cdnBaseUrl: backend.cdnBaseUrl,
				cdnProvider: backend.cdnProvider ?? null,
				moduleResolution: backend.moduleResolution ?? "url",
				view: backend.view ?? "delivery",
				viewConfig: backend.viewConfig ?? null,
				loadControllers: backend.loadControllers ?? true,
				integrity: backend.integrity ?? null,
				requireIntegrity: backend.requireIntegrity ?? false,
				debugEnabled: backend.debugEnabled ?? null,
				trackPageActions: backend.trackPageActions ?? false,
				instrumentationProvider: backend.instrumentationProvider ?? null,
			})}`;
		}
	}
	return "unknown";
}

/**
 * Plain data compares by value, functions and other objects by identity, so
 * two configs get one key only when they behave the same.
 */
function fingerprintValue(value: unknown): string {
	return JSON.stringify(normalizeForFingerprint(value, new Map()));
}

function normalizeForFingerprint(
	value: unknown,
	seen: Map<object, string>,
): unknown {
	if (value === null || value === undefined) return value;
	const valueType = typeof value;
	if (
		valueType === "string" ||
		valueType === "number" ||
		valueType === "boolean"
	) {
		return value;
	}
	if (valueType === "function") {
		return { __functionRef: getFunctionRefId(value as Function) };
	}
	if (valueType !== "object") {
		return String(value);
	}

	const objectValue = value as object;
	const existing = seen.get(objectValue);
	if (existing) return { __cycleRef: existing };
	const cycleRefId = `cycle#${seen.size + 1}`;
	seen.set(objectValue, cycleRefId);

	if (Array.isArray(value)) {
		return value.map((entry) => normalizeForFingerprint(entry, seen));
	}

	if (!isPlainObject(value)) {
		return { __objectRef: getOpaqueObjectRefId(objectValue) };
	}

	const normalized: Record<string, unknown> = {};
	for (const key of Object.keys(value).sort()) {
		normalized[key] = normalizeForFingerprint(
			(value as Record<string, unknown>)[key],
			seen,
		);
	}
	return normalized;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
	if (!value || typeof value !== "object") return false;
	const prototype = Object.getPrototypeOf(value);
	return prototype === Object.prototype || prototype === null;
}

function getFunctionRefId(fn: Function): string {
	let id = functionIds.get(fn);
	if (!id) {
		id = `fn#${++nextFunctionId}`;
		functionIds.set(fn, id);
	}
	return id;
}

function getOpaqueObjectRefId(value: object): string {
	let id = opaqueObjectIds.get(value);
	if (!id) {
		id = `obj#${++nextOpaqueObjectId}`;
		opaqueObjectIds.set(value, id);
	}
	return id;
}

function isIifeConfig(backend: BackendOption): backend is IifeBackendConfig {
	return !isDirectBackend(backend) && "kind" in backend && backend.kind === "iife";
}

function isEsmConfig(backend: BackendOption): backend is EsmBackendConfig {
	return !isDirectBackend(backend) && "kind" in backend && backend.kind === "esm";
}

/**
 * An IIFE bundle URL names its packages, so the full map keeps it the URL a
 * host already fetched. Two specs of one package cannot share a bundle, so a
 * conflict narrows the map: first to the unresolved tags, then to the undefined.
 */
function iifeLoadElements(
	elements: ElementMap,
	unresolvedElements: ElementMap,
): ElementMap {
	if (!findIifeElementMapConflict(elements)) return elements;
	if (!findIifeElementMapConflict(unresolvedElements)) return unresolvedElements;
	return Object.fromEntries(
		Object.entries(unresolvedElements).filter(([tag]) => !isRegistered(tag)),
	);
}

function backendLoadsControllers(backend: BackendOption): boolean {
	if (isDirectBackend(backend) || !("kind" in backend)) return false;
	if (backend.kind === "iife") return backend.needsControllers ?? true;
	if (backend.kind === "esm") return backend.loadControllers ?? true;
	return false;
}

function awaitsController(tag: ElementTag): boolean {
	return typeof window !== "undefined" && !pieRegistry()[tag]?.controller;
}

function isRegistered(tag: ElementTag): boolean {
	if (typeof customElements === "undefined") return false;
	return customElements.get(tag) !== undefined;
}

async function whenDefinedWithTimeout(
	tag: ElementTag,
	timeoutMs: number,
): Promise<void> {
	if (typeof customElements === "undefined") {
		throw new Error(`no customElements to await ${tag}`);
	}
	let timer: ReturnType<typeof setTimeout> | undefined;
	try {
		return await Promise.race([
			customElements.whenDefined(tag).then(() => undefined),
			new Promise<void>((_, reject) => {
				timer = setTimeout(
					() => reject(new Error(`Timeout waiting for ${tag}`)),
					timeoutMs,
				);
			}),
		]);
	} finally {
		if (timer) clearTimeout(timer);
	}
}

/**
 * `customElements` cannot be enumerated, so the registered tags are the
 * `window.PIE_REGISTRY` entries it holds.
 */
function snapshotRegisteredTags(): ElementTag[] {
	if (typeof window === "undefined") return [];
	return Object.values(pieRegistry())
		.filter((entry) => entry?.status === Status.loaded)
		.map((entry) => entry.tagName)
		.filter((tag) => typeof tag === "string" && isRegistered(tag))
		.sort();
}

function extractAdapterReason(
	err: Error | undefined,
	tag: ElementTag,
): RegistrationFailureReason | undefined {
	if (!err) return undefined;
	if (err instanceof AdapterFailure) return err.reasons.get(tag);
	return { kind: "backend-rejected", tag, cause: err.message };
}

// ─── Test-only helpers ───────────────────────────────────────────────────────

/**
 * Internal helpers for test harnesses. Not part of the public runtime API;
 * production code should never reach for these.
 *
 * @internal
 */
export const __testing = {
	resetDedupState(): void {
		inFlightRequests.clear();
		inFlightKeysByPromise.clear();
		resolvedEsmBackends.clear();
		resolvedBackendOverrides.clear();
		clearPackageMetadataRequests();
	},
	inFlightCount(): number {
		return inFlightRequests.size;
	},
	defaultLoadTimeoutMs,
	dedupKeyFor(elements: ElementMap, backend: BackendOption): string {
		return buildDedupKey(backend, elements);
	},
	replaceResolvedBackendForTesting(
		backend: BackendOption,
		resolvedBackend: ElementLoaderBackend,
	): void {
		resolvedBackendOverrides.set(backendKeyOf(backend), resolvedBackend);
	},
	restoreResolvedBackendsForTesting(): void {
		resolvedEsmBackends.clear();
		resolvedBackendOverrides.clear();
	},
};
