# @pie-players/tts-server-polly

## 1.0.0-beta.15

### Patch Changes

- f06811d: Read-aloud highlighting stays on the spoken word in every language. `anchorSpeechMarks` now detects whether a provider's offsets count UTF-8 bytes, UTF-16 code units or code points, and from what constant shift, and converts each mark exactly, searching only where the provider's text diverges from the request. Offsets in UTF-8 bytes used to move the highlight later after each accented letter, dash, curly quote or emoji until the next request, and to lose it entirely in Cyrillic, Greek, Arabic, Hindi, Chinese, Japanese and Thai text. Matching ignores case and Unicode normalization form, including Turkish İ, and accepts XML-escaped spellings; a short word after a dash is no longer placed inside the next word.

  The `custom` transport now corrects marks a server returns inline (the time unit, the offsets and their bounds) as it already did for marks fetched from the `word` URL, through the new `normalizeParsedSpeechMarks`, which the `pie` transport uses too. An inline mark without a time is dropped, as in the JSONL format.
- @pie-players/tts-server-core@1.0.0-beta.15

## 1.0.0-beta.14

### Patch Changes

- @pie-players/tts-server-core@1.0.0-beta.14

## 1.0.0-beta.13

### Patch Changes

- @pie-players/tts-server-core@1.0.0-beta.13

## 1.0.0-beta.12

### Patch Changes

- @pie-players/tts-server-core@1.0.0-beta.12

## 1.0.0-beta.11

### Patch Changes

- @pie-players/tts-server-core@1.0.0-beta.11

## 1.0.0-beta.10

### Patch Changes

- cdedeb8: Every package now ships a `LICENSE` file, the published bundles keep the `@license` notices of the libraries they inline (DOMPurify, lit, MathJax, speech-rule-engine, MathLive, Compute Engine, JSXGraph), and every package that inlines third-party code ships a `THIRD-PARTY-LICENSES.txt` beside its bundles with each inlined package's version and full licence text; builds used to strip the notices. `@pie-players/pie-calculator-cortex`'s licence file is now the MIT text plus the third-party notices.
- cdedeb8: Every `exports` entry of every published package now lists a `default` condition straight after `import`, with the same target. `require.resolve` and any resolver that matches neither `import` nor `types` used to fail with `ERR_PACKAGE_PATH_NOT_EXPORTED` and now land on the ESM file. The packages stay ESM-only; none ships CommonJS, and `docs/install/packages.md` says so.
- c100692: The `@pie-players/pie-players-shared` root now lists its exports by name. The object helpers, attribute coercion and content styles are exported only from their subpaths (`/object`, `/ui/attribute-coercion`, `/ui/content-styles`), and the root no longer carries internal UI helpers that no published package or host imports from it: `createPointerRotateController`, `normalizeDegrees`, the safe-storage helpers, `isTabbable`, `scopeSelector`, the overlay geometry functions and placement step constants, and the pointer and overlay helper types. The test-only `resetContentStylesWarningForTesting` is gone from every entry.

  Every package exports `./package.json`, so a tool can read the installed version through the `exports` map.

  Only the four CDN entry points keep `unpkg` and `jsdelivr`. The section player's and the item list's now name their `dist/browser/` build, which is the file a CDN page loads; every other package drops both fields.
- Updated dependencies [cdedeb8]
- Updated dependencies [cdedeb8]
- Updated dependencies [c100692]
  - @pie-players/tts-server-core@1.0.0-beta.10

## 1.0.0-beta.9

### Patch Changes

- @pie-players/tts-server-core@1.0.0-beta.9

## 1.0.0-beta.8

### Patch Changes

- Updated dependencies [8abe1b2]
  - @pie-players/tts-server-core@1.0.0-beta.8

## 1.0.0-beta.7

### Patch Changes

- @pie-players/tts-server-core@1.0.0-beta.7

## 1.0.0-beta.6

### Patch Changes

- @pie-players/tts-server-core@1.0.0-beta.6

## 1.0.0-beta.5

### Patch Changes

- @pie-players/tts-server-core@1.0.0-beta.5

## 1.0.0-beta.4

### Patch Changes

- @pie-players/tts-server-core@1.0.0-beta.4

## 1.0.0-beta.3

### Patch Changes

- @pie-players/tts-server-core@1.0.0-beta.3

## 1.0.0-beta.2

### Patch Changes

- @pie-players/tts-server-core@1.0.0-beta.2

## 1.0.0-beta.1

