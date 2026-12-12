<svelte:options
	customElement={{
		tag: "pie-section-player-items-pane",
		// Keep light DOM so rendered item content can inherit assessment/runtime styles.
		shadow: "none",
	}}
/>

<!--
@component
Items pane of a section player: renders the item cards of the current composition and runs the section's element pre-warm. It takes no attributes or properties: it reads the section player it sits in from a context the kernel publishes, so it renders at any depth below one and renders nothing outside one. Only the first connected items pane of a section player renders.

@fires {CustomEvent<FrameworkErrorModel>} framework-error - When the element pre-warm fails and the section player has no toolkit coordinator to report it through.
-->

<script lang="ts">
	import { onMount, untrack } from "svelte";
	import type {
		AssessmentToolkitRuntimeContext,
		SectionItemScorer,
		ToolbarItem,
	} from "@pie-players/pie-assessment-toolkit";
	import {
		connectToolRuntimeContext,
		toFrameworkErrorModel,
	} from "@pie-players/pie-assessment-toolkit";
	import { resolveInterfaceI18n } from "@pie-players/pie-players-shared/i18n/provider";
	import "../section-player-item-card-element.js";
	import type { ItemEntity } from "@pie-players/pie-players-shared/types";
	import {
		installNdsIconButtonAssets,
		isNdsIconButtonDefined,
		loadNdsIconButton,
	} from "@pie-players/pie-players-shared/ui/fontawesome";
	import { usePromise } from "@pie-players/pie-players-shared/ui/use-promise";
	import { EMPTY_COMPOSITION } from "./composition.js";
	import {
		buildBackendConfigFromProps,
		describeBundleHost,
		describeBundleType,
		formatElementLoadError,
		getPreloadLogger,
		PreloadStageError,
		type PreloadStage,
		toErrorMessage,
		warmupSectionElements,
	} from "./player-preload.js";
	import {
		DEFAULT_SECTION_BASE_HEADING_LEVEL,
		getCanonicalItemId,
		getItemTryView,
		getItemPlayerParams,
		getItemSettings,
		getTimedMediaItemView,
	} from "./section-player-view-state.js";
	import {
		connectSectionPlayerLayoutContext,
		type SectionPlayerLayoutContext,
		type SectionPlayerPaneWarmup,
	} from "./section-player-layout-context.js";

	const NO_ITEMS: ItemEntity[] = [];
	const NO_ENTRIES: Record<string, never> = {};
	const NO_BUTTONS: ToolbarItem[] = [];

	const paneHost = $host<HTMLElement>();
	let layout = $state.raw<SectionPlayerLayoutContext | null>(null);

	$effect(() =>
		connectSectionPlayerLayoutContext(paneHost, (value) => {
			layout = value;
		}),
	);

	// Through `$derived`, which keeps the function's identity across republishes,
	// so the pane registers once rather than once per layout value.
	const registerPane = $derived(layout?.registerPane ?? null);
	$effect(() => registerPane?.("items", paneHost));

	// The one items pane of this section player that renders; any other renders
	// nothing and runs no pre-warm.
	const active = $derived(layout?.activePanes.items === paneHost);
	const items = $derived(layout?.items ?? NO_ITEMS);
	const compositionModel = $derived(layout?.compositionModel ?? EMPTY_COMPOSITION);
	const resolvedPlayerEnv = $derived(layout?.resolvedPlayerEnv ?? NO_ENTRIES);
	const resolvedPlayerAttributes = $derived(
		layout?.resolvedPlayerAttributes ?? NO_ENTRIES,
	);
	const resolvedPlayerProps = $derived(layout?.resolvedPlayerProps ?? NO_ENTRIES);
	const playerStrategy = $derived(layout?.playerStrategy ?? "preloaded");
	const baseHeadingLevel = $derived(
		layout?.baseHeadingLevel ?? DEFAULT_SECTION_BASE_HEADING_LEVEL,
	);
	const itemToolbarTools = $derived(layout?.itemToolbarTools ?? "");
	const toolRegistry = $derived(layout?.toolRegistry ?? null);
	const hostButtons = $derived(layout?.itemHostButtons ?? NO_BUTTONS);
	const preloadedRenderables = $derived(layout?.preloadedRenderables ?? NO_ITEMS);
	// Echoed on each readiness report so the kernel counts it only for the
	// composition it holds. The warmup is keyed on `renderablesFingerprint`
	// below.
	const preloadedRenderablesSignature = $derived(
		layout?.preloadedRenderablesSignature ?? "",
	);
	const componentTag = $derived(
		layout?.componentTag ?? "pie-section-player-items-pane",
	);
	const preloadEnabled = $derived(layout?.preloadEnabled ?? true);
	const checkControlEnabled = $derived(layout?.checkControlEnabled ?? true);
	const reportWarmup = $derived(layout?.reportWarmup ?? null);

	const logger = $derived(getPreloadLogger(componentTag));

	/*
	 * The element set of each renderable, as its id and `tag=package` pairs.
	 * ElementLoader dedupes concurrent identical requests on its own; this
	 * fingerprint keeps `usePromise`'s input stable, so prop churn that changes
	 * no element (current-item index, session data, controller events) does not
	 * drop `elementsLoaded` back to `pending` and remount the items pane, which
	 * flashes "Loading section content…" and breaks focus and shell identity.
	 *
	 * Built inline because `preloadedRenderables` are unwrapped `ItemEntity`
	 * values and `getRenderablesSignature` expects each entry to carry an
	 * `entity` wrapper. Fed these, it reduces to the list length and hides
	 * element-set changes, such as a section swap that adds `pie-passage`, from
	 * the warmup; under `strategy="preloaded"` the cached resolved promise must
	 * invalidate when the tag set changes.
	 */
	const renderablesFingerprint = $derived(
		JSON.stringify(
			preloadedRenderables.map((renderable: ItemEntity, index: number) => {
				const entity = ((renderable ?? {}) as unknown) as Record<string, unknown>;
				const id =
					typeof entity.id === "string" && entity.id
						? entity.id
						: `renderable-${index}`;
				const elements =
					(entity.config as Record<string, unknown> | undefined)?.elements ?? {};
				const elementsSignature = Object.entries(
					elements as Record<string, unknown>,
				)
					.filter(
						([tag, pkg]) =>
							tag.length > 0 &&
							typeof pkg === "string" &&
							pkg.length > 0,
					)
					.sort(([a], [b]) => a.localeCompare(b))
					.map(([tag, pkg]) => `${tag}=${pkg}`)
					.join(",");
				return `${id}:${elementsSignature}`;
			}),
		),
	);

	// The reactive key for the warmup call: only the inputs that alter the
	// `ensureRegistered` request, which are the strategy, the element-set
	// fingerprint, and the player props that pick the bundle, view and host.
	// The `iife-bundle-host` attribute reaches the warmup in `loaderOptions`.
	const warmupInputsSignature = $derived(
		JSON.stringify({
			active,
			preloadEnabled,
			strategy: playerStrategy,
			renderables: renderablesFingerprint,
			mode: resolvedPlayerProps.mode ?? null,
			hosted: resolvedPlayerProps.hosted ?? null,
			loaderOptions: resolvedPlayerProps.loaderOptions ?? null,
		}),
	);

	/*
	 * `usePromise` turns the async factory into a reactive
	 * `{ status: "idle" | "pending" | "resolved" | "rejected" }` value that
	 * invalidates on signature change and ignores late resolutions from stale
	 * invocations, so a section swap cannot apply a stale warmup.
	 *
	 * Reactive dep: `warmupInputsSignature` only. The factory reads the live prop
	 * values inside `untrack(...)` so churn on those same props (a parent
	 * re-render on a composition update) does not retrigger it.
	 */
	const readiness = usePromise(() => {
		// Establish the single reactive dep.
		// biome-ignore lint/correctness/noUnusedExpressions: track signature
		warmupInputsSignature;
		// Idle, so an inactive pane neither reports loaded nor keeps its cards
		// mountable for when it takes over.
		if (!untrack(() => active)) return null;
		// `policies.preload.enabled === false` short-circuits the warmup
		// pipeline. Items still mount and item-players register their own
		// elements on demand; we just skip the section-level pre-warm.
		if (!preloadEnabled) {
			return untrack(() => Promise.resolve());
		}
		return untrack(() =>
			warmupSectionElements({
				strategy: playerStrategy,
				renderables: preloadedRenderables,
				resolvedPlayerProps,
				logger,
				onBundleRetryStatus: (status) => {
					// Every IIFE bundle-build retry transition (retrying, completed,
					// timeout, cancelled) goes out as `element-preload-retry`, so a
					// host drives its "bundle still building" show/hide UI from one
					// stream.
					const backendForTelemetry = telemetryBackend();
					const retryDelayMs = Math.max(status.retryDelayMs ?? 0, 1);
					const maxRetries = Math.max(
						1,
						Math.ceil(status.timeoutMs / retryDelayMs),
					);
					layout?.reportPreloadRetry(paneHost, {
						componentTag,
						stage: "iife-load",
						attempt: status.attempt,
						maxRetries,
						error: status.reason ?? status.state,
						strategy: playerStrategy,
						bundleType: describeBundleType(backendForTelemetry),
						bundleHost: describeBundleHost(backendForTelemetry),
						renderablesCount: preloadedRenderables.length,
					});
				},
			}),
		);
	});

	const elementsLoaded = $derived(readiness.current.status === "resolved");
	const warmup = $derived<SectionPlayerPaneWarmup>(
		elementsLoaded
			? "loaded"
			: readiness.current.status === "rejected"
				? "failed"
				: "pending",
	);

	/*
	 * Whether the cards may stay in the DOM, which is not the same question as
	 * whether the warmup is currently resolved.
	 *
	 * The warmup signature carries inputs that change the *bundle request* but
	 * not the *element set* — `hosted`, `mode`, `loaderOptions`. Enabling a
	 * delivery backend at runtime flips `hosted` to `true`, which re-warms; tearing
	 * the cards down for it would recreate every item player, discarding
	 * in-progress session state and making each item POST its delivery load
	 * twice.
	 *
	 * So the placeholder is for a first paint and for a genuine content swap. Once
	 * a warmup has resolved for an element set, the cards stay mounted through any
	 * later invalidation that leaves that set alone; item players re-register their
	 * own elements on demand either way.
	 */
	let resolvedRenderablesFingerprint = $state<string | null>(null);
	// Tracks the readiness and the fingerprint, and writes the remembered
	// fingerprint untracked, so the effect stays wiring-only.
	$effect(() => {
		if (readiness.current.status !== "resolved") return;
		const fingerprint = renderablesFingerprint;
		untrack(() => {
			resolvedRenderablesFingerprint = fingerprint;
		});
	});
	const cardsMountable = $derived(
		elementsLoaded || resolvedRenderablesFingerprint === renderablesFingerprint,
	);

	// Re-reported on taking over, which the kernel accepts from the active pane
	// only. The signature ties the outcome to the composition it was for: the
	// kernel fails a section on the pane's report, never on the error event.
	$effect(() => {
		void active;
		reportWarmup?.(paneHost, {
			warmup,
			renderablesSignature: preloadedRenderablesSignature,
		});
	});

	/** The warmup's backend config for telemetry. */
	function telemetryBackend(): ReturnType<typeof buildBackendConfigFromProps> {
		return buildBackendConfigFromProps({
			strategy: playerStrategy,
			resolvedPlayerProps,
		});
	}

	function describeWarmupFailure(error: unknown): {
		stage: PreloadStage;
		cause: unknown;
	} {
		if (error instanceof PreloadStageError) {
			return { stage: error.stage, cause: error.cause };
		}
		return {
			stage: playerStrategy === "esm" ? "esm-load" : "iife-load",
			cause: error,
		};
	}

	/*
	 * A rejected warmup leaves the items unmounted, so it is a framework error:
	 * through the toolkit coordinator it reaches `framework-error` listeners and
	 * `onFrameworkError` like every other one. Without a coordinator the event
	 * bubbles from the pane, as a tool surface's does. It is also the section's
	 * `section-error`, which section hosts take as the load failing.
	 */
	function reportWarmupFailure(error: unknown): void {
		const { stage, cause } = describeWarmupFailure(error);
		const model = toFrameworkErrorModel({
			kind: "element-preload",
			source: componentTag,
			message: formatElementLoadError(stage, cause),
			details: [
				`stage=${stage}`,
				`strategy=${playerStrategy}`,
				`renderablesCount=${preloadedRenderables.length}`,
			],
			recoverable: false,
			scope: "cohort",
			cause,
		});
		try {
			chromeRuntimeContext?.reportSectionError?.(model);
		} catch (reportError) {
			logger.warn("element-preload section error report failed:", reportError);
		}
		const coordinator = chromeRuntimeContext?.toolkitCoordinator;
		if (typeof coordinator?.reportFrameworkError === "function") {
			try {
				coordinator.reportFrameworkError(model);
				return;
			} catch (reportError) {
				logger.warn("element-preload framework error report failed:", reportError);
			}
		}
		const anchor = scrollHintSentinel?.parentElement;
		if (anchor) {
			anchor.dispatchEvent(
				new CustomEvent("framework-error", {
					detail: model,
					bubbles: true,
					composed: true,
				}),
			);
			return;
		}
		logger.warn(model.message, cause);
	}

	function dispatchWarmupFailure(error: unknown): void {
		const { stage, cause } = describeWarmupFailure(error);
		logger.error(formatElementLoadError(stage, cause));
		const backendForTelemetry = telemetryBackend();
		layout?.reportPreloadError(paneHost, {
			componentTag,
			stage,
			error: toErrorMessage(cause),
			strategy: playerStrategy,
			bundleType: describeBundleType(backendForTelemetry),
			bundleHost: describeBundleHost(backendForTelemetry),
			renderablesCount: preloadedRenderables.length,
		});
	}

	// One report per rejection. The report reads the props it describes
	// untracked, so a re-render that hands the pane new objects while the warmup
	// stays rejected does not repeat it.
	$effect(() => {
		const current = readiness.current;
		if (current.status !== "rejected") return;
		untrack(() => {
			reportWarmupFailure(current.error);
			dispatchWarmupFailure(current.error);
		});
	});

	const currentItemIndex = $derived(
		Number.isFinite(compositionModel?.currentItemIndex)
			? Math.max(0, Number(compositionModel.currentItemIndex))
			: -1,
	);

	// ------------------------------------------------------------------
	// Timed media
	// ------------------------------------------------------------------
	//
	// Read off the composition model the pane already receives, so cue gating works
	// in every layout that renders this pane rather than in whichever layouts were
	// remembered. `null` for every section that is not timed media, which is the
	// path existing content takes.

	const timedMedia = $derived(compositionModel?.timedMedia ?? null);
	const gate = $derived(timedMedia?.gate ?? null);
	const gateHolding = $derived(gate?.holding === true);

	type ScorableItemCard = HTMLElement & {
		provideScore?: () => ReturnType<SectionItemScorer>;
	};

	// By render index. A shorter composition leaves stale slots past its end, which
	// `scoreItem` never reads.
	const itemCards = $state<Array<ScorableItemCard | null>>([]);

	/**
	 * Scores one item through its card, which owns the item player node: the
	 * section controller's item scorer. An item whose card or player has not
	 * mounted reports `null`.
	 */
	export async function scoreItem(
		canonicalItemId: string,
	): ReturnType<SectionItemScorer> {
		const itemIndex = items.findIndex(
			(item: ItemEntity) =>
				getCanonicalItemId({ compositionModel, item }) === canonicalItemId,
		);
		if (itemIndex < 0) return null;
		return (await itemCards[itemIndex]?.provideScore?.()) ?? null;
	}

	/** 1-based position of an item in the pane, for the announcements. */
	function itemPositionOf(canonicalItemId: string): number {
		const index = items.findIndex(
			(item: ItemEntity) =>
				getCanonicalItemId({ compositionModel, item }) === canonicalItemId,
		);
		return index >= 0 ? index + 1 : 1;
	}

	/** Waiting for the media, or which question the latest reveal made available. */
	function revealStatus(
		revealedCount: number,
		latestRevealedItemId: string,
	): string {
		return revealedCount === 0
			? interfaceI18n.t("player.timedMedia.waitingForMedia")
			: interfaceI18n.t("player.timedMedia.questionAvailable", {
					position: itemPositionOf(latestRevealedItemId),
				});
	}

	let timedMediaStatus = $state("");
	let lastGateCueIdentifier: string | null = null;
	let lastRevealedCount = 0;
	let pendingGateFocusCue: string | null = null;

	/**
	 * Announce what the timeline just did, and send focus to a gated question.
	 *
	 * Focus moves only when a gate holds — that is the moment the learner's own next
	 * action is elsewhere. A plain reveal leaves focus alone: the media is still
	 * playing and stealing focus mid-playback is the behavior WCAG 3.2.1 rules out.
	 */
	$effect(() => {
		const projection = timedMedia;
		const currentGateCue = gateHolding ? (gate?.cueIdentifier ?? null) : null;
		const revealedCount = projection?.revealedItemIds.length ?? 0;
		const gateEnforced = gate?.enforcement === "enforced";
		const gateItemId = gate?.itemRefs[0] ?? "";
		const latestRevealedItemId =
			projection?.revealedItemIds[revealedCount - 1] ?? "";
		untrack(() => {
			if (!projection) {
				timedMediaStatus = "";
				lastGateCueIdentifier = null;
				lastRevealedCount = 0;
				return;
			}
			if (currentGateCue && currentGateCue !== lastGateCueIdentifier) {
				lastGateCueIdentifier = currentGateCue;
				lastRevealedCount = revealedCount;
				pendingGateFocusCue = currentGateCue;
				timedMediaStatus = interfaceI18n.t(
					gateEnforced
						? "player.timedMedia.playbackPaused"
						: "player.timedMedia.playbackAdvisory",
					{ position: itemPositionOf(gateItemId) },
				);
				return;
			}
			if (!currentGateCue && lastGateCueIdentifier) {
				lastGateCueIdentifier = null;
				lastRevealedCount = revealedCount;
				timedMediaStatus = interfaceI18n.t("player.timedMedia.playbackReleased");
				return;
			}
			if (timedMediaStatus === "") {
				// The first thing the region says, before any cue has fired: without it a
				// learner facing a pane of hidden questions has nothing telling them the
				// media is what reveals them.
				lastRevealedCount = revealedCount;
				timedMediaStatus = revealStatus(revealedCount, latestRevealedItemId);
				return;
			}
			if (revealedCount !== lastRevealedCount) {
				lastRevealedCount = revealedCount;
				timedMediaStatus = revealStatus(revealedCount, latestRevealedItemId);
			}
		});
	});

	/**
	 * Move focus onto the gated card once it is actually in the DOM.
	 *
	 * Deferred to a microtask because the card is revealed by the same composition
	 * republish that raised the gate, so it is not yet rendered when the effect above
	 * runs.
	 */
	$effect(() => {
		const cue = gateHolding ? (gate?.cueIdentifier ?? null) : null;
		if (!cue) return;
		untrack(() => {
			if (pendingGateFocusCue !== cue) return;
			pendingGateFocusCue = null;
			queueMicrotask(() => {
				const root = scrollHintSentinel?.parentElement ?? null;
				const target = root?.querySelector<HTMLElement>(
					'[data-pie-timed-media-gate="holding"]',
				);
				target?.focus();
			});
		});
	});

	let scrollHintSentinel = $state<HTMLDivElement | null>(null);
	let scrollHintBand = $state<HTMLDivElement | null>(null);
	let isScrollable = $state(false);
	let scrollContainer = $state<HTMLElement | null>(null);

	// Presentation gate from the toolkit runtime context (provided by the
	// wrapping `<pie-assessment-toolkit>`). The scroll-hint renders as an
	// <pie-nds-icon-button> only when the host explicitly opts in
	// (`ndsIcons === true`); otherwise (unset / no provider / false) it is a
	// plain <button> — the default.
	let ndsIconsFromContext = $state<boolean | undefined>(undefined);
	const useNdsIcons = $derived(ndsIconsFromContext === true);
	// Interface locale off the same context read, so the pane makes one request
	// rather than two for two facts the toolkit publishes together.
	//
	// The whole context, not just its `i18n`: a provider's identity survives a
	// locale load, so storing the provider alone leaves `$derived` with nothing to
	// invalidate on and the scroll hint's label pinned to the English it first
	// rendered. `resolveInterfaceI18n` is what turns the republish into a change.
	let chromeRuntimeContext = $state<AssessmentToolkitRuntimeContext | undefined>(
		undefined,
	);
	const interfaceI18n = $derived(resolveInterfaceI18n(chromeRuntimeContext));

	$effect(() => {
		if (!scrollHintSentinel) return;
		return connectToolRuntimeContext(
			scrollHintSentinel,
			(value: AssessmentToolkitRuntimeContext) => {
				ndsIconsFromContext = value?.ndsIcons;
				chromeRuntimeContext = value;
			},
		);
	});

	// Registers <pie-nds-icon-button> the first time the scroll hint renders as
	// one, so the pane does not depend on the toolbar or the inline TTS control
	// having loaded it. The hint renders as one only once the tag is defined
	// (see `loadNdsIconButton` in players-shared `ui/fontawesome`); until then,
	// and if the load fails, it is the plain button, where an undefined tag would
	// render no button at all.
	let ndsIconButtonReady = $state(isNdsIconButtonDefined());
	$effect(() => {
		if (!useNdsIcons || ndsIconButtonReady) return;
		void loadNdsIconButton().then((ready) => {
			ndsIconButtonReady = ready;
		});
	});

	// The NDS glyph needs FontAwesome, in <head> and in whatever shadow root the
	// pane renders in: see players-shared `ui/fontawesome`.
	const ndsIconButtonAction = (node: HTMLElement) => ({
		destroy: installNdsIconButtonAssets(
			node,
			"fa-light",
			chromeRuntimeContext?.itemPlayer?.loaderOptions,
		),
	});

	const SCROLL_STEP_PX = 150;
	const scrollDown = () =>
		scrollContainer?.scrollBy({ top: SCROLL_STEP_PX, behavior: "smooth" });

	/**
	 * Nearest ancestor the learner can actually scroll.
	 *
	 * The pane element's parent is the scrolling box in the split-pane and tabbed
	 * layouts, but an `overflow: visible` wrapper in the vertical layout, where
	 * the real scroller is one level further up. Measuring that wrapper reports
	 * content below the fold permanently, because the sticky hint's own box
	 * overflows it by 16px, and the hint clicks to no effect.
	 *
	 * `auto`, `scroll` and `overlay` only: `hidden` has a scrollport the learner
	 * cannot reach, and hinting at content below the fold of a region nobody can
	 * scroll is the defect above in another form.
	 *
	 * Bounded at `<body>`: every layout in this package supplies its own scrolling
	 * pane, and falling through to the host document's scroller would hint at a
	 * region this pane does not own.
	 */
	const findScrollableAncestor = (
		start: HTMLElement | null,
	): HTMLElement | null => {
		for (let el = start; el && el !== document.body; el = el.parentElement) {
			const { overflowY } = getComputedStyle(el);
			if (overflowY === "auto" || overflowY === "scroll" || overflowY === "overlay")
				return el;
		}
		return null;
	};

	onMount(() => {
		// In light-DOM custom elements the sentinel's parentElement is the CE itself,
		// and the scrolling ancestor sits above that.
		const host = scrollHintSentinel?.parentElement ?? null;
		if (!host) return;

		let container: HTMLElement | null = null;
		let pendingHandle: ReturnType<typeof setTimeout> | null = null;
		let detachScroll: (() => void) | null = null;

		// Reading scrollHeight/scrollTop/clientHeight flushes layout for the whole
		// card subtree, live PIE elements included, so every signal below coalesces
		// into one deferred read.
		const readScrollable = () => {
			const target = container;
			if (!target) return;
			// One read of each metric, so the two comparisons below cannot see two
			// different layouts.
			const scrollHeight = target.scrollHeight;
			const clientHeight = target.clientHeight;
			const atBottom = scrollHeight - target.scrollTop <= clientHeight + 1;
			const next = scrollHeight > clientHeight && !atBottom;
			if (next !== isScrollable) isScrollable = next;
		};

		// Computed style is what identifies the scrolling ancestor, and at `onMount`
		// the ancestors above this CE have none: `getComputedStyle` returns an empty
		// declaration for every element between the pane and
		// `pie-section-player-base`, so `overflowY` reads `""` rather than `"auto"`.
		// One task later it resolves. So the container is resolved on each deferred
		// pass rather than here.
		//
		// Every pass resolves it again because the scroller can move while the pane
		// stays mounted: a splitpane crossing its narrow breakpoint into the vertical
		// layout keeps this pane in place, and the column above it becomes the
		// scroller. The layout changes the class of the pane's parent at that
		// crossing, so that class is observed too.
		const syncContainer = () => {
			const found = findScrollableAncestor(host.parentElement);
			if (found === container) return;
			if (container) resizeObserver.unobserve(container);
			detachScroll?.();
			detachScroll = null;
			container = found;
			scrollContainer = found;
			if (!found) return;
			resizeObserver.observe(found);
			found.addEventListener("scroll", scheduleRead, { passive: true });
			detachScroll = () => found.removeEventListener("scroll", scheduleRead);
		};

		const pass = () => {
			pendingHandle = null;
			syncContainer();
			if (container) readScrollable();
			else if (isScrollable) isScrollable = false;
		};

		// One read per batch, deferred so batches arriving in separate tasks collapse
		// into a single read. Keeping an already-pending read rather than re-arming it
		// means a continuous mutation stream cannot starve it.
		//
		// A timer rather than requestAnimationFrame, matching the post-render wrap
		// pass in `players-shared`'s PieItemPlayer: a document with no compositor
		// never runs the frame callback, the failure recorded in assessment-toolkit's
		// composition-emit-scheduler and regression-tested by
		// `section-player-non-painting-document.spec.ts`. A hint that arms late in a
		// hidden tab costs nothing; one that never arms leaves content below the fold
		// undiscoverable in the headless and CI contexts the e2e suites run in.
		const scheduleRead = () => {
			if (pendingHandle !== null) return;
			pendingHandle = setTimeout(pass, 0);
		};

		// Observed on the pane element rather than the scroll container: the cards are
		// its children, so it sees every content change the hint reacts to, and it
		// needs no computed style to identify. In the split-pane and tabbed layouts
		// the container's only child is this element, so the record stream is the
		// same one.
		//
		// `characterData` is what makes the coalescing mandatory. Typing a
		// 200-character answer into a hosted rich-text element produced 200 mutation
		// batches, 199 of them characterData-only, against exactly one change in the
		// container's scrollHeight. It stays observed because that one change is a
		// real content growth: soft-wrapping a line inside an existing text node
		// emits no childList record, and the hint would sit stale while the learner
		// types past the fold.
		//
		// Mutation records plus a timer are the only signals here that do not depend
		// on the document rendering, so a layout read per batch is the accepted cost.
		// An IntersectionObserver on an end-of-content sentinel needs no layout read
		// (two callbacks against 106 reads for the same typing session), but
		// intersection and resize observations and scroll events are all delivered
		// from the same "update the rendering" steps as the frame callback a
		// document with no compositor never runs. Content-growth detection on one of
		// them would tie the hint to the compositor, a dependency that has twice
		// taken composition delivery down.
		const resizeObserver = new ResizeObserver(scheduleRead);
		const mutationObserver = new MutationObserver(scheduleRead);
		mutationObserver.observe(host, {
			childList: true,
			subtree: true,
			characterData: true,
		});
		if (host.parentElement) {
			mutationObserver.observe(host.parentElement, {
				attributes: true,
				attributeFilter: ["class"],
			});
		}

		// The hint is a sticky band over the pane's last 56px, and focusing a control
		// scrolls it only as far as the pane's bottom edge, under the band (WCAG
		// 2.4.11). Once the browser's own focus scroll has run, the overlap is
		// scrolled back out. Only for focus that follows a key press: a pointer
		// focuses on press, and moving the pane under it before release drops the
		// click. `:focus-visible` cannot tell, since it matches every focused text
		// field.
		let focusHandle: ReturnType<typeof setTimeout> | null = null;
		let lastInputWasKey = false;
		const noteKey = () => {
			lastInputWasKey = true;
		};
		const notePointer = () => {
			lastInputWasKey = false;
		};
		const keepFocusClearOfHint = (event: FocusEvent) => {
			const path = event.composedPath();
			const target = path[0];
			if (!(target instanceof Element) || !lastInputWasKey) return;
			// The hint's own button sits in the band.
			if (scrollHintBand && path.includes(scrollHintBand)) return;
			if (focusHandle !== null) clearTimeout(focusHandle);
			focusHandle = setTimeout(() => {
				focusHandle = null;
				syncContainer();
				readScrollable();
				const band = scrollHintBand;
				if (!container || !band || !isScrollable || !target.isConnected) return;
				const bandRect = band.getBoundingClientRect();
				const paneTop = container.getBoundingClientRect().top;
				const rect = target.getBoundingClientRect();
				// Taller than the pane, as a content region focused for keyboard
				// annotation is: no scroll shows it whole, so the pane stays put.
				if (rect.height >= container.clientHeight) return;
				// Never past the element's top, for one taller than the room left.
				const overlap = Math.min(rect.bottom - bandRect.top, rect.top - paneTop);
				if (overlap > 0 && rect.top < bandRect.bottom) container.scrollBy({ top: Math.ceil(overlap) });
			}, 0);
		};
		document.addEventListener("keydown", noteKey, true);
		document.addEventListener("pointerdown", notePointer, true);
		host.addEventListener("focusin", keepFocusClearOfHint);

		scheduleRead();

		return () => {
			if (pendingHandle !== null) {
				clearTimeout(pendingHandle);
				pendingHandle = null;
			}
			if (focusHandle !== null) clearTimeout(focusHandle);
			document.removeEventListener("keydown", noteKey, true);
			document.removeEventListener("pointerdown", notePointer, true);
			host.removeEventListener("focusin", keepFocusClearOfHint);
			mutationObserver.disconnect();
			resizeObserver.disconnect();
			detachScroll?.();
		};
	});
