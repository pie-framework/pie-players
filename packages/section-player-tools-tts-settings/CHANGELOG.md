# @pie-players/pie-section-player-tools-tts-settings

## 1.0.0-beta.15

### Patch Changes

- 04f0a49: Register `--pie-shadow`, the canonical colour of elevation shadows, set to `#000000` in both base themes and every color scheme, so a host sets the colour of every shadow once. The shadows that were a fixed black now mix from it at their own strength: the item session debugger, the annotation toolbar and its swatch hover, the calculator's inline trigger, the color scheme dropdown, the inline TTS menu's default, the section player's debug panels and the TTS settings dialog. Under the built-in themes they render as before (PIE-1572).
- 73b1a96: The IIFE loader, math rendering, the SchoolCity TTS provider and the TTS settings panel trim trailing slashes with a loop instead of a regular expression that backtracked quadratically on long runs of `/`.

## 1.0.0-beta.14

### Patch Changes

- 4af3527: Read-aloud says "blank" between two pauses at an answer blank the content draws, instead of reading its marks or its screen-reader label (PIE-1778): a run of underscores or dashes, brackets around space in an equation or full-width ones, a box in an equation written as text, or a line under space, shown or hidden from assistive technology and across markup within a line. A gap alone on its line, such as a separator rule, and a typed em dash (`---`) between words pause without the word. The word is the content language's, from the interface catalogs' new `tools.textToSpeech.spoken.answerBlank` key, with English and Spanish built in; any other language without the key pauses alone. `answerBlanks: "pause"` in the `textToSpeech` tool config pauses alone everywhere, and the TTS settings panel gains an Answer blanks field for it. An empty response slot marked `data-tts-blank` reads as a blank. In math, a box, an empty line, a rule, brackets around space, underscores, or an element MathML `intent` names a blank reads with the word in its place ("3 plus blank equals 5") instead of being named ("white medium square"). Read-aloud also reads an equation shown beside or inside an `aria-label` that speaks it for screen readers, and math holding a no-break space such as TeX's `\ `, both of which it skipped; the space is not spoken. Content that shows only answer blanks no longer offers read-aloud. Screen readers still say the label.

## 1.0.0-beta.13

### Patch Changes

- 7a1a629: The read-along highlights keep the text being read at 4.5:1 under every base theme and color scheme (WCAG 2.2 SC 1.4.3), where the word fell short under eleven of the twelve, down to 1.8:1 under Purple on light green (PIE-1695). Their accent is the new registered `--pie-tts-highlight-accent` in place of `--pie-missing`, the colour that marks a missing answer: both base themes and eight schemes set amber, and Black on rose and Black on violet a darker amber. The highlight coordinator measures what it paints, the sentence band over the page and the word over the band, and picks their opacities so the text keeps 4.5:1 against both and the band holds 1.25:1 against the page; a host theme that sets the accent gets the same search, and a colour set through `updateTTSHighlightStyle` keeps the same floors. The five `--pie-tts-*` tokens and their `!important` override are unchanged, so Host A keeps its own colours, and every other host that reads aloud sees amber where it saw red. The TTS settings panel previews the word in the colour the coordinator paints.

## 1.0.0-beta.12

### Patch Changes

- e653c33: The assessment Back and Next buttons, the graph tool's grid slider, the ruler and protractor graphics and the tool window's resize grip now follow the color scheme, where they kept the browser's defaults, black marks on a white plate or a black alpha that vanished on dark schemes (PIE-1578); under the default theme the navigation buttons' border turns from `#d1d1d1` to `#8f8f8f` and their text to `#374151`, the slider from the browser's blue to `#3f51b5`, and the grip from 35% black to `#646464`. `--pie-scrim` is a new public token for a modal backdrop, which every scheme sets to the TTS settings backdrop's existing `rgba(0, 0, 0, 0.3)`.

## 1.0.0-beta.11

No changes in this release.

## 1.0.0-beta.10

### Patch Changes

- cdedeb8: Every package now ships a `LICENSE` file, the published bundles keep the `@license` notices of the libraries they inline (DOMPurify, lit, MathJax, speech-rule-engine, MathLive, Compute Engine, JSXGraph), and every package that inlines third-party code ships a `THIRD-PARTY-LICENSES.txt` beside its bundles with each inlined package's version and full licence text; builds used to strip the notices. `@pie-players/pie-calculator-cortex`'s licence file is now the MIT text plus the third-party notices.
- cdedeb8: Every `exports` entry of every published package now lists a `default` condition straight after `import`, with the same target. `require.resolve` and any resolver that matches neither `import` nor `types` used to fail with `ERR_PACKAGE_PATH_NOT_EXPORTED` and now land on the ESM file. The packages stay ESM-only; none ships CommonJS, and `docs/install/packages.md` says so.
- ed88428: Published bundles are fully minified, whitespace included, about a fifth smaller across the suite; licence and `/*!` comments stay, and `/* @__PURE__ */` annotations go. The Cortex calculator ships one copy of Compute Engine, shared by the main bundle and its evaluation worker, which cuts the package from about 14 MB to 8.4 MB, and the worker keeps its blob wrapper for cross-origin pages. Packages publish only the declaration files a type entry reaches. `check:bundle-safety` fails any Vite bundle that is not minified, and `check:declaration-reachability` fails a package that ships an unreachable declaration.
- c100692: The `@pie-players/pie-players-shared` root now lists its exports by name. The object helpers, attribute coercion and content styles are exported only from their subpaths (`/object`, `/ui/attribute-coercion`, `/ui/content-styles`), and the root no longer carries internal UI helpers that no published package or host imports from it: `createPointerRotateController`, `normalizeDegrees`, the safe-storage helpers, `isTabbable`, `scopeSelector`, the overlay geometry functions and placement step constants, and the pointer and overlay helper types. The test-only `resetContentStylesWarningForTesting` is gone from every entry.

  Every package exports `./package.json`, so a tool can read the installed version through the `exports` map.

  Only the four CDN entry points keep `unpkg` and `jsdelivr`. The section player's and the item list's now name their `dist/browser/` build, which is the file a CDN page loads; every other package drops both fields.