### Patch Changes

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
- e621148: `SynthesizeRequest.pitch` is the Web Speech API's 0–2 multiplier, default 1, which the SSML providers already sent as a relative `<prosody pitch>` percentage. Validation now rejects a pitch outside 0–2: a semitone value such as `-5` or `5`, which the old −20–20 range let through, became a `-600%` or `+400%` prosody pitch. Polly sends pitch only on the standard engine, since neural voices do not support it, and `supportsPitch` reports that per engine.
- 7ccf6a8: The Polly SvelteKit example routes forward the full request the provider accepts
  (`engine`, `format`, `sampleRate`, `speechMarkTypes` among it), answer with a
  status chosen by `TTSErrorCode`, and pass credentials only when a key pair is
  configured, leaving the AWS default credential chain to apply otherwise. Hosts
  that copied the earlier routes can copy them again. Doc comments no longer quote
  Polly prices or a Google voice count.
- 7898cb0: `PollyServerProvider` now defaults a `pcm` request without `sampleRate` to 16000 Hz. It sent 24000 Hz, which Polly rejects for pcm, so every such request failed with `INVALID_REQUEST`. mp3 and ogg keep the 24000 Hz default.
- fdd59d5: Polly's `<prosody rate>` runs 20–200%, so `PollyServerProvider` now caps a request `rate` above 2 at `rate="200%"`, where it sent up to `400%` before.
- 4e14c14: The server providers' `getCapabilities()` drops the hard-coded voice and language counts from `extensions.providerSpecific`: `neuralVoicesCount`, `standardVoicesCount` and `languagesCount` on `PollyServerProvider`, `voicesCount` and `languagesCount` on `GoogleCloudTTSProvider`. `getVoices()` returns the actual roster. The Polly README's setup passes credentials only when both keys are set, leaving the AWS SDK default credential chain to resolve them otherwise.
- 6bdf8b7: Server word highlights now land on the spoken word in text with accented or other non-ASCII characters. Speech-mark offsets index the request text in UTF-16 code units: Polly's byte offsets, its prosody envelope and a server's constant shift are resolved by anchoring each mark's word in the text (`anchorSpeechMarks`, also applied by `normalizeSpeechMarks` and the pie transport). Google keeps accented words whole and now marks authored SSML in place, so `<sub>`, `<break>`, `<say-as>` and entities reach the engine intact.
- Updated dependencies [403a673]
- Updated dependencies [ef49bbe]
- Updated dependencies [956f4be]
- Updated dependencies [7a27a68]
- Updated dependencies [e621148]
- Updated dependencies [7ccf6a8]
- Updated dependencies
- Updated dependencies [6bdf8b7]
- Updated dependencies [0314c6d]
  - @pie-players/tts-server-core@1.0.0-beta.0

## 0.3.75

### Patch Changes

- d9f56e8: The toolkit root exports 185 names instead of 326: the names only tool packages use moved to `./tools/registration`, and the names nothing imports are removed, among them the backend activity-session adapters, the item loader and the session-storage helpers. The TypeScript examples in the READMEs match the current API.
- fbd4570: `TTSService.speak` resolves a read's language once for every entry point, a pinned `lang_id` stands in as the content language where markup and the tool name none, and a read without a language restores the host's locales. The Polly and Google servers pick a voice for the request's `language` when none is named, and the toolkit no longer names a default voice for them. A seek while paused moves the cursor and stays paused. The TTS settings panel's applies replace the previous backend's fields, and its browser preview reads through a `TTSService` of its own, so the panel now depends on `speech-rule-engine`. A browser fallback no longer destroys a registry-owned provider, server audio reports start on `playing`, and a superseded audio element's error is ignored.
- 4d94e9c: A catalog word that crosses a shadow boundary highlights in each tree, as an uncataloged word does. `ToolProviderRegistry` logs provider lifecycle only under `window.PIE_DEBUG`, and `PollyServerProvider` logs SSML detection only with the new `enableLogging` option, as `GoogleCloudTTSProvider` does.
- Updated dependencies [d9f56e8]
- Updated dependencies [fbd4570]
  - @pie-players/tts-server-core@0.3.75

## 0.3.74

### Patch Changes

- c8e9e58: `SynthesizeResponse.audio` is typed `SynthesizedAudioBytes | string`, a
  structural description of the `Buffer` the providers return, so the TTS
  declarations typecheck without Node's types and `audio.toString("base64")`
  still compiles.
- 93f7a4f: `@aws-sdk/client-polly` moves to `^3.1137.0`, up from `^3.1033.0`.
- Updated dependencies [c8e9e58]
  - @pie-players/tts-server-core@0.3.74

## 0.3.73

### Patch Changes

- @pie-players/tts-server-core@0.3.73

## 0.3.72

### Patch Changes

