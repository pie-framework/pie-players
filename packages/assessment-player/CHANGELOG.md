# @pie-players/pie-assessment-player

## 1.0.0-beta.15

### Patch Changes

- Updated dependencies [9736c13]
- Updated dependencies [5b3c030]
- Updated dependencies [6aa7e77]
- Updated dependencies [f423c61]
- Updated dependencies [cdbdb3b]
- Updated dependencies [d7c5196]
- Updated dependencies [1a85804]
- Updated dependencies [49e7986]
- Updated dependencies [b4ecee3]
- Updated dependencies [73b1a96]
- Updated dependencies [ac27f13]
- Updated dependencies [79e127f]
- Updated dependencies [1f7af9f]
  - @pie-players/pie-players-shared@1.0.0-beta.15
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.15
  - @pie-players/pie-section-player@1.0.0-beta.15

## 1.0.0-beta.14

### Patch Changes

- 2c47ede: `<pie-assessment-player-default>` no longer overflows the stack when a host assigns a `session` that refers to itself: the player resumes from it, and an echo of it is a no-op, as with any other session. The echo check also compares a `Date` or a `Map` in a session by identity, where it used to count any two as equal. `cloneDeep` in `@pie-players/pie-players-shared/object` now copies a value that contains itself with the same cycle; a value reached by two paths that are not a cycle is still copied once for each path.

  `@pie-players/pie-players-shared` adds the helpers the packages had each copied: `structurallyEqual` (cycle-safe equality for plain data, with an option to tell a key holding `undefined` from an absent one) and `cloneSnapshot` (a copy that never throws) on `/object`, and `escapeMarkupText` and `escapeMarkupAttribute` on `/security` and the root. The assessment toolkit, the item list, the item player, the section player, the magnifier and the event and session debuggers use them in place of their own copies, without a change in behaviour.
- Updated dependencies [268468c]
- Updated dependencies [7a7479c]
- Updated dependencies [1cc2fb1]
- Updated dependencies [44b7249]
- Updated dependencies [fcefc87]
- Updated dependencies [43397dd]
- Updated dependencies [801fb61]
- Updated dependencies [1b772be]
- Updated dependencies [43c71db]
- Updated dependencies [2700860]
- Updated dependencies [2f88a73]
- Updated dependencies [2c47ede]
- Updated dependencies [4b4386d]
- Updated dependencies [3081d90]
- Updated dependencies [ced9cff]
- Updated dependencies [4af3527]
- Updated dependencies [8d28c4a]
- Updated dependencies [0b452c8]
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.14
  - @pie-players/pie-section-player@1.0.0-beta.14
  - @pie-players/pie-players-shared@1.0.0-beta.14

## 1.0.0-beta.13

### Patch Changes

- Updated dependencies [effc992]
- Updated dependencies [2f7b7d2]
- Updated dependencies [c926cc3]
- Updated dependencies [7a1a629]
- Updated dependencies [d396c35]
- Updated dependencies [54059e5]
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.13
  - @pie-players/pie-players-shared@1.0.0-beta.13
  - @pie-players/pie-section-player@1.0.0-beta.13

## 1.0.0-beta.12

### Patch Changes

- e653c33: The assessment Back and Next buttons, the graph tool's grid slider, the ruler and protractor graphics and the tool window's resize grip now follow the color scheme, where they kept the browser's defaults, black marks on a white plate or a black alpha that vanished on dark schemes (PIE-1578); under the default theme the navigation buttons' border turns from `#d1d1d1` to `#8f8f8f` and their text to `#374151`, the slider from the browser's blue to `#3f51b5`, and the grip from 35% black to `#646464`. `--pie-scrim` is a new public token for a modal backdrop, which every scheme sets to the TTS settings backdrop's existing `rgba(0, 0, 0, 0.3)`.
- dd7683c: The focus rings of the split dividers, the passage and media-gated item cards, the section tabs, the assessment Back and Next buttons and the floating tool window's header and buttons now take each color scheme's `--pie-focus-keyboard-outline`, the ring item content draws, where most kept a fixed blue that fell below 3:1 against the page under three schemes each, yellow-on-navy at 1.5:1 (PIE-1561); under the default theme they resolve to that token's `#0952c8`, where they drew `#146eb3`, `#1d4ed8` or `#3b82f6`. The tool window's buttons no longer draw a ring when clicked.
- Updated dependencies [52dcb0a]
- Updated dependencies [e74a2de]
- Updated dependencies [0363533]
- Updated dependencies [e653c33]
- Updated dependencies [dd7683c]
- Updated dependencies [6979be4]
- Updated dependencies [e538ab6]
- Updated dependencies [6551002]
- Updated dependencies [f07994a]
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.12
  - @pie-players/pie-players-shared@1.0.0-beta.12
  - @pie-players/pie-section-player@1.0.0-beta.12

## 1.0.0-beta.11

### Patch Changes

- Updated dependencies [3b47fd3]
- Updated dependencies [46dd86e]
- Updated dependencies [677f1e3]
- Updated dependencies [66477a7]
- Updated dependencies [a6f323c]
  - @pie-players/pie-players-shared@1.0.0-beta.11
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.11
  - @pie-players/pie-section-player@1.0.0-beta.11

## 1.0.0-beta.10

### Patch Changes

- 022bb44: Players answer `interfaceLocaleContext` with the locale the host asked for, from the moment it is set, and `<pie-item-list>` and `<pie-item-summary>` forward `locale` so an explicit `en-US` is answered there too; a row or player handed a provider its owner already asked for that locale leaves it alone, so a failed catalog loads and reports once. The toolkit and section shell stamp `lang` and `dir` only once a host chose a locale. In the i18n engine, `getLocale()` names the locale actually served, a host override for `es-MX` layers over a shipped `es` catalog, and a host override of one plural category keeps the catalog's other forms instead of throwing.
- 3c450db: Nested `AssessmentSection.sections` now deliver. The assessment player's delivery plan walks test parts and top-level sections in document order and descends into nested sections, so a nested subtree becomes its own consecutive delivery steps instead of being silently dropped. Every section still becomes a step, including one that only groups its subsections, as content-less top-level sections always have.

  `AssessmentSession.completedAt` is stamped by the assessment player's `submit()` (first timestamp kept on a repeated submit) and the toolkit exports `markAssessmentSessionSubmitted` for hosts that roll their own submission flow.

  `TestPart.navigationMode` and `submissionMode` are optional: they are QTI 3.0 import metadata that no player reads, and requiring them made hosts author values the linear delivery cannot honor.
- cdedeb8: Every package now ships a `LICENSE` file, the published bundles keep the `@license` notices of the libraries they inline (DOMPurify, lit, MathJax, speech-rule-engine, MathLive, Compute Engine, JSXGraph), and every package that inlines third-party code ships a `THIRD-PARTY-LICENSES.txt` beside its bundles with each inlined package's version and full licence text; builds used to strip the notices. `@pie-players/pie-calculator-cortex`'s licence file is now the MIT text plus the third-party notices.
- cdedeb8: Every `exports` entry of every published package now lists a `default` condition straight after `import`, with the same target. `require.resolve` and any resolver that matches neither `import` nor `types` used to fail with `ERR_PACKAGE_PATH_NOT_EXPORTED` and now land on the ESM file. The packages stay ESM-only; none ships CommonJS, and `docs/install/packages.md` says so.
- af92439: Every custom element these packages register now has a typed interface and an `HTMLElementTagNameMap` entry, so `document.querySelector("pie-item-scope")` and the like return the element's properties and methods instead of `HTMLElement`. The section player's kernel host, base, shell, passage shell, item and passage cards and the two panes, the toolkit's four elements, the four tools and the assessment player's shell are covered. `check:custom-elements:dist` now fails when a registered tag has no map entry reachable from a package's type entries.
- ed88428: Published bundles are fully minified, whitespace included, about a fifth smaller across the suite; licence and `/*!` comments stay, and `/* @__PURE__ */` annotations go. The Cortex calculator ships one copy of Compute Engine, shared by the main bundle and its evaluation worker, which cuts the package from about 14 MB to 8.4 MB, and the worker keeps its blob wrapper for cross-origin pages. Packages publish only the declaration files a type entry reaches. `check:bundle-safety` fails any Vite bundle that is not minified, and `check:declaration-reachability` fails a package that ships an unreachable declaration.
- c100692: The `@pie-players/pie-players-shared` root now lists its exports by name. The object helpers, attribute coercion and content styles are exported only from their subpaths (`/object`, `/ui/attribute-coercion`, `/ui/content-styles`), and the root no longer carries internal UI helpers that no published package or host imports from it: `createPointerRotateController`, `normalizeDegrees`, the safe-storage helpers, `isTabbable`, `scopeSelector`, the overlay geometry functions and placement step constants, and the pointer and overlay helper types. The test-only `resetContentStylesWarningForTesting` is gone from every entry.

  Every package exports `./package.json`, so a tool can read the installed version through the `exports` map.

  Only the four CDN entry points keep `unpkg` and `jsdelivr`. The section player's and the item list's now name their `dist/browser/` build, which is the file a CDN page loads; every other package drops both fields.
- Updated dependencies [e566569]
- Updated dependencies [022bb44]
- Updated dependencies [3c450db]
- Updated dependencies [e3e6da5]
- Updated dependencies [6d4cba0]
- Updated dependencies [b8ba5f4]
- Updated dependencies [388d44c]
- Updated dependencies [1bee4e8]
- Updated dependencies [3b35730]
- Updated dependencies [161b980]
- Updated dependencies [cdedeb8]
- Updated dependencies [80f5264]
- Updated dependencies [cdedeb8]
- Updated dependencies [af92439]
- Updated dependencies [da266bd]
- Updated dependencies [ed88428]
- Updated dependencies [c100692]
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.10
  - @pie-players/pie-players-shared@1.0.0-beta.10
  - @pie-players/pie-section-player@1.0.0-beta.10

## 1.0.0-beta.9

### Patch Changes

- Updated dependencies [5eb7c60]
- Updated dependencies [5eb7c60]
  - @pie-players/pie-section-player@1.0.0-beta.9
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.9
  - @pie-players/pie-players-shared@1.0.0-beta.9

## 1.0.0-beta.8

### Patch Changes

- d1fdc73: `<pie-assessment-player-default>`'s light-DOM class hooks
  (`pie-assessment-player-default`, `-navigation`, `-nav-btn`, `-status-message`,
  `-announcer` and the rest) are now recorded in the package's
  `custom-elements.json`. They were always part of the element's styling surface
  — in a light-DOM element every class name is public API — but the manifest
  generator only read Svelte templates, so the classes a TypeScript element
  writes from script (`className =`, `classList.add`/`remove`/`toggle`) were
  invisible to tooling and to the surface-drift check. The generator now reads
  both, which is what makes a future rename of one of these hooks register as a
  reviewed surface change.