## 1.0.0-beta.9

No changes in this release.

## 1.0.0-beta.8

### Patch Changes

- 4c6773a: The content surface ids `CONTENT_LEAD_SURFACE` and `CONTENT_MEDIA_SURFACE` have
  one home: `@pie-players/pie-assessment-toolkit/tools/registration`. The
  composition layer, the section player's card media region and print re-export or
  import them from there instead of defining the same string again.

  This repairs print-player's published types, which imported
  `@pie-players/pie-default-tool-loaders` — a package print-player does not
  declare, so a host type-checking print-player alone failed with TS2307 under
  `skipLibCheck: false` and silently typed the constant `any` under
  `skipLibCheck: true`. Its surface is unchanged: the constant is still exported
  from the package root.

  The instrumentation debugger and TTS settings panels promote
  `@pie-players/pie-players-shared` and `@pie-players/pie-assessment-toolkit`
  respectively from devDependencies to dependencies: their published declarations
  reference them, so a host type-checking a panel needs them installed.

  `check-svelte-type-imports` now enforces the whole rule its header claimed: a
  published declaration reachable from a type entry may import only svelte-free
  and declared-dependency specifiers. It found and this change repairs the two
  panels and print-player; calculator-cortex's unreachable `dist/src`
  declarations still name bundled-away vendor packages and remain outside the
  reachable rule until their declarations are typed without them.
- ce5cb52: The PNP debugger's buttons are styled by the panel itself: their rules never reached the build, so the toggles showed state only through a host's own `active` and `danger` classes. The toggles now report state with `aria-pressed` and use `pie-section-player-tools-pnp-debugger__toggle--on` and `__toggle--prohibited`, so host rules for those common names no longer reach them (R-02). The TTS settings panel types `toolkitCoordinator` structurally, so its declarations no longer need the toolkit installed (R-15).
- 969b27a: The TTS settings panel styles itself. It renders into the host page's light DOM,
  and it emitted DaisyUI utility classes (`btn`, `select`, `input`, `toggle`,
  `alert`, `fieldset`, `join`, plus Tailwind spacing and typography utilities) it
  never defined — so it depended on the host having loaded DaisyUI to be usable,
  and a host that had loaded it had its CSS reaching into the panel's controls.
  Every styled node now carries a `pie-tts-*` class hook the panel defines
  itself, styled from the same `--pie-button-*` / `--pie-text` tokens the PnP
  panel uses, with the status variants riding the border so the ink stays on a
  certified pair. The availability message's ok/error signal moves to a marker
  dot for the same reason — the status colours as 0.75rem text on the dialog
  surface miss 4.5:1 on some schemes — and the field labels drop their 85%
  opacity, which missed it on one; the message and label ink stays on the
  certified text pair. The new hooks are in the package's `custom-elements.json`;
  the element tag, props and events are unchanged.

## 1.0.0-beta.7

### Patch Changes

- 9450b4b: Publish native HTMLElement interfaces and tag-name inference for the remaining tool
  and debugger custom elements, sharing their inputs with the current Svelte components.
  Properties remain optional until mount. The calculator wrapper re-exports the
  provider-neutral calculator element interface.

  Existing tags, inputs, runtime exports and filenames stay the same. Hosts can import
  the native types and use document.createElement/querySelector without requiring
  Svelte declarations or casting to copied interfaces.

## 1.0.0-beta.6

No changes in this release.

## 1.0.0-beta.5

No changes in this release.

## 1.0.0-beta.4

### Patch Changes

- e2f6bde: The developer panels render their visible strings through the interface catalog, closing out the hardcoded-string scan entirely: event/instrumentation/pnp/session-debugger chrome, the session-db payload labels, and the TTS settings' format, sample-rate and example placeholders. Instrumentation record-kind identifiers and session-db payload field names are keyed but carried verbatim across locales — they name the emitted data — while generic labels and status sentences translate. Two dev-panel strings normalize to their catalog forms in English (`dupes:` becomes `Duplicates:`, matching `debug.fieldDuplicates`), and the TTS settings preview mode keeps `SSML` verbatim per the product-name rule.
- 9d1bab9: The TTS settings panel's `preview` custom-provider hook is now typed `Promise<CustomProviderPreviewResult | undefined>` rather than `Promise<void | CustomProviderPreviewResult>`: the same runtime contract, typed by its resolved value. Providers that return nothing are unchanged at runtime, though a bare `async` arrow with no return may need `return undefined` to satisfy the type. `scan-hardcoded` now parses the packages' Svelte templates and warns only on template text and static `aria-label`, `title` and `placeholder` literals — a scoped advisory report, run weekly by the new `i18n-hardcoded-scan` workflow instead of the previous quoted-string regex.

