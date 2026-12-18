# @pie-players/tts-client-server

## 1.0.0-beta.15

### Patch Changes

- f06811d: Read-aloud highlighting stays on the spoken word in every language. `anchorSpeechMarks` now detects whether a provider's offsets count UTF-8 bytes, UTF-16 code units or code points, and from what constant shift, and converts each mark exactly, searching only where the provider's text diverges from the request. Offsets in UTF-8 bytes used to move the highlight later after each accented letter, dash, curly quote or emoji until the next request, and to lose it entirely in Cyrillic, Greek, Arabic, Hindi, Chinese, Japanese and Thai text. Matching ignores case and Unicode normalization form, including Turkish İ, and accepts XML-escaped spellings; a short word after a dash is no longer placed inside the next word.

  The `custom` transport now corrects marks a server returns inline (the time unit, the offsets and their bounds) as it already did for marks fetched from the `word` URL, through the new `normalizeParsedSpeechMarks`, which the `pie` transport uses too. An inline mark without a time is dropped, as in the JSONL format.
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
- Updated dependencies [f06811d]
  - @pie-players/pie-players-shared@1.0.0-beta.15
  - @pie-players/pie-tts@1.0.0-beta.15

## 1.0.0-beta.14

### Patch Changes

- 2700860: Server read-aloud on the custom transport sends a read's speech-plan segments in one request and plays them as one clip, each structural pause an SSML `<break>` and `&` and `<` escaped. It used to request and play every segment separately, so a read with many blocks waited a synthesis round trip between them, and where every word is its own block it played word by word. A read is split under the transport's 3000-character limit, with a first request of at most 500 spoken characters so playback starts as soon as before, and the next request is fetched while one plays. The pie transport keeps one request per segment, since its servers apply rate and pitch to plain text only, and now fetches the next segment while one plays. A provider that speaks the plan itself now has each word highlighted where it reports it: every word after the first used to land as far past its place as the previous word's offset. `TTSPlaybackStart` gains an optional `planRange`, the plan offsets a playback voices, which the toolkit highlights when that playback has no speech marks.
- Updated dependencies [1cc2fb1]
- Updated dependencies [fcefc87]
- Updated dependencies [43397dd]
- Updated dependencies [2700860]
- Updated dependencies [2c47ede]
- Updated dependencies [4af3527]
  - @pie-players/pie-players-shared@1.0.0-beta.14
  - @pie-players/pie-tts@1.0.0-beta.14

## 1.0.0-beta.13

### Patch Changes

- Updated dependencies [2f7b7d2]
- Updated dependencies [c926cc3]
- Updated dependencies [54059e5]
  - @pie-players/pie-players-shared@1.0.0-beta.13
  - @pie-players/pie-tts@1.0.0-beta.13

## 1.0.0-beta.12

### Patch Changes

- Updated dependencies [e74a2de]
- Updated dependencies [dd7683c]
- Updated dependencies [e538ab6]
  - @pie-players/pie-players-shared@1.0.0-beta.12
  - @pie-players/pie-tts@1.0.0-beta.12

## 1.0.0-beta.11

### Patch Changes

- Updated dependencies [3b47fd3]
- Updated dependencies [677f1e3]
- Updated dependencies [66477a7]
- Updated dependencies [a6f323c]
- Updated dependencies [87a1e3a]
  - @pie-players/pie-players-shared@1.0.0-beta.11
  - @pie-players/pie-tts@1.0.0-beta.11

## 1.0.0-beta.10

### Patch Changes

- cdedeb8: Every package now ships a `LICENSE` file, the published bundles keep the `@license` notices of the libraries they inline (DOMPurify, lit, MathJax, speech-rule-engine, MathLive, Compute Engine, JSXGraph), and every package that inlines third-party code ships a `THIRD-PARTY-LICENSES.txt` beside its bundles with each inlined package's version and full licence text; builds used to strip the notices. `@pie-players/pie-calculator-cortex`'s licence file is now the MIT text plus the third-party notices.
- cdedeb8: Every `exports` entry of every published package now lists a `default` condition straight after `import`, with the same target. `require.resolve` and any resolver that matches neither `import` nor `types` used to fail with `ERR_PACKAGE_PATH_NOT_EXPORTED` and now land on the ESM file. The packages stay ESM-only; none ships CommonJS, and `docs/install/packages.md` says so.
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
  - @pie-players/pie-tts@1.0.0-beta.10

## 1.0.0-beta.9

### Patch Changes

