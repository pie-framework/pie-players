<svelte:options
	customElement={{
		// No `tag`: `definePieItemPlayer` in pie-item-player.ts owns registration.
		// Svelte calls `customElements.define` itself only when this option carries
		// a tag, and that call is unguarded, so a second copy of this module in one
		// document throws `NotSupportedError` and rejects the bundle that imported
		// it. A generated `@pie-players/pie-preloaded-player` build is exactly that
		// second copy.
		// Keep light DOM so rendered assessment content can inherit required host/runtime styles.
		shadow: "none",
		props: {
			config: { attribute: "config", type: "Object" },
			session: { attribute: "session", type: "Object" },
			env: { attribute: "env", type: "Object" },
			addCorrectResponse: { attribute: "add-correct-response", type: "Boolean" },
			showBottomBorder: { attribute: "show-bottom-border", type: "Boolean" },
			hosted: { attribute: "hosted", type: "Boolean" },
			debug: { attribute: "debug", type: "String" },
			customClassName: { attribute: "custom-class-name", type: "String" },
			containerClass: { attribute: "container-class", type: "String" },
			passageContainerClass: { attribute: "passage-container-class", type: "String" },
			externalStyleUrls: { attribute: "external-style-urls", type: "String" },
			renderStimulus: { attribute: "render-stimulus", type: "Boolean" },
			allowedResize: { attribute: "allowed-resize", type: "Boolean" },
			passageLayout: { attribute: "passage-layout", type: "String" },
			autoplayAudioEnabled: { attribute: "autoplay-audio-enabled", type: "Boolean" },
			idleSaveDelayMs: { attribute: "idle-save-delay-ms", type: "Number" },
			// Both reflect: PIE elements read these off the nearest player host and
			// re-render on a MutationObserver watching these attributes, so a prop
			// that never reaches the attribute is honoured at first paint and inert
			// after it. See the `baseHeadingLevel` docs below.
			baseHeadingLevel: {
				attribute: "base-heading-level",
				type: "Number",
				reflect: true,
			},
			includeSrHeading: {
				attribute: "include-sr-heading",
				type: "Boolean",
				reflect: true,
			},
			// Interface locale: the language this player renders its own UI in, as a
			// BCP-47 tag. `type: "String"` because a host passes attributes as
			// strings; POSIX (`nl_NL`) and bare (`nl`) forms both resolve. Unset
			// renders `en-US` — never `navigator.language`, so a host that supplies
			// nothing keeps exactly the chrome it has today. Distinct from the
			// authored content's language, which the item declares.
			locale: { attribute: "locale", type: "String" },
			// The interface-locale provider a host or a container supplies, used in
			// place of the one built here: a host's composition for a standalone
			// player, the section's provider for the item players a section mounts.
			// JS-only, since it carries loaders. `locale` above still names the
			// locale; a supplied provider is driven only by it.
			i18n: { type: "Object", reflect: false },
			// The language of content whose `env` declares none, as a BCP-47 tag, or
			// `auto` for `lang=""` with `dir="auto"`. Unset, it is `auto` once
			// `locale` is set — so undeclared content takes neither the interface's
			// language nor its direction — and otherwise nothing, which leaves
			// undeclared content inheriting the page's. A section sets it on the
			// item players it mounts, which carry no `locale` of their own.
			contentLanguage: { attribute: "content-language", type: "String" },
			loaderConfig: { attribute: "loader-config", type: "Object" },
			strategy: { attribute: "strategy", type: "String" },
			mode: { attribute: "mode", type: "String" },
			configuration: { attribute: "configuration", type: "Object" },
			authoringBackend: { attribute: "authoring-backend", type: "String" },
			backend: { type: "Object", reflect: false },
			// `type: "Object"` so the attribute form parses both the boolean opt-in
			// (`session-snapshot="true"`) and a JSON config; a host-supplied store
			// is a function and can only arrive as a property.
			sessionSnapshot: { attribute: "session-snapshot", type: "Object" },
			allowedStyleOrigins: { attribute: "allowed-style-origins", type: "String" },
			loaderOptions: { type: "Object", reflect: false },
			trustMarkup: { attribute: "trust-markup", type: "Boolean" },
			sanitizeMarkup: { type: "Object", reflect: false },
			onInsertImage: { type: "Object", reflect: false },
			onDeleteImage: { type: "Object", reflect: false },
			onInsertSound: { type: "Object", reflect: false },
			onDeleteSound: { type: "Object", reflect: false },
		},
		extend: (element) => withItemPlayerFocus(coerceBooleanAttributes(element)),
	}}
/>

<!--
@component
The PIE item player: it loads an item's PIE elements under the `iife`, `esm` or `preloaded` strategy and renders the item for delivery, evaluation or authoring as `mode` selects. A host gives it the item `config`, the learner `session` and `env`; the player owns the session from there and reports each change as `session-changed`. An optional `backend` routes delivery loads, saves and scoring, and authoring loads and saves, through the player's backend orchestrator.

@fires {CustomEvent<null>} load-complete - Once the item's PIE elements have loaded and rendered and the math in its markup is typeset, waiting at most two seconds for the math.
@fires {CustomEvent<{ complete: boolean; component: string; elementId?: string; session: { id: string; data: unknown[] } | null; intent?: "metadata-only"; sessionCommitReason?: "teardown" | "navigate" | "page-hidden"; sessionSource?: "correct-response" }>} session-changed - When an element's session or completion changes, and as a commit at a teardown, navigation or page-hidden seam. `sessionSource` is set when `addCorrectResponse` filled the session.
@fires {CustomEvent<PieItemPlayerErrorDetail>} player-error - When loading, an update or a controller fails; `recoverable` is false when the player has no item to show.
@fires {CustomEvent<{ update: unknown; reset: boolean }>} model-updated - In authoring, when a configure element updates its model.
@fires {CustomEvent<{ models: unknown[]; configuration: unknown }>} model-loaded - In authoring, once per renderer initialization, after the configure elements receive their models and configuration.
@fires {CustomEvent<{ itemId?: string; mode?: string; role?: string; bundleType?: string; populatedCount: number; elements: string[] }>} correct-responses-populated - When correct responses were written into the session, so a host can detect a population it did not ask for.
@fires {CustomEvent<{ featureId: string; granted: boolean; rule: string; overrode?: "attribute" | "authored" }>} feature-decision-applied - Once per feature, before the elements render with a toolkit feature decision written onto their models; `<pie-item-scope>` relays it to its toolkit.
@fires {CustomEvent<{ state: "retrying" | "completed" | "timeout" | "failed" | "cancelled"; url: string; attempt: number; elapsedMs: number; timeoutMs: number; retryDelayMs?: number; reason?: string }>} bundle-retry-status - Under the `iife` strategy, as a bundle request is retried, completes, times out, fails for good or is cancelled.
@fires {CustomEvent<{ key: string; session: unknown; timestamp: number }>} session-snapshot-available - On load, when `session-snapshot` is enabled and device storage holds a snapshot for this sitting; the player never applies it.
@fires {CustomEvent<{ scope: "delivery"; operation: "load"; metadata: Record<string, unknown>; session: unknown; identity?: ServedContentIdentity } | { scope: "authoring"; operation: "load"; contentId?: string; metadata: Record<string, unknown>; config: unknown }>} backend-load-complete - After the backend loads the delivery config and session, or the authoring content.
@fires {CustomEvent<{ scope: "delivery"; operation: "model"; metadata: Record<string, unknown> }>} backend-model-complete - After the delivery backend refreshes the item's models.
@fires {CustomEvent<{ scope: "delivery"; operation: "saveSession"; sessionId: string; session: unknown }>} backend-session-saved - After `saveSession()` or an autosave persists the session, which also clears the device snapshot.
@fires {CustomEvent<{ scope: "delivery"; operation: "score"; sessionId: string; score: unknown }>} backend-score-complete - After a server-backed `score()` completes.
@fires {CustomEvent<{ scope: "authoring"; operation: "saveContent"; contentId: string }>} backend-content-saved - After the authoring backend saves the item's content.
@fires {CustomEvent<{ scope: "authoring"; operation: "releaseContent"; contentId: string }>} backend-content-released - After the authoring backend releases the item's content.
@fires {CustomEvent<{ scope: "delivery"; operation: "load" | "model" | "saveSession"; message: string; error: unknown }>} backend-error - When a delivery load, model refresh or autosave the player started itself fails; a host's own `saveSession()` or `score()` call rejects instead.
@fires {CustomEvent<{ kind: "i18n-locale-load"; source: string; message: string; details: string[]; recoverable: true; scope: "runtime"; cause?: unknown }>} framework-error - When a requested interface-locale catalog fails to load; the player keeps rendering through the English fallback chain. Failed loads are not cached, so a later change of `locale` back to that locale retries the load.
-->