## 1.0.0-beta.3

No changes in this release.

## 1.0.0-beta.2

No changes in this release.

## 1.0.0-beta.1

No changes in this release.

## 1.0.0-beta.0

### Major Changes

- 956f4be: Open the 1.0 line. 1.0.0 ships first as `1.0.0-beta.N` prereleases under the `beta` dist-tag, while `latest` stays on 0.3.75. Releases stay patch-only after 1.0, breaking changes included, so pin exact versions.

### Patch Changes

- 50710b1: Every package that registers a custom element publishes a `custom-elements.json` manifest, named by its `customElements` field, listing each element's tag, attributes, properties, methods, events, slots and CSS custom properties. A light-DOM element lists its `pie-*` classes under `x-pie.classes`.
- 7a27a68: Internal readability pass: comments describe the current behavior, magic
  numbers are named constants, and repeated logic is folded into local helpers.
- d83c044: `TTSService.stop()` now also closes an open `<pie-tool-tts-inline>` panel, and `requestControlHandoff` and its handoff event are removed; a read that ends on its own keeps the panel open. Providers drop `isPlaying`, `isPaused`, `providerName` and `version`, and `TTSProviderCapabilities` keeps `supportsWordBoundary`, `defaultHighlightMode`, `supportsSSML` and `maxTextLength`. `ToolProviderApi.getCapabilities` and `ToolProviderCapabilities` are removed. `StandardTTSConfig` and `TTSConfigExtensions` fold into `TTSConfig`, and `mathTokenHighlighting` moves to the toolkit's TTS config. `TtsServiceApi` loses `isPlaying`, `isPaused`, `getCurrentText`, `getCapabilities`, `initialize`, `setHighlightCoordinator` and `setCatalogResolver`, `TTSService` loses `getLastError`, and `HighlightCoordinatorApi` replaces `highlightRange`, `clearHighlights`, `isSupported` and `updateTTSHighlightStyle` with `clearTTSWord`. `ensureTTSReady()` takes no argument, and `TTSService.ts` no longer re-exports the `@pie-players/pie-tts` types.
- 743b8e4: `validateEndpoint` is gone from the TTS settings and the server provider's config: `endpointValidationMode` alone picks the probe `initialize()` runs, `none` when unset on the provider and `voices` on a toolkit `server` backend, as before. `resolveTTSRuntimeSettings` resolves `layoutMode`, an unknown value to `left-aligned`, so `resolveTTSLayoutMode` and `normalizeTTSLayoutMode` are removed and `TTSHostToolbarLayout` drops its constant `mount`. `speedRate` is typed by the new `SpeedRateBucket` from `@pie-players/pie-tts`, the custom transport's `providerOptions` keys (`speedRate`, `lang_id`, `cache`) are typed, and the server provider replaces a `speedRate` outside the three buckets with the one `rate` gives. `TOOL_ACTIVE_CHANGE_EVENT`, on `tools/registration`, names the event a tool element announces its open state with.
- 97a00b8: The TTS settings panel drops its `adapters` prop and component-mode provider tabs; custom providers implement the exported `CustomProviderDescriptor`, whose context no longer carries `toolkitCoordinator` and whose apply and preview results no longer carry `message` or `note`. Apply waits for `ensureTTSReady()` and keeps the panel open with the error when the backend fails to start. Stopping a preview, switching tabs or starting a toolkit read ends the preview and releases its audio. The Google voice-type and gender filters stay in panel storage, and an unlisted Google voice applies as unset. The panel's strings are localised under `debug.tts.*`.

## 0.3.75

### Patch Changes