- Updated dependencies [5eb7c60]
  - @pie-players/pie-players-shared@1.0.0-beta.9
  - @pie-players/pie-tts@1.0.0-beta.9

## 1.0.0-beta.8

### Patch Changes

- e79c775: `negotiateContentLanguage` and `findClosestLanguageMatch` widen to a sibling only when it carries the request's variant and private-use subtags, so `en-GB` is never served `en-GB-x-gulf`, and `negotiateContentLanguage` ranks siblings source first, then by tag, so the order of `available` never decides. Read-aloud sends the content language without variant subtags, so `en-GB-x-gulf` is read by an `en-GB` voice. New export: `languageTagWithoutVariants`.
- 8abe1b2: The word-timing wire format — `SpeechMark`, `anchorSpeechMarks`,
  `normalizeSpeechMarks` and `resolveSpeedRateBucket` — moves into
  `@pie-players/pie-tts`, the contract package both sides of the wire already
  depend on. They were `tts-server-core` exports, which is why the browser-side
  `ServerTTSProvider` imported three pure text functions from a package named
  "server-core"; any future node-only addition to that root entry would have
  pulled toward every browser bundle shipping the server TTS provider. The
  duplicated `SpeedRateBucket` type definition (it existed in both `pie-tts` and
  `tts-server-core`) converges on the contract's.

  `tts-server-core` re-exports all of it, so its published surface is unchanged
  and a host importing the utilities from there keeps working;
  `tts-client-server` imports them from the contract now. The speech-marks test
  suite moves with the code, to the contract package.
- Updated dependencies [551ffeb]
- Updated dependencies [525c81c]
- Updated dependencies [da39465]
- Updated dependencies [e79c775]
- Updated dependencies [ca970e3]
- Updated dependencies [d29b05c]
- Updated dependencies [a9695b7]
- Updated dependencies [dfa89e1]
- Updated dependencies [0e6352f]
- Updated dependencies [8abe1b2]
  - @pie-players/pie-players-shared@1.0.0-beta.8
  - @pie-players/pie-tts@1.0.0-beta.8

## 1.0.0-beta.7

### Patch Changes

- 5579fba: Keep synthesis failures status-only in errors, logs and telemetry, and release failed response streams without waiting for their bodies. Settle stopped or superseded playback and release audio URLs when playback fails. Preserve pause and resume during synthesis and buffering. Hosts configuring server text-to-speech retain their request and telemetry shapes; provider-supplied failure text is replaced by sanitized messages that keep standard error names such as `NotAllowedError`.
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
  - @pie-players/pie-tts@1.0.0-beta.7
  - @pie-players/tts-server-core@1.0.0-beta.7

## 1.0.0-beta.6

### Patch Changes

- @pie-players/pie-players-shared@1.0.0-beta.6
  - @pie-players/pie-tts@1.0.0-beta.6
  - @pie-players/tts-server-core@1.0.0-beta.6

## 1.0.0-beta.5

### Patch Changes

- Updated dependencies [e0797ec]
- Updated dependencies [db7d543]
- Updated dependencies [2dee856]
- Updated dependencies [f5e11b1]
  - @pie-players/pie-players-shared@1.0.0-beta.5
  - @pie-players/pie-tts@1.0.0-beta.5
  - @pie-players/tts-server-core@1.0.0-beta.5

## 1.0.0-beta.4

### Patch Changes

- Updated dependencies [6dd6280]
- Updated dependencies [e2f6bde]
- Updated dependencies [3f275b5]
- Updated dependencies [32eab13]
- Updated dependencies [05e4137]
- Updated dependencies [074dfa6]
- Updated dependencies [bd7be0e]
- Updated dependencies [28edb54]
- Updated dependencies [171c84e]
- Updated dependencies [18e07d9]
- Updated dependencies [2f34312]
- Updated dependencies [6d2dcb4]
- Updated dependencies [a3432aa]
- Updated dependencies [b6887bb]
- Updated dependencies [55033fa]
- Updated dependencies [765ddbf]
- Updated dependencies [b1f5a06]
- Updated dependencies [9d1bab9]
  - @pie-players/pie-players-shared@1.0.0-beta.4
  - @pie-players/pie-tts@1.0.0-beta.4
  - @pie-players/tts-server-core@1.0.0-beta.4

## 1.0.0-beta.3

### Patch Changes

- Updated dependencies [a9fb597]
- Updated dependencies [66cb4d4]
  - @pie-players/pie-players-shared@1.0.0-beta.3
  - @pie-players/pie-tts@1.0.0-beta.3
  - @pie-players/tts-server-core@1.0.0-beta.3

