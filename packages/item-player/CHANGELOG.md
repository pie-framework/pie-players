# @pie-players/pie-item-player

## 1.0.0-beta.15

### Patch Changes

- 32e878f: `<pie-item-player-session-debugger>` now renders in the floating panel the section debug panels use, in place of its own copy of it. Pressing its header brings it in front of the other debug panels, where it used to stay under them at a fixed z-index, and its minimize and maximize buttons take their labels from the interface locale, where they were English only. Its props, its `close` event, its sizing and its `lang` and `dir` stamp are unchanged.

  A stylesheet aimed at the panel's window keeps `pie-item-player-session-debugger` on the panel, `__header` on its header and `__content` on the scrolling content. The panel is now a `section` element, its header a `header` element, and the area around the content gains `__body`. The panel also carries `pie-shared-floating-panel`, so a rule aimed at the section panels' window now reaches it too. The title, the window buttons and the resize grip carry the shared panel's classes (`pie-shared-floating-panel__title`, `pie-window-controls__button` and `pie-window-controls__icon`, `pie-panel-resize-handle` and `pie-panel-resize-icon`), and the item panel's own `__title`, `__header-title`, `__header-actions`, `__window-button`, `__window-icon`, `__content-shell`, `__resize-handle` and `__resize-icon` classes are gone.
- 04f0a49: Register `--pie-shadow`, the canonical colour of elevation shadows, set to `#000000` in both base themes and every color scheme, so a host sets the colour of every shadow once. The shadows that were a fixed black now mix from it at their own strength: the item session debugger, the annotation toolbar and its swatch hover, the calculator's inline trigger, the color scheme dropdown, the inline TTS menu's default, the section player's debug panels and the TTS settings dialog. Under the built-in themes they render as before (PIE-1572).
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
  - @pie-players/pie-players-shared@1.0.0-beta.15

## 1.0.0-beta.14

### Patch Changes

- fcefc87: Item and passage content wider than its column now scrolls sideways inside the player instead of being cut off by the section player's panes or spilling out of the item player (WCAG 1.4.10 Reflow at 400% zoom). The item player makes its item and passage containers a focusable group named "Scrollable content" (new interface-locale key `player.scrollableContentA11y`, translated in every generated catalog) only while in-flow content or text overflows them: an authored `min-width`, preformatted text, a long URL, a fixed-width element layout. Tables and images keep their own scroll wrappers, and a container that fits stays a plain block. While a container scrolls, it reserves room below its content for a popup an element opens inside the item, such as a math keypad, so the popup shows whole and scrolls sideways with the content.
- 3e13cfc: The item player README documents how the player behaves inside a host's shadow root (PIE-1775): it adopts the content stylesheet into the root that holds it, leaves a root that already holds a copy alone, and leaves the styles elements inject at runtime (Emotion, MathJax, bundle CSS) in `document.head`. It also notes that `model-updated` can arrive before `load-complete` without an author edit. The `components.css` header no longer calls its confined selectors bare.
- 8f89743: The item player's session debugger, `<pie-item-player-session-debugger>`, now follows the item player's rules for its `locale` and `i18n`: an interface-locale catalog that fails to load dispatches a recoverable `framework-error` (`kind: "i18n-locale-load"`) on the panel, where the failure was ignored, and a provider whose owner already asked for that locale is not asked again. The item player itself behaves as before.
- 4b4386d: The section player's passages and items divider now follows a pen or touch drag, where it answered only a mouse, and stays under the pointer at any width, where it moved 0.1% of the split per pixel. Under a right-to-left locale, where the passages pane sits on the right, its arrow keys and drag move it the way they point; the section card's media divider now does the same, as the item player's passage divider already did. All three dividers now share this behaviour: Escape during a drag puts the divider back wherever focus is, where it worked only on a focused divider and not at all on the passages divider, and Escape with no drag in progress is left alone. Their classes, attributes and keyboard bounds are unchanged.
- Updated dependencies [1cc2fb1]
- Updated dependencies [fcefc87]
- Updated dependencies [43397dd]
- Updated dependencies [2c47ede]
- Updated dependencies [4af3527]
  - @pie-players/pie-players-shared@1.0.0-beta.14

## 1.0.0-beta.13

### Patch Changes

- 54059e5: A failed IIFE element bundle now reports why. When the bundle `<script>` fails, the loader requests the URL again to read the bundle host's answer: a client error or a failed compile ends the retries at once with the host's message, and other server errors are retried as before under that message. A 401 or 403 is retried too, since that request cannot carry the cookies a `<script>` sends to another origin. `bundle-retry-status` gains a `failed` state for the early end. The section player's passages pane shows the load error where it stayed on "Loading passage content…".

  The loader's outer deadline now defaults to the IIFE retry window plus one attempt, so a bundle that never builds fails with the host's last answer instead of a generic "not defined within 120000 ms", and an `iifeBundleRetry.timeoutMs` above two minutes is honoured. Retry delays spread over ±20%, the request for the host's answer gives up after 10 seconds, and with an integrity hash it is the same request that checks the bytes.

  Host A, which exits the session on `section-error`, now gets it within one attempt on such a failure instead of after the two-minute retry window.
- Updated dependencies [2f7b7d2]
- Updated dependencies [c926cc3]
- Updated dependencies [54059e5]
  - @pie-players/pie-players-shared@1.0.0-beta.13

## 1.0.0-beta.12

### Patch Changes

- e74a2de: Element bundles can carry Subresource Integrity hashes (PIE-1580). `loaderOptions.integrity` maps a bundle or module URL to its `sha256`, `sha384` or `sha512` hash, and the browser refuses to run code whose bytes differ: the `iife` strategy sets the hash on the bundle's script, and browser ESM puts it in the import map and on each `package.json` read. Browsers before Chrome 127, Safari 18 and Firefox 138 ignore import-map hashes. A malformed hash fails the load, and `requireIntegrity: true` refuses any load without one. A refused load fails its elements with the `integrity-failed` reason, dispatches `pie-bundle-integrity-failed` on `window` with the URL, the expected hash and, when the bytes can be fetched again, their actual hash, and reports to the instrumentation provider. Once `integrity` holds an entry, a load it has no hash for goes ahead and reports `pie-bundle-integrity-unchecked` with its URL, once per URL, so a host sees hashes keyed by another URL and bundles without one before it sets `requireIntegrity`. The `iife` strategy stops retrying a bundle whose bytes do not match.

  Browser ESM loads, which include the item player's `esm` strategy, `<pie-print>` and the item list's pinned summaries, now admit only exact versions unless the host passes an `elementPackagePolicy`, so a dist-tag such as `latest` or a range fails the element's load. A host that loads tags passes `requireExactVersions: false`; `allowedPackages` is now optional and accepts `@scope/*`. `installTrustedTypesDefaultPolicy({ scriptUrlPrefixes })` from `@pie-players/pie-players-shared/security` installs a Trusted Types default policy for pages that enforce Trusted Types: it sanitizes the HTML legacy elements assign through `innerHTML`, admits only JSON as script text, and admits only script URLs under the host's prefixes.
- e538ab6: A `.pie-table-scroll` wrapper with nothing to scroll no longer clips what a PIE element opens inside the table. Previously the keypad of a math-inline or math-templated answer field in a table was cut off at the table's bottom edge; in a table that fits its column it now opens in full. The theme makes the wrapper a scroll container only while it is a region. The live item player keeps it a region only while the table is wider than its column. Markup sanitized outside the player keeps the region, and the scroll, on every wrapper. The wrapper is `display: flow-root` instead of `block`, so the table lays out the same either way.

  To decide whether a wrapper scrolls, the player now measures the wrapped table or image by its own width and inline-start margin, not by the wrapper's scroll width. An open keypad that reaches past the column therefore no longer reads as overflow and turns the wrapper back into a scroll container. Transformed content is still measured by the scroll width, which counts the transform. An image wrapper still scrolls as before. It no longer becomes a tab stop when the only thing past the edge is the image's empty end margin, or an overflow of 1px. A keypad in a table that does scroll is still clipped by it: escaping a scroll container is the element's to do, by positioning its popup `fixed`.
- Updated dependencies [e74a2de]
- Updated dependencies [dd7683c]
- Updated dependencies [e538ab6]
  - @pie-players/pie-players-shared@1.0.0-beta.12

## 1.0.0-beta.11

### Patch Changes

- a6f323c: A markup custom-element tag that `elements` does not declare and no model
  references is a config-contract warning instead of an error, so items that
  carry one, such as a leftover rubric tag, render again in the item and section
  players. The item player removes such tags from its runtime copy of the markup
  and keeps their content, through the new `removeUndeclaredMarkupTags`, so an
  undeclared tag never upgrades an element another item registered. A model whose
  element is undeclared still fails validation.
- Updated dependencies [3b47fd3]
- Updated dependencies [677f1e3]
- Updated dependencies [66477a7]
- Updated dependencies [a6f323c]
  - @pie-players/pie-players-shared@1.0.0-beta.11

## 1.0.0-beta.10

### Patch Changes

- e566569: `pie-item-player` and `pie-assessment-toolkit` answer `interfaceLocaleContext` only once a host chooses a locale: `locale` set, or a supplied provider resolving a locale other than `en-US`. Before that a PIE element labels its chrome in the language its item declares, as on pie-elements, instead of in a default `en-US`; a host that wants English over the item's language sets `locale="en-US"`. `hostChoseInterfaceLocale` in `@pie-players/pie-players-shared/i18n` holds the rule.
- 022bb44: Players answer `interfaceLocaleContext` with the locale the host asked for, from the moment it is set, and `<pie-item-list>` and `<pie-item-summary>` forward `locale` so an explicit `en-US` is answered there too; a row or player handed a provider its owner already asked for that locale leaves it alone, so a failed catalog loads and reports once. The toolkit and section shell stamp `lang` and `dir` only once a host chose a locale. In the i18n engine, `getLocale()` names the locale actually served, a host override for `es-MX` layers over a shipped `es` catalog, and a host override of one plural category keeps the catalog's other forms instead of throwing.
- e38d28c: The item player reports each failed load (`ITEM_PLAYER_LOAD_ERROR`) and each config carrying binding warnings (`ITEM_PLAYER_CONFIG_BINDING`, `recoverable: true`) to its instrumentation provider, and logs binding warnings as errors. A config with binding warnings still renders.
- 6ab52cc: `<pie-item-player>` gets `focus(options?)`, which focuses the item's first input and resolves whether focus moved. It asks each element through its `focusFirstInput()` hook and otherwise focuses the element's first tabbable descendant. A call made while the item loads, including one in the same task as a `config` change, waits for `load-complete` and keeps focus the learner moved in the meantime, including while an element's hook waits. The player's `focus()` did nothing before, since the player has no tab stop of its own.
- cdedeb8: Every package now ships a `LICENSE` file, the published bundles keep the `@license` notices of the libraries they inline (DOMPurify, lit, MathJax, speech-rule-engine, MathLive, Compute Engine, JSXGraph), and every package that inlines third-party code ships a `THIRD-PARTY-LICENSES.txt` beside its bundles with each inlined package's version and full licence text; builds used to strip the notices. `@pie-players/pie-calculator-cortex`'s licence file is now the MIT text plus the third-party notices.
- cdedeb8: Every `exports` entry of every published package now lists a `default` condition straight after `import`, with the same target. `require.resolve` and any resolver that matches neither `import` nor `types` used to fail with `ERR_PACKAGE_PATH_NOT_EXPORTED` and now land on the ESM file. The packages stay ESM-only; none ships CommonJS, and `docs/install/packages.md` says so.
- da266bd: The content stylesheet no longer restyles a host page's own elements: the legacy content classes that are common words (`.abs`, `.variable`, `.whole`, `.noprint`, `.passage-title` and the rest) now match only inside `[data-pie-content]`, and only `kds-*`, `mjx-*`, `TEX-*` and `.frac` stay page-wide. Authored markup a host portals outside a `[data-pie-content]` subtree loses the confined rules.

  The item player and the print player adopt the content stylesheet into the ShadowRoot they sit in, through the new `adoptContentStylesInto` in `@pie-players/pie-players-shared/ui/content-styles`, so content mounted in a host's shadow tree is styled. The NDS icon button loads when `ndsIcons` is on instead of at import. The toolkit's CSS highlight names are now `pie-tts-word`, `pie-tts-sentence` and `pie-annotation-<colour>`, and the colour-scheme registry is shared across module copies on a page like the provider registry. `check:event-names` fails on a new event outside the `pie-` namespace.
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
- Updated dependencies [cdedeb8]
- Updated dependencies [cdedeb8]
- Updated dependencies [da266bd]
- Updated dependencies [ed88428]
- Updated dependencies [c100692]
  - @pie-players/pie-players-shared@1.0.0-beta.10