- c6b509c: Each section-player input has one tier: `nds-icons`, `locale` and `tool-config-strictness` are layout attributes only, and `assessmentId`, `onFrameworkError`, `onStageChange`, `onLoadingComplete` and tool config are `runtime` keys only, so a host that sets `assessment-id` or a callback property on a layout element moves it into `runtime`. The toolkit's `pnp-enforcement` attribute is gone; set `tools.pnpEnforcement`. Layout elements drop `selectComposition`, `selectNavigation`, `selectReadiness` and the readiness-phase types; read `getSnapshot()` and listen for `pie-stage-change`. The section player's entries are the root, `./browser`, the splitpane component subpath, `./contracts/runtime-host-contract`, `./contracts/host-hooks`, `./policies` and `./item-section`; a host importing another component subpath imports the root. The layout-contract constants, `SECTION_PLAYER_PUBLIC_EVENTS`, `isPreloadEnabled` and `isTelemetryEnabled` are removed; read `resolveSectionPlayerPolicies(policies)`. The toolkit's `./runtime/engine` no longer exports `createReadinessDetail`, `resolveOnFrameworkError`, `DEFAULT_ASSESSMENT_ID` or `EffectiveRuntime`.

  `ToolkitCoordinatorApi` drops `getServiceBundle`, `getInitStatus`, `isToolEnabled`, `registerToolContextResolver` and `setToolContextResolvers`, and the toolkit element drops `getServiceBundle()`; read the coordinator's service properties, `isReady()` and `getToolConfig()`, and pass resolvers as `runtime.toolContextResolvers`. A host-supplied coordinator must implement `onReadyChange`. `ToolkitInitStatus` and `ToolkitServiceBundle` are removed. `createEmptyPersonalNeedsProfile` moves to `@pie-players/pie-default-tool-loaders`, which drops `registerPackagedTools`, `registerDefaultToolModuleLoaders`, `PACKAGED_TOOL_ORDER`, `PACKAGED_TOOL_PLACEMENT`, `UNIVERSAL_SUPPORTS_PRESET` and the re-exported `ToolModuleLoader`. The policy source-tag types, `ToolPolicyEntry.sources` and `ToolPolicyDiagnostic.source` are removed; a decision's `rule` and a diagnostic's `details` carry attribution, and `"tts"` is no longer special-cased as a tool id. A profile's `prohibitedSupports` now outranks item and district requirements, so PNP precedence is one order: district block, `false` override, item restriction, prohibition, `true` override, item requirement, district requirement, profile support. `stimulusRefs` is removed from the shared types, and `toolConfigs` and `toolParameters` are object-valued records. `@pie-players/pie-tool-calculator-shared` drops its root entry; import `/calculator-element`. The PNP debugger and TTS settings panels dispatch `close` from the host element, without bubbling.

  Text-to-speech names a server provider one way: `backend: "server"` with `serverProvider: "polly" | "google" | "custom"`, so a host setting `backend: "polly"` or `"google"` moves the name to `serverProvider`, and a string `provider` is rejected. Keys nested under `settings` are no longer read; move them, `mathSpeech` included, to the top level. `TextToSpeechToolProviderConfig` is closed and exported in place of `ToolConfig` and `TTSToolConfig`. `TTSFeature` and `ITTSProvider.supportsFeature` are removed; a custom provider deletes the method. `DEFAULT_TTS_SPEED_OPTIONS`, `normalizeTTSSpeedOptions`, `resolveRuntimeProvider`, `resolveTTSBackend`, `resolveTransportMode` and `BrowserVoiceTraits` leave `./tools/registration`. `TtsServiceApi.onStateChange(callback)` returns its unsubscribe function and `offStateChange` is removed, and `bindTtsAudioHandoff` drops `listenerId`. A custom highlight coordinator implements `highlightTTSWordElement` and `highlightTTSSentenceElements`; `clearAll` leaves the interface. `TTSService.initialize` rejects when its provider fails to start, and the coordinator owns the browser fallback, reported as `pie-tool-init-fallback`. `<pie-tool-tts-inline>` defaults `layoutMode` to `left-aligned`, and reads `--pie-button-border` and `--pie-button-hover-bg` in place of `--pie-button-border-color` and `--pie-button-hover-background-color`. The annotation toolbar offers read-aloud only when a toolbar hosts `textToSpeech`. `--pie-background-light` leaves the theme token registry, the assessment player's navigation reads `--pie-background` in its place, and the dictionary and picture-dictionary panels read `--pie-secondary-background`. `PieThemeTokenScope` drops `"unsupported"` and `PieThemeTokenStatus` drops `"intentional-gap"`, which no entry uses.
- d9f56e8: The toolkit root exports 185 names instead of 326: the names only tool packages use moved to `./tools/registration`, and the names nothing imports are removed, among them the backend activity-session adapters, the item loader and the session-storage helpers. The TypeScript examples in the READMEs match the current API.
- fbd4570: `TTSService.speak` resolves a read's language once for every entry point, a pinned `lang_id` stands in as the content language where markup and the tool name none, and a read without a language restores the host's locales. The Polly and Google servers pick a voice for the request's `language` when none is named, and the toolkit no longer names a default voice for them. A seek while paused moves the cursor and stays paused. The TTS settings panel's applies replace the previous backend's fields, and its browser preview reads through a `TTSService` of its own, so the panel now depends on `speech-rule-engine`. A browser fallback no longer destroys a registry-owned provider, server audio reports start on `playing`, and a superseded audio element's error is ignored.
- 55d97fd: A pause or stop issued while a read loads holds, media started during loading pauses the read, and a word spanning several text nodes highlights whole. `ITTSProviderImplementation.updateSettings` is required and `HighlightCoordinator.highlightTTSWord` takes the word's ranges; the TTS settings panel picks browser voices for the content language, `TTSToolProvider` reports its speech provider's features, a failed speech-rule-engine load is retried on the next read and warned about once, server TTS telemetry names the tool `textToSpeech`, and read-aloud's debug lines log only under `PIE_TTS_DEBUG`.

## 0.3.74

### Patch Changes

- 25fd8d8: Loading a second copy of a player or tool into a page that already registered
  its custom elements no longer throws. The copy that registered a tag first keeps
  rendering it, the rule `pie-item-player` and the toolkit's elements already
  follow.
- 8e13d3d: Scoped CSS class names, and the identifiers the minifier derives alongside
  them, are the same whichever checkout builds the package.
- 598ac56: Published type declarations no longer import `svelte`, which a host without
  Svelte cannot resolve: under `skipLibCheck: false` its type-check failed with
  TS2307.

  The section-player debugger and TTS settings panels, `tool-answer-eliminator`,
  the inline calculators and `tool-tts-inline` now declare nothing from their root
  entry, because importing one only registers its element. A TypeScript import of
  the Svelte component that entry default-exports no longer type-checks.
  `section-player-tools-shared` and `tool-calculator-shared` declare their
  exported components without Svelte.