## 1.0.0-beta.2

### Patch Changes

- Updated dependencies [8ca86da]
- Updated dependencies [660d0e6]
  - @pie-players/pie-players-shared@1.0.0-beta.2
  - @pie-players/pie-tts@1.0.0-beta.2
  - @pie-players/tts-server-core@1.0.0-beta.2

## 1.0.0-beta.1

### Patch Changes

- 4825d4b: `createPersonalNeedsProfileFromAfa` builds a profile from an AfA PNP 3.0 record, and the PNP configuration guide gives each AfA feature's disposition. A profile's `activateAtInit` grants a tool and turns it on the first time a toolbar renders its button in a scope, under the new `pnp-activate-at-init` rule; `ToolPolicyEntry` carries the flag. A profile's `toolParameters` sit under the assessment's and item's, and the three layers now merge key by key where an item entry used to replace the assessment's whole. Read-aloud takes `rate`, `pitch` and `volume` from its `textToSpeech` parameters: `pie-tool-tts-inline` gains `base-rate`, `pitch` and `volume`, `TTSConfig` gains `volume`, and the server backend sends `pitch` on the `pie` transport.
- Updated dependencies [4825d4b]
- Updated dependencies [21563ca]
  - @pie-players/pie-players-shared@1.0.0-beta.1
  - @pie-players/pie-tts@1.0.0-beta.1
  - @pie-players/tts-server-core@1.0.0-beta.1

## 1.0.0-beta.0

### Major Changes

- 956f4be: Open the 1.0 line. 1.0.0 ships first as `1.0.0-beta.N` prereleases under the `beta` dist-tag, while `latest` stays on 0.3.75. Releases stay patch-only after 1.0, breaking changes included, so pin exact versions.

### Patch Changes

- ef49bbe: Corrects package READMEs and doc comments against the current code: stale
  APIs, endpoints and figures, broken links, and the answer eliminator's
  persistence example, which replaced the coordinator's own tool-state save.
  The line reader frame token's registry entry now gives contrast figures for all
  ten built-in schemes.
- 90d40c6: A server read whose response carries no speech marks highlights each sentence as it plays: the provider's `onPlaybackStart` passes a `TTSPlaybackStart` saying whether the audio carries word boundaries, and the reader paints the part's sentences when it does not. `<pie-tool-tts-inline>` lost its `language` property and speaks the runtime context's content language, as the annotation toolbar's read-aloud does, and it reports a read with nothing to read only under `PIE_TTS_DEBUG`. Neither tool logs a start failure to the console any more; the toolkit reports it. Read-aloud word highlighting re-adapts its colours when a `<pie-theme>` mounts after the reader or changes its theme, and stops observing on dispose. `PollyServerProvider` and `GoogleCloudTTSProvider` create their SDK client through a protected `createClient`, which a subclass can override.
- 7a27a68: Internal readability pass: comments describe the current behavior, magic
  numbers are named constants, and repeated logic is folded into local helpers.