</script>

<div bind:this={scrollHintSentinel} style="display:none" aria-hidden="true"></div>

{#if active}
	{#if timedMedia}
		<!-- Present before it has content so the first cue announcement is not lost to
		     a live region that did not yet exist (WCAG 4.1.3). Visible text as well as
		     announced: a pause the learner did not ask for has to be perceivable
		     without hearing it. -->
		<p
		class="pie-section-player-timed-media-status"
		data-pie-timed-media-status
		aria-live="polite"
		>{timedMediaStatus}</p>
	{/if}

	{#if !cardsMountable}
		<div class="pie-section-player-content-card">
			<div
				class="pie-section-player-content-card-body pie-section-player-item-content pie-section-player__item-content"
			>
				{interfaceI18n.t(
					readiness.current.status === "rejected"
						? "player.sectionLoadError"
						: "player.loadingSection",
				)}
			</div>
		</div>
	{:else}
		{#each items as item, itemIndex (item.id || itemIndex)}
			{@const canonicalItemId = getCanonicalItemId({ compositionModel, item })}
			<!-- Resolved once and used twice: the card renders the control from it, and
			     the player params project its env override. Two derivations of the same
			     predicate could disagree about whether feedback is on screen. -->
			{@const tryView = getItemTryView({ compositionModel, canonicalItemId })}
			<!-- Cue state for this item. A pending card stays mounted and hidden: its
			     shell registration, its session and the section's loading accounting all
			     survive, where mounting on the cue would tear the item player down again
			     on every seek backwards. -->
			{@const timedMediaView = getTimedMediaItemView({ compositionModel, canonicalItemId })}
			<pie-section-player-item-card
				bind:this={itemCards[itemIndex]}
				hidden={timedMediaView?.pending === true}
				{item}
				itemIndex={itemIndex}
				itemCount={items.length}
				isCurrent={itemIndex === currentItemIndex}
				{canonicalItemId}
				itemSettings={getItemSettings({ compositionModel, item })}
				{baseHeadingLevel}
				playerParams={getItemPlayerParams({
					item,
					compositionModel,
					resolvedPlayerEnv,
					resolvedPlayerAttributes,
					resolvedPlayerProps,
					playerStrategy,
					itemIndex,
					baseHeadingLevel,
					tryView,
					i18n: chromeRuntimeContext?.i18n,
					contentLanguage: chromeRuntimeContext?.contentLanguageDefault,
				})}
				{tryView}
				{checkControlEnabled}
				{timedMediaView}
				itemToolbarTools={itemToolbarTools}
				{toolRegistry}
				{hostButtons}
			></pie-section-player-item-card>
		{/each}
	{/if}

	<div
		bind:this={scrollHintBand}
		class="pie-section-player-scroll-hint"
		style:visibility={isScrollable ? "visible" : "hidden"}
	>
		{#if useNdsIcons && ndsIconButtonReady}
			<!-- The NDS custom element renders the actual labeled <button>; this host only receives its bubbled click. -->
			<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
			<pie-nds-icon-button
				variant="tertiary"
				size="small"
				icon-name="chevron-down"
				button-aria-label={interfaceI18n.t("player.scrollDownA11y")}
				onclick={scrollDown}
				use:ndsIconButtonAction
			></pie-nds-icon-button>
		{:else}
			<!-- Non-NDS fallback: plain <button> with a self-contained inline SVG
			     chevron (no FontAwesome dependency in this package). -->
			<button
				type="button"
				class="pie-section-player-scroll-hint__button"
				aria-label={interfaceI18n.t("player.scrollDownA11y")}
				onclick={scrollDown}
			>
				<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
					<path
						d="M4 6l4 4 4-4"
						fill="none"
						stroke="currentColor"
						stroke-width="2"
						stroke-linecap="round"
						stroke-linejoin="round"
					/>
				</svg>
			</button>
		{/if}
	</div>
{/if}

<style>
	:global(pie-section-player-items-pane) {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		min-height: 0;
		min-width: 0;
	}

	.pie-section-player-scroll-hint {
		position: sticky;
		bottom: 0;
		height: 56px;
		margin-top: calc(-56px - 1rem);
		/* Fades into the pane backdrop the items sit on, not the page colour. */
		background: linear-gradient(to bottom, transparent 0%, var(--pie-background-dark, #ecedf1) 100%);
		display: flex;
		align-items: flex-start;
		justify-content: center;
		padding-top: 4px;
		z-index: 10;
		/* so the buttons behind are still clickable, but the hint itself is not */
		pointer-events: none;
	}

	/* so the "scroll down" button still works */
	.pie-section-player-scroll-hint pie-nds-icon-button,
	.pie-section-player-scroll-hint__button {
		pointer-events: auto;
	}

	.pie-section-player-scroll-hint pie-nds-icon-button {
		/* NDS palette bridge — keep in sync with the copies in tool-tts-inline
		   and assessment-toolkit ItemToolBar (asserted by
		   scripts/check-theme-tokens.mjs). The vendored button paints its glyph,
		   fill, hover ring and focus ring from the NDS design-system palette,
		   which no PIE theme sets, so this scroll-down control kept a #146eb3
		   glyph on a #f3f5f7 pill under every theme while the fallback button
		   beside it followed the tokens. */
		--color-interactive-blue: var(--pie-button-color, var(--pie-text, #222));
		--color-new-gray: var(--pie-tool-trigger-background, var(--pie-background-dark, #f3f5f7));
		--color-primary-white: var(--pie-button-background-color, var(--pie-button-bg, var(--pie-white, #ffffff)));
		--color-primary-black: var(--pie-text, #000000);
		--color-focus-blue: var(--pie-button-focus-outline, #2b87ff);
	}

	/* Non-NDS fallback button: a compact circular control mirroring the NDS
	   tertiary icon button's footprint. */
	.pie-section-player-scroll-hint__button {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 2rem;
		height: 2rem;
		padding: 0;
		border: 1px solid var(--pie-border, #c6c6c6);
		border-radius: 50%;
		/* The button pair, as the NDS bridge above takes it: only --pie-button-color is
		   certified against --pie-button-bg. */
		background: var(--pie-button-background-color, var(--pie-button-bg, var(--pie-white, #fff)));
		color: var(--pie-button-color, var(--pie-text, #222));
		cursor: pointer;
	}

	.pie-section-player-scroll-hint__button:focus-visible {
		outline: 2px solid var(--pie-button-focus-outline, var(--pie-primary, #0066cc));
		outline-offset: 2px;
	}

	/* Keep content readable when space is scarce, including browser zoom.
	   The chevron retains its full target size; window width ratios are not zoom. */
	@media (max-width: 839px), (max-height: 480px) {
		.pie-section-player-scroll-hint {
			background: none;
		}
	}

	.pie-section-player-content-card {
		border: 1px solid var(--pie-border-light, #e5e7eb);
		border-radius: 8px;
		background: var(--pie-background, #fff);
	}

	/* Painted only from `--pie-*` chains, so it follows every base theme and colour
	   scheme without a hook of its own — same rule as the check status line, and
	   colour is never the only signal here either. */
	.pie-section-player-timed-media-status {
		margin: 0;
		padding: 0.5rem 0.75rem;
		border: 1px solid var(--pie-border-light, #e5e7eb);
		border-radius: var(--pie-section-player-card-radius, 8px);
		background: var(--pie-background, #fff);
		color: var(--pie-text, #111827);
		font-size: calc(0.9rem * var(--pie-font-scale, 1));
	}

	/* Collapsed, not removed: `display: none` takes the element out of the
	   accessibility tree, and a live region that did not exist when its first message
	   arrived does not announce it (WCAG 4.1.3). The region is rendered before it has
	   content for exactly that reason. */
	.pie-section-player-timed-media-status:empty {
		padding: 0;
		border: 0;
		block-size: 0;
		overflow: hidden;
	}

	/* The gated card takes focus, so it needs a visible focus indicator of its own;
	   the card is not otherwise focusable. */
	:global(pie-section-player-item-card [data-pie-timed-media-gate="holding"]:focus-visible) {
		outline: 3px solid
			var(--pie-section-player-focus-outline, var(--pie-focus-keyboard-outline, var(--pie-focus-outline, var(--pie-button-focus-outline, var(--pie-focus-checked-border, #1565c0)))));
		outline-offset: 2px;
	}

	.pie-section-player-content-card-body {
		padding: 1rem;
	}
</style>