- 22bcd83: TTS tool settings accept `headers` and `assetOrigins` and pass them to
  `ServerTTSProvider`. `pie-tool-tts-inline` fires `pie-tool-active-change` only
  when its active state changes. Answer-eliminator toggles carry
  `aria-pressed="false"` from creation. The TTS settings panel uses the shared
  focus trap, so Tab order reaches controls inside a provider's shadow root and
  closing the panel returns focus to an opener inside one.
  `@pie-players/pie-players-shared/pie/tag-names` exports `parseVersionedTagName`.
- b2476be: These packages no longer declare dependencies that their builds inline or never
  import, so installing them installs fewer packages. A host that imports one of
  those packages itself, such as `@pie-players/pie-theme`'s stylesheets, declares
  it in its own `package.json`.

## 0.3.73

### Patch Changes

- Updated dependencies [e2fd6b8]
- Updated dependencies [83d30e3]
  - @pie-players/pie-players-shared@0.3.73
  - @pie-players/pie-assessment-toolkit@0.3.73
  - @pie-players/pie-theme@0.3.73

## 0.3.72

### Patch Changes

- Updated dependencies [249af7f]
  - @pie-players/pie-theme@0.3.72
  - @pie-players/pie-assessment-toolkit@0.3.72
  - @pie-players/pie-players-shared@0.3.72

## 0.3.71

### Patch Changes

- Updated dependencies [181b124]
- Updated dependencies [10b34c8]
- Updated dependencies [69f354e]
- Updated dependencies [6c089fd]
- Updated dependencies [ee795c8]
  - @pie-players/pie-assessment-toolkit@0.3.71
  - @pie-players/pie-theme@0.3.71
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
- Updated dependencies [e3169f8]
  - @pie-players/pie-players-shared@0.3.70
  - @pie-players/pie-assessment-toolkit@0.3.70
  - @pie-players/pie-theme@0.3.70

## 0.3.69

### Patch Changes

- b0223d6: Stop publishing `dist/vite.config.d.ts`. Nine packages emitted a declaration for their own Vite config because the dts pass ran over an unbounded TypeScript glob, and every one of them ships `dist`, so the file reached the tarball. No `exports` entry ever pointed at it, so nothing could import it — this is tarball contents, not API. `check:pack-integrity` now rejects a packed build-config declaration, so a new package cannot reintroduce one.
- Updated dependencies [ced07e0]
- Updated dependencies [004d38e]
- Updated dependencies [01eb0f9]
- Updated dependencies [cb99eae]
- Updated dependencies [8bb668b]
- Updated dependencies [787ad8f]
- Updated dependencies [3544e9d]
- Updated dependencies [6e2d488]
- Updated dependencies [cb99eae]
- Updated dependencies [3deb7a2]
- Updated dependencies [3017425]
  - @pie-players/pie-assessment-toolkit@0.3.69
  - @pie-players/pie-theme@0.3.69
  - @pie-players/pie-players-shared@0.3.69

## 0.3.68

### Patch Changes

- 951c222: Put the debug and inspection panels on the `--pie-*` contract.

  Every panel read DaisyUI's own `--color-*` slots — `--color-base-100`,
  `--color-base-200`, `--color-base-300`, `--color-base-content`, `--color-primary`
  and the state slots. That is the supported flow reversed: DaisyUI is meant to feed
  `--pie-*` through pie-theme's provider, and a component reading the slots directly
  follows the host's DaisyUI palette, or its own light literals where the host has
  none, but never the colour scheme the tester selected. Inspecting a section under
  White on Black meant a white panel over a dark page. Several surfaces were mixed
  toward `white` explicitly, so they stayed light however the slot resolved.

  Panel surfaces are now `--pie-text` on `--pie-background-dark`, the pair the
  contract certifies for a recessed surface. Not `--pie-background`, which is what
  `--color-base-100` maps to: a floating panel needs an opaque surface, and the light
  Base Theme sets `--pie-background` to `rgba(255, 255, 255, 0)` so a host's own
  backdrop shows through. Panel chrome — headers, buttons, tabs, table headers, code
  blocks — takes the `--pie-button-*` family, with `--pie-button-active-bg` kept
  paired with `--pie-button-color` since that is the only ink certified against it.

  Selected and destructive states moved from tinted fills to the boundary, so labels
  sit on a certified pair: `--pie-incorrect` for destructive, `--pie-missing` for
  warning, `--pie-tertiary` for informational, each of which clears 4.5:1 against the
  page on every scheme and so passes the 3:1 a boundary owes. Two literals stay by
  design and are documented where they sit: drop shadows, and the TTS modal's scrim,
  which recedes the page behind it and would wash it out if it followed an ink that
  inverts to white under a dark scheme.

  A source guard holds the boundary — no panel may read a DaisyUI slot or paint a
  colour with no `--pie-*` token — and a Playwright case checks that the tokens
  resolve to something legible once a panel is mounted in a themed page. Its
  load-bearing assertion is that the surface differs between a light and a dark
  scheme: the contrast ratios passed on the old version too, because the panel was
  white on both.