- d83c044: `TTSService.stop()` now also closes an open `<pie-tool-tts-inline>` panel, and `requestControlHandoff` and its handoff event are removed; a read that ends on its own keeps the panel open. Providers drop `isPlaying`, `isPaused`, `providerName` and `version`, and `TTSProviderCapabilities` keeps `supportsWordBoundary`, `defaultHighlightMode`, `supportsSSML` and `maxTextLength`. `ToolProviderApi.getCapabilities` and `ToolProviderCapabilities` are removed. `StandardTTSConfig` and `TTSConfigExtensions` fold into `TTSConfig`, and `mathTokenHighlighting` moves to the toolkit's TTS config. `TtsServiceApi` loses `isPlaying`, `isPaused`, `getCurrentText`, `getCapabilities`, `initialize`, `setHighlightCoordinator` and `setCatalogResolver`, `TTSService` loses `getLastError`, and `HighlightCoordinatorApi` replaces `highlightRange`, `clearHighlights`, `isSupported` and `updateTTSHighlightStyle` with `clearTTSWord`. `ensureTTSReady()` takes no argument, and `TTSService.ts` no longer re-exports the `@pie-players/pie-tts` types.
- 743b8e4: `validateEndpoint` is gone from the TTS settings and the server provider's config: `endpointValidationMode` alone picks the probe `initialize()` runs, `none` when unset on the provider and `voices` on a toolkit `server` backend, as before. `resolveTTSRuntimeSettings` resolves `layoutMode`, an unknown value to `left-aligned`, so `resolveTTSLayoutMode` and `normalizeTTSLayoutMode` are removed and `TTSHostToolbarLayout` drops its constant `mount`. `speedRate` is typed by the new `SpeedRateBucket` from `@pie-players/pie-tts`, the custom transport's `providerOptions` keys (`speedRate`, `lang_id`, `cache`) are typed, and the server provider replaces a `speedRate` outside the three buckets with the one `rate` gives. `TOOL_ACTIVE_CHANGE_EVENT`, on `tools/registration`, names the event a tool element announces its open state with.
- 6bdf8b7: Server word highlights now land on the spoken word in text with accented or other non-ASCII characters. Speech-mark offsets index the request text in UTF-16 code units: Polly's byte offsets, its prosody envelope and a server's constant shift are resolved by anchoring each mark's word in the text (`anchorSpeechMarks`, also applied by `normalizeSpeechMarks` and the pie transport). Google keeps accented words whole and now marks authored SSML in place, so `<sub>`, `<break>`, `<say-as>` and entities reach the engine intact.
- Updated dependencies [403a673]
- Updated dependencies [ef49bbe]
- Updated dependencies [ef49bbe]
- Updated dependencies [aa71a77]
- Updated dependencies [956f4be]
- Updated dependencies [e78ec86]
- Updated dependencies [90d40c6]
- Updated dependencies [7a27a68]
- Updated dependencies [db71789]
- Updated dependencies [d83c044]
- Updated dependencies [1b0c09d]
- Updated dependencies [e621148]
- Updated dependencies [7ccf6a8]
- Updated dependencies [743b8e4]
- Updated dependencies
- Updated dependencies [97a00b8]
- Updated dependencies [6bdf8b7]
- Updated dependencies [0314c6d]
- Updated dependencies [e31114a]
  - @pie-players/pie-players-shared@1.0.0-beta.0
  - @pie-players/tts-server-core@1.0.0-beta.0
  - @pie-players/pie-tts@1.0.0-beta.0

## 0.3.75

### Patch Changes

- 3f3eb08: The toolkit and TTS client READMEs name AfA PNP 3.0 as the profile baseline and call `speak` with an element, and the section runtime engine's comments say the kernel learns of the controller from `section-ready`.
- c6b509c: Each section-player input has one tier: `nds-icons`, `locale` and `tool-config-strictness` are layout attributes only, and `assessmentId`, `onFrameworkError`, `onStageChange`, `onLoadingComplete` and tool config are `runtime` keys only, so a host that sets `assessment-id` or a callback property on a layout element moves it into `runtime`. The toolkit's `pnp-enforcement` attribute is gone; set `tools.pnpEnforcement`. Layout elements drop `selectComposition`, `selectNavigation`, `selectReadiness` and the readiness-phase types; read `getSnapshot()` and listen for `pie-stage-change`. The section player's entries are the root, `./browser`, the splitpane component subpath, `./contracts/runtime-host-contract`, `./contracts/host-hooks`, `./policies` and `./item-section`; a host importing another component subpath imports the root. The layout-contract constants, `SECTION_PLAYER_PUBLIC_EVENTS`, `isPreloadEnabled` and `isTelemetryEnabled` are removed; read `resolveSectionPlayerPolicies(policies)`. The toolkit's `./runtime/engine` no longer exports `createReadinessDetail`, `resolveOnFrameworkError`, `DEFAULT_ASSESSMENT_ID` or `EffectiveRuntime`.

  `ToolkitCoordinatorApi` drops `getServiceBundle`, `getInitStatus`, `isToolEnabled`, `registerToolContextResolver` and `setToolContextResolvers`, and the toolkit element drops `getServiceBundle()`; read the coordinator's service properties, `isReady()` and `getToolConfig()`, and pass resolvers as `runtime.toolContextResolvers`. A host-supplied coordinator must implement `onReadyChange`. `ToolkitInitStatus` and `ToolkitServiceBundle` are removed. `createEmptyPersonalNeedsProfile` moves to `@pie-players/pie-default-tool-loaders`, which drops `registerPackagedTools`, `registerDefaultToolModuleLoaders`, `PACKAGED_TOOL_ORDER`, `PACKAGED_TOOL_PLACEMENT`, `UNIVERSAL_SUPPORTS_PRESET` and the re-exported `ToolModuleLoader`. The policy source-tag types, `ToolPolicyEntry.sources` and `ToolPolicyDiagnostic.source` are removed; a decision's `rule` and a diagnostic's `details` carry attribution, and `"tts"` is no longer special-cased as a tool id. A profile's `prohibitedSupports` now outranks item and district requirements, so PNP precedence is one order: district block, `false` override, item restriction, prohibition, `true` override, item requirement, district requirement, profile support. `stimulusRefs` is removed from the shared types, and `toolConfigs` and `toolParameters` are object-valued records. `@pie-players/pie-tool-calculator-shared` drops its root entry; import `/calculator-element`. The PNP debugger and TTS settings panels dispatch `close` from the host element, without bubbling.

  Text-to-speech names a server provider one way: `backend: "server"` with `serverProvider: "polly" | "google" | "custom"`, so a host setting `backend: "polly"` or `"google"` moves the name to `serverProvider`, and a string `provider` is rejected. Keys nested under `settings` are no longer read; move them, `mathSpeech` included, to the top level. `TextToSpeechToolProviderConfig` is closed and exported in place of `ToolConfig` and `TTSToolConfig`. `TTSFeature` and `ITTSProvider.supportsFeature` are removed; a custom provider deletes the method. `DEFAULT_TTS_SPEED_OPTIONS`, `normalizeTTSSpeedOptions`, `resolveRuntimeProvider`, `resolveTTSBackend`, `resolveTransportMode` and `BrowserVoiceTraits` leave `./tools/registration`. `TtsServiceApi.onStateChange(callback)` returns its unsubscribe function and `offStateChange` is removed, and `bindTtsAudioHandoff` drops `listenerId`. A custom highlight coordinator implements `highlightTTSWordElement` and `highlightTTSSentenceElements`; `clearAll` leaves the interface. `TTSService.initialize` rejects when its provider fails to start, and the coordinator owns the browser fallback, reported as `pie-tool-init-fallback`. `<pie-tool-tts-inline>` defaults `layoutMode` to `left-aligned`, and reads `--pie-button-border` and `--pie-button-hover-bg` in place of `--pie-button-border-color` and `--pie-button-hover-background-color`. The annotation toolbar offers read-aloud only when a toolbar hosts `textToSpeech`. `--pie-background-light` leaves the theme token registry, the assessment player's navigation reads `--pie-background` in its place, and the dictionary and picture-dictionary panels read `--pie-secondary-background`. `PieThemeTokenScope` drops `"unsupported"` and `PieThemeTokenStatus` drops `"intentional-gap"`, which no entry uses.