## 1.0.0-beta.9

### Patch Changes

- Updated dependencies [5eb7c60]
  - @pie-players/pie-players-shared@1.0.0-beta.9
  - @pie-players/pie-context@1.0.0-beta.9

## 1.0.0-beta.8

### Patch Changes

- 08d1f9a: A standalone item player with a requested `locale` now stamps the interface locale's `lang` and `dir` on itself. Standalone, the player is the outermost chrome — its configuration-error banner renders interface strings — and no stamped ancestor exists above it, so under `locale="ar"` the banner read without a language and laid out left-to-right. Rendered-attribute visible only when `locale` is requested: a host that passes none, including every nested player a section mounts (the shell above remains the stamped ancestor), renders what it did before, and the element removes the stamp if the locale it stamped is cleared. The item-demos delivery page gains the `?locale=` param with the generated-tier provider composition, and a new interface-locale spec asserts the standalone stamp, the behaviour preservation, and the mirrored Arabic error banner — closing the RTL layout audit's recorded item-player gap.
- dfa89e1: The section controller scores the section in the browser with `score()`, which resolves `{ items }` with each item's `provideScore()` outcomes in section order, and `commitPendingSessions()` commits pending element responses before a host reads or submits the session. The layout elements no longer have `provideScore()`; hosts call `getSectionController()?.score()` instead. An item player's load, error, backend and snapshot events reach the host as `item-player-event`, carrying the item's identity. `runtime.player.resolveItemProps(context)` sets player properties per item, and `runtime.player` is typed with the item player properties it forwards. Correct responses that `addCorrectResponse` fills render in a section's item players without entering the section session; the item player marks every `session-changed` it sends while they fill its session with `sessionSource: "correct-response"`, and neither saves nor snapshots that session: autosaves are skipped, and `saveSession()` and `score()` reject.
- Updated dependencies [551ffeb]
- Updated dependencies [525c81c]
- Updated dependencies [da39465]
- Updated dependencies [e79c775]
- Updated dependencies [ca970e3]
- Updated dependencies [d29b05c]
- Updated dependencies [a9695b7]
- Updated dependencies [dfa89e1]
- Updated dependencies [0e6352f]
  - @pie-players/pie-players-shared@1.0.0-beta.8
  - @pie-players/pie-context@1.0.0-beta.8

## 1.0.0-beta.7

### Patch Changes

- fedd6a0: Content that declares no language no longer takes the interface locale's `lang` and `dir` once a host sets `locale`: the item player stamps it `lang=""` with `dir="auto"`, so Arabic chrome over English content lays the content out left to right. A new `content-language` attribute on `pie-item-player` names the language instead, and a section passes `runtime.contentLanguage` to its item and passage players the same way. A host that sets neither `locale` nor a content language renders as before. The item player logs one warning when undeclared content's script contradicts a named default's direction, and read-aloud's `lang` lookup stops at an empty `lang`.
- 8bd5891: Reject an item and passage that assign different executable packages to the same full element tag, before metadata requests or loading. Previously the passage silently replaced the item's package. Both now use the shared aggregation contract; identical declarations still deduplicate and distinct versioned tags remain independent. Existing ItemEntity arrays remain accepted by aggregateElements.
- 584a754: Items and passages can be language variants. `ItemEntity` and `PassageEntity` add `language` (BCP 47) and `isAdaptationOf`, `AssessmentEntity` adds `languagePolicy`, and `./types` exports `AdaptationLink`, `LanguagePolicy`, `ContentSubstitution` and `ServedContentIdentity`. The section player sets `env.locale` to an item's or passage's `language` for that content alone and records it as the item session's `content`, which `TestAttemptItemSession` keeps. Item player delivery sends `backend.delivery.requestedLanguages` and, when a load response names the served version as `identity`, renders and scores under its `servedLanguage` and adds `identity` to `backend-load-complete`. `./i18n/language-tags` adds `negotiateContentLanguage`, `findClosestLanguageMatch` and `languageTagScriptLookupSequence`. Content and delivery configs without these fields behave as before.
- cb55fee: Resolve fetched stylesheet asset URLs against their stylesheet location before scoping, reject failed requests and redirects, and redact signed stylesheet URLs from diagnostics while logging the failure reason. Validate CSS resources against the host origin policy; reject @import and image-set forms that could load unchecked resources. Keep shared fetches, per-instance style cleanup, existing selector scoping and host-opted-in cross-origin stylesheet links.
- Updated dependencies [885b07e]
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
- Updated dependencies [cb55fee]
  - @pie-players/pie-players-shared@1.0.0-beta.7
  - @pie-players/pie-context@1.0.0-beta.7

## 1.0.0-beta.6

### Patch Changes

- 782d395: `session-changed` forwards a change of an element's `complete` around an unchanged session with the session and without `intent`, so a host that skips metadata-only changes still sees the element complete (PIE-1340).
- @pie-players/pie-context@1.0.0-beta.6
  - @pie-players/pie-players-shared@1.0.0-beta.6

## 1.0.0-beta.5

### Patch Changes

- f5e11b1: The item player renders math through `@pie-element/shared-math-rendering-mathjax` 0.1.7, the version `@pie-players/pie-item-list` converts TeX with, which adds the perpendicular and divide macros.
- f02f97f: `<pie-item-summary>` gains `expanded`, `strategy` and `loaderOptions`: an expanded row mounts `<pie-item-player>` near the viewport and swaps it in once loaded, with element loads aggregated and capped page-wide. `@pie-players/pie-item-player` exports `preloadItemElements`, and `@pie-players/pie-item-list/browser` is a self-contained build for CDN use.
- 5a33154: The section player's element pre-warm now loads through the item player's backend and tags, so in author mode or under a named ESM view it registers the editor and view tags its item players expect, and an author `env.mode` no longer switches it to the editor bundle while the players load delivery. `pie-item-player` exports `itemPlayerBackend` and `itemPlayerElementTags`, and `preloadItemElements` takes an `instrumentationProvider` and an `onBundleRetryStatus` option.
- Updated dependencies [e0797ec]
- Updated dependencies [db7d543]
- Updated dependencies [2dee856]
- Updated dependencies [f5e11b1]
  - @pie-players/pie-players-shared@1.0.0-beta.5
  - @pie-players/pie-context@1.0.0-beta.5

## 1.0.0-beta.4

### Patch Changes

- 6dd6280: Content language reaches the delivery channel. `Env` gains an optional
  `locale`: the BCP 47 tag the language the item's content is written in — the
  same delivery-fact channel `mode` travels, and never the interface locale. The
  item player reflects it onto its content subtree's root as `lang`/`dir`
  (canonicalized, direction from the tag), and asserts nothing when the delivery
  declares none or declares a non-tag, so a screen reader takes the content's
  voice rules and RTL content lays out right to left while the chrome keeps the
  interface locale's. `env` remains pass-through; nothing is filtered. The
  authoring-side half of the slice — hosts emitting `locale` and QTI emitting
  `xml:lang` — is still open. No listed host is affected: a host that sends no
  `env.locale` sees no stamp, exactly as before.
- 32eab13: `loaderOptions.esmCdnUrl` now covers every CDN load the players make. `<pie-print>` takes a `loaderOptions` property for its print modules; the item toolbar and the inline TTS tool load Font Awesome Free from the item player's ESM CDN; the IIFE math renderer loads its speech rules from it; and an import-map scope sends the root-path imports (`/npm/…`) inside jsDelivr-built `+esm` modules to the configured base, so a mirror serves one copy of each dependency. Adds `resolveEsmPackageFileUrl` and the `assetRoot` option of `initializeMathRendering` and `ensureItemPlayerMathRenderingReady`.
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
- 85e66f7: `interfaceLocaleContext` in `@pie-players/pie-context`, keyed
  `Symbol.for("pie.interfaceLocale")`: the host-neutral channel the PIE elements
  inside a player read the interface locale from. `pie-assessment-toolkit` and
  `pie-item-player` answer it with `{ locale, direction }` — the BCP-47 tag as
  the player's provider resolved it and its writing direction — and republish on
  a locale change and again once a lazily loaded catalog is resident. An element
  requests it with `subscribe: true`, resolves the tag against its own catalogs,
  and treats an unanswered request as `en-US`; the value only grows. This is the
  pie-players half of pie-elements-ng's interface-i18n PRD, which has elements
  stop keying their chrome on `model.language`. Additive: with no `locale` the
  answer is `en-US`/`ltr`, nothing reads it yet, and no listed host is affected.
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
- 129a41f: The toolkit's `autoplayAudio` decision reaches the item player: `<pie-item-scope>` provides it as `itemFeatureDecisionsContext`, and the item player writes a hold as `autoplayAudioHeld: true` and a grant as `autoplayAudioEnabled: true` onto the delivery models, then announces `feature-decision-applied` (`{ featureId, granted, rule, overrode? }`, once per feature). In view mode the item player removes `autoplay` attributes from item and passage markup, under `trust-markup` and a host `sanitizeMarkup` too, so audio and video start only through the model setting. `tools.policy.allowed` and `tools.policy.blocked` accept `autoplayAudio`. The `autoplay-audio-enabled` attribute no longer applies in author mode.
- 55033fa: `pie-item-player` takes `passage-layout="splitpane"` to render a stimulus passage beside the item instead of above it, stacking again below a player width of 768px. With `allowed-resize` the split gets a draggable, keyboard-operable divider. The default, `vertical`, keeps the stacked layout.
- Updated dependencies [6dd6280]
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
- Updated dependencies [a3432aa]
- Updated dependencies [129a41f]
- Updated dependencies [b6887bb]
- Updated dependencies [55033fa]
- Updated dependencies [765ddbf]
- Updated dependencies [b1f5a06]
- Updated dependencies [9d1bab9]
  - @pie-players/pie-players-shared@1.0.0-beta.4
  - @pie-players/pie-context@1.0.0-beta.4

## 1.0.0-beta.3

### Patch Changes

- 95de24f: Add `sessionCommitContext` and the item player's `idleSaveDelayMs` (`idle-save-delay-ms`), which sets how long a response editor waits for the learner to pause before committing; `0` commits on blur only. The section player takes it as `runtime.player.idleSaveDelayMs`.
- a9fb597: Image and table scroll wrappers take the node's inline vertical margins, so a table with a negative top margin is no longer clipped, and the item player keeps a wrapper a focusable region only while it scrolls.
- 66cb4d4: `registerPreloadedElements` reads an entry's `package` and `version` from the `piePackage` its `./browser/*` modules export, and defaults `tag` to the package name without its `@`, with `-` for `/`, so `{ element, controller }` registers a pie-elements-ng release that exports it. A `package` or `version` the entry also gives must match the modules, and an element module and controller module from different builds throw. Every entry's versioned tag is now validated before any is registered.
- Updated dependencies [95de24f]
- Updated dependencies [a9fb597]
- Updated dependencies [66cb4d4]
  - @pie-players/pie-context@1.0.0-beta.3
  - @pie-players/pie-players-shared@1.0.0-beta.3