- 00b8a71: Localize player and tool chrome, with Dutch as the first complete locale.

  A host sets one attribute — `locale="nl-NL"` on `pie-item-player` or a
  section-player layout element, or `runtime.locale`, which wins — and every string
  the suite renders itself follows it: toolbar labels, tool panels, player status
  and error text, formative controls, live-region announcements, `aria-label`s.
  Unset, the rendered output is byte-identical to before, including every tool
  button's accessible name. The graceful default is `en-US` and never
  `navigator.language`: under fixed lockstep patch-only versioning a
  rendered-string change reaches live delivery on a host's next install with no
  build signal on their side, so a host that opts into nothing must keep exactly
  the chrome it has.

  Interface locale is the deployment's fact and no element can know it, so it travels
  as a composition context rather than through `model`: the toolkit publishes the
  resolved locale and one provider on its runtime context, and every capability
  resolves both through `connectToolRuntimeContext`. The change signal is the
  context's own republish, which matters because a catalog is a dynamic import —
  without a reactive read every label would pin the English that rendered a tick
  earlier, the same silent failure `composition-context.md` records twice. A
  component that finds no publisher falls back to an English-only default provider
  rather than rendering raw message keys, which is what keeps tools working in
  `print-player`, in Studio preview and in a bare harness.

  Content language is untouched and remains a separate concern on a separate
  channel. QTI 3's implementation guide states the independence directly: a
  candidate may choose an interface language which may or may not also be the
  language of the content. Conflating the two is why classic PIE renders Spanish
  widget chrome for a Spanish item.

  `@pie-players/pie-players-shared/i18n` is rebuilt around that. Catalogs are
  TypeScript modules keyed by full BCP-47 tag, replacing JSON keyed by bare
  language: the English catalog's shape now generates the `MessageKey` union, so a
  mistyped key is a compile error instead of a key rendered on screen — a key
  assembled at runtime has to be asserted through `dynamicMessageKey()`, which is
  greppable and pairs with `hasKey()` so a miss falls back to a literal — and `tsc`
  compiling a `.ts` catalog removes the `with { type: "json" }` import-attribute
  hazard that already broke every non-English locale once under Node's ESM loader.
  Requests resolve through RFC 4647 lookup and then primary-subtag widening, so
  POSIX `nl_NL`, bare `nl` and regional `nl-BE` all reach the `nl-NL` catalog;
  `SimpleI18n` gains `plural()` — `Intl.PluralRules` alone, so Arabic's
  `zero`/`two`/`few`/`many` and Polish's `few`/`many` are reachable — plus
  `withLocale()` for two players rendering different locales from one provider, and
  it no longer writes `lang`/`dir` to `document.documentElement`, which an embedded
  player has no business doing. Components stamp their own host instead.

  The module split is what keeps this off the wire. `i18n/types` is type-only and
  erases; `i18n/provider` carries the 5 KB English catalog; the dynamic loader map
  lives in `i18n/catalogs`, which players import and tools do not. Since every
  player and tool `vite.config.ts` sets `external: []`, that boundary is the
  difference between one locale chunk and eighteen tool bundles each carrying a
  catalog they will never load.

  `ToolRegistration` gains optional `nameKey` and `descriptionKey` beside the
  still-required `name` and `description`. The keys are supplied by
  `default-tool-loaders`, which owns the packaged capability set, and a
  host-authored registration with no keys renders its `name` verbatim.

  The English catalog does enumerate a `tools.<capability>` namespace per packaged
  capability, so `default-tool-loaders` is not the only file naming them.
  `check:capability-neutrality` is unaffected: what it protects is core not
  branching on a capability id or granting behaviour from one, and a message key
  does neither — it is inert text, resolved by whoever holds the id. Splitting the
  catalog per capability would satisfy the letter of it and cost both the
  single-reference coverage check and the bundle boundary that keeps locale strings
  out of eighteen tool bundles.

  English output is byte-identical. Every English catalog value reproduces the
  literal it replaced exactly, punctuation and inconsistencies included, because
  fixed lockstep patch-only versioning puts a reworded string into a host's live
  delivery on their next install with no signal on their side — and most of what
  this change touches is accessible names and live-region announcements, where a
  host may be asserting exact text. Where the pre-adoption code rendered the same
  concept in two forms, the catalog carries both rather than assembling one by
  interpolation: `tools.ruler` has three forms of each unit name, matching the Title
  Case button label, the lowercase announcement and the raw state token in the
  accessible name. Improving any of these strings is a separate change with its own
  entry.

  `en-US` and `nl-NL` are complete at 402 keys, and they are the only locales
  shipped. The pre-adoption `es`/`zh`/`ar` catalogs are deleted rather than
  re-keyed: 76 of their 142 keys named UI this codebase does not render — a
  section-builder, an assessment shell, 25 Desmos internals Desmos localizes
  itself, colour-scheme names the theme registry owns — while the strings actually
  on screen had no keys at all; the published `dist` omitted
  `with { type: "json" }` on exactly the three dynamic locale imports, so none of
  them could load outside a bundler in any version through `0.3.67`; and nothing
  read them, here or in any consumer checkout. Machine-filling the gap would ship
  strings nobody has read, to learners.

  `check:i18n-coverage` now runs in the pre-commit and CI gates: a locale declared
  complete must stay at 100%, a locale mid-translation can be listed as carried and
  is reported without gating, and either fails on a key English no longer defines.

  The pre-adoption i18n layer is replaced rather than versioned alongside.
  `BUNDLED_TRANSLATIONS`, `loadTranslations`, `SimpleI18n.tn()` and two Svelte
  composables are gone. A grep of all three consumer checkouts finds no call site
  for any of them outside build caches — the layer was published complete and
  unused, which is what made replacement the right move instead of a second
  parallel implementation of the kind that produced `I18nService` as a copy of
  `SimpleI18n`.