- cf199c9: Read-aloud has one entry: `ttsService.speak(target, options)` reads a DOM range or element, with spoken cards, math speech and `data-tts-suppress` applied the same way on every path. `speak(text)` and `speakRange` are removed; a caller passes the element or range it read. `TTSService.dispose()` is added, and the coordinator's dispose calls it.

  A new speak stops a recorded clip still playing, a pause between two parts of a read holds the next part, and a superseded server read no longer logs an error. The server provider sends the language a read names, except that a host's `lang_id` wins on the custom transport, and text over a provider's `maxTextLength` is read in pieces. A toolbar read names a language only when the toolbar's `language` or the host's `content-language` does, and `ToolbarContext.language` is otherwise absent. Two toolkits on one page share the page's highlights, and a theme change keeps the read-aloud colors adapted to the content.
- d9f56e8: The toolkit root exports 185 names instead of 326: the names only tool packages use moved to `./tools/registration`, and the names nothing imports are removed, among them the backend activity-session adapters, the item loader and the session-storage helpers. The TypeScript examples in the READMEs match the current API.
- fbd4570: `TTSService.speak` resolves a read's language once for every entry point, a pinned `lang_id` stands in as the content language where markup and the tool name none, and a read without a language restores the host's locales. The Polly and Google servers pick a voice for the request's `language` when none is named, and the toolkit no longer names a default voice for them. A seek while paused moves the cursor and stays paused. The TTS settings panel's applies replace the previous backend's fields, and its browser preview reads through a `TTSService` of its own, so the panel now depends on `speech-rule-engine`. A browser fallback no longer destroys a registry-owned provider, server audio reports start on `playing`, and a superseded audio element's error is ignored.
- 55d97fd: A pause or stop issued while a read loads holds, media started during loading pauses the read, and a word spanning several text nodes highlights whole. `ITTSProviderImplementation.updateSettings` is required and `HighlightCoordinator.highlightTTSWord` takes the word's ranges; the TTS settings panel picks browser voices for the content language, `TTSToolProvider` reports its speech provider's features, a failed speech-rule-engine load is retried on the next read and warned about once, server TTS telemetry names the tool `textToSpeech`, and read-aloud's debug lines log only under `PIE_TTS_DEBUG`.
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
- Updated dependencies [cf199c9]
- Updated dependencies [8122e1e]
- Updated dependencies [bcba901]
- Updated dependencies [d9f56e8]
- Updated dependencies [fbd4570]
- Updated dependencies [55d97fd]
  - @pie-players/pie-players-shared@0.3.75
  - @pie-players/pie-tts@0.3.75
  - @pie-players/tts-server-core@0.3.75