## 1.0.0-beta.2

### Patch Changes

- Updated dependencies [8ca86da]
- Updated dependencies [660d0e6]
  - @pie-players/pie-players-shared@1.0.0-beta.2

## 1.0.0-beta.1

### Patch Changes

- 7a85780: Overlapping `loadFromBackend("delivery")` calls now apply only the latest, as authoring loads already did. An older response that landed last used to replace the newer session.
- 19f6a7c: The item player's loading spinner stays inside the player. Its scrim had no
  positioned ancestor, so while an item loaded, a cold bundle build's retry window
  included, it covered the whole host page at z-index 9999 and blocked host
  controls. The loading box now contains and isolates it, and reserves 120px of
  height for the ring.
- Updated dependencies [4825d4b]
- Updated dependencies [21563ca]
  - @pie-players/pie-players-shared@1.0.0-beta.1

## 1.0.0-beta.0

### Major Changes

- 956f4be: Open the 1.0 line. 1.0.0 ships first as `1.0.0-beta.N` prereleases under the `beta` dist-tag, while `latest` stays on 0.3.75. Releases stay patch-only after 1.0, breaking changes included, so pin exact versions.

### Patch Changes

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
- ef49bbe: Removes dead internal code: unused class members and module exports outside
  every package entry, the toolkit's unused tool-scope-level registration and
  tool-config error helpers, the section player's no-op `ensureDefined`
  component loaders, and stale `files` entries for assets the
  tools inline. The print player no longer logs element resolution to the
  console.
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
- 0cfb312: The stock items and passages panes space their cards 1rem apart again, as they did before the panes became their own elements; the rule sat on `:host`, which matches nothing in light DOM. Hosts A and R render the splitpane layout and see the gap. The layout elements drop the same dead `:host` rules, which never applied. `<pie-tool-sign-language>` labels follow the toolkit's interface locale in place of always rendering English, and drops its unset `i18n` property. The periodic table gives Alkaline Earth Metal its own category class in place of `alkaline-earth` plus a stray `metal`. The item-player README describes when `backend-error` fires, and the section-player README includes the tabbed layout among those that move the toolbar to the top below `narrow-layout-breakpoint`.
- 1ca251a: Backend model refreshes and `score()` now queue behind in-flight saves, and every save carries the session as it stood at its call, so an older write can no longer land after a newer one. A failed model or score request's session is resent once at the next flush, as a failed autosave already was.
- 7a27a68: Internal readability pass: comments describe the current behavior, magic
  numbers are named constants, and repeated logic is folded into local helpers.
- 3636ed7: The section controller runs `persist()` saves one at a time in call order, each with the session copied at the call, so a slow older save can no longer land after a newer one; a failed save rejects only its own caller. The item player resends a failed autosave once at the next flush (a `backend.delivery` repoint, the page going hidden, or teardown) when no later save for the same session replaced it.
- Updated dependencies [403a673]
- Updated dependencies [ef49bbe]
- Updated dependencies [ef49bbe]
- Updated dependencies [aa71a77]
- Updated dependencies [956f4be]
- Updated dependencies [e78ec86]
- Updated dependencies [7a27a68]
- Updated dependencies [db71789]
- Updated dependencies [1b0c09d]
- Updated dependencies [97a00b8]
- Updated dependencies [e31114a]
  - @pie-players/pie-players-shared@1.0.0-beta.0

## 0.3.75

### Patch Changes

- faf16b9: `components.css` no longer styles layout tables: a `.table` marked `.table-no-border` or `role="presentation"` gets no grid, full width or cell padding, so migrated items Host P renders lay out as they did under the legacy player, without a rule above the first row or tiles pushed apart. Bordered data tables keep the grid.
- aa9e608: A `.table.lrn_width_auto` in `components.css` sizes to its content again (PD-194). Migrated content Host P renders carries the class.
- 7cf309e: An image in sanitized markup that the host's stylesheet lays out as a block, such as under an `img { display: block }` reset, gets the `pie-image-scroll-block` wrapper once rendered, so no gap opens below it.
- 7400511: The `.pie-image-scroll` wrapper is inline-block, so images keep their place in a line of text or a row of images instead of each taking a line of its own. An image an element lays out as a block keeps a block wrapper, so no gap opens below it. An image wider than its column still scrolls.
- 14e53c9: `load-complete` waits for the item's elements to render, within the same
  two-second bound as the markup's math. It went out after the models were
  assigned and 60–110ms before the elements drew, so a host that reveals the item
  on it showed a half-drawn item and read its render time low. An element still
  empty once the player's DOM has been quiet for 200ms, such as a rubric shown to
  a student, counts as rendering nothing.

  Hosts P and M gate on `load-complete`, and the section player's `content-loaded`
  and `pie-loading-complete`, which Host A counts, follow it: they now arrive once
  the elements have rendered, and up to 200ms later for an item holding an
  element that renders nothing.
- 6b26e88: `load-complete` waits for the math in an item's and a passage's own markup to be
  typeset, for at most two seconds. It went out before that typeset started, so a
  host that reveals the item on it could show the markup's TeX raw for a moment,
  then typeset at a different scale from the elements' math, shifting the layout.
  A renderer that is torn down while it waits no longer emits `load-complete`.

  Hosts P and M gate on `load-complete`, and the section player's `content-loaded`
  and `pie-loading-complete`, which Host A counts, follow it: for an item whose
  markup holds math they now arrive once that math is typeset.
- 8edca42: A host that hands a mounted player a session with a different id, as a section card keyed by item id does when the next section shows the same item, no longer has the outgoing element's pending response written into the incoming session: the response is committed with the session it was given for first. An empty session with a new id now replaces the previous attempt's responses instead of being ignored, so a new attempt on the same item starts unanswered.
- 1025fba: `registerPreloadedElements` takes math asset options as a second argument,
  `{ math: { assetRoot, assetUrls, speechPath, speechLocales } }`, and writes them
  to `window["@pie-lib/math-rendering@2"].opts`, where every copy of
  `@pie-element/shared-math-rendering-mathjax` from 0.1.3 reads them as it starts
  MathJax. A host that registers elements it bundles itself, or bundles the
  adapter's npm build, sets `assetRoot`, an npm root serving MathJax's files, or
  lists each file's URL in `assetUrls`: without either, the browser build renders
  without web fonts and speech and the npm build loads no MathJax. Under `esm` the
  item player's own MathJax, now adapter 0.1.3, loads its files from the element
  CDN's npm root. Under `preloaded` the item player forwards the adapter's
  `pie-mathjax-no-asset-root` and `pie-mathjax-version-conflict` events to
  instrumentation when `trackPageActions` is on.

  Generated preloaded packages carry MathJax inside their element and player
  chunks and list each font and speech file under `dist/mathjax/npm/` in
  `assetUrls` by `new URL(…, import.meta.url)`, so every file loads from the
  package's own server, or from the host's build output when a host bundler
  processes the entry. Speech ships in English; a build config's `speechLocales`
  ships more. The generator takes elements on adapter 0.1.3 or later and no longer
  ships `dist/mathjax/load.js` or a page MathJax.

  Hosts P and R load generated packages: a set config pinning elements on an
  earlier adapter stops building until it moves, and packages already published are
  unchanged. Host M registers no math options, so the player's own markup math
  renders without web fonts or speech once it takes this release. Hosts V and A run
  `iife` and see no change.
- 296055c: `registerPreloadedElements` takes `math.inTabOrder`, a boolean it writes to `window["@pie-lib/math-rendering@2"].opts.inTabOrder`. With `true`, copies of `@pie-element/shared-math-rendering-mathjax` that read it put typeset math in the keyboard tab order as they start MathJax; unset, math stays out of it.
- ad05203: Remove deprecated surfaces.
  - `pie-item-player` drops `customClassname`, `bundleHost`, `bundleEndpoints`, `disableBundler` and `reFetchBundle`; use `customClassName`, `loaderOptions.bundleHost` and `strategy="preloaded"`.
  - `pie-item-player` drops `updateElementModel()`; reassign `config` instead.
  - `scorePieItem` drops `outcomeArguments` and always calls `outcome(model, session, env)`.
  - The backend client no longer strips a trailing `/api` from `baseUrl`; pass the origin.
  - The Desmos provider throws at initialization without an `apiKey` or `proxyEndpoint` instead of requesting the unkeyed script.
  - `tools.providers.tts` reports `tools.unknownProviderKey`; the `tools.removedProviderKey` diagnostic is gone.
- 880bb53: Under a color scheme, `components.css` overrides the colours authored into
  content that PIE elements mark (PIE-1119): ink and borders take the scheme's
  text and border colours, a near-white fill turns transparent, and any other fill
  inverts to the scheme's ink with its content in the scheme's page colour. The
  default theme keeps authored colours. Host R, the one host that sets a scheme,
  sees authored colours follow it; a host whose own scoped copy sits inside the
  scheme root gets the same, one whose scheme root is outside its scope does not.
- 3725209: The `.table` grid rules (`.table`, `.table-bordered`, `thead`, `tbody + tbody`)
  in `components.css` now paint `--pie-text`, where they used a 15% mix of it.
  The mix measured 1.41:1 on white, short of the 3:1 SC 1.4.11 requires for a
  grid rule against the page. `--pie-text` is held to 4.5:1 against the page, so
  the rules clear 3:1 on every theme and scheme. Authored tables using these
  classes show text-coloured rules where they showed faint grey ones. Under a
  color scheme, the rules around a filled cell the scheme inverts take its page
  colour, so adjacent filled header cells stay apart.

  Consumer impact: Host V loads its own copy, scoped to its item container. Its
  item tables get the stronger rules once it upgrades `pie-theme`; until then they
  keep the fixed `#dee2e6` grey used before 0.3.66.
- d9f56e8: The toolkit root exports 185 names instead of 326: the names only tool packages use moved to `./tools/registration`, and the names nothing imports are removed, among them the backend activity-session adapters, the item loader and the session-storage helpers. The TypeScript examples in the READMEs match the current API.
- Updated dependencies [7cf309e]
- Updated dependencies [7400511]
- Updated dependencies [14e53c9]
- Updated dependencies [53940c9]
- Updated dependencies [6b26e88]
- Updated dependencies [f5465e5]
- Updated dependencies [8edca42]
- Updated dependencies [c6b509c]
- Updated dependencies [1025fba]
- Updated dependencies [296055c]
- Updated dependencies [6f57b31]
- Updated dependencies [ad05203]
- Updated dependencies [4e9913f]
- Updated dependencies [cdc3dd7]
- Updated dependencies [dcc7375]
- Updated dependencies [78491f2]
- Updated dependencies [7aeddb9]
- Updated dependencies [3ac0028]
- Updated dependencies [d7c46ac]
- Updated dependencies [1ec8e34]
- Updated dependencies [8122e1e]
- Updated dependencies [bcba901]
- Updated dependencies [d9f56e8]
- Updated dependencies [55d97fd]
  - @pie-players/pie-players-shared@0.3.75

## 0.3.74

### Patch Changes

- 30a037f: `validateModels()` handles the field → message map PIE controllers return
  (PIE-1083). Each validated model is `{ ...model, errors }`, where the map's
  messages used to overwrite model fields such as `prompt`; `hasErrors` is true when
  any map is non-empty, with ebsr's `partA` and `partB` checked separately; and each
  configure element receives the errors as `model.errors`, so its inline messages
  render. `validatedModels` entries no longer carry a `validation` field.