- Updated dependencies [2d8ce6a]
- Updated dependencies [27284f8]
- Updated dependencies [e94b097]
- Updated dependencies [67a3d7e]
- Updated dependencies [d68c01b]
- Updated dependencies [3f5e968]
- Updated dependencies [27284f8]
- Updated dependencies [67f286c]
- Updated dependencies [55016b5]
- Updated dependencies [89688fc]
- Updated dependencies [fc71c91]
- Updated dependencies [e94b097]
- Updated dependencies [00b8a71]
- Updated dependencies [6e1e053]
- Updated dependencies [e94b097]
- Updated dependencies [7c9fb28]
- Updated dependencies [979e643]
- Updated dependencies [1d9f2d3]
- Updated dependencies [c9e3404]
- Updated dependencies [e94b097]
- Updated dependencies [27284f8]
- Updated dependencies [9d3c500]
- Updated dependencies [5a13755]
- Updated dependencies [e0f1134]
- Updated dependencies [54742db]
- Updated dependencies [f61c7c7]
- Updated dependencies [0dc9c96]
- Updated dependencies [cb11691]
- Updated dependencies [4f0cb3f]
- Updated dependencies [e94b097]
  - @pie-players/pie-players-shared@0.3.68
  - @pie-players/pie-assessment-toolkit@0.3.68
  - @pie-players/pie-theme@0.3.68

## 0.3.67

### Patch Changes

- Updated dependencies [73d2be4]
- Updated dependencies [73d2be4]
- Updated dependencies [fe9b4f0]
- Updated dependencies [61d6aa0]
  - @pie-players/pie-theme@0.3.67
  - @pie-players/pie-assessment-toolkit@0.3.67

## 0.3.66

### Patch Changes

- 556c422: Make Browser API playback reliable by coalescing and serializing rate updates,
  publishing playback state and sentence highlighting from the provider's real
  start event, and rejecting native speech that ends or stalls before starting.
  Keep Chrome's native default voice unassigned while assigning explicitly chosen
  non-default voices. Browser voice identifiers accept an exact voice URI or
  documented name, while newly applied selections persist the unique URI. Server
  fallbacks now carry only portable rate, pitch, and highlighting settings into
  the Browser provider instead of leaking a server-specific voice. Ignore CSS-wide
  custom-element reset declarations when checking for a duplicate PIE content
  stylesheet.
- Updated dependencies [556c422]
- Updated dependencies [2a741c6]
- Updated dependencies [5e6fcde]
- Updated dependencies [e8a6f0e]
- Updated dependencies [2bcd9fa]
- Updated dependencies [6bbfae1]
- Updated dependencies [1e0c10f]
- Updated dependencies [2bcd9fa]
- Updated dependencies [2bcd9fa]
- Updated dependencies [e8a6f0e]
- Updated dependencies [a4beb70]
- Updated dependencies [1f29de7]
- Updated dependencies [5e6fcde]
- Updated dependencies [5f133be]
- Updated dependencies [9a183cf]
  - @pie-players/pie-assessment-toolkit@0.3.66
  - @pie-players/pie-theme@0.3.66

## 0.3.65

### Patch Changes

- Updated dependencies [c16c77c]
- Updated dependencies [35f1cc9]
- Updated dependencies [c4c3aca]
- Updated dependencies [2b015a9]
- Updated dependencies [411b2cd]
- Updated dependencies [f0d5802]
- Updated dependencies [f588924]
- Updated dependencies [3f6e33a]
- Updated dependencies [3972f16]
- Updated dependencies [5183654]
- Updated dependencies [c59396b]
  - @pie-players/pie-theme@0.3.65
  - @pie-players/pie-assessment-toolkit@0.3.65

## 0.3.64

### Patch Changes

- Updated dependencies [82118ce]
- Updated dependencies [9b2f37d]
- Updated dependencies [acee584]
- Updated dependencies [9b2f37d]
- Updated dependencies [5749bc1]
- Updated dependencies [dc44392]
- Updated dependencies [82edb28]
- Updated dependencies [a5241b9]
- Updated dependencies [0dcec2e]
- Updated dependencies [acee584]
- Updated dependencies [25511d7]
- Updated dependencies [bbcabc0]
- Updated dependencies [30baec4]
  - @pie-players/pie-assessment-toolkit@0.3.64
  - @pie-players/pie-theme@0.3.64

## 0.3.63

### Patch Changes

- @pie-players/pie-assessment-toolkit@0.3.63
- @pie-players/pie-theme@0.3.63

## 0.3.62

### Patch Changes

- 99929d8: Move debugger panel styling out of the shared content stylesheet and into the panels that own it.

  `components.css` carried a `SECTION PLAYER DEBUGGER OVERLAYS` block styling the PNP
  and session debugger panels. That file is for authored-content classes no component
  owns, so panel-private rules did not belong in it, and the split was already
  inconsistent: each panel defined most of its own classes locally and left a handful
  behind.

  Those rules now live in each panel's own `<style>` block. The two classes applied by
  `SharedFloatingPanel` rather than by the panel template — the panel root and
  `__content-shell` — are wrapped in `:global()`, since Svelte would otherwise scope
  them to the panel component and they would match nothing.

  Of the 37 classes in the removed block, 14 were referenced nowhere at all
  (`__header*`, `__title`, `__icon-button`, `__icon-xs`, `__resize-*`) — leftovers from
  before `SharedFloatingPanel` renamed those parts to `pie-shared-floating-panel__*`.
  They were deleted rather than relocated.

  Five panels also dropped a `@pie-players/pie-theme/components.css` import that never
  did anything: these packages build with Vite in library mode, so the import was
  extracted to a `dist` CSS file that the built JS never referenced and that no
  `exports` entry exposed — the same defect fixed for `PieItemPlayer.svelte`. Each
  package now ships one fewer dead file.

  If you import `@pie-players/pie-theme/components.css` directly and relied on the
  `pie-section-player-tools-{pnp,session}-debugger*` classes it used to define, they are
  no longer there; they ship with their panel packages instead.