## 0.3.74

### Patch Changes

- 8b24361: The custom TTS transport sends the language as `langId` beside `lang_id`, so
  servers that bind camelCase JSON receive it. A new `credentials` setting on the
  server TTS provider sets the fetch credentials mode, letting a cross-origin TTS
  endpoint authenticate by cookie.
- 326f382: What a TTS `provider.runtime.authFetcher` returns reaches `ServerTTSProvider`:
  its `authToken` or `headers` go with every synthesis request, where before they
  were dropped. Under `includeAuthOnAssetFetch` the audio fetch carries the
  synthesis request's `Authorization` header, as the speech-mark fetch does; it
  read only `authToken` before.

  For a server backend, the tool's registered config and the authFetcher's result
  now win over the config passed to `ensureTTSReady(config)`, and a `voice` or
  `pitch` the registration leaves unset clears the argument's. A host that changes
  TTS settings at runtime calls `updateToolConfig` before `ensureTTSReady`.
- 27a70d9: Endpoint validation for Polly and Google falls back to `${apiEndpoint}/voices`
  when the provider-specific voices route returns 404, so a host that serves the
  documented generic route keeps server TTS.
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
- Updated dependencies [c8e9e58]
  - @pie-players/pie-players-shared@0.3.74
  - @pie-players/tts-server-core@0.3.74
  - @pie-players/pie-tts@0.3.74

## 0.3.73

### Patch Changes

- Updated dependencies [e2fd6b8]
- Updated dependencies [83d30e3]
  - @pie-players/pie-players-shared@0.3.73
  - @pie-players/pie-tts@0.3.73
  - @pie-players/tts-server-core@0.3.73

## 0.3.72

### Patch Changes

- @pie-players/pie-players-shared@0.3.72
  - @pie-players/pie-tts@0.3.72
  - @pie-players/tts-server-core@0.3.72

## 0.3.71

### Patch Changes

- Updated dependencies [69f354e]
- Updated dependencies [6c089fd]
- Updated dependencies [ee795c8]
  - @pie-players/pie-players-shared@0.3.71
  - @pie-players/pie-tts@0.3.71
  - @pie-players/tts-server-core@0.3.71

## 0.3.70

### Patch Changes

- d4d0c39: Keep server-TTS word highlighting on the spoken word, and stop printing item
  content to the console.

  `startWordHighlighting`'s 50ms interval fired at most one boundary per tick: it
  scanned for the first timing past the cursor whose time had arrived, called
  `onWordBoundary`, and broke. Highlighting was therefore capped at 20 words per
  second, so wherever timings fall closer together than 50ms — dense speech marks,
  or a host raising `playbackRate` on the element — the highlight fell behind the
  audio and never caught up. Read-aloud highlighting that drifts off the spoken
  word is worse than none for the learners the accommodation exists for. The same
  loop restarted from index 0 on every tick, walking the whole passage each time
  until it reached a word to fire, and `resume()` restarted the scan with no
  cursor at all, replaying the passage from its first word at 20 words per second
  until it caught up to where playback actually was.

  A tick now resolves straight to the last timing whose time has arrived and
  reports that one word. Words a tick crossed over are skipped rather than fired
  in order: the callback names the word being spoken and its consumer repaints a
  single range per call, so replaying a backlog would paint highlights the learner
  never sees and leave the final paint behind the audio. The scan resumes at a
  cursor that survives pause/resume, which costs the number of words crossed
  instead of the length of the passage, and a backward jump in `currentTime` — a
  seek, or a replay on the same element — discards the cursor so an earlier word
  is reported again.

  The interval stays at 50ms, now as a stated choice. 50ms is below the perceptual
  threshold for word-level sync at a fifth of the wake-ups a 60Hz
  `requestAnimationFrame` loop would spend on the same job, and `timeupdate` fires
  at browser discretion — commonly 150-250ms — so it would need a timer behind it
  to interpolate. The interval also degrades better while the tab is hidden:
  browsers clamp it to roughly 1s where they suspend rAF outright, and because a
  tick resolves to the word that is current, one clamped tick resyncs the
  highlight.

  Ten raw `console.*` calls in the file now route through the shared
  `createPieLogger` / `isGlobalDebugEnabled` gate. Five of them put content into
  the console above debug level. Two carried item text directly: one printed the
  spoken word, its character offset and its timings on every boundary — 20 times a
  second — and one printed the first three speech marks with their word values
  whenever highlighting started. Three sat on the synthesis failure path: a
  120-character preview of the text under synthesis, the parsed error body, and 500
  characters of a non-JSON error body, and a provider's error body can echo the
  SSML it rejected.

  The diagnostics that remain carry status, URL, backend, payload lengths, word
  indices, character offsets, and the error message that is thrown to the caller
  regardless. Content appears only when `window.PIE_DEBUG` is set, and no spoken
  text is logged at any level. Warnings and errors keep their level and lose their
  inline `[ServerTTSProvider]` prefix, which the logger namespace now supplies.

  `@pie-players/tts-client-server` gains a dependency on
  `@pie-players/pie-players-shared` for that logger. The provider is reachable
  only through `@pie-players/pie-assessment-toolkit`, which already depends on it,
  so no consumer resolves an additional package.
