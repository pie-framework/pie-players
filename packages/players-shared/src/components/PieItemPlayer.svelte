<!--
  PieItemPlayer - renders one item, and its passage, with direct PIE elements
  from bundles already on window.pie (no pie-player wrapper).

  Layout: props; markup (author-mode rewrite, then sanitization); error
  reporting; authoring handlers; correct-response population; session
  forwarding from elements to the owning player; initialization once the
  markup renders; the env/session update pass; the post-render wrap pass; and
  markup math, which `load-complete` waits on.
-->
<script lang="ts">
  import { onDestroy, tick, untrack } from "svelte";
  import { isInstrumentationProvider } from "../instrumentation/provider-guards.js";
  import type { LoaderConfig } from "../loader-config.js";
  import { DEFAULT_LOADER_CONFIG } from "../loader-config.js";
  import { createOverwideContentTracker } from "../security/overwide-content.js";
  import { createOverwideRegionTracker } from "../security/overwide-regions.js";
  import {
    buildAuthoringAllowList,
    createDefaultItemMarkupSanitizer,
    isOverwideImageWrapMutation,
    isOverwideTableWrapMutation,
    wrapOverwideImagesInElement,
    wrapOverwideTablesInElement,
    type ItemMarkupSanitizer,
  } from "../security/index.js";
  import {
    createDefaultImageDeleteHandler,
    createDefaultImageInsertHandler,
    createDefaultSoundDeleteHandler,
    createDefaultSoundInsertHandler,
  } from "../pie/asset-handler.js";
  import {
    createAuthoringAssetEventManager,
    validateAuthoringModels,
    type AuthoringValidationResult,
  } from "../pie/authoring.js";
  import { transformMarkupForAuthoring } from "../pie/authoring-tag.js";
  import { initializeConfiguresFromLoadedBundle } from "../pie/configure-initialization.js";
  import {
    createElementAnnouncementFilter,
    holdsPlaceholderSession,
  } from "../pie/element-announcements.js";
  import { observePieElements } from "../pie/element-observer.js";
  import { elementsRendered } from "../pie/elements-rendered.js";
  import {
    canPopulateCorrectResponses,
    getCorrectResponseEnv,
  } from "../pie/correct-response-env.js";
  import { initializePiesFromLoadedBundle } from "../pie/initialization.js";
  import { createPieLogger, isGlobalDebugEnabled } from "../pie/logger.js";
  import { typesetMarkupMath } from "../pie/markup-math.js";
  import { getMathRenderer } from "../pie/math-rendering.js";
  import { renderPrivateMath } from "./private-math-renderer.js";
  import PassageSplitDivider from "./PassageSplitDivider.svelte";
  import {
    clampPassageSplitPercent,
    isPassageSplitStacked,
    PASSAGE_SPLIT_DEFAULT_PERCENT,
    resolvePassageLayout,
    type PassageLayout,
  } from "./passage-split-layout.js";
  import { resolveInstrumentationProvider } from "../pie/instrumentation-provider-resolution.js";
  import { findPieController } from "../pie/scoring.js";
  import {
    noteSessionBaseline,
    noteSessionObserved,
  } from "../pie/session-commit.js";
  import type { AuthoringEnv } from "../pie/types.js";
  import { BundleType } from "../pie/types.js";
  import { updatePieElements } from "../pie/updates.js";
  import { useResourceMonitor } from "../pie/use-resource-monitor.svelte.js";
  import { resolveInterfaceI18n } from "../i18n/provider.js";
  import { stampContentLanguage } from "../i18n/content-language.js";
  import type { I18nProvider } from "../i18n/types.js";
  import type {
    ConfigEntity,
    Env,
    ImageHandler,
    ModelUpdatedEvent,
    PieItemPlayerErrorDetail,
    SoundHandler,
  } from "../types/index.js";

  // A function, so toggling the global debug flag takes effect without a remount.
  const logger = createPieLogger("pie-item-player", () =>
    isGlobalDebugEnabled()
  );

  let {
    itemConfig,
    passageConfig = null,
    env = { mode: "gather", role: "student" } as Env,
    session = [] as any[],
    addCorrectResponse = false,
    onCorrectResponsesPopulated,
    allowedResize = false,
    passageLayout = "vertical",
    customClassName = "",
    passageContainerClass = "",
    containerClass = "",
    bundleType = BundleType.player, // Default to player.js (server-processed models)
    loaderConfig = DEFAULT_LOADER_CONFIG as LoaderConfig,
    markupMathAssetRoot = undefined,
    // Authoring mode props
    mode = "view" as "view" | "author",
    configuration = {} as Record<string, any>,
    authoringBackend = "demo" as "demo" | "required",
    // Security: sanitize markup before {@html} injection unless the host opts out.
    trustMarkup = false,
    sanitizeMarkup,
    // Asset handler callbacks
    onInsertImage,
    onDeleteImage,
    onInsertSound,
    onDeleteSound,
    // Event callbacks
    onLoadComplete,
    onPlayerError,
    onSessionChanged,
    onModelUpdated,
    onModelLoaded,
    onElementSessionUpdate,
    baseHeadingLevel = undefined,
    includeSrHeading = true,
    i18n,
  }: {
    itemConfig: ConfigEntity;
    passageConfig?: ConfigEntity | null;
    env?: Env;
    session?: any[];
    addCorrectResponse?: boolean;
    /**
     * Called when correct responses were actually written into the session.
     *
     * Firing at all carries the security signal: population requires a
     * controller with `createCorrectResponseSession` in the browser, which only
     * a `client-player.js` bundle provides. A host that did not ask for correct
     * responses in this context can treat the call as tampering — `role` and
     * `mode` are client-mutable attributes, so they are not a boundary, and
     * `hosted=true` / `player.js` is what keeps the answer key server-side.
     *
     * The detail deliberately carries no session data. See the emit site.
     */
    onCorrectResponsesPopulated?: (detail: {
      itemId?: string;
      mode?: string;
      role?: string;
      bundleType?: string;
      populatedCount: number;
      elements: string[];
    }) => void;
    allowedResize?: boolean;
    /**
     * `splitpane` puts the passage beside the item, and `allowedResize` then
     * makes the split draggable. It stacks below a player width of
     * `PASSAGE_SPLIT_STACK_BREAKPOINT_PX`. `vertical` stacks the passage above
     * the item at every width.
     */
    passageLayout?: PassageLayout;
    customClassName?: string;
    passageContainerClass?: string;
    containerClass?: string;
    bundleType?: BundleType;
    loaderConfig?: LoaderConfig;
    /**
     * The npm root the player's own MathJax, for math in the item's markup,
     * loads its fonts and speech from when the page options set none.
     */
    markupMathAssetRoot?: string;
    // Authoring mode props
    mode?: "view" | "author";
    configuration?: Record<string, any>;
    authoringBackend?: "demo" | "required";
    // Markup-trust controls
    trustMarkup?: boolean;
    sanitizeMarkup?: ItemMarkupSanitizer;
    // Asset handlers
    onInsertImage?: (handler: ImageHandler) => void;
    onDeleteImage?: (src: string, done: (err?: Error) => void) => void;
    onInsertSound?: (handler: SoundHandler) => void;
    onDeleteSound?: (src: string, done: (err?: Error) => void) => void;
    // Event callbacks
    onLoadComplete?: (detail?: any) => void;
    onPlayerError?: (detail: PieItemPlayerErrorDetail) => void;
    onSessionChanged?: (detail?: any) => void;
    onModelUpdated?: (detail?: any) => void;
    onModelLoaded?: (detail?: any) => void;
    /**
     * Invoked when an element controller persists derived session state (e.g. a
     * shuffled-choice order) via its updateSession callback. The host writes it
     * back to the authoritative session so re-renders reuse it (PIE-631).
     */
    onElementSessionUpdate?: (
      elementId: string,
      elementName: string,
      properties: Record<string, unknown>,
    ) => void;
    /**
     * The level the item's own heading occupies, whoever supplies it: the
     * element's visually-hidden item heading when `includeSrHeading` is on, and
     * the host's own natural heading — "Question 5" — when it is off.
     *
     * The element owns the outline and resolves this itself, by walking up to
     * the nearest player host:
     *
     *   const player = element.closest('pie-player')
     *              ?? element.closest('pie-item-player');
     *   let raw = player?.baseHeadingLevel
     *          ?? player?.getAttribute('base-heading-level')
     *          ?? player?.getAttribute('baseheadinglevel');
     *
     * It then nests authored `data-heading` content one level below that —
     * `<p data-heading="headingN">` becomes `<h{clamp(base + N, 1, 6)}>` with
     * the `data-heading` attribute preserved, so host CSS keyed on
     * `[data-heading]` still matches. Content nests below `base` whether or not
     * the element supplied the heading there, which is why a host that
     * suppresses the item heading has to be emitting one of its own at `base`.
     * Unsupplied, content lands as if `base` were 1.
     *
     * This component is a pass-through: the value has to arrive on the player
     * custom element for the walk-up to find it, which is why
     * `@pie-players/pie-item-player` reflects it to `base-heading-level`.
     * Nothing here rewrites markup.
     */
    baseHeadingLevel?: 1 | 2 | 3 | 4 | 5 | 6;
    /**
     * Whether the element emits its visually-hidden (screen-reader-only) item
     * heading.
     *
     * Set to `false` where that heading would be redundant or
     * counter-indicated — the player is already labelled by a surrounding
     * landmark, or the host page manages its own heading structure. Defaults to
     * `true` so assistive-technology users get a navigable heading out of the
     * box.
     *
     * Resolved by the element the same way as `baseHeadingLevel`, and a
     * pass-through here for the same reason. Because the default is `true`,
     * hosts turn it off through the property: HTML boolean-attribute semantics
     * make a present `include-sr-heading` mean on, whatever its value.
     */
    includeSrHeading?: boolean;
    /**
     * Interface-locale provider for the player's own chrome — error banners, status
     * text. Not the authored content's language, which the item declares.
     *
     * Optional: this component renders in authoring previews and in
     * `print-player`, neither of which publishes one, and the English-only
     * default covers that.
     */
    i18n?: I18nProvider;
  } = $props();

  const messages = $derived(resolveInterfaceI18n({ i18n }));
  const scrollableContentLabel = $derived(
    messages.t("player.scrollableContentA11y")
  );
  // The content tracker's re-measure, while one runs.
  let syncContentRegions: (() => void) | null = null;

  // Track if correct responses have been added
  let correctResponsesAdded = $state(false);

  // Asset event manager for authoring mode
  let assetEventManager: ReturnType<typeof createAuthoringAssetEventManager> | null = $state(null);
  let authoringBlockedError: string | null = $state(null);
  let lastReportedAuthoringError: string | null = $state(null);
  let runtimePlayerError: string | null = $state(null);

  // Custom-element allow-list derived from the item/passage `elements` maps.
  // Includes both the raw tag names and their authoring-mode `-config`
  // rewrites so `transformMarkupForAuthoring` output still passes the
  // sanitizer.
  const itemAllowList = $derived.by<string[]>(() => {
    const elements = itemConfig?.elements ?? {};
    return buildAuthoringAllowList(Object.keys(elements));
  });

  const passageAllowList = $derived.by<string[]>(() => {
    const elements = passageConfig?.elements ?? {};
    return buildAuthoringAllowList(Object.keys(elements));
  });

  function applySanitizer(markup: string, allowList: string[]): string {
    if (!markup) return "";
    if (trustMarkup) return markup;
    if (sanitizeMarkup) return sanitizeMarkup(markup);
    const sanitizer = createDefaultItemMarkupSanitizer({
      allowedCustomElements: allowList,
    });
    return sanitizer(markup);
  }

  // Get appropriate markup based on mode
  const itemMarkup = $derived.by(() => {
    if (!itemConfig?.markup) return "";
    const raw =
      mode === "author" && itemConfig.elements
        ? transformMarkupForAuthoring(itemConfig.markup, itemConfig.elements)
        : itemConfig.markup;
    return applySanitizer(raw, itemAllowList);
  });

  const passageMarkup = $derived.by(() => {
    if (!passageConfig?.markup) return "";
    const raw =
      mode === "author" && passageConfig.elements
        ? transformMarkupForAuthoring(
            passageConfig.markup,
            passageConfig.elements
          )
        : passageConfig.markup;
    return applySanitizer(raw, passageAllowList);
  });

  const UNKNOWN_RUNTIME_ERROR_MESSAGE = "Unknown PIE runtime error";

  function isNonBlankString(value: unknown): value is string {
    return typeof value === "string" && value.trim().length > 0;
  }

  /** A detail that does not say it is recoverable is reported as unrecoverable. */
  function normalizePlayerErrorDetail(
    detail: unknown,
    fallbackCode = "ITEM_PLAYER_RUNTIME_ERROR"
  ): PieItemPlayerErrorDetail {
    if (detail && typeof detail === "object") {
      const detailObject = detail as Record<string, unknown>;
      const message = isNonBlankString(detailObject.message)
        ? detailObject.message
        : UNKNOWN_RUNTIME_ERROR_MESSAGE;
      const code = isNonBlankString(detailObject.code)
        ? detailObject.code
        : fallbackCode;
      const recoverable = detailObject.recoverable === true;
      return { ...detailObject, message, code, recoverable };
    }
    const message = isNonBlankString(detail)
      ? detail
      : UNKNOWN_RUNTIME_ERROR_MESSAGE;
    return { code: fallbackCode, message, recoverable: false };
  }

  function trackPlayerError(detail: PieItemPlayerErrorDetail) {
    const resolvedProvider = resolveInstrumentationProvider({
      player: { loaderConfig },
      component: "pie-item-player",
      debug: isGlobalDebugEnabled(),
    });
    if (!isInstrumentationProvider(resolvedProvider) || !resolvedProvider.isReady()) return;
    resolvedProvider.trackError(new Error(detail.message), {
      component: "pie-item-player",
      errorType: detail.code,
      ...detail,
    });
  }

  function reportPlayerError(detail: unknown, fallbackCode = "ITEM_PLAYER_RUNTIME_ERROR") {
    const normalizedDetail = normalizePlayerErrorDetail(detail, fallbackCode);
    runtimePlayerError = normalizedDetail.message as string;
    logger.error("[PieItemPlayer] Runtime error:", normalizedDetail);
    trackPlayerError(normalizedDetail);
    dispatch("player-error", normalizedDetail);
  }

  /**
   * Hand an event to the owning component through its callback prop.
   *
   * Callbacks only: this component renders inside a custom element that owns DOM
   * emission for every public event (`handlePlayerEvent` in
   * `packages/item-player/src/PieItemPlayer.svelte` re-dispatches from the host
   * element, bubbling and composed). A DOM dispatch here used to sit alongside
   * the callback, and it targeted the wrong thing: the call was a bare
   * `dispatchEvent(event)` with no local binding, which resolves to
   * `window.dispatchEvent`. Every event this component emitted therefore fired
   * on `window` — including `session-changed`, whose detail carries the
   * learner's responses — where any script on the host page could read it with
   * no way to attribute it to a player instance.
   *
   * Every caller here uses one of the five types below, so the callback is the
   * complete route. A new event type needs a callback prop and a
   * `handlePlayerEvent` wiring in the custom element, not a dispatch from this
   * component.
   */
  const dispatch = (type: string, detail?: any) => {
    if (type === "load-complete" && typeof onLoadComplete === "function") {
      onLoadComplete(detail);
    } else if (type === "player-error" && typeof onPlayerError === "function") {
      onPlayerError(detail);
    } else if (type === "session-changed" && typeof onSessionChanged === "function") {
      onSessionChanged(detail);
    } else if (type === "model-updated" && typeof onModelUpdated === "function") {
      onModelUpdated(detail);
    } else if (type === "model-loaded" && typeof onModelLoaded === "function") {
      onModelLoaded(detail);
    }
  };

  const requiredHandlerNames = [
    "onInsertImage",
    "onDeleteImage",
    "onInsertSound",
    "onDeleteSound",
  ] as const;

  function reportAuthoringErrorOnce(message: string) {
    if (lastReportedAuthoringError === message) return;
    lastReportedAuthoringError = message;
    reportPlayerError({
      code: "AUTHORING_BACKEND_CONFIG_ERROR",
      message,
    });
  }

  function buildEffectiveAuthoringHandlers() {
    if (authoringBackend === "required") {
      const handlers = { onInsertImage, onDeleteImage, onInsertSound, onDeleteSound };
      const missing = requiredHandlerNames.filter((name) => !handlers[name]);

      if (missing.length > 0) {
        const message = `Authoring backend is required but missing handlers: ${missing.join(", ")}. Provide all ${requiredHandlerNames.join(", ")} callbacks.`;
        authoringBlockedError = message;
        reportAuthoringErrorOnce(message);
        return null;
      }

      return {
        onInsertImage: onInsertImage!,
        onDeleteImage: onDeleteImage!,
        onInsertSound: onInsertSound!,
        onDeleteSound: onDeleteSound!,
      };
    }

    if (
      onInsertImage ||
      onDeleteImage ||
      onInsertSound ||
      onDeleteSound
    ) {
      return {
        onInsertImage,
        onDeleteImage,
        onInsertSound,
        onDeleteSound,
      };
    }

    logger.warn(
      "[PieItemPlayer] Authoring backend mode is 'demo'. Using non-production media handlers.",
    );
    return {
      onInsertImage: createDefaultImageInsertHandler((src) => {
        logger.debug("[PieItemPlayer] Demo image insert completed:", src);
      }),
      onDeleteImage: createDefaultImageDeleteHandler(),
      onInsertSound: createDefaultSoundInsertHandler((src) => {
        logger.debug("[PieItemPlayer] Demo sound insert completed:", src);
      }),
      onDeleteSound: createDefaultSoundDeleteHandler(),
    };
  }

  export async function validateModels(): Promise<AuthoringValidationResult> {
    if (mode !== "author" || !itemConfig) {
      return { hasErrors: false, validatedModels: [] };
    }

    const results = await Promise.all([
      validateAuthoringModels(itemConfig, configuration, {
        container: rootElement ?? undefined,
      }),
      passageConfig
        ? validateAuthoringModels(passageConfig, configuration, {
            container: rootElement ?? undefined,
          })
        : Promise.resolve({ hasErrors: false, validatedModels: [] }),
    ]);

    return {
      hasErrors: results.some((result) => result.hasErrors),
      validatedModels: results.flatMap((result) => result.validatedModels),
    };
  }

  // Populate session with correct responses when addCorrectResponse is true
  async function populateCorrectResponses(force = false) {
    if (!addCorrectResponse || !itemConfig || (correctResponsesAdded && !force))
      return;

    if (!canPopulateCorrectResponses(env)) {
      logger.debug(
        "[PieItemPlayer] Skipping populateCorrectResponses - env not suitable (mode=%s)",
        env.mode
      );
      return;
    }
    // Keep evaluate mode behavior unchanged by forcing instructor role internally
    // when generating correct responses.
    const correctResponseEnv = getCorrectResponseEnv(env);
    const newSession: any[] = [];

    for (const model of itemConfig.models) {
      const controller = findPieController(model.element, bundleType);
      logger.debug(
        "[PieItemPlayer] Controller lookup for %s: %s (createCorrectResponseSession=%s)",
        model.element,
        controller ? "FOUND" : "NOT FOUND",
        controller ? "YES" : "NO"
      );

      if (controller && controller.createCorrectResponseSession) {
        try {
          const correctResponse =
            (await controller.createCorrectResponseSession(
              model,
              correctResponseEnv
            )) as any;

          if (!correctResponse) {
            logger.debug(
              "[PieItemPlayer] createCorrectResponseSession returned null for %s (env=%j)",
              model.element,
              correctResponseEnv
            );
            continue;
          }

          const { id: _ignoredId, ...sessionData } = correctResponse;
          newSession.push({
            id: model.id,
            element: model.element,
            ...sessionData,
          });
        } catch (e) {
          logger.warn(
            "[PieItemPlayer] Failed to create correct response for %s",
            model.element,
            e
          );
        }
      }
    }

    session.length = 0;
    session.push(...newSession);

    // Only mark as added if we actually got responses
    if (newSession.length > 0) {
      correctResponsesAdded = true;

      // IMPORTANT: `session` is a plain array prop that we mutate in place.
      // Svelte reactivity won't necessarily re-run effects on in-place mutation,
      // so we must push the updated session into the PIE elements explicitly.
      try {
        void updatePieElements(
          itemConfig,
          session,
          env,
          rootElement ?? undefined,
          onElementSessionUpdate,
          bundleType
        );
        if (passageConfig) {
          void updatePieElements(
            passageConfig,
            session,
            env,
            rootElement ?? undefined,
            onElementSessionUpdate,
            bundleType
          );
        }
      } catch (e) {
        logger.warn(
          "[PieItemPlayer] Failed to update PIE elements after populating correct responses",
          e
        );
      }

      logger.debug(
        "[PieItemPlayer] Correct responses added to session:",
        session
      );

      // One announcement per populated element, in the shape an element's own
      // takes: the session is the whole array, so the first replaces the
      // host's copy and the rest announce each element's `complete`.
      // `sessionSource` tells a host the responses are the item's, not a
      // learner's.
      for (const sessionEntry of newSession) {
        dispatch("session-changed", {
          component: sessionEntry.element,
          complete: true,
          elementId: sessionEntry.id,
          session: { id: "", data: session },
          sessionSource: "correct-response",
        });
      }

      // Report that correct responses reached the session, so a host can detect
      // a population it never asked for. Prevention is not available at this
      // layer: `addCorrectResponse`, `env` and `mode` are all public attributes
      // on `<pie-item-player>`, so any page script can set them, and a
      // legitimate preview (`mode: "view"`, `role: "student"`, controllers
      // client-side) is indistinguishable from a tampered delivery from in
      // here. `hosted=true` / `player.js` is the boundary; this is the signal.
      //
      // The detail carries counts and `config.models[].element` names, never
      // the session entries: those hold the correct answers, and this payload
      // is forwarded to a host's telemetry provider by the instrumentation
      // bridge.
      onCorrectResponsesPopulated?.({
        itemId: itemConfig.id,
        mode: env?.mode,
        role: env?.role,
        bundleType,
        populatedCount: newSession.length,
        elements: newSession.map((entry: any) => String(entry.element ?? "")),
      });
    } else {
      logger.debug(
        "[PieItemPlayer] No correct responses returned (likely wrong env). Will retry if env/addCorrectResponse changes."
      );
    }
  }

  const passageContainerClassFinal = $derived(
    ["pie-passage-container", customClassName, passageContainerClass]
      .filter(Boolean)
      .join(" ")
  );

  const itemContainerClassFinal = $derived(
    ["pie-item-container", customClassName, containerClass]
      .filter(Boolean)
      .join(" ")
  );
  // The split changes classes and the root's grid only, never which elements
  // render, so crossing the breakpoint keeps the mounted PIE elements.
  const passageContainerId = $props.id();
  let playerWidthPx = $state(0);
  let passageSplitPercent = $state(PASSAGE_SPLIT_DEFAULT_PERCENT);
  const splitRequested = $derived(
    resolvePassageLayout(passageLayout) === "splitpane"
  );
  const passageSplit = $derived(
    splitRequested &&
      Boolean(passageMarkup) &&
      Boolean(itemMarkup) &&
      !authoringBlockedError &&
      !isPassageSplitStacked(playerWidthPx)
  );
  const passageDividerVisible = $derived(passageSplit && allowedResize);
  const rootStyle = $derived.by(() => {
    if (!passageSplit) return undefined;
    if (!passageDividerVisible) {
      return "grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);";
    }
    return `grid-template-columns: minmax(0, ${passageSplitPercent}fr) auto minmax(0, ${
      100 - passageSplitPercent
    }fr);`;
  });

  const rootClassFinal = $derived(
    [
      "pie-item-player",
      allowedResize ? "pie-item-player--resize-allowed" : "",
      passageSplit ? "pie-item-player--passage-split" : "",
    ]
      .filter(Boolean)
      .join(" ")
  );

  // Track if we've initialized (to avoid double-initialization)
  let initialized = $state(false);

  /**
   * Fold an element's own session record into this component's session array.
   *
   * `updatePieElements` hands each element an entry of the array it was given,
   * which the element mutates in place. That entry goes stale when the element
   * assigns itself a fresh object, and when the owning player hands down a new
   * array after a change, until the next update pass re-assigns the entries.
   * The element's own record is then the only current copy.
   */
  function mergeElementSession(incoming: unknown): void {
    if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) {
      return;
    }
    const record = incoming as Record<string, unknown>;
    // A container (`{ id, data }`) is this player's own shape, already merged.
    if (Array.isArray(record.data)) return;
    const entryId = typeof record.id === "string" ? record.id : "";
    if (!entryId) return;
    const existing = sessionEntry(entryId);
    if (existing === record) return;
    if (existing) {
      Object.assign(existing, record);
      return;
    }
    session.push({ ...record });
  }

  /**
   * The model id a dispatching element renders, or `""`. A part nested inside
   * an element keeps a session of its own, which is no entry of this array.
   */
  function renderedModelId(target: EventTarget | null): string {
    const element = target as { id?: unknown } | null;
    const id = typeof element?.id === "string" ? element.id : "";
    if (!id) return "";
    const rendersModel = [itemConfig, passageConfig].some((config) =>
      config?.models?.some((model) => model?.id === id)
    );
    return rendersModel ? id : "";
  }

  function heldSession(target: EventTarget | null): unknown {
    try {
      return (target as { session?: unknown } | null)?.session;
    } catch {
      // A getter that throws holds no session to read.
      return undefined;
    }
  }

  function sessionEntry(modelId: string): Record<string, unknown> | undefined {
    return session.find(
      (entry: any) => entry && typeof entry === "object" && entry.id === modelId
    );
  }

  // Root element reference for resource monitor
  let rootElement: HTMLElement | null = $state(null);
  // The content root carries the content language the delivery declares
  // (`env.locale`), and asserts nothing about undeclared content — the
  // interface-locale stamps on the chrome never claim it, and nothing is
  // invented for content that names no language.
  $effect(() => {
    const currentEnv = env;
    const target = rootElement;
    stampContentLanguage(target, currentEnv);
  });
  let passageContainer: HTMLDivElement | null = $state(null);
  let itemContainer: HTMLDivElement | null = $state(null);

  $effect(() => {
    const root = rootElement;
    if (!splitRequested || !root || typeof ResizeObserver === "undefined") {
      return;
    }
    const update = () => {
      playerWidthPx = root.getBoundingClientRect().width;
    };
    update();
    // Crossing the breakpoint changes the root's height, so a write inside the
    // observer callback re-notifies in the same frame and the browser reports a
    // ResizeObserver loop error. The write waits one task; a timer rather than
    // requestAnimationFrame, for the no-compositor reason below.
    let pending: ReturnType<typeof setTimeout> | undefined;
    const observer = new ResizeObserver(() => {
      if (pending !== undefined) return;
      pending = setTimeout(() => {
        pending = undefined;
        update();
      }, 0);
    });
    observer.observe(root);
    return () => {
      observer.disconnect();
      clearTimeout(pending);
    };
  });

  // `dispatch()` only calls the owning player's callbacks, and that player
  // emits from above this root, so the one re-entry left is the same event
  // delivered twice.
  const forwardedEvents = new WeakSet<Event>();
  // An update pass re-hands every element its session, and an element that
  // announces from its `session` setter announces each time. Forwarding only
  // what is new for the announcing element keeps one learner response at one
  // event, and keeps a sibling's unchanged `complete` from reaching the host
  // after another element's response.
  const admitAnnouncement = createElementAnnouncementFilter();

  function handleModelUpdated(event: Event) {
    // Only edits are forwarded. While it initializes, a configure element can
    // announce its own normalized model from its `configuration` setter.
    if (!initialized || forwardedEvents.has(event)) return;
    forwardedEvents.add(event);
    logger.debug(
      "[PieItemPlayer] model-updated event received from configure element"
    );
    dispatch("model-updated", (event as ModelUpdatedEvent).detail);
  }

  function handleSessionChanged(event: Event) {
    // The element's own `session-changed` ends here. It carries the PIE
    // element contract's metadata detail (`complete`, `component`) and no
    // `session` at all, so a host that read `detail.session` off it got
    // `undefined` — indistinguishable from the deliberate
    // `session: null` + `intent: "metadata-only"` signal the player emits
    // for a metadata-only change. The player re-emits a canonical
    // `session-changed` from its own host below, which is the one that
    // reaches hosts; letting the raw event past this point published two
    // events per change with different contracts under one name.
    // The toolkit's shell event bridge already dedupes what escapes,
    // which is the cost this avoids rather than a reason to keep it.
    // Stop before the re-entry check so the raw event never escapes on the
    // early-return paths either.
    event.stopPropagation();
    if (forwardedEvents.has(event)) return;
    forwardedEvents.add(event);

    const customEvent = event as CustomEvent;
    logger.debug(
      "[PieItemPlayer] session-changed event received from PIE element",
      customEvent.detail
    );

    const target = event.target;
    const modelId = renderedModelId(target);
    // A commit is the seam of last resort: a host that dropped the element's
    // earlier event has no other chance to see this response.
    const isCommit = Boolean(customEvent.detail?.sessionCommitReason);

    // STEP 1 hands each element a placeholder and STEP 3 its entry of this
    // array, so an element announcing from its `session` setter announces
    // once for each. Its `complete` describes the placeholder, which STEP 3's
    // announcement replaces.
    if (
      !initialized &&
      !isCommit &&
      modelId &&
      holdsPlaceholderSession(heldSession(target), sessionEntry(modelId))
    ) {
      return;
    }

    // Fold the element's own record in before forwarding: the array can hold
    // a stale copy of its entry, and forwarding that would drop the response
    // with no event. A commit carries the record in its detail. The element
    // itself is read only once initialized, because before STEP 3 it can
    // still hold STEP 1's placeholder, which must not overwrite a restored
    // response.
    mergeElementSession(customEvent.detail?.session);
    if (initialized && modelId) mergeElementSession(heldSession(target));

    // Record what the host has been told, so a later commit can tell a
    // pending response from one already announced.
    noteSessionObserved(target);

    const ownSession = modelId
      ? (heldSession(target) ?? sessionEntry(modelId))
      : (heldSession(target) ?? customEvent.detail?.session ?? session);
    if (
      !admitAnnouncement({
        element: target,
        complete: customEvent.detail?.complete,
        session: ownSession,
        commit: isCommit,
      })
    ) {
      return;
    }

    // Forward event detail with the latest in-memory session snapshot.
    // PIE elements often emit metadata-only details, while the actual response
    // array is mutated in-place on the `session` prop. `elementId` names the
    // announcing element, since `component` is shared by two elements of one
    // type. While correct responses fill the session, every announcement,
    // commits included, carries the item's responses rather than a learner's.
    dispatch("session-changed", {
      ...(customEvent.detail || {}),
      ...(modelId ? { elementId: modelId } : {}),
      session: { id: "", data: session },
      ...(correctResponsesAdded
        ? { sessionSource: "correct-response" as const }
        : {}),
    });
  }

  // Attached as soon as the root exists, ahead of the first model or session
  // assignment below: an element that announces from its `session` setter
  // dispatches during that assignment, and reaches the host raw if nothing is
  // listening yet. Bound to this instance's root, so each item of a stimulus
  // layout forwards only its own elements.
  $effect(() => {
    if (!rootElement) return;
    const root = rootElement;
    if (mode === "author") {
      // Capture phase ensures we receive author updates even when the event
      // does not bubble from nested configure editors.
      root.addEventListener("model.updated", handleModelUpdated, true);
      return () => {
        root.removeEventListener("model.updated", handleModelUpdated, true);
      };
    }
    root.addEventListener("session-changed", handleSessionChanged);
    return () => {
      root.removeEventListener("session-changed", handleSessionChanged);
    };
  });

  // Resource monitor (handles initialization and cleanup automatically)
  useResourceMonitor(
    () => rootElement,
    () => loaderConfig,
    () => isGlobalDebugEnabled(),
    "pie-item-player"
  );

  // Initialize PIE elements once the markup has rendered.
  $effect(() => {
    if (!itemConfig || initialized) return;
    logger.debug(
      "[PieItemPlayer] Item config received, initializing after DOM renders..."
    );
    logger.debug("[PieItemPlayer] Mode:", mode);

    // Wait for DOM to update (markup to render)
    tick().then(async () => {
      try {
        runtimePlayerError = null;
        logger.debug("[PieItemPlayer] DOM ready, initializing PIE elements");
        logger.debug("[PieItemPlayer] Config:", {
          itemElements: Object.keys(itemConfig.elements || {}),
          itemModels: (itemConfig.models || []).length,
          passageElements: passageConfig
            ? Object.keys(passageConfig.elements || {})
            : [],
          passageModels: passageConfig
            ? (passageConfig.models || []).length
            : 0,
          sessionLength: session.length,
          addCorrectResponse,
          env,
          mode,
        });

        if (mode === "author") {
          // AUTHORING MODE: Initialize configure elements
          logger.debug("[PieItemPlayer] Initializing in authoring mode");
          authoringBlockedError = null;
          const effectiveHandlers = buildEffectiveAuthoringHandlers();
          if (!effectiveHandlers) {
            initialized = false;
            return;
          }

          const authoringEnv: AuthoringEnv = {
            ...env,
            mode: "author",
            configuration,
          };

          const initializedModels = initializeConfiguresFromLoadedBundle(itemConfig, configuration, {
            env: authoringEnv,
            container: rootElement ?? undefined,
          });
          logger.debug("[PieItemPlayer] Configure elements initialized");

          if (passageConfig) {
            initializedModels.push(
              ...initializeConfiguresFromLoadedBundle(passageConfig, configuration, {
                env: authoringEnv,
                container: rootElement ?? undefined,
              })
            );
            logger.debug(
              "[PieItemPlayer] Passage configure elements initialized"
            );
          }

          dispatch("model-loaded", {
            models: initializedModels,
            configuration,
          });

          if (rootElement) {
            assetEventManager = createAuthoringAssetEventManager(
              rootElement,
              effectiveHandlers,
              (context, error) => {
                logger.error(`[PieItemPlayer] ${context} failed:`, error);
              }
            );
            assetEventManager.attach();
            logger.debug("[PieItemPlayer] Asset event manager attached");
          }
        } else {
          // VIEW MODE: Initialize regular player elements
          logger.debug("[PieItemPlayer] Initializing in view mode");

          // STEP 1: Initialize bundles and register controllers (don't pass session yet)
          // This registers controllers in the registry so we can call createCorrectResponseSession
          initializePiesFromLoadedBundle(itemConfig, [], {
            env,
            bundleType,
            container: rootElement ?? undefined,
          });
          logger.debug(
            "[PieItemPlayer] Item bundle initialized (bundle type: %s)",
            bundleType
          );

          if (passageConfig) {
            initializePiesFromLoadedBundle(passageConfig, [], {
              env,
              bundleType,
              container: rootElement ?? undefined,
            });
            logger.debug(
              "[PieItemPlayer] Passage bundle initialized (bundle type: %s)",
              bundleType
            );
          }

          // STEP 2: Don't populate correct responses during initialization
          // Let the reactive effect handle it after initialization when env is ready

          // STEP 3: Update elements with the correct session
          logger.debug(
            "[PieItemPlayer] Updating elements with session (length=" +
              session.length +
              ")"
          );
          await updatePieElements(
            itemConfig,
            session,
            env,
            rootElement ?? undefined,
            onElementSessionUpdate,
            bundleType
          );

          if (passageConfig) {
            await updatePieElements(
              passageConfig,
              session,
              env,
              rootElement ?? undefined,
              onElementSessionUpdate,
              bundleType
            );
          }

          // A restored response the learner has not touched is not a change.
          // Seeding here is what lets the commit sweep tell the two apart
          // without knowing any element's session schema.
          noteSessionBaseline(rootElement ?? undefined);
        }

        initialized = true;

        // Hosts reveal the item on `load-complete`, so it waits for the
        // elements to render and for the markup's math, which the flush below
        // starts typesetting.
        await tick();
        await loadSettled();
        if (destroyed) return;

        logger.debug(
          "[PieItemPlayer] Initialization complete, dispatching load-complete event"
        );
        dispatch("load-complete");
      } catch (e: any) {
        reportPlayerError(
          {
            code: "ITEM_PLAYER_INITIALIZATION_ERROR",
            message: e instanceof Error ? e.message : String(e),
            cause: e instanceof Error ? e.stack || e.message : String(e),
          },
          "ITEM_PLAYER_INITIALIZATION_ERROR"
        );
      }
    });
  });

  let destroyed = false;

  // No session commit here. This component is the one a `{#key}` swap replaces
  // on a config change, and a commit routes through `handleSessionChanged` into
  // the owning player's session state - a write landing in the middle of the swap,
  // which remounted the incoming renderer and raced its `load-complete`. The
  // owning player commits before it changes the config instead, while these
  // elements are still mounted and connected.
  onDestroy(() => {
    destroyed = true;
    try {
      assetEventManager?.detach();
    } catch {}
  });

  // React to addCorrectResponse and env changes to populate/clear correct responses
  $effect(() => {
    if (!initialized) return;

    // Read env to ensure effect tracks it (so it re-runs when env changes)
    const currentEnv = env;

    if (addCorrectResponse && !correctResponsesAdded) {
      // Generate correct responses with instructor role semantics.
      untrack(async () => {
        await populateCorrectResponses();
        // Elements will be updated by the env/session effect below
      });
    } else if (!addCorrectResponse && correctResponsesAdded) {
      // Switching FROM browse mode - clear correct responses
      untrack(() => {
        session.length = 0;
        correctResponsesAdded = false;
        // Elements will be updated by the env/session effect below
      });
    }
  });

  // Keep the update guard active until controller-derived session writes have
  // landed; if props change during that window, run once more with the latest
  // state instead of dropping the update.
  let isUpdating = false;
  let updateQueued = false;
  function runElementUpdate() {
    // The owning player's teardown commit changes the session this is driven
    // by after the host has removed the player, when the elements have
    // already unmounted.
    if (!rootElement?.isConnected) return;
    if (isUpdating) {
      updateQueued = true;
      return;
    }
    isUpdating = true;
    untrack(() => {
      void updatePieElements(
        itemConfig,
        session,
        env,
        rootElement ?? undefined,
        onElementSessionUpdate,
        bundleType
      )
        .then(() =>
          passageConfig
            ? updatePieElements(
                passageConfig,
                session,
                env,
                rootElement ?? undefined,
                onElementSessionUpdate,
                bundleType
              )
            : undefined
        )
        .catch((e: any) => {
          reportPlayerError(
            {
              code: "ITEM_PLAYER_UPDATE_ERROR",
              message: e instanceof Error ? e.message : String(e),
              recoverable: true,
              cause: e instanceof Error ? e.stack || e.message : String(e),
            },
            "ITEM_PLAYER_UPDATE_ERROR"
          );
        })
        .finally(() => {
          isUpdating = false;
          if (updateQueued) {
            updateQueued = false;
            setTimeout(() => {
              runElementUpdate();
            }, 0);
          }
        });
    });
  }

  // Update PIE elements when env or session changes after initialization.
  $effect(() => {
    if (!initialized || !env || !itemConfig || !session) return;

    logger.debug("[PieItemPlayer] Dependencies changed, updating elements");
    logger.debug("[PieItemPlayer] Env:", env);
    logger.debug(
      "[PieItemPlayer] Session (length=" + session.length + "):",
      session
    );

    runElementUpdate();
  });

  $effect(() => {
    if (!rootElement) return;
    const handleControllerError = (event: Event) => {
      const customEvent = event as CustomEvent;
      reportPlayerError(customEvent.detail, "PIE_CONTROLLER_RUNTIME_ERROR");
    };
    rootElement.addEventListener("pie-controller-error", handleControllerError);
    return () => {
      rootElement?.removeEventListener(
        "pie-controller-error",
        handleControllerError
      );
    };
  });

  // Run a post-render pass over the player's live subtree using the same
  // per-element wrappers as the string pipeline (so the produced
  // pie-image-scroll / pie-table-scroll markup is byte-identical), re-run when
  // element-painted content lands.
  //
  // Each pass is a querySelectorAll over the whole item subtree, so a PIE
  // element that re-renders on every keystroke must not buy one per mutation
  // batch: batches coalesce into a single deferred pass, and the observer
  // ignores the records the wrap's own insertions queue. Without that second
  // part the pass retriggers the observer that scheduled it, and converges only
  // because the wrap is idempotent — an element that re-renders over its own
  // subtree and drops the wrapper would loop.
  //
  // Author mode runs no pass: the wrapper is a delivery reflow affordance, and a
  // configure element's DOM belongs to its editors and its framework. Delivery
  // editors are covered by the wrap, which leaves editing-host content alone.
  //
  // Every pass hands its wrappers to the region tracker, which keeps a wrapper a
  // tab stop only while it scrolls, and re-measures the item and passage
  // containers, which scroll sideways only while other content overflows them.
  $effect(() => {
    if (!rootElement || mode === "author") return;
    const root = rootElement;
    const regions = createOverwideRegionTracker(root);
    // One name for both containers: the section player renders a passage card
    // through this player as its item, so the container holding it says nothing
    // about whether it is a question or a passage.
    const content = createOverwideContentTracker(root, () => {
      const label = scrollableContentLabel;
      return [passageContainer, itemContainer]
        .filter((element): element is HTMLDivElement => Boolean(element))
        .map((element) => ({ element, label }));
    });
    syncContentRegions = content.sync;
    const disconnectTrackers = () => {
      syncContentRegions = null;
      regions.disconnect();
      content.disconnect();
    };

    // A pass that wrapped nothing mutated nothing, so it queued no records of
    // its own and the next batch needs no filtering.
    let selfMutationsPending = false;

    const runWrapPass = () => {
      const wrapped =
        wrapOverwideImagesInElement(root) + wrapOverwideTablesInElement(root);
      selfMutationsPending = wrapped > 0;
      regions.track();
      content.sync();
      logger.debug("[PieItemPlayer] Post-render wrap pass wrapped", wrapped);
    };

    runWrapPass();
    if (typeof MutationObserver === "undefined") return disconnectTrackers;

    let pendingHandle: ReturnType<typeof setTimeout> | null = null;

    const schedule = () => {
      // One pass per batch, deferred so batches arriving in separate tasks
      // collapse into a single scan. Keeping an already-pending pass rather than
      // re-arming it means a continuous mutation stream cannot starve it.
      //
      // A timer rather than requestAnimationFrame: a document with no
      // compositor never runs the frame callback, which is the PIE-885 failure
      // recorded in assessment-toolkit's composition-emit-scheduler. A wrap that
      // lands late in a hidden tab costs nothing; one that never lands is a
      // WCAG 1.4.10 regression in exactly the headless and CI contexts the
      // e2e suites run in.
      if (pendingHandle !== null) return;
      pendingHandle = setTimeout(() => {
        pendingHandle = null;
        runWrapPass();
      }, 0);
    };

    const observer = new MutationObserver((records) => {
      if (selfMutationsPending) {
        selfMutationsPending = false;
        if (
          records.every(
            (record) =>
              isOverwideImageWrapMutation(record) ||
              isOverwideTableWrapMutation(record)
          )
        ) {
          return;
        }
      }
      schedule();
    });
    observer.observe(root, { childList: true, subtree: true });
    // The initial pass ran before the observer was armed, so its records were
    // never queued here and there is nothing to filter out of the first batch.
    selfMutationsPending = false;

    return () => {
      observer.disconnect();
      disconnectTrackers();
      if (pendingHandle !== null) {
        clearTimeout(pendingHandle);
        pendingHandle = null;
      }
    };
  });

  // A container takes its region name when it is measured, so an interface
  // locale change re-measures it.
  $effect(() => {
    void scrollableContentLabel;
    untrack(() => syncContentRegions?.());
  });

  // Bind PIE elements that land in this player's subtree after initialization:
  // host markup appended into the container, or an element that paints nested
  // PIE tags of its own. Scoped to this player's root, so a mutation elsewhere
  // on the host page costs nothing, and released with the effect, so nothing
  // observes the page once the player unmounts.
  //
  // The context is read when an element arrives, so a late element binds
  // against the config, session and env this player holds then — not the empty
  // session the STEP 1 registration passes, and not a session array a parent has
  // since recomputed. `session` and `env` stay out of the tracked body for the
  // same reason: a parent recomputes both on render, and re-registering on each
  // would open a window with nothing observing.
  $effect(() => {
    if (!rootElement || mode === "author" || !itemConfig) return;
    const container = rootElement;
    const withPassage = Boolean(passageConfig);
    const releases = untrack(() => {
      const acquired = [
        observePieElements(container, () => ({
          config: itemConfig,
          session,
          env,
          bundleType,
        })),
      ];
      if (withPassage) {
        acquired.push(
          observePieElements(container, () => ({
            config: passageConfig as ConfigEntity,
            session,
            env,
            bundleType,
          }))
        );
      }
      return acquired;
    });
    return () => {
      for (const release of releases) release();
    };
  });

  // Math in the item's own markup, outside every element. Each element
  // typesets its own subtree, so a renderer gets only the markup around them
  // (see markup-math.ts): the page's, which the IIFE strategy installs or a
  // host sets and ESM elements hand their math to as well. On a page with
  // neither, every element brings its own MathJax and the player brings one
  // for the markup (see private-math-renderer.ts).
  //
  // Runs once the elements are initialized and again when a markup block is
  // replaced. Passes are chained, so none walks a root another is still
  // typesetting. The tag set is joined into a string so the pass re-runs only
  // when the set changes.
  const markupMathTags = $derived(
    [...new Set([...itemAllowList, ...passageAllowList])].join(" ")
  );
  let markupMathPass: Promise<void> = Promise.resolve();

  // `load-complete` waits for the first markup math pass and for the elements'
  // first render (see elements-rendered.ts), for at most LOAD_SETTLE_MS
  // together: a typeset that hangs or an element that never renders still
  // lets the host reveal the item well inside its own load timeout.
  const LOAD_SETTLE_MS = 2000;
  function loadSettled(): Promise<void> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const bound = new Promise<void>((resolve) => {
      timer = setTimeout(resolve, LOAD_SETTLE_MS);
    });
    const rendering = new AbortController();
    const configs = [itemConfig, passageConfig].filter(
      (config): config is ConfigEntity => Boolean(config)
    );
    const rendered =
      mode === "author" || !rootElement
        ? undefined
        : elementsRendered(rootElement, configs, rendering.signal);
    return Promise.race([Promise.all([markupMathPass, rendered]), bound])
      .then(() => undefined)
      .finally(() => {
        clearTimeout(timer);
        rendering.abort();
      });
  }
  $effect(() => {
    if (!initialized || mode === "author") return;
    const containers = [passageContainer, itemContainer].filter(
      (container): container is HTMLDivElement => container !== null
    );
    // Read here so that a replaced block is typeset again.
    const markup = passageMarkup + itemMarkup;
    if (!markup || containers.length === 0) return;
    const pieTags = new Set(markupMathTags.split(" ").filter(Boolean));
    markupMathPass = markupMathPass
      .then(() => {
        const renderer = getMathRenderer();
        return typesetMarkupMath(
          containers.filter((container) => container.isConnected),
          pieTags,
          typeof renderer?.renderMath === "function"
            ? (root) => renderer.renderMath(root)
            : (root) => renderPrivateMath(root, markupMathAssetRoot)
        );
      })
      .catch((error: unknown) => {
        logger.warn("[PieItemPlayer] Typesetting the markup's math failed:", error);
      });
  });