- Updated dependencies [c73c995]
- Updated dependencies [c73c995]
- Updated dependencies [507b56f]
- Updated dependencies [14666b3]
- Updated dependencies [99929d8]
- Updated dependencies [a1edde5]
- Updated dependencies [7864f66]
- Updated dependencies [3b4e461]
- Updated dependencies [7605500]
- Updated dependencies [c810459]
  - @pie-players/pie-assessment-toolkit@0.3.62
  - @pie-players/pie-theme@0.3.62

## 0.3.61

### Patch Changes

- @pie-players/pie-assessment-toolkit@0.3.61
- @pie-players/pie-theme@0.3.61

## 0.3.60

### Patch Changes

- @pie-players/pie-assessment-toolkit@0.3.60
- @pie-players/pie-theme@0.3.60

## 0.3.59

### Patch Changes

- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.59
  - @pie-players/pie-theme@0.3.59

## 0.3.58

### Patch Changes

- @pie-players/pie-assessment-toolkit@0.3.58
- @pie-players/pie-theme@0.3.58

## 0.3.57

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.57
  - @pie-players/pie-theme@0.3.57

## 0.3.56

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.56
  - @pie-players/pie-theme@0.3.56

## 0.3.55

### Patch Changes

- @pie-players/pie-assessment-toolkit@0.3.55
- @pie-players/pie-theme@0.3.55

## 0.3.54

### Patch Changes

- bead424: Make inline TTS speed controls a single-select radio-style group with visible Normal selected by default, while preserving host ordering and numeric helper compatibility.
- Updated dependencies [bead424]
  - @pie-players/pie-assessment-toolkit@0.3.54
  - @pie-players/pie-theme@0.3.54

## 0.3.53

### Patch Changes

- Updated dependencies [ee6c081]
  - @pie-players/pie-theme@0.3.53
  - @pie-players/pie-assessment-toolkit@0.3.53

## 0.3.52

### Patch Changes

- Updated dependencies [905080d]
  - @pie-players/pie-assessment-toolkit@0.3.52
  - @pie-players/pie-theme@0.3.52

## 0.3.51

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.51
  - @pie-players/pie-theme@0.3.51

## 0.3.50

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.50
  - @pie-players/pie-theme@0.3.50

## 0.3.49

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.49
  - @pie-players/pie-theme@0.3.49

## 0.3.48

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.48
  - @pie-players/pie-theme@0.3.48

## 0.3.47

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.47
  - @pie-players/pie-theme@0.3.47

## 0.3.46

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.46
  - @pie-players/pie-theme@0.3.46

## 0.3.45

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
- Updated dependencies [fd140a3]
  - @pie-players/pie-assessment-toolkit@0.3.45
  - @pie-players/pie-theme@0.3.45

## 0.3.44

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.44
  - @pie-players/pie-theme@0.3.44

## 0.3.42

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [6496dda]
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.42
  - @pie-players/pie-theme@0.3.42

## 0.3.41

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.41
  - @pie-players/pie-theme@0.3.41

## 0.3.40

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.40
  - @pie-players/pie-theme@0.3.40

## 0.3.39

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [0072fad]
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.39
  - @pie-players/pie-theme@0.3.39

## 0.3.38

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [ef29724]
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.38
  - @pie-players/pie-theme@0.3.38

## 0.3.37

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [2818f93]
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.37
  - @pie-players/pie-theme@0.3.37

## 0.3.36

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [9ef211c]
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.36
  - @pie-players/pie-theme@0.3.36

## 0.3.35

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [286418e]
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.35
  - @pie-players/pie-theme@0.3.35

## 0.3.34

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [af850c0]
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.34
  - @pie-players/pie-theme@0.3.34

## 0.3.33

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [70612af]
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.33
  - @pie-players/pie-theme@0.3.33

## 0.3.32

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [0355143]
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.32
  - @pie-players/pie-theme@0.3.32

## 0.3.31

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [26dbea3]
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.31
  - @pie-players/pie-theme@0.3.31

## 0.3.30

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.30
  - @pie-players/pie-theme@0.3.30

## 0.3.29

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.29
  - @pie-players/pie-theme@0.3.29

## 0.3.28

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.28
  - @pie-players/pie-theme@0.3.28

## 0.3.27

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.27
  - @pie-players/pie-theme@0.3.27

## 0.3.26

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-theme@0.3.26

## 0.3.25

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-theme@0.3.25

## 0.3.25

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-theme@0.3.25

## 0.3.24

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-theme@0.3.24

## 0.3.23

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-theme@0.3.23

## 0.3.22

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-theme@0.3.22

## 0.3.21

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-theme@0.3.21

## 0.3.20

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-theme@0.3.20