- Updated dependencies [e8ab025]
- Updated dependencies [9868ee1]
- Updated dependencies [e3169f8]
- Updated dependencies [b544a28]
- Updated dependencies [8b4e0e4]
- Updated dependencies [ab1b1a9]
- Updated dependencies [f10fa7d]
- Updated dependencies [40c24ac]
- Updated dependencies [3d6acc6]
- Updated dependencies [47ae660]
- Updated dependencies [c9267e5]
- Updated dependencies [da5b9da]
  - @pie-players/pie-players-shared@0.3.70
  - @pie-players/tts-server-core@0.3.70
  - @pie-players/pie-tts@0.3.70

## 0.3.69

### Patch Changes

- @pie-players/pie-tts@0.3.69
  - @pie-players/tts-server-core@0.3.69

## 0.3.68

### Patch Changes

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
- Updated dependencies [27284f8]
- Updated dependencies [54742db]
  - @pie-players/tts-server-core@0.3.68
  - @pie-players/pie-tts@0.3.68

## 0.3.67

### Patch Changes

- @pie-players/pie-tts@0.3.67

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
  - @pie-players/pie-tts@0.3.66

## 0.3.65

### Patch Changes

- @pie-players/pie-tts@0.3.65

## 0.3.64

### Patch Changes

- @pie-players/pie-tts@0.3.64

## 0.3.63

### Patch Changes

- @pie-players/pie-tts@0.3.63

## 0.3.62

### Patch Changes

- 3b4e461: Keep every runtime dependency external in the assessment toolkit's custom-element build, and stop publishing sourcemaps.

  Inlining a dependency into a prebuilt custom-element chunk creates a copy a consumer's bundler cannot deduplicate, because its module id is the chunk file rather than the dependency's path in `node_modules`. `speech-rule-engine` was reaching the section player twice for exactly that reason — once through `services/tts/math-speech.js` and once inside the prebuilt chunk — about 1.3 MB of duplicate payload. Externalizing the manifest's dependencies collapses that to one copy. It asks nothing new of consumers: these artifacts already emitted bare `@pie-players/*` specifiers, so they always required a bundler or an import map.

  Publishable packages ship only `dist`, so a usable sourcemap also required `inlineSources`, which embedded every TypeScript source into the tarball. That cost roughly 2.5 MB across the tsc-built packages while every Vite-built package in the repo already shipped none. Sourcemaps are now off everywhere.

- Updated dependencies [3b4e461]
  - @pie-players/pie-tts@0.3.62

## 0.3.61

### Patch Changes

- @pie-players/pie-tts@0.3.61

## 0.3.60

### Patch Changes

- @pie-players/pie-tts@0.3.60

## 0.3.59

### Patch Changes

- @pie-players/pie-tts@0.3.59

## 0.3.58

### Patch Changes

- @pie-players/pie-tts@0.3.58

## 0.3.57

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.57

## 0.3.56

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.56

## 0.3.55

### Patch Changes

- @pie-players/pie-tts@0.3.55

## 0.3.54

### Patch Changes

- @pie-players/pie-tts@0.3.54

## 0.3.53

### Patch Changes

- @pie-players/pie-tts@0.3.53

## 0.3.52

### Patch Changes

- @pie-players/pie-tts@0.3.52

## 0.3.51

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.51

## 0.3.50

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.50

## 0.3.49

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.49

## 0.3.48

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.48

## 0.3.47

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.47

## 0.3.46

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.46