</script>

<div
  class={rootClassFinal}
  style={rootStyle}
  bind:this={rootElement}
>
  {#if runtimePlayerError}
    <div
      class="pie-player-error"
      style="
        padding: 20px;
        margin: 20px 0;
        border-radius: 4px;
        font-family: sans-serif;
      "
    >
      <h3 style="margin: 0 0 10px 0">{messages.t("player.playerError")}</h3>
      <p style="margin: 0">{runtimePlayerError}</p>
    </div>
  {/if}
  {#if authoringBlockedError}
    <div
      class="pie-player-error"
      style="
        padding: 20px;
        margin: 20px 0;
        border-radius: 4px;
        font-family: sans-serif;
      "
    >
      <h3 style="margin: 0 0 10px 0">{messages.t("player.authoringBackendError")}</h3>
      <p style="margin: 0">{authoringBlockedError}</p>
    </div>
  {:else if passageMarkup}
    <div
      class={passageContainerClassFinal}
      id={splitRequested ? passageContainerId : undefined}
      bind:this={passageContainer}
    >
      {@html passageMarkup}
    </div>
    {#if passageDividerVisible}
      <PassageSplitDivider
        value={passageSplitPercent}
        container={rootElement}
        ariaLabel={messages.t("player.resizePassageAndQuestionA11y")}
        ariaControls={passageContainerId}
        ariaValueText={messages.t("player.passageWidthA11y", {
          percent: Math.round(passageSplitPercent),
        })}
        onresize={(next) => {
          passageSplitPercent = clampPassageSplitPercent(next);
        }}
      />
    {/if}
  {/if}

  {#if !authoringBlockedError && itemMarkup}
    <div class={itemContainerClassFinal} bind:this={itemContainer}>
      {@html itemMarkup}
    </div>
  {/if}
</div>

<style>
  .pie-item-player {
    display: block;
    width: 100%;
  }

  .pie-passage-container,
  .pie-item-container {
    display: block;
    width: 100%;
  }

  /* The split's columns are set inline on the root; the error banner spans them. */
  .pie-item-player--passage-split {
    display: grid;
    column-gap: 1.5rem;
    align-items: start;
  }

  .pie-item-player--passage-split.pie-item-player--resize-allowed {
    column-gap: 0;
  }

  .pie-item-player--passage-split > .pie-player-error {
    grid-column: 1 / -1;
  }

  .pie-item-player--passage-split > .pie-passage-container,
  .pie-item-player--passage-split > .pie-item-container {
    min-width: 0;
  }

  /*
   * PIE-1774: a container is a region only while its content is wider than it
   * (see `security/overwide-content.ts`), and scrolls sideways only then. The
   * tracker sets the role, so the selector is global or Svelte drops it. Its
   * focus ring is the theme's content ring, which every `[data-pie-content]`
   * root draws.
   */
  .pie-passage-container:global([role="region"]),
  .pie-item-container:global([role="region"]) {
    overflow-x: auto;
    overflow-y: hidden;
  }

  /*
   * Room below the content for an open popup the region would otherwise clip,
   * sized by the tracker. A pseudo-element, so the container's first child is
   * still the item's first authored node.
   */
  .pie-passage-container:global([role="region"])::after,
  .pie-item-container:global([role="region"])::after {
    content: "";
    display: block;
    height: var(--pie-item-popup-space, 0px);
  }

  .pie-item-player--resize-allowed:not(.pie-item-player--passage-split)
    .pie-passage-container {
    max-width: 100%;
    overflow: auto;
    resize: horizontal;
  }

  /*
   * The error banner carries a fixed red encoding, so it behaves like any other
   * fixed hue: exact at 0% collapse, which is every Base Theme, folded into the
   * palette at 100%, which is every scheme. Pinned, a learner on White on Black
   * or Yellow on Navy got a pale pink box in the middle of the palette they
   * chose.
   *
   * The collapsed ink is `--pie-text`, not `--pie-incorrect`: that pairs with
   * this tint at 4.14:1 under Black on White, where the page's own ink holds at
   * 6.18:1 or better on every scheme, now a declared relationship. The tint
   * itself sits about 1.1:1 from the page, so the `--pie-incorrect` edge is what
   * makes this read as a banner at all -- the same division of labour the
   * periodic table's collapsed cells use, and that edge clears 4.53:1 against
   * every scheme's page.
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