- Updated dependencies [bfd0d5f]
- Updated dependencies [551ffeb]
- Updated dependencies [ff8ab38]
- Updated dependencies [525c81c]
- Updated dependencies [da39465]
- Updated dependencies [e79c775]
- Updated dependencies [ca970e3]
- Updated dependencies [d29b05c]
- Updated dependencies [4c6773a]
- Updated dependencies [a9695b7]
- Updated dependencies [18ef9e6]
- Updated dependencies [ebd3a05]
- Updated dependencies [dfa89e1]
- Updated dependencies [f486194]
- Updated dependencies [0e6352f]
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.8
  - @pie-players/pie-players-shared@1.0.0-beta.8
  - @pie-players/pie-section-player@1.0.0-beta.8

## 1.0.0-beta.7

### Patch Changes

- cf50df9: Expose native element types and tag-name inference for ruler, protractor, inline TTS, section layouts and the assessment player. Tool and layout inputs share their implementation's property types; section host methods come from a declared interface, which keeps the published declarations compatible with TypeScript 5.4, and assessment members derive from their implementation. Section snapshots remain nullable before the kernel binds. Existing host assignments, registration, package entrypoints and runtime exports are unchanged; hosts configuring these elements can replace local casts with the exported types.
- Updated dependencies [885b07e]
- Updated dependencies [584a754]
- Updated dependencies [fedd6a0]
- Updated dependencies [c931537]
- Updated dependencies [8259692]
- Updated dependencies [75f1716]
- Updated dependencies [067cf18]
- Updated dependencies [6da86de]
- Updated dependencies [5c6cbe8]
- Updated dependencies [8bd5891]
- Updated dependencies [584a754]
- Updated dependencies [584a754]
- Updated dependencies [cf50df9]
- Updated dependencies [b607537]
- Updated dependencies [cb55fee]
- Updated dependencies [584a754]
  - @pie-players/pie-players-shared@1.0.0-beta.7
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.7
  - @pie-players/pie-section-player@1.0.0-beta.7

## 1.0.0-beta.6

### Patch Changes

- @pie-players/pie-section-player@1.0.0-beta.6
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.6
  - @pie-players/pie-players-shared@1.0.0-beta.6

## 1.0.0-beta.5

### Patch Changes

- Updated dependencies [e0797ec]
- Updated dependencies [db7d543]
- Updated dependencies [2dee856]
- Updated dependencies [f5e11b1]
- Updated dependencies [5a33154]
  - @pie-players/pie-players-shared@1.0.0-beta.5
  - @pie-players/pie-section-player@1.0.0-beta.5
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.5

## 1.0.0-beta.4

### Patch Changes

- c82b613: Setting `showNavigation` on `<pie-assessment-player-shell>` re-renders it, as the `show-navigation` attribute does.
- bd7be0e: The player chrome stamps `lang` and `dir` from the interface locale, so a
  screen reader takes the chrome's language and direction from the locale the
  host set instead of the page's. The stamps sit on each localized element's own
  subtree root — the section shell's host (the light-tree ancestor of every pane,
  card and item player), the toolkit and item-tool-bar hosts and the
  `document.body` tool shells, the section's navigation live region, the session
  debugger and the five shared debug panels, the sign-language region, the inline
  calculator and inline TTS, and the reference assessment player's host. The item
  player's content root asserts neither attribute, so unnamed content keeps the
  browser voice for read-aloud instead of inheriting the chrome's locale. The
  document root is never
  touched. The section's navigation announcement is no longer hardcoded English:
  `player.questionPositionA11y` / `questionPositionLabeledA11y` are new catalog
  keys (the generated `th-TH` catalog carries them). `pie-item-player`'s
  interface messages now re-derive when a lazily loaded catalog becomes
  resident, which previously pinned whatever rendered before the load —
  including its error and loading chrome. `@pie-players/pie-players-shared/i18n`
  exports `stampInterfaceLocale(element, provider)`, the imperative form of the
  `lang`/`dir` pair a template puts on its root, for a host stamping an element of
  its own. Hosts whose content language
  can differ from the interface locale keep naming it in the content markup
  (`lang`/`dir`, or `model.language` on the element); the content-language slice
  stamps the content subtree when the delivery carries a language. No listed host is affected: every surface is a consumer of
  the interface locale, and a host that supplies none renders `en-US` chrome it
  was already rendering.