<script lang="ts">
	// <pie-item-player> loads an item's PIE elements under the iife, esm or
	// preloaded strategy and owns the learner session: `ItemController` holds it,
	// and element changes reach the host as `session-changed`. Backend delivery
	// and authoring calls go through the orchestrator in ./backend/.
	//
	// Layout: props; runtime-support probing; state and the teardown commit; the
	// orchestrator and session controller; renderer keys and style scope; config
	// normalization; locale and heading level; the loadConfig pipeline; effects
	// (load, session, styles, instrumentation); event dispatch and host session
	// projection; session snapshots and page-lifecycle commits; public methods and
	// model updates; element session forwarding.
	import { coerceBooleanAttributes } from "@pie-players/pie-players-shared/ui/attribute-coercion";
	import {
		attachItemPlayerFocus,
		createItemPlayerFocus,
		type ItemFocusReadiness,
		withItemPlayerFocus,
	} from "./focus-first-input.js";
	import type {
		ConfigEntity,
		ConfigResource,
		Env,
		IifeBundleRetryStatus,
		ItemMarkupSanitizer,
		LoaderConfig,
	} from "@pie-players/pie-players-shared";
	import {
		parseAllowedStyleOrigins,
		validateExternalStyleUrl,
	} from "@pie-players/pie-players-shared";
	import { adoptContentStylesInto } from "@pie-players/pie-players-shared/ui/content-styles";
	import type {
		AuthoringBackendMode,
		BackendAuthoringReleaseOptions,
		BackendConfig,
		BackendSaveContentOptions,
		BackendScoreOptions,
		DeleteDone,
		ImageHandler,
		SoundHandler,
	} from "./types.js";
	import { shouldProbeRuntimeSupport } from "./runtime-support-check.js";
	import {
		missingControllerWarning,
		takeTagsWithoutController,
	} from "./preloaded-controllers.js";
	import {
		type AppliedFeatureDecisions,
		applyItemFeatures,
		ITEM_FEATURE_APPLIERS,
		type ItemFeatureInputs,
		itemFeaturesSignature,
		mergeAppliedFeatures,
		readItemFeatureDecisions,
		sameItemFeatureDecisions,
	} from "./utils/item-features.js";
	import {
		connectContextWithRetry,
		FEATURE_DECISION_APPLIED_EVENT,
		type FeatureDecisionAppliedDetail,
		itemFeatureDecisionsContext,
	} from "@pie-players/pie-context";
	import {
		acquireScopedExternalStyle,
		createExternalStyleScopeClass,
		ensureCrossOriginExternalStyle,
	} from "./utils/external-styles.js";
	import { describeExternalStyleUrl } from "./utils/external-style-css.js";
	import type { DeliveryModelRefreshConfigResult } from "./backend/model-refresh.js";
	import {
		callbackIdentityForKey,
		createBackendOrchestrator,
	} from "./backend/orchestrator.svelte.js";
	import { isDeliveryBackendEnabled } from "./backend/delivery.js";
	import { stableStringifyForKey } from "./utils/stable-stringify.js";
	import { ITEM_PLAYER_PUBLIC_EVENTS } from "./contracts/public-events.js";
	import {
		type ItemPlayerLoadInputs,
		itemPlayerBundleType,
		itemPlayerElementPackagePolicy,
		itemPlayerEsmBackend,
		itemPlayerEsmView,
		itemPlayerIifeBackend,
		itemPlayerIifeElements,
	} from "./element-preload.js";
	import {
		BundleType,
		alignPreloadedElementVersions,
		aggregateElements,
		assertElementPackagesAllowed,
		assertPieConfigContract,
		assertRegistered,
		bindPageLifecycleCommit,
		commitPendingSessions,
		createPieLogger,
		createSessionSnapshot,
		DEFAULT_BUNDLE_HOST,
		DEFAULT_ESM_CDN_URL,
		DEFAULT_LOADER_CONFIG,
		defineAuthoredPreloadedTags,
		describeRegistrationFailures,
		ensureHostSessionEntries,
		ensureRegistered,
		flushPendingSessionNotifications,
		forwardMathjaxEvents,
		ItemController,
		isGlobalDebugEnabled,
		initializeMathRendering,
		mapEsmViewElements,
		makeUniqueTags,
		removeUndeclaredMarkupTags,
		validatePieConfigContract,
		normalizeItemSessionContainer,
		normalizeItemPlayerStrategy,
		parsePackageName,
		projectSessionIntoHostContainer,
		resolveInstrumentationProvider,
		resolveEsmAssetRoot,
		resolveEsmRuntimeSupportUrl,
		resolveLoadControllers,
		attachInstrumentationEventBridge,
		ITEM_INSTRUMENTATION_EVENT_MAP,
		scorePieItem,
		updatePieElements,
	} from "@pie-players/pie-players-shared";
	import type {
		ElementPackagePolicy,
		IntegrityMap,
		EsmBackendConfig,
		CanonicalItemSessionContainer,
		EsmCdnProviderOption,
		IifeBackendConfig,
		SessionSnapshot,
		SessionSnapshotConfig,
		SessionSnapshotRecord,
	} from "@pie-players/pie-players-shared";
	import type { PieItemPlayerErrorDetail } from "@pie-players/pie-players-shared/types";
	import { PieItemPlayer as PieItemRenderer, PieSpinner } from "@pie-players/pie-players-shared/components";
	import {
		createPieI18n,
		DEFAULT_LOCALE,
		defaultContentLanguage,
		hostChoseInterfaceLocale,
		isLocaleRequested,
		localeDirection,
		requestedInterfaceLocale,
		resolveInterfaceI18n,
		reportInterfaceLocaleLoadError,
		stampContentLanguage,
		stampInterfaceLocale,
		undeclaredDirectionMismatch,
	} from "@pie-players/pie-players-shared/i18n";
	import type { I18nProvider } from "@pie-players/pie-players-shared/i18n";
	import { onDestroy, tick, untrack } from "svelte";
	import { isPlainRecord } from "@pie-players/pie-players-shared/object";
	// The shared content stylesheet is NOT imported here. In this package's
	// library build, a plain CSS import is extracted to dist/assets/*.css, which
	// nothing loads at runtime and which the exports map does not expose — a
	// silent no-op that left authored passage markup unstyled. The entry points
	// install it explicitly instead; see pie-item-player.ts.
	import {
		asCommittedDetail,
		resolveSessionChangedForwarding,
		withContractMetadata,
	} from "./session-forwarding.js";
	import {
		provideSessionCommitContext,
		resolveSessionCommitContextValue,
	} from "./session-commit-context.js";
	import { provideInterfaceLocaleContext } from "./interface-locale-context.js";
	import type { InterfaceLocaleContextValue } from "@pie-players/pie-context";

	type ItemSession = {
		id: string;
		data: Array<{
			id: string;
			element: string;
			[key: string]: any;
		}>;
	};

	type UnifiedLoaderOptions = {
		bundleHost?: string;
		esmCdnUrl?: string;
		esmCdnProvider?: EsmCdnProviderOption;
		view?: string;
		loadControllers?: boolean;
		moduleResolution?: "url" | "import-map";
		runtimeSupportCheck?: "off" | "on";
		/** Apply when config.elements is not fully trusted host input. */
		elementPackagePolicy?: ElementPackagePolicy;
		/** SRI metadata by bundle or module URL. */
		integrity?: IntegrityMap;
		/** Refuse element code `integrity` holds no hash for. */
		requireIntegrity?: boolean;
	};

	let {
		config = null as any,
		session = { id: "", data: [] } as ItemSession,
		env = { mode: "gather", role: "student" } as Env,
		addCorrectResponse = false,
		showBottomBorder = false,
		hosted = undefined as boolean | undefined,
		debug = "" as string | boolean,
		customClassName = "",
		containerClass = "",
		passageContainerClass = "",
		externalStyleUrls = "",
		renderStimulus = true,
		allowedResize = false,
		passageLayout = "vertical" as "vertical" | "splitpane",
		autoplayAudioEnabled = undefined as boolean | undefined,
		idleSaveDelayMs = undefined as number | undefined,
		baseHeadingLevel = undefined as 1 | 2 | 3 | 4 | 5 | 6 | undefined,
		locale = "",
		i18n = null as I18nProvider | null,
		contentLanguage = "",
		includeSrHeading = true,
		loaderConfig = DEFAULT_LOADER_CONFIG as LoaderConfig,
		strategy = undefined as "iife" | "esm" | "preloaded" | undefined,
		mode = "view" as "view" | "author",
		configuration = {} as Record<string, any>,
		authoringBackend = "demo" as AuthoringBackendMode,
		backend = null as BackendConfig | null,
		// Off by default: PIE writes a learner response to the device only when a
		// host asks for it. A recovered draft is offered through
		// `session-snapshot-available`, never applied.
		sessionSnapshot = null as SessionSnapshotConfig | null,
		allowedStyleOrigins = "",
		loaderOptions = {} as UnifiedLoaderOptions,
		trustMarkup = false,
		sanitizeMarkup = null as ItemMarkupSanitizer | null,
		onInsertImage = null as ((handler: ImageHandler) => void) | null,
		onDeleteImage = null as ((src: string, done: DeleteDone) => void) | null,
		onInsertSound = null as ((handler: SoundHandler) => void) | null,
		onDeleteSound = null as ((src: string, done: DeleteDone) => void) | null,
	} = $props();

	const isBrowser = typeof window !== "undefined" && typeof document !== "undefined";
	const normalizedStrategy = $derived(normalizeItemPlayerStrategy(strategy));
	const resolvedMode = $derived(mode === "author" ? "author" : "view");
	const resolvedIifeBundleHost = $derived(
		loaderOptions?.bundleHost || DEFAULT_BUNDLE_HOST,
	);
	const resolvedEsmCdnUrl = $derived(
		loaderOptions?.esmCdnUrl || DEFAULT_ESM_CDN_URL,
	);
	const esmAssetRoot = $derived(
		resolveEsmAssetRoot({
			cdnBaseUrl: resolvedEsmCdnUrl,
			cdnProvider: loaderOptions?.esmCdnProvider,
		}),
	);
	// The root the player's own MathJax, for math in the item's markup, loads its
	// fonts and speech from when the page sets none: under `esm`, the CDN the
	// elements come from. A host-bundled player finds no root in its module URL.
	const markupMathAssetRoot = $derived(
		normalizedStrategy === "esm" ? esmAssetRoot : undefined,
	);
	const loaderRetrySignature = $derived.by(() =>
		JSON.stringify(loaderConfig?.iifeBundleRetry || {}),
	);
	type RuntimeSupportView = "delivery" | "author" | "print";
	/** The `runtime-support` module an element package may publish next to its ESM build. */
	type RuntimeSupportManifest = {
		schemaVersion?: number;
		supports?: Partial<
			Record<"esm" | "iife", Partial<Record<RuntimeSupportView, boolean>>>
		>;
	};

	const RUNTIME_SUPPORT_NEGATIVE_CACHE_MS = 30_000;
	const runtimeSupportCache = new Map<string, RuntimeSupportManifest>();
	const runtimeSupportMissingCache = new Map<string, number>();

	function normalizeRuntimeSupportCheck(
		value: unknown,
		fallback: "off" | "on" = "off",
	): "off" | "on" {
		if (value === "off" || value === "on") {
			return value;
		}
		return fallback;
	}

	function resolveRuntimeSupportUrl(packageVersion: string): string | undefined {
		return resolveEsmRuntimeSupportUrl(packageVersion, {
			cdnBaseUrl: resolvedEsmCdnUrl,
			cdnProvider: loaderOptions?.esmCdnProvider,
		});
	}

	function isStrategySupportedForView(
		runtimeSupport: RuntimeSupportManifest,
		strategy: "esm" | "iife",
		view: RuntimeSupportView,
	): boolean {
		const strategyMap = runtimeSupport.supports?.[strategy];
		if (!strategyMap) return true;
		const value = strategyMap[view];
		if (value === undefined) return true;
		return value;
	}

	function classifyRuntimeSupportMissing(error: unknown): boolean {
		const message = String(error || "").toLowerCase();
		return (
			message.includes("cannot find module") ||
			message.includes("failed to fetch dynamically imported module") ||
			message.includes("404") ||
			message.includes("runtime-support")
		);
	}

	async function resolveRuntimeSupportForPackage(
		packageVersion: string,
		mode: "off" | "on",
	): Promise<RuntimeSupportManifest | undefined> {
		if (mode !== "on") {
			return undefined;
		}
		const cached = runtimeSupportCache.get(packageVersion);
		if (cached) {
			return cached;
		}
		const missingAt = runtimeSupportMissingCache.get(packageVersion);
		if (missingAt && Date.now() - missingAt < RUNTIME_SUPPORT_NEGATIVE_CACHE_MS) {
			return undefined;
		}
		const url = resolveRuntimeSupportUrl(packageVersion);
		if (!url) {
			return undefined;
		}
		try {
			const module = await import(/* webpackIgnore: true */ /* @vite-ignore */ url);
			const runtimeSupport = module.default || module.runtimeSupport || module;
			if (!runtimeSupport || typeof runtimeSupport !== "object") {
				throw new Error(`Invalid runtime-support export for ${packageVersion}`);
			}
			runtimeSupportCache.set(packageVersion, runtimeSupport);
			runtimeSupportMissingCache.delete(packageVersion);
			return runtimeSupport;
		} catch (error) {
			if (classifyRuntimeSupportMissing(error)) {
				runtimeSupportMissingCache.set(packageVersion, Date.now());
			}
			return undefined;
		}
	}

	async function collectRuntimeSupportHints(
		elements: Record<string, string>,
		view: RuntimeSupportView,
		mode: "off" | "on",
	): Promise<{ unsupportedPackages: string[] }> {
		if (mode !== "on") return { unsupportedPackages: [] };
		const unsupportedPackages: string[] = [];

		for (const packageVersion of Object.values(elements || {})) {
			const runtimeSupport = await resolveRuntimeSupportForPackage(packageVersion, mode);
			if (!runtimeSupport) {
				continue;
			}
			const supported = isStrategySupportedForView(runtimeSupport, "esm", view);
			if (supported) {
				continue;
			}
			const { name } = parsePackageName(packageVersion);
			unsupportedPackages.push(name);
		}
		return { unsupportedPackages };
	}

	const debugEnabled = $derived.by(() => {
		if (debug !== undefined && debug !== null) {
			const debugStr = String(debug);
			const debugValue = !(
				debugStr.toLowerCase() === "false" ||
				debugStr === "0" ||
				debugStr === ""
			);
			if (isBrowser) {
				try {
					(window as any).PIE_DEBUG = debugValue;
				} catch {}
			}
			return debugValue;
		}
		return isGlobalDebugEnabled();
	});

	const logger = createPieLogger("pie-item-player", () => debugEnabled);
	const resolvedInstrumentationProvider = $derived.by(() =>
		resolveInstrumentationProvider({
			player: { loaderConfig },
			component: "pie-item-player",
			debug: debugEnabled,
		}),
	);

	// Load failures and config binding problems arise before the inner player,
	// which reports its own runtime errors, exists. Without this the host's
	// `player-error` listener is their only witness.
	function trackItemPlayerError(
		message: string,
		attributes: { errorType: string } & Record<string, unknown>,
	): void {
		try {
			resolvedInstrumentationProvider?.trackError(new Error(message), {
				component: "pie-item-player",
				...attributes,
			});
		} catch (trackError) {
			logger.warn("[pie-item-player] error report to instrumentation failed:", trackError);
		}
	}

	let loading = $state(true);
	let error: string | null = $state(null);
	let bundleRetryStatus: IifeBundleRetryStatus | null = $state(null);
	let itemConfig: ConfigEntity | null = $state(null);
	let passageConfig: ConfigEntity | null = $state(null);
	let hostElement: HTMLElement | null = $state(null);
	let rendererElement: any = $state(null);
	let sessionController: ItemController | null = $state(null);
	let sessionControllerItemId = $state("pie-item-player");
	let sessionSignature = $state("");
	let sessionRevision = $state(0);
	// A controller wrote derived state back that no `session-changed` has carried
	// yet; see `handleElementSessionUpdate`.
	let derivedStateUnannounced = false;
	// The `complete` each element last announced to the host, by `elementId`, or
	// `component` when the detail names no element.
	const announcedCompletion = new Map<string, boolean>();
	// The last `session-changed` carried the item's correct responses, which
	// `addCorrectResponse` writes over the session in place. While it holds them
	// they go to neither the backend nor the device snapshot.
	let correctResponsesAnnounced = false;
	const holdsCorrectResponses = () =>
		addCorrectResponse && correctResponsesAnnounced;
	let latestLoadRequestToken = 0;
	let activeSessionSnapshot: SessionSnapshot | null = null;
	let offeredSnapshotKey = "";
	let pendingSessionSnapshot: SessionSnapshotRecord | null = null;
	// The host session container the controller last took, and while a session
	// swap commits the outgoing responses, the container they are projected onto.
	let appliedSessionContainer: unknown = null;
	let outgoingSessionContainer: unknown = null;
	// The custom element itself, resolved while the player is still connected.
	// `hostElement` is the inner `<div>`; by the time a removal reaches
	// `onDestroy` that div can already be detached from the custom element, and
	// an event dispatched on it then reaches nobody.
	let customElementHost: HTMLElement | null = null;
	// Set for the duration of the teardown commit, so the events it produces go
	// out from the custom element rather than the div being torn down.
	let playerEventTarget: HTMLElement | null = null;

	/** The nearest custom element above the player's root div. */
	function resolveCustomElementHost(node: HTMLElement): HTMLElement | null {
		let current: HTMLElement | null = node.parentElement;
		while (current) {
			if (current.tagName.includes("-")) return current;
			current = current.parentElement;
		}
		return null;
	}

	$effect(() => {
		if (!hostElement || customElementHost) return;
		customElementHost = resolveCustomElementHost(hostElement);
	});

	// The renderer whose load settled, and whether it failed. `focus()` is ready
	// only once the renderer mounted now has loaded: a config change mounts a new
	// one, and its elements have no models until its own `load-complete`.
	let settledRenderer: { renderer: unknown; failed: boolean } | null = null;

	// What the load effect last queued `loadConfig` with, and the promise of that
	// load's start, null once it has started. A change reaches `loadConfig` only
	// through that effect and its microtask, so until then the outgoing item still
	// reads as loaded.
	let scheduledLoadInputs: readonly unknown[] = [];
	let scheduledLoadStart: Promise<void> | null = null;

	// Null when the player has acted on every change made so far, so `focus()`
	// moves focus within the caller's task; otherwise resolves once the effects
	// have run and the load they queue has started. A real change then reads as
	// loading, and one the no-op guard drops leaves the item ready.
	function settleScheduledLoad(): Promise<void> | null {
		const inputs = untrack(configLoadInputs);
		const changed = inputs.some((value, index) => value !== scheduledLoadInputs[index]);
		if (!changed && !scheduledLoadStart) return null;
		return (async () => {
			await tick();
			while (scheduledLoadStart) await scheduledLoadStart;
		})();
	}

	function itemFocusReadiness(): ItemFocusReadiness {
		if (error) return "unavailable";
		const settled = settledRenderer;
		if (loading || !itemConfig || !rendererElement) return "pending";
		if (!settled || settled.renderer !== rendererElement) return "pending";
		return settled.failed ? "unavailable" : "ready";
	}

	const itemFocus = createItemPlayerFocus({
		readiness: itemFocusReadiness,
		settle: settleScheduledLoad,
		// The item's own container, not the passage's.
		itemContainer: () =>
			hostElement?.querySelector(
				":scope > .pie-player-item-container > div > .pie-item-container",
			) ?? null,
		logger,
	});
	// At script init, because Svelte runs no effect before a custom element's
	// mount returns, and a host may call `focus()` right after inserting it.
	const focusHost: HTMLElement | undefined = $host();
	const detachItemFocus = focusHost
		? attachItemPlayerFocus(focusHost, itemFocus)
		: () => {};
	onDestroy(() => {
		detachItemFocus();
		itemFocus.dispose();
	});

	// A host that mounts the player inside its own shadow root gets no document
	// stylesheet there, so the content rules are adopted into that root.
	$effect(() => {
		if (hostElement) adoptContentStylesInto(hostElement);
	});

	/**
	 * Commit without routing through the renderer's forwarding listener.
	 *
	 * By the time the player is being destroyed the renderer has already dropped
	 * that listener, so a committed event reaches the element's parent and stops
	 * there. Capturing on the host for the duration of the sweep picks each
	 * element's event up directly and puts it through `handleSessionChanged`
	 * with the session the renderer would have merged in.
	 */
	function commitWithDirectForwarding(reason: "teardown"): void {
		const host = hostElement;
		if (!host) return;
		const captured: unknown[] = [];
		const capture = (event: Event) => {
			event.stopPropagation();
			// Stopping here is what keeps one canonical event per change, and it
			// also takes the renderer's listener out of the path - so the session
			// it would have merged in is read off the element here instead.
			// The commit marker is applied to this snapshot rather than left to
			// the sweep's own capture listener: that one stamps the detail object
			// this clones from, and both listeners sit on this same node.
			captured.push(
				asCommittedDetail((event as CustomEvent).detail, event.target, reason),
			);
		};
		host.addEventListener("session-changed", capture, true);
		try {
			commitPendingSessions(host, { reason, logger });
		} finally {
			host.removeEventListener("session-changed", capture, true);
		}
		playerEventTarget = customElementHost ?? hostElement;
		try {
			for (const detail of captured) {
				try {
					handleSessionChanged(detail);
				} catch (errorValue) {
					logger.warn(
						"[pie-item-player] forwarding a committed session failed",
						errorValue,
					);
				}
			}
		} finally {
			playerEventTarget = null;
		}
	}

	// A host removing `<pie-item-player>` outright. Registered before the
	// orchestrator because Svelte destroys user effects in creation order, and
	// the orchestrator's teardown flushes the pending save: a commit registered
	// after it would write its session into a save that had already gone out.
	//
	// The host element is detached by the time a custom element learns it was
	// removed, so this event reaches the player's own backend save and any
	// listener bound to the element - not `document`. A host that unmounts the
	// player and persists off a `document` listener calls the element's
	// `commitPendingElementSessions()` before unmounting.
	onDestroy(() => {
		try {
			commitWithDirectForwarding("teardown");
		} catch (errorValue) {
			logger.warn("[pie-item-player] session commit on teardown failed", errorValue);
		}
	});

	// Backend delivery and authoring is a state machine of its own — load and
	// model signatures, request tokens, the autosave debounce, the config and
	// session a backend load supplies — and none of it renders. It lives in
	// ./backend/orchestrator.svelte.ts and reaches the DOM only through the
	// callbacks handed to it here.
	const backendOrchestrator = createBackendOrchestrator({
		getBackend: () => backend,
		getItemConfig: () => itemConfig,
		getPassageConfig: () => passageConfig,
		getEnv: () => parseEnvValue(env),
		getSessionContainer: () => currentSessionContainer(),
		holdsCorrectResponses,
		loadPlayerConfig: (nextConfig) => loadConfig(nextConfig),
		dispatchPlayerEvent: (event) => handlePlayerEvent(event),
		applyRefreshedConfigs: applyRefreshedBackendConfigs,
	});

	// A debounced autosave reads the session when it fires, so one still waiting
	// as the correct responses are generated goes out first, carrying the
	// learner's responses. Turning them off clears the session.
	$effect(() => {
		if (!addCorrectResponse) {
			correctResponsesAnnounced = false;
			return;
		}
		untrack(() => backendOrchestrator.flushPendingSave());
	});

	const effectiveConfig = $derived(backendOrchestrator.configOverride ?? config);
	// The language a backend served this item in replaces `env.locale` for the
	// elements, so they render and score the variant under its own language.
	// Backend calls keep the host's `env`: a session pins its variant server side.
	const servedLanguage = $derived(
		backendOrchestrator.servedIdentity?.servedLanguage,
	);
	const servedEnv: Env = $derived.by(() => {
		const parsed = parseEnvValue(env);
		return servedLanguage ? { ...parsed, locale: servedLanguage } : parsed;
	});
	function elementEnv(): Env {
		return servedEnv;
	}
	const effectiveSession = $derived(
		backendOrchestrator.sessionOverride ?? session,
	);
	function configResourcesFor(configEntity: ConfigEntity | null): ConfigResource | null {
		const resources = (configEntity as unknown as { resources?: unknown } | null)?.resources;
		return resources && typeof resources === "object" ? (resources as ConfigResource) : null;
	}

	const itemConfigResources = $derived(configResourcesFor(itemConfig));
	// pie-item contract compatibility: legacy <pie-player> let config.resources
	// drive host and passage container classes.
	const resolvedContainerClass = $derived(
		typeof itemConfigResources?.containerClass === "string"
			? itemConfigResources.containerClass
			: containerClass,
	);
	const resolvedPassageContainerClass = $derived(
		typeof itemConfigResources?.passageContainerClass === "string"
			? itemConfigResources.passageContainerClass
			: passageContainerClass,
	);

	function beginLoadRequest(): number {
		latestLoadRequestToken += 1;
		return latestLoadRequestToken;
	}

	function isCurrentLoadRequest(requestToken: number): boolean {
		return requestToken === latestLoadRequestToken;
	}

	const bundleBuildWarning = $derived.by(() => {
		if (bundleRetryStatus?.state !== "retrying") return null;
		const elapsedSeconds = Math.max(
			1,
			Math.ceil(bundleRetryStatus.elapsedMs / 1000),
		);
		const timeoutSeconds = Math.max(
			1,
			Math.ceil(bundleRetryStatus.timeoutMs / 1000),
		);
		return `Bundle is still building. Retrying load attempt ${bundleRetryStatus.attempt} (elapsed ${elapsedSeconds}s of ${timeoutSeconds}s).`;
	});

	function parseSessionProp(input: unknown): unknown {
		if (typeof input === "string") {
			try {
				return JSON.parse(input);
			} catch {
				return { id: "", data: [] };
			}
		}
		return input;
	}

	function ensureSessionController(itemId: string, initialSession: unknown): ItemController {
		if (!sessionController || sessionControllerItemId !== itemId) {
			sessionController = new ItemController({
				itemId,
				initialSession,
			});
			sessionControllerItemId = itemId;
			sessionSignature = JSON.stringify(sessionController.getSession());
			derivedStateUnannounced = false;
			announcedCompletion.clear();
		}
		return sessionController;
	}

	function syncControllerSession(
		controller: ItemController,
		input: unknown,
		options: { allowMetadataOverwrite: boolean },
	): boolean {
		const next = controller.setSession(input, {
			persist: false,
			allowMetadataOverwrite: options.allowMetadataOverwrite,
		});
		const nextSignature = JSON.stringify(next);
		if (nextSignature === sessionSignature) {
			return false;
		}
		sessionSignature = nextSignature;
		sessionRevision += 1;
		// The host holds the session it set. A write-back that session lacks is
		// written again by the render this starts.
		derivedStateUnannounced = false;
		return true;
	}

	function sessionIdOf(input: unknown): string {
		return isPlainRecord(input) && typeof input.id === "string" ? input.id : "";
	}

	/**
	 * The host replaced the session with one carrying a different id: a new
	 * attempt, or another item in a card the host kept mounted.
	 */
	function isSessionSwap(incoming: unknown): boolean {
		if (!sessionController) return false;
		const currentId = sessionIdOf(sessionController.getSession());
		const incomingId = sessionIdOf(incoming);
		return currentId !== "" && incomingId !== "" && currentId !== incomingId;
	}

	/**
	 * Commit the mounted elements' pending responses into the session they were
	 * given for, before the incoming one reaches the controller. Each commit is
	 * projected onto the host container that session came in; projected onto the
	 * new one, an outgoing response would become the next session's answer.
	 */
	function commitOutgoingSessions(): void {
		outgoingSessionContainer = appliedSessionContainer;
		try {
			commitPendingSessions(hostElement, { reason: "navigate", logger });
		} catch (errorValue) {
			logger.warn("[pie-item-player] session commit on session swap failed", errorValue);
		} finally {
			outgoingSessionContainer = null;
		}
	}

	function hasIncompleteStructuredShuffledValues(entry: unknown): boolean {
		if (!isPlainRecord(entry)) return false;
		const shuffledValues = entry.shuffledValues;
		if (!isPlainRecord(shuffledValues)) return false;
		const hasPartA = "partA" in shuffledValues;
		const hasPartB = "partB" in shuffledValues;
		return (hasPartA || hasPartB) && !(hasPartA && hasPartB);
	}

	function sessionDataForRenderer(data: unknown[]): unknown[] {
		let changed = false;
		const nextData = data.map((entry) => {
			if (
				!hasIncompleteStructuredShuffledValues(entry) ||
				!isPlainRecord(entry)
			) {
				return entry;
			}
			const { shuffledValues: _shuffledValues, ...rest } = entry;
			changed = true;
			return rest;
		});
		return changed ? nextData : data;
	}

	const rendererSession = $derived.by(() => {
		// `ItemController` is not reactive; `sessionRevision` is the change signal.
		void sessionRevision;
		const data = !sessionController
			? normalizeItemSessionContainer(parseSessionProp(effectiveSession)).data
			: sessionController.getSession().data;
		// Incomplete EBSR shuffle metadata from older persisted sessions can block
		// the element from rendering the missing part. Let the element regenerate it.
		return sessionDataForRenderer(data);
	});
	function configMarkupForKey(cfg: ConfigEntity | null): string {
		return cfg?.markup ?? "";
	}

	const effectiveOnInsertImage = $derived(
		onInsertImage ?? backendOrchestrator.authoringMedia?.onInsertImage ?? null,
	);
	const effectiveOnDeleteImage = $derived(
		onDeleteImage ?? backendOrchestrator.authoringMedia?.onDeleteImage ?? null,
	);
	const effectiveOnInsertSound = $derived(
		onInsertSound ?? backendOrchestrator.authoringMedia?.onInsertSound ?? null,
	);
	const effectiveOnDeleteSound = $derived(
		onDeleteSound ?? backendOrchestrator.authoringMedia?.onDeleteSound ?? null,
	);

	const authoringRendererKey = $derived.by(() => {
		if (resolvedMode !== "author") return "";
		return [
			stableStringifyForKey(configuration),
			authoringBackend,
			callbackIdentityForKey(effectiveOnInsertImage),
			callbackIdentityForKey(effectiveOnDeleteImage),
			callbackIdentityForKey(effectiveOnInsertSound),
			callbackIdentityForKey(effectiveOnDeleteSound),
		].join("|");
	});
	const rendererKey = $derived(
		[
			configMarkupForKey(itemConfig),
			renderStimulus ? configMarkupForKey(passageConfig) : "",
			renderStimulus ? "stimulus" : "item-only",
			resolvedMode,
			authoringRendererKey,
		].join("|"),
	);

	const scopeClass = $derived(customClassName.trim());
	const instanceStyleScopeClass = createExternalStyleScopeClass();
	const stylesheetScopeClass = $derived(
		customClassName ? scopeClass : instanceStyleScopeClass,
	);
	const additionalStylesheetScopeClass = $derived(
		stylesheetScopeClass === scopeClass ? "" : stylesheetScopeClass,
	);

	// Dedup of the last successfully-processed inputs. The deep ElementLoader
	// primitive also deduplicates concurrent identical requests internally,
	// so this guard exists purely to skip the outer pipeline (config parsing,
	// transform, runtime-support, etc.) when the effect re-fires with the
	// same props. It does not gate readiness.
	let lastProcessedConfigSignature = "";
	let lastProcessedStrategy = "";
	let lastProcessedMode = "";
	let lastProcessedLoaderRetrySignature = "";
	let lastProcessedLoaderOptionsSignature = "";
	let lastProcessedFeaturesSignature = "";

	function normalizePreloadedElementVersions(configEntity: any): any {
		if (!isBrowser || normalizedStrategy !== "preloaded") return configEntity;
		const aligned = alignPreloadedElementVersions(configEntity);
		if (aligned !== configEntity) {
			logger.debug(
				"[pie-item-player] Normalized preloaded config.elements to bundled versions",
			);
		}
		return aligned;
	}

	type NormalizedItemPlayerConfigInput = {
		item: ConfigEntity;
		passage: ConfigEntity | null;
	};

	function isConfigEntityLike(value: unknown): value is ConfigEntity {
		if (!isPlainRecord(value)) return false;
		return (
			typeof value.markup === "string" &&
			isPlainRecord(value.elements) &&
			Array.isArray(value.models)
		);
	}

	function normalizeItemPlayerConfigInput(input: unknown): NormalizedItemPlayerConfigInput {
		if (isConfigEntityLike(input)) {
			return { item: input, passage: null };
		}

		if (isPlainRecord(input) && isConfigEntityLike(input.pie)) {
			// A stimulus item arrives as `{ pie, passage }`: the item config plus the
			// passage config rendered beside it.
			return {
				item: input.pie,
				passage: isConfigEntityLike(input.passage) ? input.passage : null,
			};
		}

		return { item: input as ConfigEntity, passage: null };
	}

	// The toolkit's decisions on this item's features, from the enclosing
	// `<pie-item-scope>`; empty without one, and without the ids no rule names.
	let featureDecisions = $state.raw<AppliedFeatureDecisions>({});
	// Each feature's own setting on this player, keyed by feature id.
	const itemFeatureInputs: ItemFeatureInputs = $derived({
		mode: resolvedMode,
		settings: { autoplayAudio: autoplayAudioEnabled },
		decisions: featureDecisions,
	});

	function prepareConfigEntity(configEntity: ConfigEntity): {
		config: ConfigEntity;
		applied: FeatureDecisionAppliedDetail[];
	} {
		const versionNormalizedConfig = normalizePreloadedElementVersions(
			removeUndeclaredMarkupTags(configEntity),
		);
		const { config, applied } = applyItemFeatures(
			versionNormalizedConfig,
			itemFeatureInputs,
			ITEM_FEATURE_APPLIERS,
		);
		return { config: makeUniqueTags({ config }).config, applied };
	}

	function parseEnvValue(input: unknown): Env {
		if (typeof input === "string") {
			try {
				return JSON.parse(input) as Env;
			} catch {
				return { mode: "gather", role: "student" };
			}
		}
		return (input || { mode: "gather", role: "student" }) as Env;
	}

	/**
	 * Interface locale for this player's own UI. Built here because an item
	 * player is often the outermost element on the page, with no toolkit above it
	 * to publish one; the `i18n` property takes a provider instead — a host's
	 * composition for a standalone player, the section's provider for the item
	 * players a section mounts.
	 *
	 * The version counter is the change signal. `setLocale` resolves a dynamic
	 * import, so a locale set at first paint lands a tick later; without a read of
	 * the counter every label would pin the English it first rendered. Keyed on
	 * the provider, so a swap of the property resubscribes; `subscribe` is
	 * optional on the contract, and a provider without one has no change signal
	 * of its own.
	 */
	const ownedInterfaceI18n = createPieI18n();
	const interfaceI18n = $derived(i18n ?? ownedInterfaceI18n);
	let interfaceI18nVersion = $state(0);
	$effect(() => {
		const provider = interfaceI18n;
		return provider.subscribe?.(() => {
			interfaceI18nVersion += 1;
		});
	});
	$effect(() => {
		const requested = typeof locale === "string" ? locale.trim() : "";
		const provider = interfaceI18n;
		// The `locale` attribute is the only locale driver. With none set, a
		// provider built here resolves `en-US`; one that was supplied keeps the
		// locale its owner set — the section's shared provider, above all.
		if (!requested && provider !== ownedInterfaceI18n) return;
		// A supplied provider its owner already asked for this locale (a list
		// row's, a section's) is left alone, so a failed load reports once.
		if (
			requested &&
			provider !== ownedInterfaceI18n &&
			isLocaleRequested(provider, requested)
		)
			return;
		untrack(() => {
			// A failed catalog load must not take the player down: every key still
			// resolves through the English fallback chain. It is reported, like
			// the toolkit reports its own, so a host can tell English-because-
			// requested from English-because-failed; failed loads are not cached,
			// so a later change of `locale` back to it retries.
			void Promise.resolve(
				provider.setLocale(requested || DEFAULT_LOCALE),
			).catch((error) => {
				reportInterfaceLocaleLoadError(hostElement, "pie-item-player", error);
			});
		});
	});
	// The content root carries the content language the delivery declares, so
	// a screen reader takes the content's voice rules and RTL content lays out
	// right to left. Undeclared content takes the default `content-language`
	// names, so the chrome's `lang`/`dir` never claim it.
	const contentLanguageDefault = $derived(
		defaultContentLanguage({ contentLanguage, interfaceLocale: locale }),
	);
	$effect(() => {
		const currentEnv = elementEnv();
		const target = hostElement;
		stampContentLanguage(target, currentEnv, contentLanguageDefault);
	});
	// The interface-locale stamp on the custom element host. Standalone, this
	// player is the outermost chrome — its error banner renders interface
	// strings — and no stamped ancestor exists above it, so per the adoption
	// record it stamps its own host. A player a section mounts carries no
	// `locale` of its own (the shell above is the stamped ancestor), and a host
	// that passes no locale keeps today's attributes: the stamp follows a
	// requested locale only, and the host's own `lang`/`dir` are never removed
	// unless this effect wrote them. Reads the version counter, not just the
	// provider: `getLocale` moves once the requested catalog is resident, and
	// the stamp must name the locale that rendered.
	let interfaceStampTarget: HTMLElement | null = null;
	$effect(() => {
		const requested = typeof locale === "string" ? locale.trim() : "";
		void interfaceI18nVersion;
		const target = customElementHost ?? hostElement;
		if (!requested) {
			if (interfaceStampTarget) {
				const stamped = interfaceStampTarget;
				interfaceStampTarget = null;
				untrack(() => {
					stamped.removeAttribute("lang");
					stamped.removeAttribute("dir");
				});
			}
			return;
		}
		if (!target) return;
		const provider = interfaceI18n;
		untrack(() => {
			stampInterfaceLocale(target, provider);
			interfaceStampTarget = target;
		});
	});
	// Once per player: a default that names a direction is a guess about
	// content that declared nothing, and RTL content under an LTR default lays
	// out mirrored. Not gated on a development build, which a library build
	// cannot tell apart.
	let directionMismatchReported = false;
	function reportDirectionMismatch() {
		if (directionMismatchReported || !hostElement) return;
		const mismatch = undeclaredDirectionMismatch(hostElement, elementEnv());
		if (!mismatch) return;
		directionMismatchReported = true;
		console.warn(
			`[pie-item-player] Content that declares no language reads ${mismatch.script.toUpperCase()} but is laid out ${mismatch.stamped.toUpperCase()} from the default content language "${contentLanguageDefault}". Declare the language in env.locale or the markup's lang.`,
		);
	}
	// A fresh facade on every catalog load. The provider's identity does not
	// move when its catalog does, and a `$derived` that re-evaluates to the same
	// object does not re-run its readers, so the labels built from the provider
	// itself would pin whatever rendered before the load.
	const interfaceMessages = $derived(
		(void interfaceI18nVersion, resolveInterfaceI18n({ i18n: interfaceI18n })),
	);

	/**
	 * `baseHeadingLevel` / `includeSrHeading` are host surface, not a transform
	 * this player performs.
	 *
	 * A PIE element resolves them itself, by walking up to the nearest
	 * `pie-player` / `pie-item-player` and reading the property, falling back to
	 * the `base-heading-level` / `include-sr-heading` attribute. The element owns
	 * the outline it emits: it places its own visually-hidden item heading at
	 * `baseHeadingLevel` and nests authored `data-heading` content one level
	 * below, so `baseHeadingLevel: 2` yields `h2` for the item heading and
	 * `h3`/`h4` for `heading1`/`heading2`. `baseHeadingLevel` names the level the
	 * item's heading occupies, not the level the element emits: content nests
	 * below it either way, so a host suppressing the item heading has to be
	 * emitting its own heading there.
	 *
	 * `includeSrHeading` has a `true` default, so the attribute cannot express
	 * "off" under HTML boolean-attribute semantics — presence means on. Hosts
	 * suppress the heading through the property, which reflection then clears.
	 *
	 * This player validates and reflects; it does not rewrite markup.
	 */
	const resolvedBaseHeadingLevel = $derived.by(() => {
		if (
			typeof baseHeadingLevel === "number" &&
			Number.isInteger(baseHeadingLevel) &&
			baseHeadingLevel >= 1 &&
			baseHeadingLevel <= 6
		) {
			return baseHeadingLevel as 1 | 2 | 3 | 4 | 5 | 6;
		}
		return undefined;
	});

	// ─── loadConfig pipeline ─────────────────────────────────────────────────
	//
	//     parse → validate (assertPieConfigContract, then contract warnings)
	//       → prepareConfigEntity (undeclared markup tags removed, preloaded
	//         version alignment, item features, makeUniqueTags)
	//       → assertElementPackagesAllowed
	//       → collectRuntimeSupportHints (esm) → initializeMathRendering (iife)
	//       → preloaded: defineAuthoredPreloadedTags + assertRegistered
	//         | iife, esm: ensureRegistered
	//       → commit itemConfig
	//
	// ElementLoader owns registration: it dedupes concurrent identical requests
	// and short-circuits when every tag is already defined. Under preloaded the
	// host registered the elements, so the player asserts and never loads.

	// A delivery backend serves server-processed models, so it implies hosted
	// unless the host says otherwise.
	const resolvedHosted = $derived(hosted ?? isDeliveryBackendEnabled(backend));

	const loadInputs = $derived<ItemPlayerLoadInputs>({
		strategy: normalizedStrategy,
		loaderOptions,
		loaderConfig,
		mode: resolvedMode,
		hosted: resolvedHosted,
	});

	function resolveBundleType(): BundleType {
		return itemPlayerBundleType(loadInputs);
	}

	function resolveEsmLoadControllers(): boolean {
		return resolveLoadControllers({
			loadControllers: loaderOptions?.loadControllers,
			author: resolvedMode === "author",
			hosted: resolvedHosted,
		});
	}

	function buildIifeBackendConfig(
		bundleType: BundleType,
		requestToken: number,
	): IifeBackendConfig {
		return itemPlayerIifeBackend(loadInputs, {
			bundleType,
			debugEnabled: () => debugEnabled,
			instrumentationProvider: resolvedInstrumentationProvider,
			onBundleRetryStatus: (status: IifeBundleRetryStatus) => {
				if (!isCurrentLoadRequest(requestToken)) return;
				bundleRetryStatus = status;
				handlePlayerEvent(
					new CustomEvent("bundle-retry-status", {
						detail: status,
					}),
				);
			},
		});
	}

	function buildEsmBackendConfig(view: string): EsmBackendConfig {
		return itemPlayerEsmBackend(loadInputs, {
			view,
			instrumentationProvider: resolvedInstrumentationProvider,
		});
	}

	function resolveEffectiveEsmView(): string {
		return itemPlayerEsmView(loadInputs);
	}

	function mapExpectedRegistrationElements(
		elements: Record<string, string>,
		bundleType: BundleType,
	): Record<string, string> {
		return itemPlayerIifeElements(elements, bundleType);
	}

	async function loadConfig(currentConfig: any): Promise<boolean> {
		const configSignature = stableStringifyForKey(currentConfig);
		const loaderOptionsSignature = JSON.stringify({
			bundleHost: resolvedIifeBundleHost,
			esmCdnUrl: resolvedEsmCdnUrl,
			loadControllers: resolveEsmLoadControllers(),
			moduleResolution: loaderOptions?.moduleResolution ?? "url",
			runtimeSupportCheck: loaderOptions?.runtimeSupportCheck ?? "off",
			view: loaderOptions?.view ?? null,
			elementPackagePolicy: loaderOptions?.elementPackagePolicy ?? null,
			integrity: loaderOptions?.integrity ?? null,
			requireIntegrity: loaderOptions?.requireIntegrity ?? false,
		});
		const featuresSignature = itemFeaturesSignature(
			itemFeatureInputs,
			ITEM_FEATURE_APPLIERS,
		);
		if (
			configSignature === lastProcessedConfigSignature &&
			normalizedStrategy === lastProcessedStrategy &&
			resolvedMode === lastProcessedMode &&
			loaderRetrySignature === lastProcessedLoaderRetrySignature &&
			loaderOptionsSignature === lastProcessedLoaderOptionsSignature &&
			featuresSignature === lastProcessedFeaturesSignature
		) {
			return true;
		}

		// Past the no-op guard, so this call really does replace the rendered
		// elements. Commit while they are still mounted and connected: a response
		// still inside an element's debounce window reaches the host, and the
		// resulting session write lands before the renderer is torn down rather
		// than during it.
		commitPendingSessions(hostElement, { reason: "navigate", logger });

		const requestToken = beginLoadRequest();
		const commitIfCurrent = (commit: () => void): boolean => {
			if (!isCurrentLoadRequest(requestToken)) return false;
			commit();
			return true;
		};

		lastProcessedConfigSignature = configSignature;
		lastProcessedStrategy = normalizedStrategy;
		lastProcessedMode = resolvedMode;
		lastProcessedLoaderRetrySignature = loaderRetrySignature;
		lastProcessedLoaderOptionsSignature = loaderOptionsSignature;
		lastProcessedFeaturesSignature = featuresSignature;

		if (!currentConfig) {
			commitIfCurrent(() => {
				itemConfig = null;
				passageConfig = null;
				backendOrchestrator.noteConfigChanged();
				loading = true;
				error = null;
				bundleRetryStatus = null;
			});
			return true;
		}

		commitIfCurrent(() => {
			loading = true;
			error = null;
			bundleRetryStatus = null;
		});

		let stage = "start";
		let runtimeSupportErrorHint: string | null = null;
		try {
			stage = "parse-config";
			const parsedConfig =
				typeof currentConfig === "string" ? JSON.parse(currentConfig) : currentConfig;
			const normalizedInput = normalizeItemPlayerConfigInput(parsedConfig);

			stage = "validate-config";
			for (const [label, cfg] of [
				["item", normalizedInput.item],
				["passage", normalizedInput.passage],
			] as const) {
				if (!cfg) continue;
				assertPieConfigContract(cfg);
				const { warnings, bindingWarnings } = validatePieConfigContract(cfg);
				for (const warning of warnings) {
					logger.warn(`[pie-item-player] ${label}: ${warning}`);
				}
				if (bindingWarnings.length > 0) {
					const message = `${label} config: ${bindingWarnings.join(" | ")}`;
					logger.error(`[pie-item-player] ${message}`);
					trackItemPlayerError(message, {
						errorType: "ITEM_PLAYER_CONFIG_BINDING",
						recoverable: true,
						stage,
						configRole: label,
						...(typeof cfg.id === "string" ? { itemId: cfg.id } : {}),
					});
				}
			}

			stage = "normalize-config";
			const preparedItem = prepareConfigEntity(normalizedInput.item);
			const preparedPassage = normalizedInput.passage
				? prepareConfigEntity(normalizedInput.passage)
				: null;
			const transformedConfig = preparedItem.config;
			const transformedPassageConfig = preparedPassage?.config ?? null;
			const appliedFeatures = mergeAppliedFeatures(
				preparedItem.applied,
				preparedPassage?.applied ?? [],
			);
			const runtimeSupportCheck = normalizeRuntimeSupportCheck(
				loaderOptions?.runtimeSupportCheck,
				"off",
			);
			const effectiveRuntimeSupportCheck = shouldProbeRuntimeSupport(
				normalizedStrategy,
				runtimeSupportCheck,
			)
				? runtimeSupportCheck
				: "off";
			const runtimeSupportView = resolveEffectiveEsmView();
			const elementMap = aggregateElements([
				{ config: transformedConfig },
				...(transformedPassageConfig ? [{ config: transformedPassageConfig }] : []),
			]);
			assertElementPackagesAllowed(
				elementMap,
				itemPlayerElementPackagePolicy(loadInputs),
			);
			const runtimeSupportHints = await collectRuntimeSupportHints(
				elementMap,
				runtimeSupportView as RuntimeSupportView,
				effectiveRuntimeSupportCheck,
			);
			if (!isCurrentLoadRequest(requestToken)) return false;
			runtimeSupportErrorHint =
				runtimeSupportHints.unsupportedPackages.length > 0
					? ` Runtime support metadata indicates esm/${runtimeSupportView} is unsupported for ${runtimeSupportHints.unsupportedPackages.join(", ")}.`
					: null;

			// IIFE bundles read the renderer this installs on window. Preloaded
			// elements are ESM builds, which bring their own.
			if (normalizedStrategy === "iife") {
				stage = "math-rendering-init";
				// Its speech rules come from the configured ESM CDN as well.
				await initializeMathRendering({ assetRoot: esmAssetRoot });
				if (!isCurrentLoadRequest(requestToken)) return false;
			}

			if (normalizedStrategy === "preloaded") {
				stage = "preloaded-readiness";
				const bundleType = resolveBundleType();
				const expectedElements = mapExpectedRegistrationElements(
					elementMap,
					runtimeSupportView === "author" ? BundleType.editor : bundleType,
				);
				defineAuthoredPreloadedTags(expectedElements);
				// Throws `ElementAssertionError` naming each missing tag and the tags
				// its package is registered as. No loading, no fallback.
				assertRegistered(expectedElements);
				if (bundleType === BundleType.clientPlayer) {
					for (const tag of takeTagsWithoutController(Object.keys(expectedElements))) {
						logger.warn(missingControllerWarning(tag));
					}
				}
			} else if (normalizedStrategy === "iife") {
				stage = "iife-load";
				const bundleType = resolveBundleType();
				const expectedElements = mapExpectedRegistrationElements(
					elementMap,
					bundleType,
				);
				await ensureRegistered(expectedElements, {
					backend: buildIifeBackendConfig(bundleType, requestToken),
					elementPackagePolicy: itemPlayerElementPackagePolicy(loadInputs),
				});
			} else {
				stage = "esm-load";
				const view = resolveEffectiveEsmView();
				const expectedElements = mapEsmViewElements(
					elementMap,
					view,
				);
				await ensureRegistered(expectedElements, {
					backend: buildEsmBackendConfig(view),
					elementPackagePolicy: itemPlayerElementPackagePolicy(loadInputs),
				});
			}
			if (!isCurrentLoadRequest(requestToken)) return false;

			stage = "set-item-config";
			commitIfCurrent(() => {
				// Ahead of the render the config below starts.
				for (const detail of appliedFeatures) {
					handlePlayerEvent(
						new CustomEvent(FEATURE_DECISION_APPLIED_EVENT, { detail }),
					);
				}
				itemConfig = transformedConfig;
				passageConfig = transformedPassageConfig;
				backendOrchestrator.noteConfigChanged();
				loading = false;
				error = null;
				bundleRetryStatus = null;
			});
			return true;
		} catch (err: any) {
			if (!isCurrentLoadRequest(requestToken)) return false;
			const baseMessage = err?.message || String(err);
			const message = `${baseMessage}${runtimeSupportErrorHint || ""}`;
			commitIfCurrent(() => {
				error = `Error loading elements (${stage}): ${message}`;
				loading = false;
				bundleRetryStatus = null;
			});
			logger.error("[pie-item-player] failed loading:", err);
			const cause = describeRegistrationFailures(err);
			const detail = {
				code: "ITEM_PLAYER_LOAD_ERROR",
				message,
				recoverable: false,
				stage,
				strategy: normalizedStrategy,
				mode: resolvedMode,
				...(cause ? { cause } : {}),
			} satisfies PieItemPlayerErrorDetail;
			trackItemPlayerError(message, { ...detail, errorType: detail.code });
			itemFocus.failed();
			handlePlayerEvent(
				new CustomEvent(ITEM_PLAYER_PUBLIC_EVENTS.error, { detail }),
			);
			return false;
		}
	}

	// Requested before the first load runs, from its microtask. A scope that
	// answers later re-enters the load through the no-op guard.
	$effect(() => {
		if (!isBrowser) return;
		const localHost = hostElement;
		if (!localHost) return;
		const stop = untrack(() =>
			connectContextWithRetry(localHost, itemFeatureDecisionsContext, (value) => {
				const next = readItemFeatureDecisions(value, ITEM_FEATURE_APPLIERS);
				if (sameItemFeatureDecisions(next, featureDecisions)) return;
				featureDecisions = next;
			}),
		);
		return () => {
			stop();
			featureDecisions = {};
		};
	});

	// Everything `loadConfig` reads; a change to any of them queues a load.
	function configLoadInputs(): readonly unknown[] {
		return [
			effectiveConfig,
			normalizedStrategy,
			resolvedMode,
			resolvedIifeBundleHost,
			resolvedEsmCdnUrl,
			loaderRetrySignature,
			loaderOptions,
			allowedResize,
			itemFeatureInputs,
		];
	}

	$effect(() => {
		const inputs = configLoadInputs();
		const currentConfig = inputs[0];
		scheduledLoadInputs = inputs;
		const start: Promise<void> = new Promise((resolve) => {
			queueMicrotask(() => {
				untrack(() => {
					loadConfig(currentConfig);
				});
				if (scheduledLoadStart === start) scheduledLoadStart = null;
				resolve();
			});
		});
		scheduledLoadStart = start;
	});

	$effect(() => {
		const container = effectiveSession;
		const parsed = parseSessionProp(container);
		const shouldForceBackendReplacement =
			backendOrchestrator.hasPendingSessionReplacement();
		const controllerItemId = itemConfig?.id || "pie-item-player";
		untrack(() => {
			if (isSessionSwap(parsed)) {
				commitOutgoingSessions();
				// The elements announce afresh into the incoming session; a stale
				// baseline would promote their first announcements into it.
				announcedCompletion.clear();
			}
			appliedSessionContainer = container;
			const controller = ensureSessionController(controllerItemId, parsed);
			// Do not let metadata-only prop churn wipe user responses already in the controller.
			syncControllerSession(controller, parsed, {
				allowMetadataOverwrite: shouldForceBackendReplacement,
			});
			if (shouldForceBackendReplacement) {
				backendOrchestrator.markSessionReplacementApplied();
			}
		});
	});

	const allowedStyleOriginList = $derived(
		parseAllowedStyleOrigins(allowedStyleOrigins),
	);

	$effect(() => {
		if (!isBrowser) return;

		const requestedUrls =
			typeof externalStyleUrls === "string"
				? externalStyleUrls.split(",").map((url) => url.trim())
				: [];
		const configuredStylesheets = itemConfig?.resources?.stylesheets;
		if (Array.isArray(configuredStylesheets)) {
			for (const resource of configuredStylesheets) {
				if (typeof resource?.url === "string") {
					requestedUrls.push(resource.url);
				}
			}
		}

		const abortController = new AbortController();
		const releases = new Set<() => void>();
		const resolvedUrls = new Set<string>();
		const currentScopeClass = stylesheetScopeClass;
		for (const url of requestedUrls) {
			if (!url) continue;
			const diagnosticUrl = describeExternalStyleUrl(url, window.location.href);
			const validation = validateExternalStyleUrl(url, {
				baseUrl: window.location.href,
				allowedOrigins: allowedStyleOriginList,
			});
			if (!validation.ok) {
				logger.error(
					`[pie-item-player] ${validation.message} (url=${diagnosticUrl})`,
				);
				continue;
			}

			const resolvedUrl = validation.resolvedUrl.toString();
			if (resolvedUrls.has(resolvedUrl)) continue;
			resolvedUrls.add(resolvedUrl);
			if (validation.resolvedUrl.origin !== window.location.origin) {
				// Cross-origin stylesheets may block fetch() without CORS headers.
				// Keep the existing unscoped link path for host-opted-in origins.
				ensureCrossOriginExternalStyle(document, url, resolvedUrl);
				continue;
			}

			void acquireScopedExternalStyle({
				document,
				resolvedUrl,
				scopeClass: currentScopeClass,
				signal: abortController.signal,
				sourceUrl: url,
				allowedOrigins: allowedStyleOriginList,
			})
				.then((release) => {
					if (!release) return;
					if (abortController.signal.aborted) {
						release();
						return;
					}
					releases.add(release);
				})
				.catch((err) => {
					if (!abortController.signal.aborted) {
						// The reasons the loader and fetch give name no URL or content.
						logger.error(
							`Failed to load external stylesheet: ${diagnosticUrl}`,
							err instanceof Error ? err.message : String(err),
						);
					}
				});
		}

		return () => {
			abortController.abort();
			for (const release of releases) release();
			releases.clear();
		};
	});

	// Reports the player's own events to the instrumentation provider, through the
	// same bridge the section, toolkit and assessment players attach.
	$effect(() => {
		if (!hostElement) return;
		const localHost = hostElement;
		return attachInstrumentationEventBridge({
			host: localHost,
			instrumentationProvider: resolvedInstrumentationProvider,
			component: "pie-item-player",
			eventMap: ITEM_INSTRUMENTATION_EVENT_MAP,
			staticAttributes: {
				instrumentationLayer: "item",
			},
			// `handlePlayerEvent` re-dispatches from the host element, so a mapped
			// event targeted anywhere else came from a nested player rather than
			// this one.
			shouldTrackEvent: (event: Event) => event.target === localHost,
			debug: debugEnabled,
		});
	});

	// The ESM loader forwards the MathJax adapter's page events; under
	// `preloaded` no loader runs, so the player does, on the same terms.
	$effect(() => {
		if (normalizedStrategy !== "preloaded" || !loaderConfig?.trackPageActions) return;
		if (typeof window === "undefined") return;
		const provider = resolvedInstrumentationProvider;
		return forwardMathjaxEvents(window, () =>
			provider?.isReady() ? provider : undefined,
		);
	});

	$effect(() => {
		const cfg = itemConfig;
		if (showBottomBorder && env.mode === "evaluate" && cfg?.elements) {
			tick().then(() => {
				const elementTags = Object.keys(cfg.elements);
				for (const tag of elementTags) {
					const elements = hostElement?.querySelectorAll(tag) ?? [];
					for (const el of elements) {
						if (el instanceof HTMLElement) {
							el.style.borderBottom =
								"1px solid var(--pie-border-light, #ddd)";
							el.style.paddingBottom = "20px";
							el.style.marginBottom = "20px";
						}
					}
				}
			});
		}
	});

	const handlePlayerEvent = (event: CustomEvent) => {
		// A durable save supersedes the device-local draft.
		if (event.type === "backend-session-saved") {
			activeSessionSnapshot?.clear();
			pendingSessionSnapshot = null;
		}
		const newEvent = new CustomEvent(event.type, {
			detail: event.detail,
			bubbles: true,
			composed: true,
		});
		// Bubbling and composed from the inner root div, so listeners on
		// <pie-item-player> receive it. During the teardown commit
		// `playerEventTarget` is the custom element, since the div may already be
		// detached.
		(playerEventTarget ?? hostElement)?.dispatchEvent(newEvent);
	};

	// `<pie-player>` kept the host's `session` property live, and hosts read the
	// response off it. `ItemController` owns the session here, so the property is
	// kept current by projecting onto it: one direction, controller to host, and
	// before the event, so a host reading the property inside its own
	// `session-changed` handler sees the response. A `session` passed as a JSON
	// attribute has no object to project onto and is skipped.
	function publishSessionToHostProp(nextSession: unknown): void {
		try {
			projectSessionIntoHostContainer(
				outgoingSessionContainer ?? session,
				nextSession,
			);
		} catch (error) {
			logger.warn(
				"[pie-item-player] could not project the session onto the host container",
				error,
			);
		}
	}

	// The other half of the legacy contract: `findOrAddSession` created an entry
	// per model as the item rendered, so `data[0]` existed before the learner
	// answered.
	function seedHostSessionEntriesForItem(): void {
		const models = (itemConfig?.models ?? []) as Array<{ id?: unknown }>;
		const ids = models
			.map((model) => (typeof model?.id === "string" ? model.id : ""))
			.filter((id) => id.length > 0);
		if (ids.length === 0) {
			return;
		}
		try {
			ensureHostSessionEntries(session, ids);
		} catch (error) {
			logger.warn(
				"[pie-item-player] could not seed host session entries",
				error,
			);
		}
	}

	function currentSessionContainer(): { id: string; data: unknown[] } {
		const normalized = normalizeItemSessionContainer(parseSessionProp(effectiveSession));
		if (!sessionController) {
			return normalized as { id: string; data: unknown[] };
		}
		return sessionController.getSession() as { id: string; data: unknown[] };
	}

	/**
	 * Identity a snapshot is keyed by. `backend.delivery` owns it, so a draft is
	 * only ever offered back to the sitting that wrote it. Without a delivery
	 * `sessionId` there is no snapshot at all: the item id alone is the same for
	 * every learner, and a shared device would offer one student's draft to the
	 * next. A host driving the player by props opts in with an explicit
	 * `sessionSnapshot.key`.
	 */
	function snapshotIdentity(): {
		itemId: string;
		sessionId: string;
		assignmentId: string;
	} {
		const delivery = (
			backend as {
				delivery?: {
					itemId?: string;
					sessionId?: string;
					assignmentId?: string;
				};
			} | null
		)?.delivery;
		return {
			itemId: delivery?.itemId || itemConfig?.id || "",
			sessionId: delivery?.sessionId || "",
			assignmentId: delivery?.assignmentId || "",
		};
	}

	function writeSessionSnapshot(): void {
		if (!activeSessionSnapshot || holdsCorrectResponses()) return;
		try {
			activeSessionSnapshot.write(currentSessionContainer());
		} catch (errorValue) {
			logger.warn("[pie-item-player] session snapshot write failed", errorValue);
		}
	}

	// A crash or an OS kill fires nothing, so the snapshot is the only recovery
	// path left. It is offered, never applied: a shared device makes a stored
	// draft indistinguishable from a previous student's, and only the host can
	// tell those apart.
	$effect(() => {
		const snapshotConfig = sessionSnapshot;
		const identity = snapshotIdentity();
		untrack(() => {
			const snapshot = createSessionSnapshot({
				config: snapshotConfig,
				identity,
			});
			activeSessionSnapshot = snapshot;
			if (!snapshot || snapshot.key === offeredSnapshotKey) return;
			offeredSnapshotKey = snapshot.key;
			const stored = snapshot.read();
			if (!stored) return;
			// Held as well as announced: the event fires once, and a host that
			// binds its listener a tick after setting the attribute would
			// otherwise lose the recovery with nothing to ask.
			pendingSessionSnapshot = stored;
			handlePlayerEvent(
				new CustomEvent("session-snapshot-available", {
					detail: {
						key: stored.key,
						session: stored.session,
						timestamp: stored.timestamp,
					},
				}),
			);
		});
	});

	// The seams above only fire when something replaces or removes the player.
	// Closing the tab, navigating away or an OS reclaiming a backgrounded tab
	// removes nothing, so the commit has to hang off the page lifecycle as well.
	$effect(() => {
		if (!isBrowser) return;
		const localHost = hostElement;
		if (!localHost) return;
		return bindPageLifecycleCommit({
			root: () => localHost,
			onHidden: () => {
				writeSessionSnapshot();
				// The session is snapshotted synchronously here; the request itself
				// goes out one queue turn later, which `keepalive` is what makes
				// survivable - it is allowed to outlive the document. The built-in
				// client module is already resolved by then, since the load went
				// through it. A host `auth.getToken()` is the one unbounded hop on
				// this path, and it belongs to the host.
				backendOrchestrator.flushPendingSave({ keepalive: true });
			},
			logger,
		});
	});

	// Focus leaving the player is the learner moving on, and the last moment the
	// item they answered is still the host's current one. A deferred notification
	// delivered now reaches the host before whatever the learner clicked or keyed
	// changes the host's state; left to a commit seam it would arrive after.
	// WebKit reports no `relatedTarget` for a click on a button it does not
	// focus, so a missing one counts as leaving.
	$effect(() => {
		if (!isBrowser) return;
		const localHost = hostElement;
		if (!localHost) return;
		const onFocusOut = (event: FocusEvent) => {
			const next = event.relatedTarget;
			if (next instanceof Node && localHost.contains(next)) return;
			flushPendingSessionNotifications(localHost, { logger });
		};
		localHost.addEventListener("focusout", onFocusOut);
		return () => localHost.removeEventListener("focusout", onFocusOut);
	});

	// How the elements commit a response while it is still being typed. The host
	// sets one delay for the player and every element inside it reads it from
	// `sessionCommitContext`; unset leaves each element its own default.
	const sessionCommitContextValue = $derived(
		resolveSessionCommitContextValue(idleSaveDelayMs),
	);
	let sessionCommitContextProvider: ReturnType<
		typeof provideSessionCommitContext
	> | null = null;
	$effect(() => {
		if (!isBrowser) return;
		const localHost = hostElement;
		if (!localHost) return;
		const provider = untrack(() =>
			provideSessionCommitContext(localHost, sessionCommitContextValue),
		);
		sessionCommitContextProvider = provider;
		return () => {
			provider.disconnect();
			if (sessionCommitContextProvider === provider) {
				sessionCommitContextProvider = null;
			}
		};
	});
	$effect(() => {
		const value = sessionCommitContextValue;
		untrack(() => sessionCommitContextProvider?.setValue(value));
	});

	// The interface locale, on the host-neutral channel the elements read
	// (`interfaceLocaleContext`): the host's requested tag, which elements
	// resolve against their own catalogs, from the moment `locale` is set and
	// whatever the players' own catalog load does. The version counter
	// covers a supplied provider's request moving. A new object only when the
	// tag changes, so subscribers are not re-fired by every catalog load.
	const interfaceLocaleTag = $derived.by(() => {
		void interfaceI18nVersion;
		return requestedInterfaceLocale({ locale, i18n: interfaceI18n });
	});
	const interfaceLocaleContextValue = $derived<InterfaceLocaleContextValue>({
		locale: interfaceLocaleTag,
		direction: localeDirection(interfaceLocaleTag),
	});
	// Answered only once a host chose the locale (`hostChoseInterfaceLocale`
	// has the invariant): until then an element labels its chrome in the
	// language its item declares. Inside a section `i18n` is the toolkit's
	// provider, so this player answers only what the toolkit above it would.
	let answersInterfaceLocale = $state(false);
	$effect(() => {
		void interfaceI18nVersion;
		if (hostChoseInterfaceLocale({ locale, i18n })) {
			answersInterfaceLocale = true;
		}
	});
	let interfaceLocaleContextProvider: ReturnType<
		typeof provideInterfaceLocaleContext
	> | null = null;
	$effect(() => {
		if (!isBrowser) return;
		const localHost = hostElement;
		if (!localHost || !answersInterfaceLocale) return;
		const provider = untrack(() =>
			provideInterfaceLocaleContext(localHost, interfaceLocaleContextValue),
		);
		interfaceLocaleContextProvider = provider;
		return () => {
			provider.disconnect();
			if (interfaceLocaleContextProvider === provider) {
				interfaceLocaleContextProvider = null;
			}
		};
	});
	$effect(() => {
		const value = interfaceLocaleContextValue;
		untrack(() => interfaceLocaleContextProvider?.setValue(value));
	});

	function refreshMountedElements(config: ConfigEntity): void {
		void updatePieElements(
			config,
			rendererSession,
			elementEnv(),
			hostElement ?? undefined,
			handleElementSessionUpdate,
			resolveBundleType(),
		);
	}

	/**
	 * The DOM half of a delivery model refresh: the orchestrator decides whether
	 * a result still applies, this commits it to the rendered elements.
	 */
	async function applyRefreshedBackendConfigs(
		refresh: DeliveryModelRefreshConfigResult,
	): Promise<void> {
		// Refreshed models arrive as the backend holds them, without the item
		// features the load wrote.
		const inputs = untrack(() => itemFeatureInputs);
		itemConfig = refresh.itemConfig
			? applyItemFeatures(refresh.itemConfig, inputs, ITEM_FEATURE_APPLIERS).config
			: refresh.itemConfig;
		passageConfig = refresh.passageConfig
			? applyItemFeatures(refresh.passageConfig, inputs, ITEM_FEATURE_APPLIERS)
					.config
			: refresh.passageConfig;
		await tick();
		if (refresh.itemChanged && itemConfig) {
			refreshMountedElements(itemConfig);
		}
		if (refresh.passageChanged && passageConfig) {
			refreshMountedElements(passageConfig);
		}
	}

	export async function loadFromBackend(scope: "delivery" | "authoring" = "delivery"): Promise<void> {
		return backendOrchestrator.load(scope);
	}

	/**
	 * The snapshot offered by `session-snapshot-available`, if one was found.
	 *
	 * Still held after the event fires, so a host that attached its listener
	 * late can still recover. Applying it is the host's decision.
	 */
	export function getPendingSessionSnapshot(): SessionSnapshotRecord | null {
		return pendingSessionSnapshot;
	}

	/**
	 * Commit every mounted element's pending `session-changed` now.
	 *
	 * For a host that unmounts the player itself: called while the player is
	 * still in the document, the events reach a `document`-level listener, which
	 * the player's own teardown cannot do.
	 */
	export function commitPendingElementSessions(): void {
		commitPendingSessions(hostElement, { reason: "teardown", logger });
	}

	export async function saveSession(): Promise<void> {
		return backendOrchestrator.saveSession();
	}

	export async function score(options?: BackendScoreOptions): Promise<unknown> {
		return backendOrchestrator.score(options);
	}

	export async function saveContent(
		options?: BackendSaveContentOptions,
	): Promise<string> {
		return backendOrchestrator.saveContent(options);
	}

	export async function releaseContent(
		options?: BackendAuthoringReleaseOptions,
	): Promise<string> {
		return backendOrchestrator.releaseContent(options);
	}

	// Local browser scoring: one result slot per scored model.
	export async function provideScore(): Promise<false | any[]> {
		const cfg = itemConfig;
		if (!cfg?.models?.length) {
			return false;
		}
		const currentEnv = elementEnv();
		const { results } = await scorePieItem(cfg, rendererSession, {
			container: hostElement ?? document,
			env: {
				...currentEnv,
				mode: "evaluate",
				partialScoring: currentEnv.partialScoring,
			},
			includeMissingResults: true,
			bundleType: resolveBundleType(),
		});
		return results;
	}

	function applyItemConfigModelUpdate(
		update: Record<string, any>,
		reset = false,
	): ConfigEntity {
		if (!itemConfig) {
			throw new Error("Cannot update element model before the item config has loaded.");
		}
		const updateId = typeof update?.id === "string" ? update.id : "";
		if (!updateId) {
			throw new Error("A model update requires update.id.");
		}
		const modelIndex = itemConfig.models?.findIndex((model) => model.id === updateId) ?? -1;
		if (modelIndex < 0) {
			throw new Error(`No PIE model found for id "${updateId}".`);
		}

		const currentModel = itemConfig.models[modelIndex];
		const nextModels = [...itemConfig.models];
		nextModels[modelIndex] = reset
			? {
					...update,
					id: currentModel.id,
					element: currentModel.element,
				}
			: {
					...currentModel,
					...update,
					id: currentModel.id,
					element: currentModel.element,
				};
		const nextConfig = {
			...itemConfig,
			models: nextModels,
		};
		itemConfig = nextConfig;
		return nextConfig;
	}

	function handleModelUpdated(detail: unknown) {
		const detailObj =
			detail && typeof detail === "object"
				? (detail as { update?: unknown; reset?: unknown })
				: null;
		if (detailObj?.update && typeof detailObj.update === "object") {
			try {
				applyItemConfigModelUpdate(
					detailObj.update as Record<string, any>,
					detailObj.reset === true,
				);
			} catch (errorValue) {
				logger.warn("[pie-item-player] ignored model-updated state sync:", errorValue);
			}
		}
		handlePlayerEvent(new CustomEvent("model-updated", { detail }));
	}

	export async function validateModels(): Promise<{ hasErrors: boolean; validatedModels: any[] }> {
		if (resolvedMode !== "author") {
			return { hasErrors: false, validatedModels: [] };
		}
		if (typeof rendererElement?.validateModels !== "function") {
			throw new Error("Cannot validate models before the authoring player has loaded.");
		}
		return rendererElement.validateModels();
	}

	// An element controller persisted derived, non-response state (e.g. a shuffled
	// choice order). Write it back to the authoritative session so future prop
	// updates/remounts reuse it instead of regenerating it, and project it
	// onto the host's container. It dispatches no event of its own, as under the
	// legacy player, which gave controllers no `updateSession`: the next
	// `session-changed` carries it, with the announcing element's own `complete`.
	// Do not bump sessionRevision: the in-flight element already has the order, and
	// forcing an immediate re-render would re-trigger the controller update path.
	const handleElementSessionUpdate = (
		elementId: string,
		_elementName: string,
		properties: Record<string, unknown>,
	) => {
		const controller = ensureSessionController(
			itemConfig?.id || "pie-item-player",
			parseSessionProp(effectiveSession),
		);
		const beforeSignature = sessionSignature;
		const merged = controller.mergeElementSession(elementId, properties, {
			persist: false,
		});
		const nextSignature = JSON.stringify(merged);
		if (nextSignature === beforeSignature) {
			return;
		}
		sessionSignature = nextSignature;
		publishSessionToHostProp(merged);
		derivedStateUnannounced = true;
	};

	function componentForElement(elementId: string | undefined): string | undefined {
		const models = [
			...((itemConfig?.models ?? []) as Array<{ id?: unknown; element?: unknown }>),
			...((passageConfig?.models ?? []) as Array<{ id?: unknown; element?: unknown }>),
		];
		const model = elementId
			? models.find((candidate) => candidate.id === elementId)
			: models.length === 1
				? models[0]
				: undefined;
		return typeof model?.element === "string" ? model.element : undefined;
	}

	function completionKey(detail: Record<string, unknown>): string {
		return typeof detail.elementId === "string" && detail.elementId
			? detail.elementId
			: typeof detail.component === "string"
				? detail.component
				: "";
	}

	// Whether `detail` announces a `complete` other than the one its element last
	// announced to the host. An element's first announcement moves nothing.
	function completionMoved(detail: Record<string, unknown>): boolean {
		const key = completionKey(detail);
		return (
			typeof detail.complete === "boolean" &&
			announcedCompletion.has(key) &&
			announcedCompletion.get(key) !== detail.complete
		);
	}

	const emitSessionChanged = (
		detail: Record<string, unknown>,
		session: CanonicalItemSessionContainer,
	) => {
		const canonical = withContractMetadata(detail, session, componentForElement);
		if (typeof canonical.complete === "boolean") {
			announcedCompletion.set(completionKey(canonical), canonical.complete);
		}
		handlePlayerEvent(new CustomEvent("session-changed", { detail: canonical }));
	};

	const handleSessionChanged = (detail: unknown) => {
		const controllerItemId = itemConfig?.id || "pie-item-player";
		const controller = ensureSessionController(
			controllerItemId,
			parseSessionProp(effectiveSession),
		);
		const forwarding = resolveSessionChangedForwarding({
			detail,
			itemId: controllerItemId,
			currentSession: controller.getSession(),
			currentSignature: sessionSignature,
		});
		if (forwarding.action === "ignore") {
			return;
		}
		correctResponsesAnnounced =
			forwarding.detail.sessionSource === "correct-response";
		if (forwarding.changed) {
			const nextSession = controller.setSession(forwarding.session, {
				persist: false,
				allowMetadataOverwrite: false,
			});
			sessionSignature = JSON.stringify(nextSession);
			sessionRevision += 1;
			derivedStateUnannounced = false;
			publishSessionToHostProp(nextSession);
			emitSessionChanged({ ...forwarding.detail, session: nextSession }, nextSession);
			writeSessionSnapshot();
			backendOrchestrator.scheduleAutosave();
			return;
		}
		// A change of `complete` alone is a session change: a host may skip
		// metadata-only changes, and one gating on `complete` then never sees the
		// element complete. So is a write-back the host was not told of.
		if (derivedStateUnannounced || completionMoved(forwarding.detail)) {
			derivedStateUnannounced = false;
			const { intent: _intent, ...metadata } = forwarding.detail;
			const current = controller.getSession();
			emitSessionChanged({ ...metadata, session: current }, current);
			return;
		}
		emitSessionChanged(forwarding.detail, controller.getSession());
	};