- 8b24361: Boolean attributes on the custom elements read `"false"`, `"0"`, `"off"` and
  `"no"` as false instead of treating any present value as true, so
  `trust-markup="false"` no longer skips sanitization.
- cbfd88f: Chunks built from other workspace packages are named the same whichever
  checkout builds them.
- 8b24361: The players install no global content stylesheet when the host already loads
  its own copy, scoped or not, and remove theirs when a host copy arrives after
  them. `<html data-pie-content-styles="host">` still opts out explicitly.
- 2127eaa: `components.css` rules keyed on KDS classes, MathJax output or legacy content
  classes such as `.frac` and `.noprint` apply document-wide again, so authored
  markup an element portals to `<body>`, such as an inline-dropdown's choices,
  keeps its KDS fractions and MathJax glyph fixes. Bare tag and framework-class
  rules stay inside `[data-pie-content]`.
- 549de08: `components.css` styles authored content inside a `[data-pie-content]` element
  only, which `pie-item-player` and `pie-print` set on the root they render into.
  Its bare `h1`–`h6`, `table`, `th`, `.table` and `.center` rules no longer
  restyle the host page. A host that renders authored markup outside a player
  adds `data-pie-content` to that container to keep the styles there. A host
  copy confined with `@scope (…)` keeps working when its scope root contains the
  player.
- 377146f: An item holding an element whose package has no controller, such as a legacy
  `@pie-element/protractor`, loads under `client-player.js`, where it failed with a
  player error. The element renders the model it is given, as `<pie-player>` passed
  it through.
- 5fb7902: When the elements that did not register all failed to load, the item player
  reports `player-error` at once instead of after the registration timeout. The
  error's detail carries a `cause` that names each element and why it failed, such
  as the module URL that did not load.
- 549de08: `pie-item-player`, `pie-item-player-session-debugger` and `pie-theme` are in
  `HTMLElementTagNameMap`, so `document.createElement` returns them typed.
- 3ccab31: The `esm` strategy loads in Firefox on pages where it rejects the player's
  import map: after the page's first module load, or when the page already has
  one. The player detects the rejected map and loads the elements through a
  bundled es-module-shims in shim mode; browsers that apply the map load natively
  as before. A page that runs its own es-module-shims must run it in shim mode.
- b072a44: `strategy="esm"` works in a webpack-built host. Webpack compiled the runtime
  `import()` of each element, controller, runtime-support and print-element URL
  into an empty module context, so every load failed with
  `ITEM_PLAYER_LOAD_ERROR` and the build warned "Critical dependency: the request
  of a dependency is an expression". Those imports now carry
  `/* webpackIgnore: true */` beside `/* @vite-ignore */`.
- 0e8e8df: Under esm URL resolution, an element that declares `pie.browserEditorRuntime`
  loads its editor-runtime variant, and the page's editors share one Tiptap and
  ProseMirror from `@pie-element/shared-editor-runtime`, mapped once per page. An
  element that runtime cannot serve, or whose variant fails to load, loads
  `./browser/*` and is reported as a shared-dependency conflict. A package that
  does not publish the requested view, such as match-list's `./browser/author`,
  now fails alone with that missing export, and the other elements in the load
  still register.
- 223f00a: With the ESM strategy, the players on a page share one request for each element
  package's `package.json`. A request that fails is dropped, so the next load
  retries it.
- 9a932d5: `strategy="esm"` and `strategy="preloaded"` no longer load the MathJax 3
  math-rendering module (PIE-1096). Preloaded elements are ESM builds, which bring
  their own renderer, so the item player and the section player's preload install
  `window["@pie-lib/math-rendering"]` only for IIFE bundles. A generated
  `@pie-players/pie-preloaded-player` build now bundles ESM elements too and
  installs none; builds already published carry IIFE elements and still install it
  in their own entry. Importing `@pie-players/pie-item-player` no longer starts
  that load either, so a host that loads IIFE element bundles itself must await
  `ensureItemPlayerMathRenderingReady()` before the first bundle evaluates.

  Under `esm` and `preloaded` the elements therefore typeset with MathJax 4, which,
  outside a generated build, loads with its New Computer Modern fonts from
  `cdn.jsdelivr.net` whatever `esmCdnUrl` names,
  where the player's MathJax 3 took its fonts from `unpkg.com`. A page that cannot
  reach jsDelivr renders no math. A CSP lists that origin in `font-src`, and in
  `script-src` unless it uses `'strict-dynamic'`.
- 25fd8d8: Loading a second copy of a player or tool into a page that already registered
  its custom elements no longer throws. The copy that registered a tag first keeps
  rendering it, the rule `pie-item-player` and the toolkit's elements already
  follow.
- adc3da6: A hosted item player no longer runs element controllers in the browser
  (PIE-1070). It rendered and scored through any controller in the shared
  registry, so with the `esm` strategy, which loaded controllers whether or not
  the player was hosted, `model()`, `createCorrectResponseSession()` and
  `provideScore()` ran client-side; a registered controller also ran over the
  models a backend refresh or `updateElementModel()` handed a hosted player. A
  hosted player now renders the server's models and scores nothing locally, as it
  already did with `iife`, and hosted `esm` loads no controllers. A
  `<pie-item-player>` with `backend.delivery` enabled defaults `hosted` to true,
  as the section player already did. A host that runs `hosted` with `esm` and
  relied on browser-side models has to supply server-processed ones.
- e40a2a6: IIFE math no longer nests on re-render when a legacy element bundle shares the
  page (PIE-1142). Installing the default math renderer now also creates the
  MathJax 3 instance that every copy of `@pie-lib/math-rendering` typesets
  through, so a bundled copy without the assistive-MathML guard, such as the one
  in `@pie-element/multiple-choice` 9.9.1, can no longer create it. A renderer set
  with `setMathRenderer`, or an instance already on the page, is left alone.
- 39b2c16: On a page with no math renderer, under `esm` and `preloaded`, the item player
  typesets the math in an item's and a passage's own markup on a MathJax 4.1.3 of
  its own, where that math had stayed as authored. It is the browser build of
  `@pie-element/shared-math-rendering-mathjax`, imported on the first markup that
  holds math, and leaves `window.MathJax` and `window["@pie-lib/math-rendering"]`
  alone. Its chunks add about 2.9 MB to the item player and to the section
  player's browser build; Host M, which inlines every dynamic import into one
  module, carries them and evaluates them at startup, as it does the elements'
  copies. Generated `@pie-players/pie-preloaded-player` builds serve the engine's
  fonts and speech data from `dist/mathjax/npm/`, so Host P renders that math with
  nothing loaded from jsDelivr.
- dba059f: The item player typesets the math in an item's and a passage's own markup,
  outside every element, which `<pie-player>` typeset and `<pie-item-player>` left
  as raw TeX. It hands the page's math renderer only the markup around the
  elements, so no element's content is typeset twice: under `iife` the renderer
  the player installs, under `esm` and `preloaded` one the host installs.
- 937fd1c: A controller's write-back of derived session state, such as a shuffled choice
  order, no longer dispatches a `session-changed` of its own without `complete`,
  `component` or `elementId`, so it no longer reaches a section as an
  `item-session-data-changed` without `complete`. The player's `session`
  container holds it at once, and the next `session-changed` carries it with the
  announcing element's `complete`.
- 7d99003: `<pie-item-player>` forwards an element's `session-changed` only when its
  `complete` or its session changed since that element last announced. An element
  that announces whenever it is handed its session no longer produces a second
  event at load, and no longer re-announces its unchanged `complete` after another
  element's response, which let a multi-element item's completion follow whichever
  element announced last.
- 580cc7b: `<pie-item-player>` forwards the `session-changed` an element dispatches from its
  `session` setter during load as its own canonical event; the element's raw event
  used to reach the host. A second element's `session-changed`, or a second
  `model.updated`, in the same task is no longer dropped.
- 0d36cde: The item player's own MathJax takes the explorer highlight, the selection outline and the
  speech, braille, magnifier and tooltip regions from the `--pie-*` theme tokens, as the
  elements' copies of `@pie-element/shared-math-rendering-mathjax` 0.1.2 do.
- a4f73f6: New opt-in `sessionSnapshot` config on `pie-item-player` writes each committed session to device storage and offers it back through `session-snapshot-available` and `getPendingSessionSnapshot()`. A snapshot is never applied, since on a shared device a stored draft is indistinguishable from a previous student's. It requires a delivery `sessionId` or an explicit host-supplied `key`.
- aa58883: A host build that inlines dynamic imports, as Vite through 7 does with
  `inlineDynamicImports`, no longer sets the player's bundled MathJax 3 up as the
  bundle loads. That setup threw on a page already running MathJax 4, and on a
  page without MathJax it left a MathJax 3 global that PIE's MathJax 4 renderer
  reports as a version conflict. MathJax 3 now sets up when the IIFE strategy
  first needs it, as it does when the chunk loads separately.
- 6859fb7: With `trackPageActions` on, the ESM loader forwards the `pie-mathjax-version-conflict`
  event that PIE's MathJax 4 renderer dispatches when a page also runs MathJax 3 to the
  instrumentation provider, as a `pie-mathjax-version-conflict` event carrying `condition`
  and `docsUrl`. Each provider tracks an event once however many players load on the page.
- fa3ade0: The vendored module shim no longer breaks webpack builds that run source-map-loader over node_modules, such as Angular development builds.
- a0408d4: The New Relic provider looks the browser agent's API up on every call, on
  `window.newrelic` or `window.NREUM`, instead of once in `initialize()`, so a
  provider initialized before the agent loads sends once it arrives. A
  `window.newrelic` whose `noticeError` or `addPageAction` is not a function no
  longer counts as the agent.

  This adds volume for a host that enables `trackPageActions` without naming a
  provider and whose agent can load after the first player: on those pages the
  item player's runtime errors, and the resource page actions and errors of items
  started before the agent, now reach its New Relic account from the agent's
  arrival on.
- f5d1b01: A removed `pie-item-player` no longer writes a model or session into its
  elements. The teardown commit re-ran the element update after the elements had
  unmounted, and elements released before PIE-703 threw React error #409 on that
  write, which a host on another origin sees as "Script error.".
- 63b75e6: The overwide image and table wrap no longer runs in author mode, and leaves
  content inside a `contenteditable` editing host alone. In a ProseMirror editor
  holding an image, such as a configure editor or extended-text-entry's response,
  the wrap and the editor undid each other continuously, logging over a thousand
  DOM mutations a second on an idle page.
- 549de08: `player-error` carries `recoverable`, `true` when the item stays usable after a
  failed update or controller, and its detail is exported as
  `PieItemPlayerErrorDetail`.
- cadfcf9: With `strategy="preloaded"`, content can author a package under another base tag
  than the page registered it under, such as `multiple-choice` for a package
  registered as `pie-element-multiple-choice`. Before asserting, the item player
  and the section player's pre-warm define each such versioned tag from the
  registered element, with its controller and bundle type, through
  `defineAuthoredPreloadedTags` in `@pie-players/pie-players-shared/loaders`. A tag
  whose package the page did not register still fails `assertRegistered`.
- 69f0b76: Load a generated `@pie-players/pie-preloaded-player` build into a page that
  already registered `pie-item-player`, which is what a host running the section
  player presents (PIE-1070).

  The build's own copy of the item player redefined the tag, threw
  `NotSupportedError` and rejected the build's initialization. The item player
  now registers only through `definePieItemPlayer`, which leaves a registered tag
  alone, and the generated entry skips fetching its copy when the tag is taken.
  Whichever copy registered `pie-item-player` first renders the build's elements.
  `definePieItemPlayer(tagName)` also registers a working element under a custom
  tag.
