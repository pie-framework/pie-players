/**
 * PIE Element Loaders
 *
 * Deep `ElementLoader` primitive — the public entry point for registering
 * PIE custom elements at runtime. Exposes `ensureRegistered` (async) and
 * `assertRegistered` (sync) with a truthful promise contract: the returned
 * promise resolves iff every requested tag is actually in `customElements`.
 *
 * Backends (IIFE, ESM) are internal adapter modules; they implement the
 * `ElementLoaderBackend` interface and are wired via `{ backend: ... }`
 * options.
 *
 * @example
 * ```typescript
 * import {
 *   ensureRegistered,
 *   BundleType,
 * } from "@pie-players/pie-players-shared/loaders";
 *
 * await ensureRegistered(
 *   { "pie-multiple-choice": "@pie-element/multiple-choice@11.0.1" },
 *   {
 *     backend: {
 *       kind: "iife",
 *       bundleHost: "https://proxy.pie-api.com/bundles/",
 *       bundleType: BundleType.clientPlayer,
 *       needsControllers: true,
 *     },
 *   },
 * );
 * ```
 */

export type { ElementMap } from "./ElementLoader.js";
export { aggregateElements } from "./ElementLoader.js";
export type { ElementPackagePolicy } from "./element-package-policy.js";
export {
	assertElementPackagesAllowed,
	DEFAULT_ESM_ELEMENT_PACKAGE_POLICY,
	ElementPackagePolicyError,
} from "./element-package-policy.js";
export type {
	BundleIntegrityCause,
	BundleIntegrityFailure,
	BundleIntegrityUnchecked,
	IntegrityMap,
} from "./bundle-integrity.js";
export {
	BUNDLE_INTEGRITY_FAILED_EVENT,
	BUNDLE_INTEGRITY_UNCHECKED_EVENT,
} from "./bundle-integrity.js";
export { isScopedPackageSpec } from "./element-package-spec.js";

// ElementLoader primitive — truthful-promise loader. The public entry point
// for ensureRegistered / assertRegistered.
export type {
	BackendContext,
	BackendOption,
	ElementLoaderBackend,
	ElementTag,
	EnsureRegisteredOptions,
	EsmBackendConfig,
	IifeBackendConfig,
	MissingBrowserEsm,
	RegistrationFailureReason,
} from "./element-loader.js";
export {
	AdapterFailure,
	ElementAssertionError,
	ElementLoaderError,
	assertRegistered,
	describeRegistrationFailures,
	ensureRegistered,
} from "./element-loader.js";
export type {
	BuiltInEsmCdnProviderName,
	EsmBackend,
	EsmCdnProvider,
	EsmCdnProviderName,
	EsmCdnProviderOption,
	ViewConfig,
} from "./esm-adapter.js";
export {
	BUILT_IN_VIEWS,
	createEsmBackend,
	mapEsmViewElements,
	resolveEsmAssetRoot,
	resolveEsmPackageFileUrl,
	resolveEsmRuntimeSupportUrl,
} from "./esm-adapter.js";
export type {
	IifeBackend,
	IifeBundleRetryStatus,
} from "./iife-adapter.js";
export {
	forwardMathjaxEvents,
	MATHJAX_NO_ASSET_ROOT_EVENT,
	MATHJAX_VERSION_CONFLICT_EVENT,
} from "./mathjax-events.js";
export { DEFAULT_BUNDLE_HOST, DEFAULT_ESM_CDN_URL } from "./defaults.js";
export { createIifeBackend } from "./iife-adapter.js";

export { resolveLoadControllers } from "./controller-loading.js";

// Host-side registration for the `preloaded` strategy, which only asserts, and
// the version alignment and authored tags both players apply before asserting.
export type {
	PreloadedController,
	PreloadedElement,
	PreloadedRegistrationOptions,
} from "./preloaded-registration.js";
export type { MathAssetOptions } from "../pie/math-assets.js";
export { registerPreloadedElements } from "./preloaded-registration.js";
export type { PreloadedElementSpecs } from "./preloaded-alignment.js";
export { alignPreloadedElementVersions } from "./preloaded-alignment.js";
export { defineAuthoredPreloadedTags } from "./preloaded-authored-tags.js";