</script>

<div
	class="pie-item-player {scopeClass} {additionalStylesheetScopeClass}"
	data-pie-content
	bind:this={hostElement}
>
	{#if error}
		<div
			class="pie-player-error"
			style="
				padding: 20px;
				margin: 20px;
				border-radius: 4px;
				font-family: sans-serif;
			"
		>
			<h3 style="margin: 0 0 10px 0">{interfaceMessages.t("player.configurationError")}</h3>
			<p style="margin: 0">{error}</p>
		</div>
	{:else if loading || !itemConfig}
		<div class="pie-item-player-loading">
			<PieSpinner />
			{#if bundleBuildWarning}
				<p
					class="pie-item-player-build-warning"
					role="status"
					aria-live="polite"
					aria-atomic="true"
				>
					{bundleBuildWarning}
				</p>
			{/if}
		</div>
	{:else}
		<div class="pie-player-item-container {resolvedContainerClass}">
			{#key rendererKey}
				<PieItemRenderer
					bind:this={rendererElement}
					{itemConfig}
					passageConfig={renderStimulus ? passageConfig : null}
					env={elementEnv()}
					session={rendererSession}
					{addCorrectResponse}
					{allowedResize}
					{passageLayout}
					customClassName={scopeClass}
					passageContainerClass={resolvedPassageContainerClass}
					baseHeadingLevel={resolvedBaseHeadingLevel}
					{includeSrHeading}
					i18n={interfaceMessages}
					bundleType={resolveBundleType()}
					{loaderConfig}
					{markupMathAssetRoot}
					mode={resolvedMode}
					authoringBackend={authoringBackend}
					{trustMarkup}
					sanitizeMarkup={sanitizeMarkup ?? undefined}
					configuration={typeof configuration === "string"
						? JSON.parse(configuration)
						: configuration}
					onInsertImage={effectiveOnInsertImage ?? undefined}
					onDeleteImage={effectiveOnDeleteImage ?? undefined}
					onInsertSound={effectiveOnInsertSound ?? undefined}
					onDeleteSound={effectiveOnDeleteSound ?? undefined}
					onLoadComplete={(detail: unknown) => {
						seedHostSessionEntriesForItem();
						reportDirectionMismatch();
						// Ahead of the event, so a host's `load-complete` listener can
						// call `focus()`.
						settledRenderer = { renderer: rendererElement, failed: false };
						itemFocus.loaded();
						handlePlayerEvent(new CustomEvent("load-complete", { detail }));
					}}
					onPlayerError={(detail: PieItemPlayerErrorDetail) => {
						if (detail?.recoverable !== true) {
							settledRenderer = { renderer: rendererElement, failed: true };
							itemFocus.failed();
						}
						handlePlayerEvent(
							new CustomEvent(ITEM_PLAYER_PUBLIC_EVENTS.error, { detail }),
						);
					}}
					onSessionChanged={(detail: unknown) => handleSessionChanged(detail)}
					onElementSessionUpdate={handleElementSessionUpdate}
					onModelUpdated={(detail: unknown) => handleModelUpdated(detail)}
					onModelLoaded={(detail: unknown) =>
						handlePlayerEvent(new CustomEvent("model-loaded", { detail }))}
					onCorrectResponsesPopulated={(detail: unknown) =>
						handlePlayerEvent(
							new CustomEvent("correct-responses-populated", { detail }),
						)}
				/>
			{/key}
		</div>
	{/if}
</div>

<style>
	:host {
		display: block;
	}

	:global(.pie-item-player) {
		width: 100%;
	}

	:global(.pie-player-item-container) {
		width: 100%;
	}

	/* The spinner's scrim is absolutely positioned at z-index 9999. Positioning
	   this box contains the scrim to the player, and isolating it keeps that
	   z-index from covering host UI layered over the player. The height leaves
	   room for the ring and its glow before any build warning appears. */
	.pie-item-player-loading {
		position: relative;
		isolation: isolate;
		min-height: 120px;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 12px;
	}

	.pie-item-player-build-warning {
		margin: 0;
		/* A learner can be the one reading this, so it follows the accommodation
		   like any other text. Stated explicitly rather than left to inherit from
		   the scaled host, to match the other content-path rules. */
		font-size: calc(0.95rem * var(--pie-font-scale, 1));
		color: var(--pie-missing, #9a6700);
		text-align: center;
	}

	/*
	 * Fixed red encoding, folded into the palette once a scheme asks for one: exact
	 * pinned values at 0% collapse, which is every Base Theme. The ink collapses to
	 * `--pie-text` rather than `--pie-incorrect`, which pairs with this tint at only
	 * 4.14:1 under Black on White; the tint is roughly 1.1:1 from the page, so the
	 * `--pie-incorrect` edge is what marks the banner out. Kept in step with the
	 * same rule in `players-shared`'s `PieItemPlayer`.
	 */
	.pie-player-error {
		border: 2px solid
			color-mix(
				in srgb,
				var(--pie-incorrect, #d32f2f) var(--pie-fixed-hue-collapse, 0%),
				#d32f2f
			);
		background-color: color-mix(
			in srgb,
			var(--pie-incorrect-secondary, #ffebee) var(--pie-fixed-hue-collapse, 0%),
			#ffebee
		);
		color: color-mix(
			in srgb,
			var(--pie-text, #c62828) var(--pie-fixed-hue-collapse, 0%),
			#c62828
		);
	}
</style>