- 2be7868: Add `registerPreloadedElements` (PIE-1070): a host that bundles the
  `./browser/delivery` modules of pie-elements-ng ESM builds registers them for
  the `preloaded` strategy without a generated `@pie-players/pie-preloaded-player`
  build, passing each package's `./browser/controller` module for a player that
  is not hosted. Only pie-elements-ng ESM builds publish those subpaths. It is
  exported from `@pie-players/pie-players-shared/loaders` and from the new
  `@pie-players/pie-item-player/preloaded`, which also exports
  `ensureItemPlayerMathRenderingReady` without defining the player. Registration
  takes exact versions only and one version per package, and a player that is not
  hosted warns about each preloaded tag registered without a controller.
  `ElementAssertionError` names the tags each missing tag's package is registered
  as.

  Generated preloaded builds register through that entry and install the item
  player's own math renderer, keeping one the page already has, so a build's
  `dist/` tree carries `preloaded.js` in place of `math-rendering.js`. The
  session debugger takes `hosted`, `runtimeSupportCheck` probes only under
  `strategy="esm"` through the configured CDN provider, and the ESM import map
  skips specifiers the page already maps.
- cd183fa: Removes public surface that no package or known host uses: from the
  players-shared root, the player-initializer helpers (`initializePiePlayer`,
  `fetchItemData` and the rest of that module, which also left `./pie`), the
  debug-panel persistence helpers and `QuestionEntity`; from its `./types`, the
  CMS-era types (`QuestionEntity`, sessions and scores, organizations and users,
  sanctioned versions, standards and blueprints); from the assessment toolkit, `loadAssessmentSession`,
  `saveAssessmentSession` and `getAssessmentSessionStorageKey`; and the unused
  `item-name` attribute of `<pie-item-player-session-debugger>`. The section
  instrumentation map drops `pie-section-session-changed` and
  `pie-section-composition-changed`, which never fired. `PieController.model()`
  now declares the `updateSession` argument the player passes, typed as
  `PieUpdateSession`.
- a38056b: Unused exports are removed. The toolkit's `./tools/client` subpath keeps only the
  calculator types: the legacy tool, accommodation, item-variant and
  response-component types, the `ToolCategory` enum and `responseDiscovery` are
  gone, and the `ToolCoordinator` and `HighlightCoordinator` constructors take no
  argument. `pie-players-shared` drops `isPassageEntity`, `isPrerelease`,
  `formatVersion`, `SessionChangedEvent`, `SessionChangedDetail`, `LoadResponse`,
  the `Tracker` types, `BUILDER_ORIGIN_URL`, `renderMath`, the sanitizer test
  resets and the renderer argument of `initializeMathRendering`; `setMathRenderer`
  is the way to supply a renderer. The item player drops the `BackendScope` and
  `BackendEventDetail` types.
- 140d39b: `resolveInstrumentationProvider()` from `@pie-players/pie-players-shared/pie`
  declares the `InstrumentationProvider | undefined` it always returned, in place
  of `unknown`, so a caller can use the result without a cast or a structural
  `isInstrumentationProvider` check.
- da9e2f7: `LoaderConfig.instrumentationProvider` accepts `null`, the documented way to
  disable instrumentation, so a TypeScript host can write it without a cast. The
  item player's resource monitor now sends to the provider its player resolves
  from `loaderConfig`: `null`, or a value that fails the `InstrumentationProvider`
  contract, turns its reporting off, and with `trackPageActions: true` and no
  provider named it shares the default New Relic provider. It built a New Relic
  provider of its own before, so with `trackPageActions: true` a `null` or invalid
  provider still reported resource loads and failures through `window.newrelic`.
- 8a8b932: An item in a section is complete when every element of it that has reported its
  completion is complete; the element that reported last used to decide.
  `<pie-item-player>`'s `session-changed` carries the announcing element's model
  id as `elementId`, and the section controller's `item-session-data-changed` and
  `item-session-meta-changed` carry it too.
- ec632eb: The section player's pre-warm now loads and asserts the view its item players
  render. The `preloaded` pre-warm aligns authored element versions to the page's
  registrations before asserting them, as the item player does, and a preloaded
  author section asserts the `-config` tags; the ESM pre-warm honours
  `loaderOptions.view`, `loaderOptions.loadControllers` and author `mode`; and a
  hosted IIFE player's pre-warm skips controllers. A failed `preloaded` pre-warm
  reports an `element-preload` framework error, and a rejected pre-warm shows an
  error in place of the loading message. The `interactive` stage and
  `pie-loading-complete` wait for the pre-warm, and a partial `policies` object
  takes defaults for its unset fields. Both players share
  `alignPreloadedElementVersions` and `resolveLoadControllers`, exported from
  `@pie-players/pie-players-shared`.
- ff7c2bc: Deliver a pending `session-changed` when focus leaves `pie-item-player`, so a host acting on the click or key that moved focus already has the response and the section-switch commit finds nothing left for that item. Every item-player `session-changed` now carries `component` and `complete`; a passage shell keeps its raw `session-changed` inside, like the item shell; and a session restored without `complete` is complete when it holds a response.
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
- b2476be: These packages no longer declare dependencies that their builds inline or never
  import, so installing them installs fewer packages. A host that imports one of
  those packages itself, such as `@pie-players/pie-theme`'s stylesheets, declares
  it in its own `package.json`.
- Updated dependencies [30a037f]
- Updated dependencies [8b24361]
- Updated dependencies [8b24361]
- Updated dependencies [377146f]
- Updated dependencies [5fb7902]
- Updated dependencies [3cb91c5]
- Updated dependencies [3ccab31]
- Updated dependencies [b072a44]
- Updated dependencies [0e8e8df]
- Updated dependencies [223f00a]
- Updated dependencies [05845a3]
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
- Updated dependencies [a2a97eb]
- Updated dependencies [2be7868]
- Updated dependencies [cd183fa]
- Updated dependencies [a38056b]
- Updated dependencies [140d39b]
- Updated dependencies [da9e2f7]
- Updated dependencies [fbb61b6]
- Updated dependencies [da37ba4]
- Updated dependencies [771def2]
- Updated dependencies [8a8b932]
- Updated dependencies [ec632eb]
- Updated dependencies [ff7c2bc]
- Updated dependencies [5a0bcb1]
- Updated dependencies [22bcd83]
  - @pie-players/pie-players-shared@0.3.74

## 0.3.73

### Patch Changes

- e2fd6b8: Guarantee that a committed response reaches the host before its element stops
  existing (PIE-1058).

  A delivery element coalesces its `session-changed` dispatch, so a response the
  learner had finished entering could be dropped when the element was discarded
  inside that window, with no event at all for a host to detect.

  `pie-players-shared` adds `commitPendingSessions(root)`,
  `bindPageLifecycleCommit()` and `noteSessionBaseline`/`noteSessionObserved`. The
  item player commits on a `config` change, on `visibilitychange` to `hidden`, on
  `pagehide` and on destroy; the section player commits on shell teardown and
  before navigation, `updateInput()` and `persist()`. Every commit carries
  `detail.sessionCommitReason`, and nothing is announced unless it changed since
  the host last heard. No element version is required.

  Hosts listening on `<pie-item-player>` or `document` need no change, except when
  they unmount the player themselves, which calls
  `commitPendingElementSessions()` first. A host supplying its own
  `backend.delivery` client forwards `requestOptions.keepalive` to `fetch`. Hosts
  that added DOM-level dirty-tracking workarounds can remove them.

  `docs/prds/session-commit-on-teardown.md` records the contract.
- 83d30e3: Restore two behaviours hosts had from the legacy players, so moving from
  `<pie-player>` or the fixed player to `<pie-item-player>` and
  `@pie-players/pie-preloaded-player` changes nothing but the server support.

  The `session` property is live again. `<pie-player>` pushed an entry per model
  into the host's own `session.data` through `findOrAddSession` as the item
  rendered, and the element then mutated that entry in place, so a host read the
  response off its own object. `ItemController` owns the session here, so the
  player projects onto the host's container instead: an entry per model at
  `load-complete`, then each change written into that entry before
  `session-changed` is dispatched, so a host reading the property inside its own
  handler sees the response. The projection runs one way and never reads the
  container back after the first load. The array and the entry objects keep their
  identity, for a host holding a reference into `data`, and entries the player did
  not produce are left alone, so a section-level container spanning several items
  stays intact. `detail.session` is unchanged and remains the authoritative
  payload. `pie-players-shared` exports `projectSessionIntoHostContainer` and
  `ensureHostSessionEntries` for a player that owns its own host contract.

  Quiz Engine's PIE item element read `session.data` this way and saw an empty
  array after its move to the preloaded player, on plain `multiple-choice`.

  The preloaded player announces its load the way
  `@pie-framework/pie-fixed-player-static` did: `PiePlayerLoadEvent` on
  `document` with detail `PIE-Fixed-Player-Load-Complete`, a matching
  `performance.mark`, and `window.pieFixedPlayerLoaded` for a host that
  initializes after the player and misses the dispatch. A failed initialization
  dispatches `PIE-Fixed-Player-Load-Failed` before the error propagates, as it did
  there. Star listens for this signal.

  `resolveUrl` in the built-in `pie-api` client now collapses a doubled `/api`.
  `<pie-api-player>` carried that segment in its `host` and left it out of its
  paths; this client does the reverse, so a host pasting its old `host` into
  `baseUrl` requested `/api/api/player/load`. A base ending in `/api` and a path
  starting with `/api/` resolve to one. A backend that really serves `/api/api`
  leaves `baseUrl` at the origin and puts the whole path in `endpoints`.

  The section player hands each embedded item player a copy of the item session
  rather than the composition's object, and `EMPTY_ITEM_SESSION` — the one object
  that stands in for every item with no session yet — is frozen. Without both, a
  live host container would write one item's entries into another item's session
  and into what `persist()` saves. `projectSessionIntoHostContainer` and
  `ensureHostSessionEntries` refuse a frozen container or a frozen `data` array for
  the same reason.

  One legacy behaviour is deliberately not restored: `<pie-player>`'s
  `responseCompleted` event, which that component declares and never emits.
- Updated dependencies [e2fd6b8]
- Updated dependencies [83d30e3]
  - @pie-players/pie-players-shared@0.3.73
  - @pie-players/pie-theme@0.3.73

## 0.3.72

### Patch Changes

- Updated dependencies [249af7f]
  - @pie-players/pie-theme@0.3.72
  - @pie-players/pie-players-shared@0.3.72

## 0.3.71

### Patch Changes

- 181b124: Resolve Speech Rule Engine's XML dependency to `@xmldom/xmldom` 0.9.12 for
  workspace builds, fixing GHSA-6gmq-8vp8-gcm6. Keep the existing Speech Rule Engine
  version and math-speech API. The workspace override prevents future installs
  from selecting an affected XML version, and rebuilt player/tool bundles use
  the patched dependency.

  Consumers resolving Speech Rule Engine as an external dependency must also
  refresh their own lockfile to `@xmldom/xmldom` 0.9.12 or newer on the 0.9 line;
  workspace overrides are not inherited from the published toolkit package.
- Updated dependencies [10b34c8]
- Updated dependencies [69f354e]
- Updated dependencies [6c089fd]
- Updated dependencies [ee795c8]
  - @pie-players/pie-theme@0.3.71
  - @pie-players/pie-players-shared@0.3.71

## 0.3.70

### Patch Changes