## 0.3.45

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- fd140a3: TTS: generate spoken math as SSML for SSML-capable providers (PIE-623)

  The generated (no authored `accessibilityCatalogs`) math speech path can now
  emit Speech Rule Engine SSML to providers that voice it, while keeping the same
  confidence-gated highlighting and plain-text behavior everywhere else.
  - `@pie-players/pie-tts`: `TTSProviderCapabilities` gains an optional
    `supportsSSML` flag. It is optional and defaults to `false`, so existing
    provider implementations are unaffected.
  - `@pie-players/tts-client-server`: `ServerTTSProvider.getCapabilities()` now
    reports `supportsSSML`. It is conservative — `true` only for the SSML-reliable
    `pie` transport backends (Polly, Google) and `false` for the `custom`
    transport and unknown providers.
  - `@pie-players/pie-assessment-toolkit`: the speech composition core assembles a
    DOM-free plan and, for SSML-capable providers, sends SRE SSML for math
    segments with a plain-text speak-time fallback if a provider rejects it. The
    browser Web Speech provider always receives plain text.
  - `@pie-players/pie-assessment-toolkit`: fixed word/token-level highlighting for
    generated math SSML. Provider word boundaries on a generated math chunk (raw
    SSML in `speechText`, no catalog span alignment) are now mapped from
    raw-SSML offsets back into spoken-text space, so per-token tracking works the
    same as the authored-SSML path instead of falling back to whole-formula
    block highlighting.
  - `@pie-players/pie-assessment-toolkit`: strip the leading `<?xml …?>` prolog
    from Speech Rule Engine SSML so SSML-capable providers (AWS Polly, Google),
    which require the payload to begin with `<speak>`, accept the generated math
    SSML.

- Updated dependencies
- Updated dependencies [fd140a3]
  - @pie-players/pie-tts@0.3.45

## 0.3.44

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.44

## 0.3.42

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.42

## 0.3.41

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.41

## 0.3.40

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.40

## 0.3.39

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.39

## 0.3.38

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.38

## 0.3.37

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.37

## 0.3.36

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.36

## 0.3.35

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.35

## 0.3.34

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.34

## 0.3.33

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.33

## 0.3.32

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.32

## 0.3.31

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.31

## 0.3.30

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.30

## 0.3.29

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.29

## 0.3.28

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.28

## 0.3.27

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.27

## 0.3.26

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.26

## 0.3.25

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.25

## 0.3.25

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.25

## 0.3.24

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.24

## 0.3.23

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.23

## 0.3.22

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.22

## 0.3.21

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.21

## 0.3.20

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.20

## 0.3.19

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.19

## 0.3.18

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.18

## 0.3.17

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.17

## 0.3.16

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.16

## 0.3.15

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.15

## 0.3.14

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.14

## 0.3.13

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.13

## 0.3.12

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.12

## 0.3.11

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.11

## 0.3.10

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.10

## 0.3.9

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.9

## 0.3.10

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.10

## 0.3.9

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.9

## 0.3.8

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.8

## 0.3.7

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.7

## 0.3.6

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-tts@0.3.6

## 0.3.5

### Patch Changes

- Publish a patch release for all publishable pie-players packages.
- Updated dependencies
  - @pie-players/pie-tts@0.3.5

## 0.3.4

### Patch Changes

- @pie-players/pie-tts@0.3.4

## 0.3.3

### Patch Changes

- Prepare a patch release for the latest framework fixes, math-rendering hardening, and packaging safety improvements.
- Updated dependencies
  - @pie-players/pie-tts@0.3.3

## 0.3.2

### Patch Changes

- @pie-players/pie-tts@0.3.2

## 0.3.1

### Patch Changes

- @pie-players/pie-tts@0.3.1

## 0.3.0

### Minor Changes

- Adopt monorepo-wide fixed versioning and establish the first lockstep release train at 0.3.0.

### Patch Changes

- 9385ce0: Release all publishable packages in the repository.

  This intentionally triggers a full patch release sweep across all non-private workspace packages.

- Updated dependencies
- Updated dependencies [9385ce0]
  - @pie-players/pie-tts@0.3.0

## 0.2.5

### Patch Changes

- beffcc0: Release all publishable packages.
- Updated dependencies [beffcc0]
  - @pie-players/pie-tts@0.1.5

## 0.2.4

### Patch Changes

- 71a9581: Update publishing documentation and regenerate custom element inventory to reflect current custom element registration entrypoints and publishable package scope.
- Updated dependencies [71a9581]
  - @pie-players/pie-tts@0.1.4