- 171c84e: The interface-locale provider seam: `runtime.i18n` on the section-player
  layouts and an `i18n` property on `pie-assessment-toolkit` and
  `pie-item-player` accept the `I18nProvider` a host composes — the generated
  locale tier's catalogs, `customMessages`, or a provider of the host's own — in
  place of the one the player builds. The `locale` attribute still names the
  locale, and a supplied provider is driven only by it. A section now forwards
  its provider to the item players it mounts, so their own chrome follows the
  section's locale. `loadBundledCatalog("en-US")` now returns the statically
  resident English catalog instead of throwing, so a host composing loaders —
  the generated tier's pattern, or a pseudo-localization — can ask for it by
  name. No listed host is affected: every surface is optional, a host that
  supplies nothing renders what it rendered before, and the one rendering change
  (nested item-player chrome following the section's locale) needs a `locale` no
  host passes. See the host-supplied interface locale provider PRD
  (`docs/prds/interface-i18n-host-provider.md`).
- 18e07d9: Failed interface-locale catalog loads are reported, not swallowed. The
  standalone item player's `setLocale` catch and the reference assembly's own
  provider drive dispatch a `framework-error` event (bubbles, composed) whose
  detail carries `kind: "i18n-locale-load"` with `recoverable: true` — the same
  shape the toolkit's error bus and the section player already report — so a
  host can tell English-because-requested from English-because-failed.
  `@pie-players/pie-players-shared/i18n` gains `reportInterfaceLocaleLoadError`
  and the `InterfaceLocaleLoadErrorModel` type, the narrow payload contract for
  players that do not depend on the toolkit. Failed loads are not cached:
  re-setting the `locale` attribute or recomposing the `i18n` provider retries
  the load. No listed host is affected: the event is new, and a host that never
  listens sees nothing.
- Updated dependencies [6dd6280]
- Updated dependencies [269099c]
- Updated dependencies [e2f6bde]
- Updated dependencies [3f275b5]
- Updated dependencies [32eab13]
- Updated dependencies [05e4137]
- Updated dependencies [074dfa6]
- Updated dependencies [bd7be0e]
- Updated dependencies [28edb54]
- Updated dependencies [171c84e]
- Updated dependencies [85e66f7]
- Updated dependencies [18e07d9]
- Updated dependencies [2f34312]
- Updated dependencies [6d2dcb4]
- Updated dependencies [f995687]
- Updated dependencies [a3432aa]
- Updated dependencies [32eab13]
- Updated dependencies [129a41f]
- Updated dependencies [b6887bb]
- Updated dependencies [55033fa]
- Updated dependencies [765ddbf]
- Updated dependencies [67112f8]
- Updated dependencies [6175413]
- Updated dependencies [b35df65]
- Updated dependencies [b1f5a06]
- Updated dependencies [9d1bab9]
  - @pie-players/pie-players-shared@1.0.0-beta.4
  - @pie-players/pie-section-player@1.0.0-beta.4
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.4

## 1.0.0-beta.3

### Patch Changes

- Updated dependencies [95de24f]
- Updated dependencies [a9fb597]
- Updated dependencies [66cb4d4]
- Updated dependencies [36a21f8]
- Updated dependencies [ec6fd81]
  - @pie-players/pie-section-player@1.0.0-beta.3
  - @pie-players/pie-players-shared@1.0.0-beta.3
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.3

## 1.0.0-beta.2

### Patch Changes

- f873088: `hooks.cardTitleFormatter` can return `{ visible: false }` to hide an item or passage card title. The header and its toolbar stay, and the heading stays in the document, visually hidden and carrying the default title as the card's accessible name. Every other return keeps its current meaning: an empty, non-string or throwing return still shows the default title. Host C blanks item titles with a zero-width space, which keeps working until it switches to `{ visible: false }`.
- Updated dependencies [f873088]
- Updated dependencies [8ca86da]
- Updated dependencies [660d0e6]
  - @pie-players/pie-section-player@1.0.0-beta.2
  - @pie-players/pie-players-shared@1.0.0-beta.2
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.2

## 1.0.0-beta.1

### Patch Changes

- Updated dependencies [4825d4b]
- Updated dependencies [21563ca]
  - @pie-players/pie-players-shared@1.0.0-beta.1
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.1
  - @pie-players/pie-section-player@1.0.0-beta.1

## 1.0.0-beta.0

### Major Changes

- 956f4be: Open the 1.0 line. 1.0.0 ships first as `1.0.0-beta.N` prereleases under the `beta` dist-tag, while `latest` stays on 0.3.75. Releases stay patch-only after 1.0, breaking changes included, so pin exact versions.

### Patch Changes

- 13e6c96: `AssessmentPlayerHooks` drops `onTelemetry`, which the player never called. Assessment events reach telemetry through `sectionPlayerRuntime.player.loaderConfig.instrumentationProvider`, and a host that typed an `onTelemetry` hook now gets a type error.
- e0c1328: `<pie-assessment-player-shell>` renders its scaffold in an open shadow root, so the host's children are kept and project into its `navigation` and default slots; it previously cleared them on connect and on every `show-navigation` change. The body fills the height left by the navigation, including when navigation is hidden.
- 403a673: `ToolScopeLevel` and `ToolbarContext.scope.level` admit only the five registered
  scope levels; any other string already threw when a tool id was built. The
  calculator, graph and periodic-table panels mark their root with
  `data-pie-tool-id`. `tts-server-core` drops its unused speech-mark helpers,
  `generateCacheKey` and `hashText`. The assessment player bundles players-shared
  whole and drops its shell-element and contract subpaths, which resolved to the
  registering bundle. The dictionary tools resolve players-shared from the host, as
  every other tool does. players-shared adds `isPlainRecord` to `./object`, and
  `pie-default-tool-loaders` exports `CONTENT_LEAD_SURFACE`, which the print player
  now re-exports.
- ef49bbe: Corrects package READMEs and doc comments against the current code: stale
  APIs, endpoints and figures, broken links, and the answer eliminator's
  persistence example, which replaced the coordinator's own tool-state save.
  The line reader frame token's registry entry now gives contrast figures for all
  ten built-in schemes.
- 50710b1: Every package that registers a custom element publishes a `custom-elements.json` manifest, named by its `customElements` field, listing each element's tag, attributes, properties, methods, events, slots and CSS custom properties. A light-DOM element lists its `pie-*` classes under `x-pie.classes`.
- 6687b32: The built-in delivery client follows the PIE API service's player contract. It
  stamps each request with `x-date`, sends `overrides` only when the map has
  entries, names the session rather than the item in a session model request, and
  rejects with the service's error detail. Its flat model response, under
  authored tags, now refreshes item and passage models.

  This breaks three things. `backend.authoring` drops `provider`, `baseUrl`,
  `endpoints`, `request` and `auth`, along with the `BackendAuthoringEndpoints`
  type, so every authoring operation needs `backend.authoring.client`. The score
  option `disablePartialScoring` becomes `skipCached`, and `env.partialScoring`
  now sets partial scoring. The assessment player no longer copies `attempt-id`
  into `backend.delivery.assignmentId`.
- 7a27a68: Internal readability pass: comments describe the current behavior, magic
  numbers are named constants, and repeated logic is folded into local helpers.
- d83c044: `TTSService.stop()` now also closes an open `<pie-tool-tts-inline>` panel, and `requestControlHandoff` and its handoff event are removed; a read that ends on its own keeps the panel open. Providers drop `isPlaying`, `isPaused`, `providerName` and `version`, and `TTSProviderCapabilities` keeps `supportsWordBoundary`, `defaultHighlightMode`, `supportsSSML` and `maxTextLength`. `ToolProviderApi.getCapabilities` and `ToolProviderCapabilities` are removed. `StandardTTSConfig` and `TTSConfigExtensions` fold into `TTSConfig`, and `mathTokenHighlighting` moves to the toolkit's TTS config. `TtsServiceApi` loses `isPlaying`, `isPaused`, `getCurrentText`, `getCapabilities`, `initialize`, `setHighlightCoordinator` and `setCatalogResolver`, `TTSService` loses `getLastError`, and `HighlightCoordinatorApi` replaces `highlightRange`, `clearHighlights`, `isSupported` and `updateTTSHighlightStyle` with `clearTTSWord`. `ensureTTSReady()` takes no argument, and `TTSService.ts` no longer re-exports the `@pie-players/pie-tts` types.
- Updated dependencies [7bc0b83]
- Updated dependencies [403a673]
- Updated dependencies [ef49bbe]
- Updated dependencies [ef49bbe]
- Updated dependencies [32edbc8]
- Updated dependencies [50710b1]
- Updated dependencies [6687b32]
- Updated dependencies [0cfb312]
- Updated dependencies [87a9657]
- Updated dependencies [daddf91]
- Updated dependencies [aa71a77]
- Updated dependencies [6d0cc20]
- Updated dependencies [83eab07]
- Updated dependencies [caea2bb]
- Updated dependencies [956f4be]
- Updated dependencies [90cf6cd]
- Updated dependencies [e78ec86]
- Updated dependencies [6d91970]
- Updated dependencies [8252909]
- Updated dependencies [90d40c6]
- Updated dependencies [7a27a68]
- Updated dependencies [d221bd5]
- Updated dependencies [c15eb92]
- Updated dependencies [1549c19]
- Updated dependencies [3636ed7]
- Updated dependencies [ded130d]
- Updated dependencies [db71789]
- Updated dependencies [e6bf982]
- Updated dependencies [d83c044]
- Updated dependencies [8235283]
- Updated dependencies [1b0c09d]
- Updated dependencies [743b8e4]
- Updated dependencies [97a00b8]
- Updated dependencies [e31114a]
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.0
  - @pie-players/pie-players-shared@1.0.0-beta.0
  - @pie-players/pie-section-player@1.0.0-beta.0

## 0.3.75

### Patch Changes

- 711dad4: The assessment controller runs saves one at a time in call order, so an older save can no longer overwrite a newer one. `submit()` now saves first and marks the assessment submitted only after that save succeeds; a failed save rejects `submit()` and leaves the assessment unsubmitted.
- c6b509c: Each section-player input has one tier: `nds-icons`, `locale` and `tool-config-strictness` are layout attributes only, and `assessmentId`, `onFrameworkError`, `onStageChange`, `onLoadingComplete` and tool config are `runtime` keys only, so a host that sets `assessment-id` or a callback property on a layout element moves it into `runtime`. The toolkit's `pnp-enforcement` attribute is gone; set `tools.pnpEnforcement`. Layout elements drop `selectComposition`, `selectNavigation`, `selectReadiness` and the readiness-phase types; read `getSnapshot()` and listen for `pie-stage-change`. The section player's entries are the root, `./browser`, the splitpane component subpath, `./contracts/runtime-host-contract`, `./contracts/host-hooks`, `./policies` and `./item-section`; a host importing another component subpath imports the root. The layout-contract constants, `SECTION_PLAYER_PUBLIC_EVENTS`, `isPreloadEnabled` and `isTelemetryEnabled` are removed; read `resolveSectionPlayerPolicies(policies)`. The toolkit's `./runtime/engine` no longer exports `createReadinessDetail`, `resolveOnFrameworkError`, `DEFAULT_ASSESSMENT_ID` or `EffectiveRuntime`.

  `ToolkitCoordinatorApi` drops `getServiceBundle`, `getInitStatus`, `isToolEnabled`, `registerToolContextResolver` and `setToolContextResolvers`, and the toolkit element drops `getServiceBundle()`; read the coordinator's service properties, `isReady()` and `getToolConfig()`, and pass resolvers as `runtime.toolContextResolvers`. A host-supplied coordinator must implement `onReadyChange`. `ToolkitInitStatus` and `ToolkitServiceBundle` are removed. `createEmptyPersonalNeedsProfile` moves to `@pie-players/pie-default-tool-loaders`, which drops `registerPackagedTools`, `registerDefaultToolModuleLoaders`, `PACKAGED_TOOL_ORDER`, `PACKAGED_TOOL_PLACEMENT`, `UNIVERSAL_SUPPORTS_PRESET` and the re-exported `ToolModuleLoader`. The policy source-tag types, `ToolPolicyEntry.sources` and `ToolPolicyDiagnostic.source` are removed; a decision's `rule` and a diagnostic's `details` carry attribution, and `"tts"` is no longer special-cased as a tool id. A profile's `prohibitedSupports` now outranks item and district requirements, so PNP precedence is one order: district block, `false` override, item restriction, prohibition, `true` override, item requirement, district requirement, profile support. `stimulusRefs` is removed from the shared types, and `toolConfigs` and `toolParameters` are object-valued records. `@pie-players/pie-tool-calculator-shared` drops its root entry; import `/calculator-element`. The PNP debugger and TTS settings panels dispatch `close` from the host element, without bubbling.

  Text-to-speech names a server provider one way: `backend: "server"` with `serverProvider: "polly" | "google" | "custom"`, so a host setting `backend: "polly"` or `"google"` moves the name to `serverProvider`, and a string `provider` is rejected. Keys nested under `settings` are no longer read; move them, `mathSpeech` included, to the top level. `TextToSpeechToolProviderConfig` is closed and exported in place of `ToolConfig` and `TTSToolConfig`. `TTSFeature` and `ITTSProvider.supportsFeature` are removed; a custom provider deletes the method. `DEFAULT_TTS_SPEED_OPTIONS`, `normalizeTTSSpeedOptions`, `resolveRuntimeProvider`, `resolveTTSBackend`, `resolveTransportMode` and `BrowserVoiceTraits` leave `./tools/registration`. `TtsServiceApi.onStateChange(callback)` returns its unsubscribe function and `offStateChange` is removed, and `bindTtsAudioHandoff` drops `listenerId`. A custom highlight coordinator implements `highlightTTSWordElement` and `highlightTTSSentenceElements`; `clearAll` leaves the interface. `TTSService.initialize` rejects when its provider fails to start, and the coordinator owns the browser fallback, reported as `pie-tool-init-fallback`. `<pie-tool-tts-inline>` defaults `layoutMode` to `left-aligned`, and reads `--pie-button-border` and `--pie-button-hover-bg` in place of `--pie-button-border-color` and `--pie-button-hover-background-color`. The annotation toolbar offers read-aloud only when a toolbar hosts `textToSpeech`. `--pie-background-light` leaves the theme token registry, the assessment player's navigation reads `--pie-background` in its place, and the dictionary and picture-dictionary panels read `--pie-secondary-background`. `PieThemeTokenScope` drops `"unsupported"` and `PieThemeTokenStatus` drops `"intentional-gap"`, which no entry uses.
- cdc3dd7: The section player layouts and `pie-assessment-player-default` take a `session` property. The section controller applies it in place of hydrating from the persistence strategy, before it is published, and a later assignment follows `pie-item-player`'s rules: an equal value is a no-op and a response-free item session keeps recorded responses. `sectionFromItem`, from the new `@pie-players/pie-section-player/item-section` subpath, turns one item config and its session into the `section` and `session` a layout takes; a referenced item and its passage may now omit `baseId` and `version`.
- 78491f2: The section player's runtime engine is the only stage emitter: `<pie-assessment-toolkit>` emits no stages and drops `onStageChange`, a non-recoverable framework error before `interactive` ends the chain with the current stage `failed` and the rest `skipped`, and `pie-stage-change`, `pie-loading-complete` and `framework-error` bubble on to `document`, once each. The stage tracker leaves `@pie-players/pie-players-shared/pie`, and telemetry attributes keep an event's data and drop its live objects, such as the coordinator.

  A section switch commits the outgoing section's pending responses while the host's item subscriptions still receive them; a section that fails to start, or a revisited section that fails to update, delivers `section-error` to the host's section subscriptions and the next start clears its banner; a `subscribe*` call during a switch binds to the incoming section; `getSectionController()` and `waitForSectionController()` no longer advance the stage chain; the stage cohort and the controller share one section id; a shell moved to a nearer runtime re-announces its loaded content; and a failed `loadToolState` is reported once and leaves the coordinator ready.
- 9464e2b: Default section and assessment persistence store a session only under an attempt id, and without one neither read nor write, so a later learner on a shared device no longer resumes the previous learner's session. A context provider that disconnects hands its subscribers to the nearest provider left, or back to itself when it reconnects, and the context events are built on the `Event` of their target's window, so a copy of pie-context loaded before a DOM emulator registered dispatches on it.
- d9f56e8: The toolkit root exports 185 names instead of 326: the names only tool packages use moved to `./tools/registration`, and the names nothing imports are removed, among them the backend activity-session adapters, the item loader and the session-storage helpers. The TypeScript examples in the READMEs match the current API.
- Updated dependencies [d58f703]
- Updated dependencies [faf16b9]
- Updated dependencies [aa9e608]
- Updated dependencies [3f3eb08]
- Updated dependencies [7cf309e]
- Updated dependencies [7400511]
- Updated dependencies [14e53c9]
- Updated dependencies [53940c9]
- Updated dependencies [6b26e88]
- Updated dependencies [f5465e5]
- Updated dependencies [8edca42]
- Updated dependencies [c6b509c]
- Updated dependencies [6ee4cb8]
- Updated dependencies [1025fba]
- Updated dependencies [db280dd]
- Updated dependencies [296055c]
- Updated dependencies [6f57b31]
- Updated dependencies [ad05203]
- Updated dependencies [240f300]
- Updated dependencies [4e9913f]
- Updated dependencies [880bb53]
- Updated dependencies [cdc3dd7]
- Updated dependencies [dcc7375]
- Updated dependencies [b1a8561]
- Updated dependencies [b2945cd]
- Updated dependencies [7c162ea]
- Updated dependencies [78491f2]
- Updated dependencies [0e00095]
- Updated dependencies [7aeddb9]
- Updated dependencies [d36dbae]
- Updated dependencies [3725209]
- Updated dependencies [57a8d50]
- Updated dependencies [3ac0028]
- Updated dependencies [3ac0028]
- Updated dependencies [d7c46ac]
- Updated dependencies [bb9c165]
- Updated dependencies [699f1c6]
- Updated dependencies [d2de576]
- Updated dependencies [1ec8e34]
- Updated dependencies [d89f462]
- Updated dependencies [cb93fdd]
- Updated dependencies [cf199c9]
- Updated dependencies [8122e1e]
- Updated dependencies [bcba901]
- Updated dependencies [c5634aa]
- Updated dependencies [f80f159]
- Updated dependencies [36e2770]
- Updated dependencies [9464e2b]
- Updated dependencies [8d94ae3]
- Updated dependencies [d9f56e8]
- Updated dependencies [5b15d5c]
- Updated dependencies [4e9f832]
- Updated dependencies [ccc2765]
- Updated dependencies [fbd4570]
- Updated dependencies [55d97fd]
- Updated dependencies [4d94e9c]
  - @pie-players/pie-assessment-toolkit@0.3.75
  - @pie-players/pie-section-player@0.3.75
  - @pie-players/pie-players-shared@0.3.75

## 0.3.74

### Patch Changes

- 799b592: `ASSESSMENT_PLAYER_PUBLIC_EVENTS` no longer lists `submitRequested`. The player
  never dispatched `assessment-submit-requested`, so a listener on it never ran.
- d895048: `assessment-session-changed` fires once per response in the active section. It
  fired twice, once for the section's `session-changed` and once for the item's
  `item-session-changed`.
- 0eb3943: The README's reason for installing every pie-elements-ng package from one
  release is now the MathJax the elements share on a page. The `npm ls` check it
  replaces inspected library copies the `./browser/*` builds never import.
- 5c5481e: The README's one-release rule now says only elements that typeset on
  `window.MathJax` share the page's MathJax; elements that bundle their own share
  none.
- 140d39b: `resolveInstrumentationProvider()` from `@pie-players/pie-players-shared/pie`
  declares the `InstrumentationProvider | undefined` it always returned, in place
  of `unknown`, so a caller can use the result without a cast or a structural
  `isInstrumentationProvider` check.
- Updated dependencies [7361295]
- Updated dependencies [040299f]
- Updated dependencies [30a037f]
- Updated dependencies [8b24361]
- Updated dependencies [498f937]
- Updated dependencies [2825bf5]
- Updated dependencies [cbfd88f]
- Updated dependencies [8b24361]
- Updated dependencies [2127eaa]
- Updated dependencies [549de08]
- Updated dependencies [377146f]
- Updated dependencies [3e88cac]
- Updated dependencies [17afe85]
- Updated dependencies [5fb7902]
- Updated dependencies [3cb91c5]
- Updated dependencies [3ccab31]
- Updated dependencies [b072a44]
- Updated dependencies [0e8e8df]
- Updated dependencies [223f00a]
- Updated dependencies [9a932d5]
- Updated dependencies [a3e721c]
- Updated dependencies [05845a3]
- Updated dependencies [25fd8d8]
- Updated dependencies [adc3da6]
- Updated dependencies [e40a2a6]
- Updated dependencies [39b2c16]
- Updated dependencies [dba059f]
- Updated dependencies [7d99003]
- Updated dependencies [580cc7b]
- Updated dependencies [0d36cde]
- Updated dependencies [a4f73f6]
- Updated dependencies [aa58883]
- Updated dependencies [6859fb7]
- Updated dependencies [435bb29]
- Updated dependencies [fa3ade0]
- Updated dependencies [a0408d4]
- Updated dependencies [f5d1b01]
- Updated dependencies [63b75e6]
- Updated dependencies [549de08]
- Updated dependencies [d860667]
- Updated dependencies [3841938]
- Updated dependencies [9d51813]
- Updated dependencies [2bbda17]
- Updated dependencies [05b698f]
- Updated dependencies [cadfcf9]
- Updated dependencies [0eb3943]
- Updated dependencies [a2a97eb]
- Updated dependencies [5c5481e]
- Updated dependencies [2be7868]
- Updated dependencies [2084d88]
- Updated dependencies [cd183fa]
- Updated dependencies [a38056b]
- Updated dependencies [140d39b]
- Updated dependencies [da9e2f7]
- Updated dependencies [fbb61b6]
- Updated dependencies [da37ba4]
- Updated dependencies [771def2]
- Updated dependencies [8a8b932]
- Updated dependencies [e3e2a6a]
- Updated dependencies [7bc44f3]
- Updated dependencies [dae9198]
- Updated dependencies [ec632eb]
- Updated dependencies [3e88cac]
- Updated dependencies [7c4b13d]
- Updated dependencies [3ddbe89]
- Updated dependencies [a8c0d7f]
- Updated dependencies [8f4b1da]
- Updated dependencies [8b24361]
- Updated dependencies [ff7c2bc]
- Updated dependencies [5a0bcb1]
- Updated dependencies [0bd34af]
- Updated dependencies [8e13d3d]
- Updated dependencies [799b592]
- Updated dependencies [976c4d3]
- Updated dependencies [45bec78]
- Updated dependencies [6e6f883]
- Updated dependencies [6cc239a]
- Updated dependencies [05845a3]
- Updated dependencies [2cd3d03]
- Updated dependencies [3be570a]
- Updated dependencies [b7c9382]
- Updated dependencies [a0e15b9]
- Updated dependencies [60077c2]
- Updated dependencies [22bcd83]
- Updated dependencies [326f382]
- Updated dependencies [4369286]
- Updated dependencies [3d8bb9a]
- Updated dependencies [e25ebc5]
- Updated dependencies [3a01d9b]
- Updated dependencies [b2476be]
  - @pie-players/pie-assessment-toolkit@0.3.74
  - @pie-players/pie-players-shared@0.3.74
  - @pie-players/pie-section-player@0.3.74

## 0.3.73

### Patch Changes

- Updated dependencies [e2fd6b8]
- Updated dependencies [83d30e3]
  - @pie-players/pie-players-shared@0.3.73
  - @pie-players/pie-section-player@0.3.73
  - @pie-players/pie-assessment-toolkit@0.3.73

## 0.3.72

### Patch Changes

- @pie-players/pie-section-player@0.3.72
  - @pie-players/pie-assessment-toolkit@0.3.72
  - @pie-players/pie-players-shared@0.3.72

## 0.3.71

### Patch Changes

- 69f354e: Preserve assessment answers when returning to a section. Capture the outgoing
  section's complete snapshot before replacing its DOM, including navigation
  through the assessment controller. Wait for the section's canonical engine-ready
  event and apply its saved session before accepting input or replacement-session
  updates. Cancel listeners and readiness waits when navigation or disconnection
  retires the section; late restoration results cannot update its replacement.

  A failed restore or controller-readiness timeout preserves saved answers and
  reports the existing assessment error event and navigation error hook. Provide
  localized, keyboard-accessible Retry and mark the section busy until restoration
  succeeds. Keep the section event-contract import external in the assessment
  bundle so it shares the existing custom-element registration.

  The recorded consumer inventory lists no external assessment-player host;
  downstream checkout verification is still pending. Public real-content fixtures
  cover both section layouts, navigation, reload, delayed readiness/restoration,
  failure, timeout, retry, and disconnection. Standalone section, toolkit, and
  item-player contracts are unchanged. Persistence ordering and submission
  acknowledgement remain a separate repair.
- ee795c8: Make assessment-player mounting follow its documented public property contract.
  Connect-then-assign hosts now initialize without a private bootstrap call. Batch
  assessment/attempt/hook changes, retire superseded or disconnected controllers,
  and publish a ready controller only after initialization and hydration succeed.
  Each successful initialization invokes the ready hook and ready event once.

  Load failures reject at the controller boundary and leave the element unavailable
  with a localized, accessible retry action. Controller waiters resolve to null
  when their active initialization fails or is retired. Assessment controllers now
  provide idempotent `dispose()`; nested toolkit coordinators keep their existing
  ownership rules, so borrowed coordinators are not disposed by the assessment.
  Locale, navigation visibility, and runtime property updates preserve the active
  assessment controller. Package entrypoints and event names/flags are unchanged.

  The recorded consumer pad lists no external assessment-player host. Its downstream
  checkout verification remains pending; the accompanying public host fixture
  validates the built package's documented contract. Section, Quiz Engine,
  knowledge-check, and item-player APIs are unchanged.
- Updated dependencies [181b124]
- Updated dependencies [69f354e]
- Updated dependencies [6c089fd]
- Updated dependencies [ee795c8]
  - @pie-players/pie-assessment-toolkit@0.3.71
  - @pie-players/pie-section-player@0.3.71
  - @pie-players/pie-players-shared@0.3.71

## 0.3.70

### Patch Changes

- Updated dependencies [e8ab025]
- Updated dependencies [9868ee1]
- Updated dependencies [599c657]
- Updated dependencies [e3169f8]
- Updated dependencies [b544a28]
- Updated dependencies [8b4e0e4]
- Updated dependencies [ab1b1a9]
- Updated dependencies [f10fa7d]
- Updated dependencies [3d6acc6]
- Updated dependencies [47ae660]
- Updated dependencies [c9267e5]
- Updated dependencies [da5b9da]
- Updated dependencies [b8f8712]
- Updated dependencies [77b5686]
- Updated dependencies [e3169f8]
  - @pie-players/pie-players-shared@0.3.70
  - @pie-players/pie-assessment-toolkit@0.3.70
  - @pie-players/pie-section-player@0.3.70

## 0.3.69

### Patch Changes

- Updated dependencies [ced07e0]
- Updated dependencies [004d38e]
- Updated dependencies [01eb0f9]
- Updated dependencies [cb99eae]
- Updated dependencies [8bb668b]
- Updated dependencies [787ad8f]
- Updated dependencies [3544e9d]
- Updated dependencies [6e2d488]
- Updated dependencies [cb99eae]
- Updated dependencies [7ca30ab]
- Updated dependencies [3deb7a2]
  - @pie-players/pie-assessment-toolkit@0.3.69
  - @pie-players/pie-section-player@0.3.69
  - @pie-players/pie-players-shared@0.3.69

## 0.3.68

### Patch Changes

- 2d8ce6a: Give `pie-assessment-player-default` an interface locale.

  The adoption pass covered the item player, the section players and the toolkit,
  and left the assessment player out: it rendered its own section-to-section
  navigation from four English literals — "Section {n} of {total}", "No sections",
  "Back" and "Next" — and forwarded no locale to the section element it mounts, so a
  host that set one got translated section chrome inside an untranslated assessment
  frame.

  It now observes a `locale` attribute, resolves its own provider, and forwards the
  tag to the section element. Its own provider rather than a context read, because
  the navigation sits beside the section host rather than inside it, so there is no
  published toolkit context above it. The catalog gains
  `player.assessment.sectionPosition` and `player.assessment.noSections`; the two
  buttons take the `common.back` / `common.next` that already existed.

  Additive and default-English: with no `locale` the provider stays on `en-US` and
  the four strings render exactly what they rendered before, and the section element
  gets no `locale` attribute rather than an empty one, which it would otherwise try
  to resolve.
- 27284f8: Collapse six implementations that existed twice or more, with no public surface
  changes.

  **Media fragment enforcement.** `applyMediaFragment` writes a `#t=start,end` URI
  that browsers honour at neither bound reliably, so each consumer enforced the
  range itself — the signing region and recorded read-aloud audio holding two copies
  of the same seek-forward-once and stop-at-end pair, which is how one of them came
  to enforce only the end. `enforceMediaFragment` now owns the arithmetic and each
  consumer supplies what reaching the end means: the signing region pauses, while
  `playRecordedAudio` treats it as the clip finishing so the chunk sequence advances.
  The end bound is now watched on `timeupdate` as well as by poll, so it is checked
  at least as tightly as before in both consumers.

  **Tag-name helpers.** `print-player/src/tag-names.ts` was a copy of
  `players-shared/src/pie/tag-names.ts`, itself the exported owner, down to
  `toPrintHashedTag` — which exists in the owner _for print_ and has no other caller.
  Both copies carried their own test file. Print now imports from
  `@pie-players/pie-players-shared/pie/tag-names`.

  **Backend config cloning.** The assessment player carried an 85-line field-aware
  `BackendConfig` cloner duplicating the section player's, for a type the item player
  owns; a newly nested field would have been cloned by one copy and shared by
  reference in the other. It only ever needed a plain deep clone, and `cloneDeep`
  already existed at `@pie-players/pie-players-shared/object`. The section player's
  field-aware helpers stay: its merge logic consumes the pieces individually.

  **Overwide content wrappers.** The image and table wrappers shared an identical
  `isInsidePieCustomElement` and near-identical wrap-and-parse bodies. Both now call
  one engine in `security/wrap-overwide.ts`, declaring only what differs — selector,
  wrapper tag and class, markup probe, and the accessible name, which is the real
  divergence between an `alt` and a `<caption>`.

  **Context text extraction.** `extractTextContent` ran three byte-identical
  traversals, one per level, each redeclaring `stripHtml`, the models normalization
  and the model walk. The traversal is now shared and each level declares only which
  fields it reads, so a new place text can hide is added once. Verified
  output-identical against the previous implementation across fifteen context shapes,
  including record-form `models` and every missing-config path.

  **Toolbar rendering.** Seven packaged capabilities inlined the same
  `renderToolbar` body, varying only in overlay surface, window geometry and whether
  the coordinator is re-handed on sync. That is why one rule — the shell title
  tracking the interface locale — landed in three different spellings across three
  files. They now call `renderOverlayToolbar`, which derives the catalog keys from
  `toolId` as all seven already did.

  **Section-player shells.** The three layout shells plus the kernel host shell each
  carried the same clamp bounds, `resolveConfiguredPx`, host-element walk,
  narrow-breakpoint clamp, content-max-width pair and `matchMedia` watch. All of that
  moves to `components/shared/section-player-shell-layout.svelte.ts`. Two things stay
  duplicated because the compiler requires it, and the module says so: the `props`
  map inside `<svelte:options customElement>` must be a statically analyzable object
  literal, and a component's `export function` declarations are what become
  custom-element methods.

  **SSML detection.** Polly sniffed for SSML twice with the same seven tags inline,
  and Google kept a private copy of the standard set. `BaseTTSProvider.detectSSML`
  now owns the standard elements and takes a provider's own vocabulary as an
  argument, which is the part that legitimately differs: `<amazon:effect>` and
  `<aws-*>` mean nothing to Google, and Google's list was missing none of the
  standard tags but Polly's was missing `<say-as>` and `<mark>` — so Polly now
  recognises two standard elements it previously treated as plain text.

  Covered by the existing suites plus the reflow, tabbed-layout and
  vertical-passage-layout Playwright specs, which exercise the shared narrow-layout
  watch at 320px and across stacked-collapse strategy switches.
- 7c9fb28: One canonical section session snapshot

  `SectionControllerSessionState` and the four assessment-session shapes now live in
  `@pie-players/pie-players-shared/types`, beside `AssessmentSection` and the
  delivery slices the snapshot carries. `pie-assessment-toolkit` and
  `pie-assessment-player` re-export them, so every existing import specifier keeps
  working.

  This replaces five byte-identical copies of a three-field `SectionSessionSnapshot`
  — one in `pie-assessment-player` and one in each of four demo apps — that declared
  `currentItemIndex`, `visitedItemIdentifiers` and `itemSessions` and omitted the
  `formative` and `timedMedia` slices. No data was lost at runtime: both
  `upsertSectionSession` implementations pass the snapshot through by reference. The
  cost was that the assessment layer could not read the slices it was already
  persisting without a cast, so a cross-section mastery rollup had no typed state to
  build on.
- 54742db: A second full-codebase review turned up more drift, duplication, and interface
  problems than the first sweep caught, concentrated in the TTS provider stack and
  the debugger-tool family. No public surface changes; behaviour fixes are called
  out explicitly.

  **TTS rate and pitch.** Polly and Google both advertised `supportsRate` /
  `supportsPitch` while never reading `request.rate` / `request.pitch` — a caller
  asking for a different speech rate got normal-speed audio with no error.
  `BaseTTSProvider.applyProsody` / `buildProsodyAttrs` now wrap plain-text requests
  in an SSML `<prosody>` envelope on both providers; already-SSML input is left
  alone. `pitch` follows this repo's existing 0-2 multiplier convention (the TTS
  settings UI's `normalizePitch`), converted to SSML's relative percentage form.

  **SchoolCity speech-mark timing.** `tts-client-server`'s custom-transport parser
  reimplemented SchoolCity's JSONL wire format from scratch, with none of the
  offset/time-unit corrections `SchoolCityServerProvider` applies — reproducing the
  mistiming bug that correction was built to fix. `normalizeSpeechMarks` moves to
  `tts-server-core` so both share one implementation.

  **TTS error-mapping granularity.** Polly collapsed every AWS SDK error to
  `PROVIDER_ERROR`; SchoolCity did the same for every HTTP failure. Both now map
  to `TEXT_TOO_LONG` / `INVALID_REQUEST` / `RATE_LIMIT_EXCEEDED` /
  `AUTHENTICATION_ERROR` where the underlying exception name or HTTP status
  says so, matching the granularity Google already had. A documented consumer maps
  these four `TTSErrorCode` members onto HTTP responses, so Polly's
  `TextLengthExceededException` reaching `TEXT_TOO_LONG` is newly correct handling
  on a path that previously always fell through to a generic error.

  **Rate-to-speedRate bucketing.** `SchoolCityServerProvider` and
  `ServerTTSProvider` each bucketed a numeric rate into `slow`/`medium`/`fast`
  with different thresholds, disagreeing for rate 1.1-1.49.
  `resolveSpeedRateBucket` in `tts-server-core` is now the one implementation,
  on the server's deliberate 0.95-1.5 tolerance band.

  **Shadow-DOM-blind theme lookup.** `tool-color-scheme`'s host lookup called
  `closest('pie-theme')` from inside its own open shadow root, which
  `Element.closest()` can never cross — on any page with more than one
  independently-scoped `<pie-theme>` it silently always picked the wrong one.
  `resolvePieThemeHost` in `pie-theme` walks out through each shadow root's host
  to find the real ancestor. The same change adds `applyPieColorScheme` as the one
  canonical "resolve host, set scheme, persist" sequence, replacing both
  `tool-color-scheme`'s own copy and `apps/section-demos`' independently-drifted
  version.

  **Debugger-panel subscription lifecycle.** `EventPanel` and `SectionSessionPanel`
  each reimplemented the same subscribe/detach/resubscribe scaffolding;
  `SectionSessionPanel`'s read and wrote reactive state directly inside a tracked
  `$effect` body instead of wrapping it in `untrack()`, and its lifecycle handler
  always resubscribed instead of distinguishing the disposed and same-target cases
  `EventPanel` already handled. `createSectionControllerSubscriptionManager` in
  `section-player-tools-shared` is now shared by both. The same change wires
  `persistence-scope` / `persistence-panel-id` through for `PnpPanel` and
  `SectionSessionPanel`, which had neither despite `SharedFloatingPanel` supporting
  layout persistence and two sibling debuggers already exposing it.

  **Pointer-drag tracking.** `tool-line-reader` and `tool-text-to-speech` each
  hand-rolled identical pointer-capture drag-position tracking.
  `createPointerDragController` in `players-shared/ui` covers the shared position
  math; `tool-line-reader`'s separate resize handling stays where it is.

  **Custom-element registration.** `pie-print` bypassed its own package's guarded
  registry and called Lit's `@customElement` decorator directly, which throws an
  uncaught `NotSupportedError` on double-bundling where every other player
  no-ops. It now goes through the same guard. `defineCustomElementSafely`
  (players-shared) and print-player's registry also shared the same
  duplicate-define handling with different collision coverage; consolidated into
  one implementation, which incidentally fixes a latent bug where an
  already-registered tag not tracked locally hit a doomed wrapped-subclass retry
  instead of short-circuiting.

  **Everything else.** `coerceBooleanLike` had three different, disagreeing
  implementations across `section-player` and `assessment-player` for the same
  attribute-coercion job; unified in `players-shared`. `sanitize-item-markup` and
  `sanitize-svg-icon`'s DOMPurify forbid-lists had drifted despite a comment
  claiming parity; now share one list. `AssessmentPlayerDefaultElement` swallowed
  TTS teardown errors in empty catch blocks instead of reporting them through
  `ToolkitCoordinator.reportFrameworkError`. `item-player`'s `"player-error"` event
  now has an exported constant matching the pattern `section-player` and
  `assessment-player` already use (no wire-value change).
- f2c1dfb: Keep keyboard focus and announce the new position when the learner changes section.

  `render()` rebuilds the player's whole subtree on a route change, so the control the
  learner had just activated was destroyed and the browser dropped focus to `<body>`.
  Their next Tab restarted at the top of the document — past the host's chrome and the
  accommodations tool bar — and a screen reader announced nothing at all, because the
  visible "Section 2 of 3" indicator is not a live region and the section landmark had
  no name.

  Focus now returns to the control it was on. A control the change disables cannot hold
  focus — pressing Back into the first section is exactly when that happens — so the
  intent degrades to the other navigation button and then to the section region, which
  carries `tabindex="-1"` and a `role="region"` named for the current position. No
  branch can end with focus on `<body>`.

  Only focus this element already owned is repaired. A host that drives navigation
  programmatically may have the learner's focus in its own chrome or another form, and
  pulling focus in from outside would be worse than the bug being fixed; those cases
  get the announcement without the focus move.

  The announcement comes from a polite `role="status"` region created once and kept out
  of the render swap, since a live region only announces changes that happen while it is
  already in the document. It is empty on load — announcing the starting position would
  be noise.

  `packages/section-player` needs no equivalent: both shipped layouts render every item
  in the section at once, so item selection moves a marker rather than swapping a view,
  and focus was verified to survive it.

  Covered by four tests in `assessment-player-smoke.spec.ts`. The existing keyboard test
  there asserted focus only _before_ pressing Enter, and explicitly refocused first,
  which is why it never caught this.
- Updated dependencies [2d8ce6a]
- Updated dependencies [27284f8]
- Updated dependencies [e94b097]
- Updated dependencies [5de2375]
- Updated dependencies [67a3d7e]
- Updated dependencies [d68c01b]
- Updated dependencies [3f5e968]
- Updated dependencies [27284f8]
- Updated dependencies [67f286c]
- Updated dependencies [55016b5]
- Updated dependencies [fc71c91]
- Updated dependencies [e94b097]
- Updated dependencies [00b8a71]
- Updated dependencies [6e1e053]
- Updated dependencies [e94b097]
- Updated dependencies [7c9fb28]
- Updated dependencies [979e643]
- Updated dependencies [1d9f2d3]
- Updated dependencies [76003e2]
- Updated dependencies [e94b097]
- Updated dependencies [27284f8]
- Updated dependencies [54742db]
- Updated dependencies [f61c7c7]
- Updated dependencies [eba2683]
- Updated dependencies [0dc9c96]
- Updated dependencies [cb11691]
- Updated dependencies [4f0cb3f]
- Updated dependencies [e94b097]
  - @pie-players/pie-players-shared@0.3.68
  - @pie-players/pie-assessment-toolkit@0.3.68
  - @pie-players/pie-section-player@0.3.68

## 0.3.67

### Patch Changes

- Updated dependencies [141fc8a]
- Updated dependencies [b264ab2]
- Updated dependencies [fe9b4f0]
- Updated dependencies [61d6aa0]
  - @pie-players/pie-section-player@0.3.67
  - @pie-players/pie-players-shared@0.3.67
  - @pie-players/pie-assessment-toolkit@0.3.67

## 0.3.66

### Patch Changes

- Updated dependencies [556c422]
- Updated dependencies [2a741c6]
- Updated dependencies [5e6fcde]
- Updated dependencies [2bcd9fa]
- Updated dependencies [2bcd9fa]
- Updated dependencies [2bcd9fa]
- Updated dependencies [1f29de7]
- Updated dependencies [5e6fcde]
- Updated dependencies [5f133be]
- Updated dependencies [9a183cf]
  - @pie-players/pie-assessment-toolkit@0.3.66
  - @pie-players/pie-players-shared@0.3.66
  - @pie-players/pie-section-player@0.3.66

## 0.3.65

### Patch Changes

- Updated dependencies [35f1cc9]
- Updated dependencies [8e0342a]
- Updated dependencies [c5fbf21]
- Updated dependencies [c4c3aca]
- Updated dependencies [2b015a9]
- Updated dependencies [411b2cd]
- Updated dependencies [f0d5802]
- Updated dependencies [f588924]
- Updated dependencies [23da920]
- Updated dependencies [3f6e33a]
- Updated dependencies [13cfc61]
- Updated dependencies [3972f16]
- Updated dependencies [5183654]
- Updated dependencies [c59396b]
  - @pie-players/pie-assessment-toolkit@0.3.65
  - @pie-players/pie-section-player@0.3.65
  - @pie-players/pie-players-shared@0.3.65

## 0.3.64

### Patch Changes

- Updated dependencies [82118ce]
- Updated dependencies [9b2f37d]
- Updated dependencies [acee584]
- Updated dependencies [9b2f37d]
- Updated dependencies [5749bc1]
- Updated dependencies [bb1a90b]
- Updated dependencies [c811bf2]
- Updated dependencies [82edb28]
- Updated dependencies [a5241b9]
- Updated dependencies [0dcec2e]
- Updated dependencies [acee584]
- Updated dependencies [b3acac4]
- Updated dependencies [25511d7]
- Updated dependencies [bbcabc0]
- Updated dependencies [30baec4]
  - @pie-players/pie-assessment-toolkit@0.3.64
  - @pie-players/pie-players-shared@0.3.64
  - @pie-players/pie-section-player@0.3.64

## 0.3.63

### Patch Changes

- @pie-players/pie-section-player@0.3.63
- @pie-players/pie-assessment-toolkit@0.3.63
- @pie-players/pie-players-shared@0.3.63

## 0.3.62

### Patch Changes

- Updated dependencies [c73c995]
- Updated dependencies [507b56f]
- Updated dependencies [14666b3]
- Updated dependencies [001486e]
- Updated dependencies [6a18f3c]
- Updated dependencies [a1edde5]
- Updated dependencies [7864f66]
- Updated dependencies [3b4e461]
- Updated dependencies [7605500]
  - @pie-players/pie-assessment-toolkit@0.3.62
  - @pie-players/pie-players-shared@0.3.62
  - @pie-players/pie-section-player@0.3.62

## 0.3.61

### Patch Changes

- @pie-players/pie-assessment-toolkit@0.3.61
- @pie-players/pie-players-shared@0.3.61
- @pie-players/pie-section-player@0.3.61

## 0.3.60

### Patch Changes

- Updated dependencies [6a18740]
  - @pie-players/pie-section-player@0.3.60
  - @pie-players/pie-assessment-toolkit@0.3.60
  - @pie-players/pie-players-shared@0.3.60

## 0.3.59

### Patch Changes

- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.59
  - @pie-players/pie-section-player@0.3.59
  - @pie-players/pie-players-shared@0.3.59

## 0.3.58

### Patch Changes

- Updated dependencies [8df52bf]
- Updated dependencies [d5cc905]
  - @pie-players/pie-players-shared@0.3.58
  - @pie-players/pie-section-player@0.3.58
  - @pie-players/pie-assessment-toolkit@0.3.58

## 0.3.57

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.57
  - @pie-players/pie-players-shared@0.3.57
  - @pie-players/pie-section-player@0.3.57

## 0.3.56

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.56
  - @pie-players/pie-players-shared@0.3.56
  - @pie-players/pie-section-player@0.3.56

## 0.3.55

### Patch Changes

- Updated dependencies [7f45877]
  - @pie-players/pie-players-shared@0.3.55
  - @pie-players/pie-assessment-toolkit@0.3.55
  - @pie-players/pie-section-player@0.3.55

## 0.3.54

### Patch Changes

- 1748ed5: Add namespaced backend delivery and authoring support, including server-backed model refresh, authoring load/save/release and media hooks, and indirect section/assessment runtime configuration for item backends.
- Updated dependencies [f44aa3b]
- Updated dependencies [1748ed5]
- Updated dependencies [bead424]
  - @pie-players/pie-section-player@0.3.54
  - @pie-players/pie-assessment-toolkit@0.3.54
  - @pie-players/pie-players-shared@0.3.54

## 0.3.53

### Patch Changes

- ee6c081: Add the initial PIE theme token registry contract, source-usage gate, theme parity checks, compatibility fallback chains, and broad theming accessibility planning artifacts for safer host theme overrides.
- Updated dependencies [ee6c081]
  - @pie-players/pie-section-player@0.3.53
  - @pie-players/pie-assessment-toolkit@0.3.53
  - @pie-players/pie-players-shared@0.3.53

## 0.3.52

### Patch Changes

- Updated dependencies [905080d]
- Updated dependencies [017f5a9]
- Updated dependencies [c2ac471]
  - @pie-players/pie-assessment-toolkit@0.3.52
  - @pie-players/pie-section-player@0.3.52
  - @pie-players/pie-players-shared@0.3.52

## 0.3.51

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.51
  - @pie-players/pie-players-shared@0.3.51
  - @pie-players/pie-section-player@0.3.51

## 0.3.50

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.50
  - @pie-players/pie-players-shared@0.3.50
  - @pie-players/pie-section-player@0.3.50

## 0.3.49

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.49
  - @pie-players/pie-players-shared@0.3.49
  - @pie-players/pie-section-player@0.3.49

## 0.3.48

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [3a95675]
- Updated dependencies [0c20d0f]
- Updated dependencies
  - @pie-players/pie-section-player@0.3.48
  - @pie-players/pie-players-shared@0.3.48
  - @pie-players/pie-assessment-toolkit@0.3.48

## 0.3.47

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.47
  - @pie-players/pie-players-shared@0.3.47
  - @pie-players/pie-section-player@0.3.47

## 0.3.46

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.46
  - @pie-players/pie-players-shared@0.3.46
  - @pie-players/pie-section-player@0.3.46

## 0.3.45

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
- Updated dependencies [fd140a3]
  - @pie-players/pie-assessment-toolkit@0.3.45
  - @pie-players/pie-players-shared@0.3.45
  - @pie-players/pie-section-player@0.3.45

## 0.3.44

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.44
  - @pie-players/pie-section-player@0.3.44
  - @pie-players/pie-players-shared@0.3.44

## 0.3.42

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [6496dda]
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.42
  - @pie-players/pie-section-player@0.3.42
  - @pie-players/pie-players-shared@0.3.42

## 0.3.41

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
- Updated dependencies
  - @pie-players/pie-section-player@0.3.41
  - @pie-players/pie-assessment-toolkit@0.3.41
  - @pie-players/pie-players-shared@0.3.41

## 0.3.40

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [3a167a8]
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.40
  - @pie-players/pie-assessment-toolkit@0.3.40
  - @pie-players/pie-section-player@0.3.40

## 0.3.39

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [0072fad]
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.39
  - @pie-players/pie-players-shared@0.3.39
  - @pie-players/pie-section-player@0.3.39

## 0.3.38

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [f856362]
- Updated dependencies [ef29724]
- Updated dependencies [c8d46d7]
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.38
  - @pie-players/pie-assessment-toolkit@0.3.38
  - @pie-players/pie-section-player@0.3.38

## 0.3.37

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [2818f93]
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.37
  - @pie-players/pie-players-shared@0.3.37
  - @pie-players/pie-section-player@0.3.37

## 0.3.36

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [9ef211c]
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.36
  - @pie-players/pie-section-player@0.3.36
  - @pie-players/pie-players-shared@0.3.36

## 0.3.35

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [286418e]
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.35
  - @pie-players/pie-section-player@0.3.35
  - @pie-players/pie-players-shared@0.3.35

## 0.3.34

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [af850c0]
- Updated dependencies
  - @pie-players/pie-section-player@0.3.34
  - @pie-players/pie-assessment-toolkit@0.3.34
  - @pie-players/pie-players-shared@0.3.34

## 0.3.33

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [70612af]
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.33
  - @pie-players/pie-players-shared@0.3.33
  - @pie-players/pie-section-player@0.3.33

## 0.3.32

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [0355143]
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.32
  - @pie-players/pie-section-player@0.3.32
  - @pie-players/pie-players-shared@0.3.32

## 0.3.31

### Patch Changes

- 26dbea3: PIE-501: harden element loading during section-player section swaps.

  Pre-1.0 lockstep release: every package in the `fixed` block bumps
  together at release time per the project versioning policy. Per pre-1.0
  semver convention every release is a patch bump, even when behavior
  changes are breaking — the breaking changes inventory below is for
  host migration, not for the version bump level. PIE-501
  investigation traced sporadic post-section-swap render failures
  (`Preloaded strategy requires pre-registered elements; missing tags:
…`) to two coupled root causes — a non-truthful element-load promise
  contract, and the section-player rewriting embedded items' loading
  strategy and tracking readiness through cached state. Fixing those
  unblocked a broader architecture-review compat-removal sweep that had
  been gated on the same surfaces.

  This release ships both phases of the PIE-501 plan plus the
  compat-removal work that fell out of the same review. None of the
  removed surfaces are part of the `pie-item` client contract (the only
  allowed compatibility surface per
  `.cursor/rules/legacy-compatibility-boundaries.mdc`).

  ## What's new
  - **Deep `ElementLoader` primitive** (PIE-501 Phase A). A single loader
    primitive whose promise resolves only when every requested custom-
    element tag is actually registered, and rejects with a per-tag
    reason otherwise. Both IIFE and ESM are now adapters over this
    primitive. Replaces the previous parallel `IifeLoader` / `EsmLoader`
    classes in `@pie-players/pie-players-shared`. The deep primitive is
    the shipped contract; the strategy name (`iife` / `esm` / `preloaded`)
    selects an adapter rather than a parallel implementation.

  - **Strategy substitution removed** (PIE-501 Phase B). Embedded
    item-players inherit the host's chosen strategy verbatim. The
    section-player still pre-warms the aggregate element set for
    performance but no longer owns correctness through cached state;
    widget readiness is now a function of inputs. The
    `allowPreloadedFallbackLoad` escape hatch is gone.

  - **M5 — strict two-tier mirror rule.** Tier-1 layout-CE props mirror
    to `runtime.*` keys with documented precedence; the resolver enforces
    the mirror per-key.

  - **M6 — canonical stage vocabulary.** `pie-stage-change` (`composed`,
    `engine-ready`, `interactive`, `disposed`) and `pie-loading-complete`
    are the canonical readiness surface, with a toolkit-side stage
    tracker and `onStageChange` / `onLoadingComplete` props on the layout
    CEs.

  - **M7 — `SectionRuntimeEngine`.** A single FSM-driven runtime engine
    consolidates section-controller lifecycle, readiness derivation, and
    stage emissions previously scattered across multiple coordinators.

  - **M8 — tool policy engine.** Allow/block + PNP/profile enforcement become a
    first-class policy surface on `ToolkitCoordinator`
    (`onPolicyChange`, `decideToolPolicy`, `updateToolPlacement`,
    `setPnpEnforcement`, `registerPolicySource`), with narrow profile
    auto-detection mirrored through `runtime.tools.pnpEnforcement`.

  - **`FrameworkErrorBus` contract.** A single canonical
    `framework-error` source, single subscription via
    `onFrameworkError(model: FrameworkErrorModel)`, and the layout-CE
    host emits exactly one `framework-error` per error (the previous
    toolkit-bubble + engine-bridge dual-emit is collapsed — see Removed).

  - **Tabbed section-player layout.** New `<pie-section-player-tabbed>`
    CE alongside the existing splitpane and vertical layouts.

  ## Removed (breaking)
  - **Deprecated `AssessmentToolkitEvents` event-map and member event
    interfaces** (`AssessmentStartedEvent`, `AssessmentCompletedEvent`,
    `AssessmentPausedEvent`, `AssessmentResumedEvent`,
    `CanNavigateChangedEvent`, `InteractionEvent`, `InteractionType`,
    `ItemChangedEvent`, `ItemMetadata`, `LoadCompleteEvent`,
    `LocaleChangedEvent`, `LocaleLoadingCompleteEvent`,
    `LocaleLoadingErrorEvent`, `LocaleLoadingStartEvent`,
    `NavigationRequestEvent`, `PlayerErrorEvent`, `SessionChangedEvent`,
    `StateRestoredEvent`, `StateSavedEvent`, `SyncFailedEvent`,
    `ToolActivatedEvent`, `ToolDeactivatedEvent`,
    `ToolStateChangedEvent`). They were aspirational and never emitted
    from any production path. The canonical replacement surfaces
    (DOM `CustomEvent`s on `<pie-assessment-toolkit>`,
    `ToolkitCoordinator.subscribe*` helpers, and the M3
    framework-error contract) are unchanged.

  - **Deprecated Svelte-store-shaped `toolCoordinatorStore`** and the
    prior `ToolCoordinator` _interface_ (the z-index / visibility shape
    in `packages/assessment-toolkit/src/tools/types.ts`, with
    `registerTool` / `showTool` / `hideTool` / `toggleTool` /
    `bringToFront` / `updateToolElement` / `hideAllTools` /
    `getToolState` / `isToolVisible`). The canonical replacement is the
    class-based `ToolCoordinator` (typed by `ToolCoordinatorApi` in
    `packages/assessment-toolkit/src/services/interfaces.ts`)
    re-exported from `@pie-players/pie-assessment-toolkit` and
    instantiated by `ToolkitCoordinator` as `coordinator.toolCoordinator`.
    All instance methods carry over verbatim, plus a `subscribe()` for
    reactive consumption that replaces the deleted Svelte-store derived
    views. Independently, `ToolkitCoordinator`'s tool-policy surface
    (`onPolicyChange`, `decideToolPolicy`, `updateToolPlacement`,
    `setPnpEnforcement`, `registerPolicySource`) is the canonical entry
    point for the _tool policy_ concern (allow/block + PNP/profile enforcement)
    — that is a different concern than the floating-tool z-index API
    the deleted interface served.

  - **Top-level `createSectionController` prop on every section-player
    layout custom element** (`<pie-section-player-splitpane>`,
    `<pie-section-player-vertical>`, `<pie-section-player-tabbed>`,
    `<pie-section-player-kernel-host>`, `<pie-section-player-base>`)
    and the corresponding kernel pass-through. The factory is now
    exposed only via `runtime.createSectionController`, the canonical
    M5 entry point.

    Note: `<pie-assessment-toolkit>`'s `createSectionController` prop
    is **unchanged** — the toolkit accepts it directly as part of its
    composition surface.

  - **Top-level `isolation` prop on every section-player layout custom
    element** (`<pie-section-player-splitpane>`,
    `<pie-section-player-vertical>`, `<pie-section-player-tabbed>`,
    `<pie-section-player-kernel-host>`, `<pie-section-player-base>`)
    and the corresponding kernel pass-through. The isolation strategy
    is now read only from `runtime.isolation`; when omitted, the
    resolver falls back to the package default (`DEFAULT_ISOLATION`).

    Note: the toolkit's `<pie-assessment-toolkit>` keeps `isolation` as a
    JS-only object property (see the toolkit-side carve-out below), but
    the kebab-attribute (`isolation="…"` HTML form) was also removed in
    this sweep. Layout-CE hosts must use `runtime.isolation`; standalone
    toolkit hosts must assign `el.isolation = …` programmatically.

  - **Top-level `item-toolbar-tools` / `passage-toolbar-tools`
    attribute aliases (and their `itemToolbarTools` / `passageToolbarTools`
    prop forms) on every section-player layout custom element**
    (`<pie-section-player-splitpane>`, `<pie-section-player-vertical>`,
    `<pie-section-player-tabbed>`, `<pie-section-player-kernel-host>`),
    along with the matching one-time deprecation warnings and the
    `parseToolList(itemToolbarTools)` / `parseToolList(passageToolbarTools)`
    absorption inside `resolveToolsConfig`. Per-region tool placement is
    now configured directly on the canonical `tools` object as
    `tools.placement.item` / `tools.placement.passage` (or via
    `runtime.tools.placement.{item,passage}`).

    The kernel re-exposes the canonical placement arrays as
    comma-separated strings via slot props (`itemToolbarTools`,
    `passageToolbarTools`) so internal card / pane custom elements
    (`<pie-section-player-item-card>`, `<pie-section-player-passage-card>`,
    `<pie-section-player-items-pane>`,
    `<pie-section-player-passages-pane>`) keep their existing
    string-attribute contract unchanged.

  - **Deprecated readiness DOM-event aliases on every section-player
    layout custom element** — `readiness-change`, `interaction-ready`,
    and `ready` — along with the engine's `legacy-event-bridge` that
    emitted them, the corresponding `SectionEngineOutput` kinds
    (`readiness-change`, `interaction-ready`, `ready`), the engine
    state fields that gated them (`interactionReadyEmitted`,
    `readyEmitted`, `lastReadinessDetail`), the
    `pie-section-readiness-change` / `pie-section-interaction-ready` /
    `pie-section-ready` instrumentation mappings, and the
    `readinessChange` / `interactionReady` / `ready` entries on
    `SECTION_PLAYER_PUBLIC_EVENTS`. Hosts now consume the canonical
    M6 vocabulary directly:
    - `readiness-change` → `pie-stage-change` (the readiness payload
      is also reachable via the layout CE's `selectReadiness()` /
      `getSnapshot().readiness`).
    - `interaction-ready` → `pie-stage-change` filtered on
      `detail.stage === "interactive"`.
    - `ready` → `pie-loading-complete`.

  - **Deprecated `section-controller-ready` Svelte/DOM event** — the
    kernel-side `dispatch("section-controller-ready", ...)` call,
    the matching `on:section-controller-ready={…}` forwarders on every
    layout CE wrapper (`<pie-section-player-splitpane>`,
    `<pie-section-player-vertical>`, `<pie-section-player-tabbed>`,
    `<pie-section-player-kernel-host>`), the
    `sectionControllerReady` entry on `SECTION_PLAYER_PUBLIC_EVENTS`,
    the `SectionPlayerControllerReadyDetail` type export, and the
    `pie-section-controller-ready` instrumentation mapping in
    `SECTION_INSTRUMENTATION_EVENT_MAP`. The kernel still feeds the
    engine FSM's `section-controller-resolved` input on first
    resolution per cohort (canonical stage progression
    `booting-section → engine-ready`); only the kernel-level Svelte
    event and its DOM-forwarded layout-host emit are gone. The
    toolkit-internal `pie-toolkit-section-controller-ready`
    telemetry name is unchanged. Migration:
    - Pull a controller handle directly:
      `await el.waitForSectionController(timeoutMs)` or
      `el.getSectionController()` on the layout CE.
    - Or filter `pie-stage-change` for
      `detail.stage === "engine-ready"` and then call
      `el.getSectionController()`.

  - **`autoFocusFirstItem` boolean alias on
    `SectionPlayerFocusPolicy`** and the runtime translation logic that
    mapped it onto the canonical `autoFocus` enum (along with its
    one-time deprecation warning). Hosts now set `autoFocus` directly:

    ```ts
    // before
    el.policies = { focus: { autoFocusFirstItem: true } };
    // after
    el.policies = { focus: { autoFocus: "start-of-content" } };
    // (or `"none"` to disable)
    ```

    The two Playwright tests that pinned the deprecated alias contract
    (`section-player-navigation-contract.spec.ts`) are removed.

  - **Orphaned `runtime-event-guards.ts` re-export shim** in
    `@pie-players/pie-assessment-toolkit` (`@deprecated since M7`,
    `createRuntimeId` is the only re-export). Import from
    `@pie-players/pie-assessment-toolkit/runtime/internal` instead.

  - **`one-time warning utility` deprecation-warning utility** and its
    public re-export from `@pie-players/pie-assessment-toolkit`
    (`packages/assessment-toolkit/src/services/deprecation-warnings.ts`,
    along with the test-only `test reset helper` and the
    `one-time warning utility` test block in
    `tests/framework-error-bus.test.ts`). Every internal callsite
    was removed earlier in this sweep; no in-tree code depends on the
    utility. External consumers that imported it from the package
    root should inline a per-callsite `console.warn` (the utility
    was a thin once-per-label, dev-only `console.warn` wrapper).

  - **Toolkit `isolation` kebab-attribute surface on
    `<pie-assessment-toolkit>`.** The `isolation` prop is now a
    JS-only object property (`type: "Object", reflect: false`); the
    previously observed `isolation="…"` HTML attribute is no longer
    parsed. Hosts that set isolation declaratively must move to a
    property assignment (or set it via `runtime.isolation` on the
    enclosing layout CE):

    ```html
    <!-- before -->
    <pie-assessment-toolkit isolation="shadow"></pie-assessment-toolkit>
    ```

    ```ts
    // after
    el.isolation = "shadow";
    ```

  - **Removed `ToolkitCoordinatorHooks` error hooks**
    (`onError`, `onTTSError`, `onProviderError`) and their
    subscription/dispatch logic on `ToolkitCoordinator`, plus the
    internal helpers (`toCauseError`, `contextFromFrameworkErrorModel`,
    `providerIdFromSource`) that synthesized the prior
    `(error, context)` payload from the canonical
    `FrameworkErrorModel`. The single canonical hook is
    `onFrameworkError(model: FrameworkErrorModel)`, which already
    delivers every `framework-error` exactly once per error
    (filterable on `model.kind`). Migration:

    ```ts
    // before
    coordinator.setHooks({
      onError: (error, context) => log({ error, context }),
      onTTSError: (error) => bumpTtsErrorCount(),
      onProviderError: (error, context) => log(context.providerId, error),
    });

    // after
    coordinator.setHooks({
      onFrameworkError: (model) => {
        // model.kind: "tool-config" | "runtime-init" | "runtime-dispose"
        //           | "coordinator-init" | "provider-init" | "provider-register"
        //           | "tts-init" | "tool-state-load" | "tool-state-save"
        //           | "section-controller-init" | "section-controller-dispose"
        //           | "unknown"
        // model.severity, model.source, model.message, model.details,
        // model.recoverable, model.cause, …
        log(model);
        if (model.kind === "tts-init") bumpTtsErrorCount();
      },
    });
    ```

  - **`framework-error` dual-emit on the layout CE host.** Previously,
    while a `<pie-assessment-toolkit>` was nested inside a layout CE,
    the layout host received **two** `framework-error` DOM events per
    error (one engine-bridge emit on the layout host plus the bubbled
    toolkit emit). The dual-emit is collapsed to a single canonical
    emit: the kernel's `handleFrameworkError` listener at
    `<pie-section-player-base>` now calls `event.stopPropagation()`
    after re-feeding the engine, so the bubbled toolkit emit no
    longer reaches the layout CE host. Outside listeners on the layout
    host now see exactly one `framework-error` per error — the
    engine-bridge emit (target = layout host, non-bubbling,
    non-composed). Direct listeners attached to
    `<pie-assessment-toolkit>` itself are unaffected (the toolkit
    dispatch reaches them before the kernel listener runs). The
    `onFrameworkError` callback prop and the package-internal
    `FrameworkErrorBus` are unchanged — both were already single-fire.
    The single-emit contract is now pinned by
    `packages/section-player/tests/section-player-framework-error-dual-emit.test.ts`
    (the file name is preserved for git blame; the test now asserts
    the single canonical emit).

  - **`allowPreloadedFallbackLoad` escape hatch.** Removed alongside the
    PIE-501 Phase B strategy-substitution work. Hosts that relied on it
    to mask preload-misses should ensure their preload set is correct
    (the `ElementLoader` primitive now rejects deterministically with a
    per-tag reason if a requested tag never registers).

  - **Per-strategy loader classes** (`IifeLoader`, `EsmLoader` and their
    test fixtures) in `@pie-players/pie-players-shared`. Replaced by the
    deep `ElementLoader` primitive plus IIFE / ESM adapters. Hosts that
    imported the loader classes directly should switch to
    `ElementLoader`; hosts that only used the public
    `<pie-item-player>` / `<pie-section-player-*>` attribute surface
    need no change.

  ## Migration

  ```ts
  // before
  const el = document.createElement("pie-section-player-splitpane");
  el.createSectionController = () => new SectionController();
  el.isolation = "shadow";
  el.setAttribute("item-toolbar-tools", "calculator,answer-eliminator");
  el.setAttribute("passage-toolbar-tools", "line-reader");

  // after
  el.runtime = {
    createSectionController: () => new SectionController(),
    isolation: "shadow",
    tools: {
      placement: {
        item: ["calculator", "answer-eliminator"],
        passage: ["line-reader"],
      },
    },
  };
  ```

  Section-controller resolution (replaces `section-controller-ready`):

  ```ts
  // before
  el.addEventListener("section-controller-ready", (event) => {
    const { controller } = (event as CustomEvent).detail;
    // …
  });

  // after — pull-style (preferred for one-shot consumers)
  const controller = await(
    el as HTMLElement & {
      waitForSectionController?: (timeoutMs?: number) => Promise<unknown>;
    }
  ).waitForSectionController?.(5000);

  // after — event-driven
  el.addEventListener("pie-stage-change", (event) => {
    const { stage } = (event as CustomEvent).detail;
    if (stage !== "engine-ready") return;
    const controller = (
      el as HTMLElement & { getSectionController?: () => unknown }
    ).getSectionController?.();
    // …
  });
  ```

  `AssessmentToolkitEvents` consumers should subscribe to the canonical
  DOM events / coordinator helpers instead. The Svelte-store coordinator
  had no in-tree consumers; hosts that imported it should switch to the
  class-based `ToolCoordinator` reachable via
  `coordinator.toolCoordinator` on `ToolkitCoordinator` (same method
  shape — `registerTool`, `showTool`, `hideTool`, `toggleTool`,
  `bringToFront`, `updateToolElement`, `hideAllTools`, `getToolState`,
  `isToolVisible` — plus `subscribe(listener)` for reactive consumers
  that previously relied on the Svelte-store derived views).

  ```ts
  // before
  el.addEventListener("readiness-change", (event) => {
    // event.detail: EngineReadinessDetail
  });
  el.addEventListener("interaction-ready", () => {
    // gate "start test" UI
  });
  el.addEventListener("ready", () => {
    // all items loaded
  });

  // after
  import type { StageChangeDetail } from "@pie-players/pie-players-shared/pie";
  import type { EngineReadinessDetail } from "@pie-players/pie-assessment-toolkit/runtime/internal";

  el.addEventListener("pie-stage-change", (event) => {
    const { stage } = (event as CustomEvent<StageChangeDetail>).detail;
    // stage: "composed" | "engine-ready" | "interactive" | "disposed"
    if (stage === "interactive") {
      // gate "start test" UI
    }
  });
  el.addEventListener("pie-loading-complete", () => {
    // all items loaded (single-shot, cohort-scoped)
  });
  // Readiness payload (formerly the `readiness-change` detail) is also
  // reachable on demand:
  const readiness: EngineReadinessDetail | undefined = el.selectReadiness?.();
  ```

  Hosts that previously de-duplicated `framework-error` listeners on the
  layout CE host (because the same logical error arrived twice — once
  bubbled from the toolkit, once from the engine bridge) can drop that
  de-dup logic: the layout host now fires `framework-error` exactly once
  per error. The canonical `onFrameworkError` callback prop and the
  package-internal `FrameworkErrorBus` were already single-fire and need
  no migration.

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [26dbea3]
- Updated dependencies
  - @pie-players/pie-section-player@0.3.31
  - @pie-players/pie-assessment-toolkit@0.3.31
  - @pie-players/pie-players-shared@0.3.31

## 0.3.30

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [96b66d1]
- Updated dependencies [0981bc3]
- Updated dependencies [698aa82]
- Updated dependencies
  - @pie-players/pie-section-player@0.3.30
  - @pie-players/pie-players-shared@0.3.30
  - @pie-players/pie-assessment-toolkit@0.3.30

## 0.3.29

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.29
  - @pie-players/pie-players-shared@0.3.29
  - @pie-players/pie-section-player@0.3.29

## 0.3.28

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.28
  - @pie-players/pie-players-shared@0.3.28
  - @pie-players/pie-section-player@0.3.28

## 0.3.27

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.27
  - @pie-players/pie-players-shared@0.3.27
  - @pie-players/pie-section-player@0.3.27

## 0.3.26

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.26
  - @pie-players/pie-players-shared@0.3.26
  - @pie-players/pie-section-player@0.3.26

## 0.3.25

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.25
  - @pie-players/pie-players-shared@0.3.25
  - @pie-players/pie-section-player@0.3.25

## 0.3.25

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.25
  - @pie-players/pie-players-shared@0.3.25
  - @pie-players/pie-section-player@0.3.25

## 0.3.24

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.24
  - @pie-players/pie-players-shared@0.3.24
  - @pie-players/pie-section-player@0.3.24

## 0.3.23

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.23
  - @pie-players/pie-players-shared@0.3.23
  - @pie-players/pie-section-player@0.3.23

## 0.3.22

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.22
  - @pie-players/pie-players-shared@0.3.22
  - @pie-players/pie-section-player@0.3.22

## 0.3.21

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.21
  - @pie-players/pie-players-shared@0.3.21
  - @pie-players/pie-section-player@0.3.21

## 0.3.20

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.20
  - @pie-players/pie-players-shared@0.3.20
  - @pie-players/pie-section-player@0.3.20

## 0.3.19

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.19
  - @pie-players/pie-players-shared@0.3.19
  - @pie-players/pie-section-player@0.3.19

## 0.3.18

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.18
  - @pie-players/pie-players-shared@0.3.18
  - @pie-players/pie-section-player@0.3.18

## 0.3.17

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.17
  - @pie-players/pie-players-shared@0.3.17
  - @pie-players/pie-section-player@0.3.17

## 0.3.16

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.16
  - @pie-players/pie-players-shared@0.3.16
  - @pie-players/pie-section-player@0.3.16

## 0.3.15

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.15
  - @pie-players/pie-players-shared@0.3.15
  - @pie-players/pie-section-player@0.3.15

## 0.1.1

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.14
  - @pie-players/pie-players-shared@0.3.14
  - @pie-players/pie-section-player@0.3.14