- e3169f8: Keep item-player styles and custom math renderers authoritative.

  Same-origin external styles now receive a private scope per default player
  instance. Concurrent requests for one stylesheet share only the in-flight
  fetch; style nodes are materialized per scope and released with their player.
  Explicit custom classes and opted-in cross-origin link loading keep their
  existing behavior.

  Default math initialization no longer overwrites a custom renderer installed
  while its dynamic import is in flight.
- b544a28: `pie-item-player` now reports when correct responses are populated.

  `add-correct-response`, `env` and `mode` are public attributes on
  `<pie-item-player>`, so any page script can set them, and `populateCorrectResponses`
  escalates internally to `role: "instructor"` to generate the answers. With the
  default `hosted={false}`, the player loads a `client-player.js` bundle, so the
  controllers and the answer key are in the browser. A learner can therefore reveal
  correct answers from the console.

  No gate is added, because none is available at this layer. A legitimate preview
  (`mode="view"`, `role="student"`, controllers client-side — a shape real hosts
  ship) is indistinguishable from a tampered delivery from inside the player, so
  any check strict enough to stop the second breaks the first. In-page code has
  full authority over in-page state; the boundary is `hosted="true"` /
  `player.js`, which keeps the controllers and the answer key server-side.

  What is available is detection. The player now emits
  `correct-responses-populated` whenever correct responses actually reach the
  session, carrying `itemId`, `mode`, `role`, `bundleType`, `populatedCount` and
  the `config.models[].element` names — never session entries, since those hold the
  answers and this payload reaches a host's telemetry provider. A host that did not request correct
  responses in that context can treat the event as tampering and act server-side.

  The item player also gains the instrumentation bridge the section, toolkit and
  assessment players already have; it previously resolved an instrumentation
  provider only to pass it to the loader, so nothing it emitted itself reached
  telemetry. `ITEM_INSTRUMENTATION_EVENT_MAP` maps this one event to
  `pie-item-correct-responses-populated`. The item player's other events stay off
  the bridge deliberately: `session-changed` carries learner responses, and
  forwarding response data to telemetry by default is a host's decision.

  Additive. No existing event, attribute or default changes.
- Updated dependencies [e8ab025]
- Updated dependencies [9868ee1]
- Updated dependencies [e3169f8]
- Updated dependencies [b544a28]
- Updated dependencies [8b4e0e4]
- Updated dependencies [ab1b1a9]
- Updated dependencies [f10fa7d]
- Updated dependencies [3d6acc6]
- Updated dependencies [47ae660]
- Updated dependencies [c9267e5]
- Updated dependencies [da5b9da]
  - @pie-players/pie-players-shared@0.3.70
  - @pie-players/pie-theme@0.3.70

## 0.3.69

### Patch Changes

- Updated dependencies [01eb0f9]
- Updated dependencies [8bb668b]
- Updated dependencies [3deb7a2]
- Updated dependencies [3017425]
  - @pie-players/pie-theme@0.3.69
  - @pie-players/pie-players-shared@0.3.69

## 0.3.68

### Patch Changes

- f71c7c1: Let a host override the content's autoplay decision through an
  `autoplay-audio-enabled` attribute on `<pie-item-player>`.

  `autoplayAudioEnabled` is a model field the Learnosity → PIE transform derives per
  item from its `rli-kas:STARcollection` tag, and the imported value was the only
  answer available at delivery time. The prop is tri-state. Left `undefined` — the
  default, and what every host gets without opting in — `applyAutoplayAudioOverride`
  returns the same object identity and the config reaches the elements untouched. Set
  to `true` or `false`, the value is written onto every entry in `models`, including
  entries that never declared the field, so one host answer covers the whole item and
  the player stops distinguishing "the content said false" from "the host said false".

  It runs inside `prepareConfigEntity`, after `normalizePreloadedElementVersions` and
  before `makeUniqueTags`, so a stimulus item's passage config is covered on the same
  terms as its item config. Changing the prop re-enters `loadConfig` rather than
  mutating a mounted element; the session controller is keyed by item id and is not
  reset on that path, so a toggle mid-item does not discard responses.

  The override is host surface, not a PNP policy id — it claims no AfA support token
  and reads nothing about the learner, so it does not foreclose the per-program answer
  `docs/prds/audio-accommodations.md` argues for. That PRD leaves open whether
  runtime-adjustable autoplay is required at all: its position is that autoplay goes
  both ways _by program_, which makes `MapLearnosityToPieOptions.autoplay.byCollection`
  in `pie-api-aws` the natural home and costs PIE nothing. The two paths coexist —
  with the prop unset the transform's answer stands unchanged — so whether the
  requirement is genuinely runtime-adjustable is still a product decision this does
  not settle.

  Covered by `packages/item-player/tests/autoplay-audio-override.test.ts`.
- 5de2375: Scale the learner-facing text that sits outside the scaled content hosts.

  `font-sizes.css` scales `pie-item-shell`, `pie-passage-shell` and
  `pie-item-player`, and text inside them that inherits its size follows. Five
  declarations did not, and four of them are text a learner reads: the item and
  passage card titles, the formative status line carrying tries-remaining and
  correctness, the item player's build warning, and the tabbed layout's tab labels.
  At the 175% preset the item body grew and those stayed put.

  The cards are the reason inheritance was never going to cover it — a card _wraps_
  the shell that gets scaled, so nothing above these rules carries the scaled size.
  Each now reads `--pie-font-scale` directly, root-relative rather than as an `em`
  factor, because the scaled hosts nest inside the cards and an `em` factor would
  compound a requested 1.25 into 1.56.

  The tab label was a hard `12px`, the last pixel type size in the content path. It
  ignored the accommodation and the reader's own browser font size together, so tab
  labels stayed 12px beside body text at 175%. It is `0.75rem` now — the same 12px
  at a default root, diverging only for a host that moves the root size, which is
  what using rem is for.

  Nothing changes when no host opts in: `var(--pie-font-scale, 1)` resolves to 1 and
  every one of these renders exactly as before.

  Tool and debug chrome is deliberately excluded. An accommodation applies to what
  the learner reads, and a calculator keypad growing with the passage is a layout
  problem rather than an accommodation.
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
- 55016b5: Fold the player error banners into the palette when a colour scheme asks for one.

  The three banners — two in `players-shared`'s `PieItemPlayer`, one in
  `pie-item-player` — were painted with a pinned `#d32f2f` edge, `#ffebee` fill and
  `#c62828` ink. That was never a contrast failure, since fill and ink were pinned
  together and measure about 6.2:1 wherever they render. It was a palette failure: a
  learner on White on Black or Yellow on Navy met a pale pink box in the middle of
  the scheme they chose in order to be able to read the screen.

  All three now use `--pie-fixed-hue-collapse`, exact at 0% for every Base Theme and
  folded at 100% for every scheme. The collapsed ink is `--pie-text`, not
  `--pie-incorrect`: the error hue against this tint drops to 4.14:1 under Black on
  White, where the page's own ink holds at 6.18:1 or better on all ten schemes. That
  pair is now a declared contrast relationship, `incorrect feedback surface text`, so
  `assertCanonicalThemeDefinitions` keeps it true for any scheme added later rather
  than it having been measured once.

  `--pie-incorrect-secondary` is a tint of the page, roughly 1.1:1 from it, so the
  collapsed banner reads as a banner by its `--pie-incorrect` edge — which clears
  4.53:1 against every scheme's page. This is the division of labour the periodic
  table's collapsed cells already rely on.

  The colours moved out of the inline `style` attributes into each component's
  `.pie-player-error` rule. An inline declaration outranks any stylesheet, so a host
  could not have restyled the banner without `!important`; it now behaves like the
  rest of the players' chrome.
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
- 9631742: Move the backend delivery and authoring state machine out of `PieItemPlayer.svelte`
  into `src/backend/orchestrator.svelte.ts`, and load the built-in pie-api transport
  on demand.

  No behaviour change. The custom-element surface — 45 props, the imperative
  `loadFromBackend`/`saveSession`/`score`/`saveContent`/`releaseContent` methods, and
  the `backend-*` event payloads and their emission order — is identical; the exported
  methods are now one-line delegations to the orchestrator.

  The component was carrying 233 lines of backend orchestration spread across most of
  its length: two config/session overrides, five signature and generation counters,
  three request-token race guards, four effects and the autosave debounce, none of
  which render anything. `createBackendOrchestrator` owns that state and takes getters
  over `backend`, the two configs, `env` and the session container plus three
  callbacks — run the element-load pipeline, dispatch a player event, commit refreshed
  models to the rendered elements. Those three callbacks are the whole DOM contract:
  the module imports neither the renderer, the element loader nor the style scoping, so
  the component keeps sole ownership of the DOM and the orchestrator is readable
  without it. The config selectors stay statically imported, because the signature
  computations that drive the effects are synchronous reads over the backend config
  object.

  `stableStringifyForKey` moves to `src/utils/stable-stringify.ts`: the component's
  config and renderer keys and the orchestrator's session signatures have to agree on
  what "unchanged" means, and a copy in each would let them drift.

  `pie-api-client.ts` is dead weight for any host that supplies its own
  `delivery.client`, and every call site was already async, so `delivery.ts` and
  `authoring.ts` reach it through `await import("./pie-api-client.js")`. It leaves the
  entry for its own chunk — the endpoint table, token resolution and fetch wrapper are
  no longer in `dist/pie-item-player.js`. Not a meaningful size win at ~3 KB gzipped
  against a 51 KB entry; it is the boundary that matters, in that the transport a host
  has replaced is now provably unreferenced.

  Covered by the existing backend unit tests and the backend delivery, section,
  authoring-contract and authoring-media e2e specs.
- 27284f8: Remove four duplicated public surfaces. Each was audited against all three
  consumer checkouts first; none of the removed names is consumed by any of them.

  **The toolkit's forked `DesmosCalculatorProvider` is gone** from the
  `./tools/client` subpath. `@pie-players/pie-calculator-desmos` owns that class,
  and the toolkit's own runtime path already instantiated _its_ copy — the fork was
  reachable only as public API. The two were not interchangeable: the canonical
  provider takes `initialize({ apiKey, proxyEndpoint, onTelemetry })` and documents
  `proxyEndpoint` as the way to keep the key server-side, while the fork accepted
  only `{ apiKey }` and otherwise read `process.env.DESMOS_API_KEY` or
  `window.PIE_DESMOS_API_KEY`. So the published subpath offered the one variant with
  no server-side key path, and a host serving a Desmos proxy endpoint could not use
  it. `tool-calculator-desmos`'s setup docs now point at the canonical package and at
  `proxyEndpoint` rather than at a bare key.

  **`TTSToolConfig` is now defined in terms of `TTSRuntimeSettings`** instead of
  redeclaring its 23 fields. They had drifted in both directions, which is how
  `mathTokenHighlighting` came to be honoured at runtime while being unnameable on
  the coordinator's public `ensureTTSReady` except through an index signature. It is
  nameable now, along with `showSingleSpeedOption` — the change is additive on the
  host-facing surface and removes nothing. It is an intersection rather than an
  interface because `ToolConfig.provider` is `unknown` where the runtime settings
  narrow it to the three provider ids, and an interface cannot inherit a member two
  parents type differently.

  **`AuthoringValidationResult` is re-exported from `pie-item-player`** rather than
  redeclared there. The local copy widened `validatedModels` to `any[]` while
  `validateModels()` is implemented against `players-shared`'s
  `Array<PieModel & { validation?: unknown }>`, so a consumer typing against this
  package lost the model typing the implementation actually returns. The name still
  exports from here; only its precision changes.

  **The `highlighter` capability is removed** from `default-tool-loaders`, along with
  `highlighterToolRegistration`. It mounted `pie-tool-annotation-toolbar` through the
  same loader as `annotationToolbar`, carried the same `"Highlighter"` name and
  `highlighter` icon, and was placed at the same four levels, so an exhaustive host
  rendered two identically-labelled buttons opening the same element. That collision
  was already known: the placement test excluded `highlighter` from one preset by
  hand.

  No grant is lost. `annotationToolbarRegistration.pnpSupportIds` already accepted
  all three of the removed capability's ids, and its three `universalSupportIds`
  (`highlighter`, `textHighlight`, `annotation`) moved onto the surviving capability,
  so a profile granted any of them still gets highlighting. What does change is that
  annotation highlighting is now reached only through the selection gateway, not
  additionally through a toolbar toggle. `PACKAGED_TOOL_ORDER` and
  `PACKAGED_TOOL_PLACEMENT` lose the id, and their hand-written tuple casts were
  corrected to match — left alone they would have declared a capability the runtime
  arrays no longer contain.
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
- Updated dependencies [2d8ce6a]
- Updated dependencies [27284f8]
- Updated dependencies [d68c01b]
- Updated dependencies [3f5e968]
- Updated dependencies [67f286c]
- Updated dependencies [55016b5]
- Updated dependencies [89688fc]
- Updated dependencies [fc71c91]
- Updated dependencies [00b8a71]
- Updated dependencies [6e1e053]
- Updated dependencies [e94b097]
- Updated dependencies [7c9fb28]
- Updated dependencies [979e643]
- Updated dependencies [1d9f2d3]
- Updated dependencies [c9e3404]
- Updated dependencies [9d3c500]
- Updated dependencies [5a13755]
- Updated dependencies [e0f1134]
- Updated dependencies [54742db]
- Updated dependencies [cb11691]
  - @pie-players/pie-players-shared@0.3.68
  - @pie-players/pie-theme@0.3.68

