# @pie-players/tts-server-sc

## 1.0.0-beta.15

### Patch Changes

- 73b1a96: The IIFE loader, math rendering, the SchoolCity TTS provider and the TTS settings panel trim trailing slashes with a loop instead of a regular expression that backtracked quadratically on long runs of `/`.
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
  - @pie-players/pie-players-shared@1.0.0-beta.15
  - @pie-players/tts-server-core@1.0.0-beta.15

## 1.0.0-beta.14

### Patch Changes

- Updated dependencies [1cc2fb1]
- Updated dependencies [fcefc87]
- Updated dependencies [43397dd]
- Updated dependencies [2c47ede]
- Updated dependencies [4af3527]
  - @pie-players/pie-players-shared@1.0.0-beta.14
  - @pie-players/tts-server-core@1.0.0-beta.14

## 1.0.0-beta.13

### Patch Changes

- c926cc3: `@pie-players/pie-players-shared` no longer depends on `semver` or `ipaddr.js`, and `@pie-players/tts-server-sc` no longer depends on `jose`, so hosts install three fewer third-party packages (PIE-1707). The loaders compare versions with their own SemVer 2.0.0 functions, which match `semver`'s strict-mode answers, and the build inlines `ipaddr.js` into the `security/private-hosts` entry. The SchoolCity provider signs its HS256 bearer token with `node:crypto`; the token carries the same header and claims.
- Updated dependencies [2f7b7d2]
- Updated dependencies [c926cc3]
- Updated dependencies [54059e5]
  - @pie-players/pie-players-shared@1.0.0-beta.13
  - @pie-players/tts-server-core@1.0.0-beta.13

## 1.0.0-beta.12

### Patch Changes

- Updated dependencies [e74a2de]
- Updated dependencies [dd7683c]
- Updated dependencies [e538ab6]
  - @pie-players/pie-players-shared@1.0.0-beta.12
  - @pie-players/tts-server-core@1.0.0-beta.12

## 1.0.0-beta.11

### Patch Changes

- Updated dependencies [3b47fd3]
- Updated dependencies [677f1e3]
- Updated dependencies [66477a7]
- Updated dependencies [a6f323c]
  - @pie-players/pie-players-shared@1.0.0-beta.11
  - @pie-players/tts-server-core@1.0.0-beta.11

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
  - @pie-players/tts-server-core@1.0.0-beta.10

## 1.0.0-beta.9

### Patch Changes

- Updated dependencies [5eb7c60]
  - @pie-players/pie-players-shared@1.0.0-beta.9
  - @pie-players/tts-server-core@1.0.0-beta.9

## 1.0.0-beta.8

### Patch Changes

- 0e6352f: The SSML sanitizer and the SchoolCity TTS provider now classify hosts through one module, the new `@pie-players/pie-players-shared/security/private-hosts` entry (`isCloudMetadataHostname`, `isPrivateHostname`), so they can no longer drift apart. It classifies IP literals with `ipaddr.js` against the IANA special-purpose address registries in place of hand-written patterns, and treats every address outside public unicast space as private. Both checks now refuse carrier-grade NAT (`100.64.0.0/10`), multicast, broadcast, documentation and reserved ranges, all of `fc00::/7` and `fe80::/10`, and the NAT64, 6to4 and Teredo forms that embed an IPv4 address, as well as the IPv6 unspecified address `[::]` and `*.localhost`; IPv4-compatible IPv6, like IPv4-mapped, is judged by the IPv4 address it carries. The SSML sanitizer also gains the Oracle Cloud metadata host and IPv4-mapped IPv6, which the provider already refused. `@pie-players/tts-server-sc` now depends on `@pie-players/pie-players-shared`, and `@pie-players/pie-players-shared` on `ipaddr.js`.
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
- 7a27a68: Internal readability pass: comments describe the current behavior, magic
  numbers are named constants, and repeated logic is folded into local helpers.
- 3ff8b5c: The asset URL guard recognises IPv4-mapped IPv6 hosts in the form the URL parser produces (`[::ffff:7f00:1]` for `[::ffff:127.0.0.1]`), so they meet the private-host and cloud-metadata blocks. Before, only the origin allow-list stopped them, and an allow-list naming such an origin let the fetch through.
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

- Updated dependencies [d9f56e8]
- Updated dependencies [fbd4570]
  - @pie-players/tts-server-core@0.3.75

## 0.3.74

### Patch Changes

- c8e9e58: `SynthesizeResponse.audio` is typed `SynthesizedAudioBytes | string`, a
  structural description of the `Buffer` the providers return, so the TTS
  declarations typecheck without Node's types and `audio.toString("base64")`
  still compiles.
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

- 7708334: Report the SchoolCity TTS locale roster from `getVoices()`.

  It returned an empty array. The service serves 29 locales with one default Polly
  voice each, and `SynthesizeRequest.voice` was already plumbed through to it, so
  the missing piece was never selection — it was discovery. With no roster, those
  locales were reachable only by a caller that already knew a `lang_id` to
  hardcode, which is the substance of PIE-479.

  The roster is a table transcribed from the map the service reads
  (`sc-texttospeech-api` - `src/helpers/voices.js`), not a lookup. The service's
  whole surface is `GET /ping` and an authenticated `POST /`, so there is nothing
  to query; the trade is that the table goes stale silently if the service adds a
  locale, and in exchange every entry is traceable to one upstream line and
  `getVoices()` costs no request and needs no credential. Only the default voice
  per locale is listed — the service forwards any `VoiceId` Polly knows, and
  `voices.js` names alternates in trailing comments, but those are hand-maintained
  annotations rather than the map the service actually reads.

  `language` is a language range matched per RFC 4647 basic filtering, so `en`
  reaches every English locale and `en-GB` reaches `en-GB-WLS`. Gender is set only
  where the upstream map records it, which leaves `arb` and `cmn-CN` out of a
  gender-filtered query rather than asserting a fact their source does not carry.

  Also exported without a provider instance — `schoolCityVoices`,
  `SCHOOLCITY_DEFAULT_VOICES`, `defaultVoiceForSchoolCityLanguage` and
  `isSupportedSchoolCityLanguage`. That last one matters more than it looks: an
  unrecognized `lang_id` is not an upstream error, it is rewritten to `en-US`, so
  an unserved locale returns English audio and no failure. A caller that wants to
  know has to check locally.

  Purely additive. Nothing in the repository consumed this provider's `getVoices()`
  before, so no existing caller changes behavior.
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