- @pie-players/tts-server-core@0.3.72

## 0.3.71

### Patch Changes

- @pie-players/tts-server-core@0.3.71

## 0.3.70

### Patch Changes

- Updated dependencies [40c24ac]
  - @pie-players/tts-server-core@0.3.70

## 0.3.69

### Patch Changes

- @pie-players/tts-server-core@0.3.69

## 0.3.68

### Patch Changes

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

## 0.3.67

### Patch Changes

- @pie-players/tts-server-core@0.3.67

## 0.3.66

### Patch Changes

- @pie-players/tts-server-core@0.3.66

## 0.3.65

### Patch Changes

- @pie-players/tts-server-core@0.3.65

## 0.3.64

### Patch Changes

- @pie-players/tts-server-core@0.3.64

## 0.3.63

### Patch Changes

- @pie-players/tts-server-core@0.3.63

## 0.3.62

### Patch Changes

- Updated dependencies [3b4e461]
  - @pie-players/tts-server-core@0.3.62

## 0.3.61

### Patch Changes

- @pie-players/tts-server-core@0.3.61

## 0.3.60

### Patch Changes

- @pie-players/tts-server-core@0.3.60

## 0.3.59

### Patch Changes

- @pie-players/tts-server-core@0.3.59

## 0.3.58

### Patch Changes

- @pie-players/tts-server-core@0.3.58

## 0.3.57

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.57

## 0.3.56

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.56

## 0.3.55

### Patch Changes

- @pie-players/tts-server-core@0.3.55

## 0.3.54

### Patch Changes

- @pie-players/tts-server-core@0.3.54

## 0.3.53

### Patch Changes

- @pie-players/tts-server-core@0.3.53

## 0.3.52

### Patch Changes

- @pie-players/tts-server-core@0.3.52

## 0.3.51

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.51

## 0.3.50

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.50

## 0.3.49

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.49

## 0.3.48

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.48

## 0.3.47

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.47

## 0.3.46

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.46

## 0.3.45

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.45

## 0.3.44

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.44

## 0.3.42

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.42

## 0.3.41

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.41

## 0.3.40

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.40

## 0.3.39

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.39

## 0.3.38

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.38

## 0.3.37

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.37

## 0.3.36

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.36

## 0.3.35

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.35

## 0.3.34

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.34

## 0.3.33

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.33

## 0.3.32

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.32

## 0.3.31

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.31

## 0.3.30

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.30

## 0.3.29

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.29

## 0.3.28

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.28

## 0.3.27

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.27

## 0.3.26

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.26

## 0.3.25

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.25

## 0.3.25

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.25

## 0.3.24

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.24

## 0.3.23

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.23

## 0.3.22

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.22

## 0.3.21

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.21

## 0.3.20

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.20

## 0.3.19

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.19

## 0.3.18

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.18

## 0.3.17

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.17

## 0.3.16

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.16

## 0.3.15

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.15

## 0.3.14

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.14

## 0.3.13

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.13

## 0.3.12

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.12

## 0.3.11

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.11

## 0.3.10

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.10

## 0.3.9

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.9

## 0.3.10

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.10

## 0.3.9

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.9

## 0.3.8

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.8

## 0.3.7

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.7

## 0.3.6

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.6

## 0.3.5

### Patch Changes

- Publish a patch release for all publishable pie-players packages.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.5

## 0.3.4

### Patch Changes

- @pie-players/tts-server-core@0.3.4

## 0.3.3

### Patch Changes

- Prepare a patch release for the latest framework fixes, math-rendering hardening, and packaging safety improvements.
- Updated dependencies
  - @pie-players/tts-server-core@0.3.3

## 0.3.2

### Patch Changes

- @pie-players/tts-server-core@0.3.2

## 0.3.1

### Patch Changes

- @pie-players/tts-server-core@0.3.1

## 0.3.0

### Minor Changes

- Adopt monorepo-wide fixed versioning and establish the first lockstep release train at 0.3.0.

### Patch Changes

- 9385ce0: Release all publishable packages in the repository.

  This intentionally triggers a full patch release sweep across all non-private workspace packages.

- Updated dependencies
- Updated dependencies [9385ce0]
  - @pie-players/tts-server-core@0.3.0

## 0.1.5

### Patch Changes

- beffcc0: Release all publishable packages.
- Updated dependencies [beffcc0]
  - @pie-players/tts-server-core@0.1.5

## 0.1.4

### Patch Changes

- 71a9581: Update publishing documentation and regenerate custom element inventory to reflect current custom element registration entrypoints and publishable package scope.
- Updated dependencies [71a9581]
  - @pie-players/tts-server-core@0.1.4