## 0.3.67

### Patch Changes

- Updated dependencies [b264ab2]
- Updated dependencies [73d2be4]
- Updated dependencies [73d2be4]
  - @pie-players/pie-players-shared@0.3.67
  - @pie-players/pie-theme@0.3.67

## 0.3.66

### Patch Changes

- e8a6f0e: Fix the element-cell text in the periodic table, and the last two colours set
  from JS.

  The periodic table encodes element categories as fixed pastel fills, and the
  symbol and name on them inherited `--pie-text` — near-white under every dark
  theme, leaving the cell text at about 1.2:1 on a pastel. The fills are a data
  encoding, so their ink is pinned to match: the tightest pairing it leaves is the
  0.8-opacity atomic mass on the darkest fill, at 6.0:1. The selected-element panel
  takes the theme surface rather than a category fill, so it keeps theme ink.

  Under a colour scheme the fills collapse into the palette instead; see the
  separate entry for `--pie-fixed-hue-collapse`.

  The print player's "cannot load" frame drew bare `red` — 4:1 on white, and print
  is the one surface where nobody sees the problem until it is on paper — and the
  item player set a `#ddd` divider between stacked elements. Both now resolve
  through the theme's families. `check:theme-tokens` gained a rule for this shape:
  a paint set from an inline style string or a `.style.x =` assignment with a bare
  literal now fails, which is how these two survived a stylesheet-only audit.

- 2bcd9fa: Paint the remaining player and tool chrome from the active theme.

  The floating tool shell's header fell back to `#f3f4f6` whenever the host had not
  set `--pie-section-player-card-header-background`, which is the normal case, so
  the shell's themed title text sat on a light grey strip — 2.3:1 under `pastel`,
  worse under the dark themes. It now defaults through `--pie-button-active-bg`,
  the mapping's contrast-tuned one-step-off-the-page fill, whose light value is the
  `#f3f4f6` that was pinned; the title measures 14.7:1 under `dracula`, 16.0:1 under
  `light` and 4.5:1 under `valentine`, and the light theme is unchanged.

  The three scrolling panes defaulted `--pie-scrollbar-thumb`,
  `--pie-scrollbar-track` and `--pie-scrollbar-thumb-hover` to greys, and nothing
  sets those hooks, so a light scrollbar shipped on every dark theme and colour
  scheme. Thumb and hover now default through `--pie-border` and
  `--pie-border-dark`, which the mapping corrects to 3:1 against the surface, and
  the track through `--pie-background-dark`.

  Also routed through tokens: the Desmos calculator frame and its loading/error
  overlay, the inline calculator's focus ring and glyph colours, the toolkit's
  framework-error panel, the item-player build warning, the preview toggle's tabs
  and the tool-settings hover tint, which now mixes from `currentColor` so it
  tracks whatever header it sits on.

  The embedded Desmos canvas stays white by decision: the third-party calculator
  paints its own white UI and a themed mount would only band it. The frame around
  it follows the theme so the shell's header and window controls read against it.

- Updated dependencies [556c422]
- Updated dependencies [5e6fcde]
- Updated dependencies [e8a6f0e]
- Updated dependencies [2bcd9fa]
- Updated dependencies [6bbfae1]
- Updated dependencies [1e0c10f]
- Updated dependencies [2bcd9fa]
- Updated dependencies [e8a6f0e]
- Updated dependencies [a4beb70]
- Updated dependencies [1f29de7]
  - @pie-players/pie-players-shared@0.3.66
  - @pie-players/pie-theme@0.3.66

## 0.3.65

### Patch Changes

- c5fbf21: `baseHeadingLevel` and `includeSrHeading` reflect to attributes on `<pie-item-player>`, so a host controls the item's heading outline for the whole session rather than only its first paint.

  A PIE element resolves both itself: it walks up to the nearest `pie-player` / `pie-item-player`, reads the property, falls back to the `base-heading-level` / `include-sr-heading` attribute, and re-renders on a MutationObserver watching those two attributes. The player therefore has to put the value where the element looks. `baseHeadingLevel` was registered without `reflect`, and `includeSrHeading` was not a declared prop at all — it reached the element as an expando. Both were honoured at first paint and inert after it, which made the accommodation unusable anywhere the host adjusts it in response to the learner's profile or a change of surrounding page structure.

  `includeSrHeading` is now declared, typed on `PieItemPlayerElement`, and reflected. Because its default is `true`, hosts turn it off through the property: reflection then clears the attribute, and a present boolean attribute means on whatever its value.

  No host code changes. A host already passing either prop starts getting live updates; one passing neither is unaffected.

  The documented level arithmetic was off by one and is corrected. `baseHeadingLevel` names the level the item's heading occupies, not the level the element emits: the element puts its visually-hidden item heading there when `includeSrHeading` is on, and expects the host's own natural heading there when it is off. Authored `data-heading` content nests one level below either way, so `baseHeadingLevel: 2` yields `h2` for the item heading and `h3`/`h4` for `heading1`/`heading2`. The old text described `@pie-element/*` before it read the host at all, when the rewrite ran off a hardcoded default.

- Updated dependencies [c16c77c]
- Updated dependencies [c5fbf21]
- Updated dependencies [3f6e33a]
  - @pie-players/pie-theme@0.3.65
  - @pie-players/pie-players-shared@0.3.65

## 0.3.64

### Patch Changes

- Updated dependencies [9b2f37d]
- Updated dependencies [bb1a90b]
- Updated dependencies [dc44392]
- Updated dependencies [a5241b9]
- Updated dependencies [acee584]
- Updated dependencies [b3acac4]
- Updated dependencies [25511d7]
  - @pie-players/pie-players-shared@0.3.64
  - @pie-players/pie-theme@0.3.64

## 0.3.63

### Patch Changes

- @pie-players/pie-players-shared@0.3.63
- @pie-players/pie-theme@0.3.63

## 0.3.62

### Patch Changes

- 14666b3: Install the shared PIE content stylesheet from the player instead of requiring hosts to import it.

  `@pie-players/pie-theme/components.css` holds classes that authored content depends on but no component owns: passage markup (`.numbered-paragraph`, `.p-number`, `div.passage-title`), the legacy `kds-*` families, and the `pie-answer-eliminator-*` styles. `PieItemPlayer.svelte` already imported that stylesheet, but in this package's Vite library build a plain CSS import is extracted to `dist/assets/pie-item-player.css` — a file nothing loads at runtime and no `exports` entry exposes. The import was a silent no-op, so hosts rendered authored passages unstyled unless they happened to import the stylesheet themselves, which was documented nowhere.

  `@pie-players/pie-item-player` now inlines the stylesheet as text (`?raw`) and installs it once per document at import time, alongside custom-element registration, so it is in place before any instance renders. The separately importable session-debugger entry installs it too. The orphaned `dist/assets/pie-item-player.css` is no longer emitted. `@pie-players/pie-section-player` and `@pie-players/pie-assessment-player` are covered transitively, since they render items through the item player.

  The stylesheet is prepended to `<head>` and deliberately left unlayered, so host CSS that loads later still wins at equal specificity — the placement hosts were previously told to arrange by hand. A cascade layer would have been wrong here: unlayered author declarations beat all layered ones regardless of specificity, so a host reset as broad as `p { margin: 0 }` would have silently outranked `.numbered-paragraph { margin-left: 36px }`.

  Hosts that want to own the stylesheet can set `<html data-pie-content-styles="host">` before the player script runs; the player then installs nothing and warns once if no content stylesheet turns out to be present. `components.css` declares `--pie-content-styles` on `:root` as the presence sentinel behind that check.

  Upgrading hosts do not have to remove an existing `import "@pie-players/pie-theme/components.css"` for this release to be correct: installation is idempotent, and two matching copies render identically. But a host copy loads later than the installed one and therefore wins ties at equal specificity, so a host copy pinned to an older `@pie-players/pie-theme` would silently override newer player rules. Rather than leave that to be discovered, the players now log a one-time warning naming the redundant import when they detect a second copy in the document.

  `@pie-players/pie-print-player` installs it the same way, from its `src/index.ts` entry. This player never told hosts to import the stylesheet at all, so it had no working route to these styles. The gap is worse than a cosmetic one here: `components.css` owns `@media print { .noprint, .kds-noprint { display: none } }`, so a missing copy did not just render authored passage markup unstyled — it printed content the author had marked as non-printing. Nothing in the package strips authored classes on the way through; `processMarkup` swaps only the interactive element tags and returns the surrounding markup verbatim, and `pie-print` renders into light DOM (`createRenderRoot()` returns `this`), so a document-level stylesheet is the only thing that can reach that content.

  New in `@pie-players/pie-players-shared`: `installContentStyles`, `contentStylesPresent`, `contentStylesOptedOut`, `auditContentStyles`, plus a narrow `@pie-players/pie-players-shared/ui/content-styles` export. Print player imports through that subpath rather than the package root, because players-shared declares `sideEffects: true` and print player externalizes nothing — the root barrel would have bundled all of players-shared into `print-player.js`.

  Hosts that already import `@pie-players/pie-theme/components.css` need no change — installation is idempotent and a duplicate host copy simply wins on document order.

- 6a18f3c: Scope external stylesheets with an at-rule-aware walker, so `@media`, `@supports` and `:root` survive.

  `pie-item-player` scoped external stylesheets by prefixing every selector-like fragment with
  one regex. That is correct for flat selector rules and wrong for everything else:
  `@media screen { ... }` became `.pie-item-player.x @media screen { ... }`, an invalid
  selector, so the browser dropped the whole block and every rule inside it. `@font-face` and
  `@keyframes` were corrupted the same way — the font never loaded, the animation name was
  gone. And `:root { --var: ... }` became `.pie-item-player.x :root`, which can never match,
  because `:root` is `<html>` and is not a descendant of the player.

  At-rules and `:root` custom properties therefore never applied at all. Both entry paths were
  affected: the `external-style-urls` attribute and `itemConfig.resources.stylesheets[*].url`.

  Scoping now walks the stylesheet brace-by-brace, in a new `scopeStylesheetCss` export from
  `@pie-players/pie-players-shared`:
  - `@media`, `@supports`, `@container`, `@layer` and `@scope` keep their prelude and have
    their inner rules scoped, recursively.
  - `@font-face`, `@keyframes` (including vendor-prefixed), `@page`, `@property` and
    `@counter-style` pass through untouched, as do at-rules the walker does not recognise —
    their blocks hold declarations or keyframe selectors, not selectors to scope.
  - `:root`, `html` and `body` are replaced by the scope selector instead of being prefixed by
    it, so external custom properties apply. Anything that followed is preserved:
    `html.dark .a` becomes `.pie-item-player.x.dark .a`.
  - A leading pseudo becomes a descendant: `:is(.a, .b) .c` scopes to
    `.pie-item-player.x :is(.a, .b) .c`, not `.pie-item-player.x:is(.a, .b) .c`, which would
    demand that the player root carry the partner's class.
  - Parsing is string- and paren-aware, so a `{` inside `content: "{"` does not end a block and
    a `,` inside `:is(a, b)` does not split a selector list. Comments are stripped before the
    walk so one sitting between two rules is not absorbed into the next selector.
  - Style-rule blocks are emitted verbatim, which is also what native CSS nesting needs:
    nested selectors are relative to a parent that has already been scoped.

  Flat selector rules scope exactly as before. No new dependency, and no public API change —
  no new attribute, prop or event.

  **Where stylesheets are passed, expect visible changes.** At-rules and `:root` variables have
  never applied in this player, so fixing the scoper turns currently-dead CSS live. That is the
  point of the fix, but it is a real rendering difference for any host that was passing a
  stylesheet with media queries or custom properties in it.

  `@import` still passes through untouched, exactly as the regex left it. It pulls in an
  unscoped stylesheet and so defeats scoping; blocking it is a policy decision, not a scoping
  one. Cross-origin stylesheets are also still unscoped — they take the `<link>` branch because
  `fetch()` cannot read the text to rewrite. Both are pre-existing and tracked separately.

- Updated dependencies [c73c995]
- Updated dependencies [c73c995]
- Updated dependencies [14666b3]
- Updated dependencies [99929d8]
- Updated dependencies [001486e]
- Updated dependencies [6a18f3c]
- Updated dependencies [c810459]
  - @pie-players/pie-theme@0.3.62
  - @pie-players/pie-players-shared@0.3.62

## 0.3.61

### Patch Changes

- @pie-players/pie-players-shared@0.3.61
- @pie-players/pie-theme@0.3.61

## 0.3.60

### Patch Changes

- @pie-players/pie-players-shared@0.3.60
- @pie-players/pie-theme@0.3.60

## 0.3.59

### Patch Changes

- @pie-players/pie-players-shared@0.3.59
- @pie-players/pie-theme@0.3.59

## 0.3.58

### Patch Changes

- 8df52bf: Add an opt-in allow-list for executable element packages. The default policy mode requires exact versions without build metadata so legacy IIFE bundle separators cannot be injected. Existing hosts that omit the policy retain their current loading behavior.
- Updated dependencies [8df52bf]
- Updated dependencies [d5cc905]
  - @pie-players/pie-players-shared@0.3.58
  - @pie-players/pie-theme@0.3.58

## 0.3.57

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.57
  - @pie-players/pie-theme@0.3.57

## 0.3.56

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.56
  - @pie-players/pie-theme@0.3.56

## 0.3.55

### Patch Changes

- 7f45877: Forward metadata-only item session changes when renderer snapshots leave response data unchanged, without reclassifying those echoes as response data.
- Updated dependencies [7f45877]
  - @pie-players/pie-players-shared@0.3.55
  - @pie-players/pie-theme@0.3.55

## 0.3.54

### Patch Changes

- 1748ed5: Add namespaced backend delivery and authoring support, including server-backed model refresh, authoring load/save/release and media hooks, and indirect section/assessment runtime configuration for item backends.
  - @pie-players/pie-players-shared@0.3.54
  - @pie-players/pie-theme@0.3.54

## 0.3.53

### Patch Changes

- Updated dependencies [ee6c081]
  - @pie-players/pie-theme@0.3.53
  - @pie-players/pie-players-shared@0.3.53

## 0.3.52

### Patch Changes

- Updated dependencies [017f5a9]
  - @pie-players/pie-players-shared@0.3.52
  - @pie-players/pie-theme@0.3.52

## 0.3.51

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.51
  - @pie-players/pie-theme@0.3.51

## 0.3.50

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.50
  - @pie-players/pie-theme@0.3.50

## 0.3.49

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.49
  - @pie-players/pie-theme@0.3.49

## 0.3.48

### Patch Changes

- 0c20d0f: Fix PIE-631: EBSR (and any element with `lockChoiceOrder: false`) no longer triggers an infinite render loop. A controller's persisted derived state (e.g. shuffled choice order) now round-trips back into the authoritative item session via a new `ItemController.mergeElementSession` and an `onElementSessionUpdate` callback on `updatePieElements`, so the order is reused across renders instead of being regenerated non-deterministically each cycle.
- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [0c20d0f]
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.48
  - @pie-players/pie-theme@0.3.48

## 0.3.47

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.47
  - @pie-players/pie-theme@0.3.47

## 0.3.46

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.46
  - @pie-players/pie-theme@0.3.46

## 0.3.45

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.45
  - @pie-players/pie-theme@0.3.45

## 0.3.44

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.44
  - @pie-players/pie-theme@0.3.44

## 0.3.42

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.42
  - @pie-players/pie-theme@0.3.42

## 0.3.41

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.41
  - @pie-players/pie-theme@0.3.41

## 0.3.40

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [3a167a8]
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.40
  - @pie-players/pie-theme@0.3.40

## 0.3.39

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [0072fad]
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.39
  - @pie-players/pie-theme@0.3.39

## 0.3.38

### Patch Changes

- c8d46d7: Remove PIE-owned focus-placement APIs and automatic section navigation focus movement.

  This is a breaking cleanup for pre-1.0 hosts: `pie-item-player.focusFirst()`, section-player layout `focusStart()`, `SectionPlayerFocusPolicy.autoFocus`, `DEFAULT_FOCUS_POLICY`, and `resolveAutoFocusStrategy` are no longer exported. The shared `queryFirstFocusableDeep()` and `focusFirstFocusableInElement()` helpers were also removed; `FOCUSABLE_SELECTOR` and `isProgrammaticFocusTarget()` remain for focus-trap internals.

  Hosts should own skip links, landmarks, and page-level focus placement while section player preserves natural tab order into actionable controls.

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [f856362]
- Updated dependencies [c8d46d7]
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.38
  - @pie-players/pie-theme@0.3.38

## 0.3.37

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.37
  - @pie-players/pie-theme@0.3.37

## 0.3.36

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.36
  - @pie-players/pie-theme@0.3.36

## 0.3.35

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.35
  - @pie-players/pie-theme@0.3.35

## 0.3.34

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.34
  - @pie-players/pie-theme@0.3.34

## 0.3.33

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.33
  - @pie-players/pie-theme@0.3.33

## 0.3.32

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.32
  - @pie-players/pie-theme@0.3.32

## 0.3.31

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [26dbea3]
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.31
  - @pie-players/pie-theme@0.3.31

## 0.3.30

### Patch Changes

- 698aa82: Add `focusFirst()` to `pie-item-player` and nest it after section navigation focuses the current item card.
  - Export `queryFirstFocusableDeep`, `focusFirstFocusableInElement`, `isProgrammaticFocusTarget`, and `FOCUSABLE_SELECTOR` from `@pie-players/pie-players-shared` (deep traversal into **open** shadow roots; same selector basis as the focus trap).
  - `pie-item-player.focusFirst()` moves focus to the first visible interactive control inside the item.
  - Section player scaffold calls `focusFirst()` after programmatic focus lands on an item card (`start-of-content` without passage, and `current-item`).

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [0981bc3]
- Updated dependencies [698aa82]
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.30
  - @pie-players/pie-theme@0.3.30

## 0.3.29

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.29
  - @pie-players/pie-theme@0.3.29

## 0.3.28

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.28
  - @pie-players/pie-theme@0.3.28

## 0.3.27

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.27
  - @pie-players/pie-theme@0.3.27

## 0.3.26

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.26
  - @pie-players/pie-theme@0.3.26

## 0.3.25

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.25
  - @pie-players/pie-theme@0.3.25

## 0.3.25

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.25
  - @pie-players/pie-theme@0.3.25

## 0.3.24

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.24
  - @pie-players/pie-theme@0.3.24

## 0.3.23

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.23
  - @pie-players/pie-theme@0.3.23

## 0.3.22

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.22
  - @pie-players/pie-theme@0.3.22

## 0.3.21

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.21
  - @pie-players/pie-theme@0.3.21

## 0.3.20

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.20
  - @pie-players/pie-theme@0.3.20

## 0.3.19

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.19
  - @pie-players/pie-theme@0.3.19

## 0.3.18

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.18
  - @pie-players/pie-theme@0.3.18

## 0.3.17

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.17
  - @pie-players/pie-theme@0.3.17

## 0.3.16

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.16
  - @pie-players/pie-theme@0.3.16

## 0.3.15

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.15
  - @pie-players/pie-theme@0.3.15

## 0.3.14

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.14
  - @pie-players/pie-theme@0.3.14

## 0.3.13

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.13
  - @pie-players/pie-theme@0.3.13

## 0.3.12

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.12
  - @pie-players/pie-theme@0.3.12

## 0.3.11

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.11
  - @pie-players/pie-theme@0.3.11

## 0.3.10

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.10
  - @pie-players/pie-theme@0.3.10

## 0.3.9

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.9
  - @pie-players/pie-theme@0.3.9

## 0.3.10

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.10
  - @pie-players/pie-theme@0.3.10

## 0.3.9

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.9
  - @pie-players/pie-theme@0.3.9

## 0.3.8

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.8
  - @pie-players/pie-theme@0.3.8

## 0.3.7

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.7
  - @pie-players/pie-theme@0.3.7

## 0.3.6

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.6
  - @pie-players/pie-theme@0.3.6

## 0.3.5

### Patch Changes

- Publish a patch release for all publishable pie-players packages.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.5
  - @pie-players/pie-theme@0.3.5

## 0.3.4

### Patch Changes

- @pie-players/pie-players-shared@0.3.4
- @pie-players/pie-theme@0.3.4

## 0.3.3

### Patch Changes

- Prepare a patch release for the latest framework fixes, math-rendering hardening, and packaging safety improvements.
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.3
  - @pie-players/pie-theme@0.3.3

## 0.3.2

### Patch Changes

- @pie-players/pie-players-shared@0.3.2
- @pie-players/pie-theme@0.3.2

## 0.3.1

### Patch Changes

- @pie-players/pie-players-shared@0.3.1
- @pie-players/pie-theme@0.3.1

## 0.3.0

### Minor Changes

- Adopt monorepo-wide fixed versioning and establish the first lockstep release train at 0.3.0.

### Patch Changes

- 9385ce0: Release all publishable packages in the repository.

  This intentionally triggers a full patch release sweep across all non-private workspace packages.

- Updated dependencies
- Updated dependencies [9385ce0]
  - @pie-players/pie-players-shared@0.3.0
  - @pie-players/pie-theme@0.3.0

## 0.1.1

### Patch Changes

- beffcc0: Release all publishable packages.
- Updated dependencies [beffcc0]
  - @pie-players/pie-players-shared@0.2.6
  - @pie-players/pie-theme@0.1.2
