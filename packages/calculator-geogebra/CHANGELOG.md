# @pie-players/pie-calculator-geogebra

## 1.0.0-beta.15

### Patch Changes

- Updated dependencies [9736c13]
- Updated dependencies [6d28609]
- Updated dependencies [04f0a49]
- Updated dependencies [72a8c7a]
- Updated dependencies [ed774ef]
  - @pie-players/pie-theme@1.0.0-beta.15
  - @pie-players/pie-calculator@1.0.0-beta.15

## 1.0.0-beta.14

### Patch Changes

- Updated dependencies [ce7fddc]
- Updated dependencies [3e13cfc]
- Updated dependencies [6a6197e]
- Updated dependencies [43397dd]
- Updated dependencies [ce54d76]
- Updated dependencies [3081d90]
  - @pie-players/pie-theme@1.0.0-beta.14
  - @pie-players/pie-calculator@1.0.0-beta.14

## 1.0.0-beta.13

### Patch Changes

- Updated dependencies [effc992]
- Updated dependencies [b11ff0d]
- Updated dependencies [00c8606]
- Updated dependencies [7a1a629]
  - @pie-players/pie-theme@1.0.0-beta.13
  - @pie-players/pie-calculator@1.0.0-beta.13

## 1.0.0-beta.12

### Patch Changes

- 0363533: The Desmos, GeoGebra and Cortex calculators follow the active PIE scheme and re-apply it on a scheme switch without a reload (PIE-1576). Desmos inverts its colours on a dark `--pie-background` and takes the calculator series tokens as its graphing palette on a light one. GeoGebra's graphing view takes its background, grid and axis colours from the theme and its border from `--pie-border` at load; its algebra view and keyboard stay light. Cortex's input field takes its caret, selection and highlight colours from the theme, and its card and screen resolve through `--pie-background`. A host's own `invertedColors`, `colors` or `borderColor` setting keeps precedence. The observer and reader the three share are exported from `@pie-players/pie-theme/theme-observer`.

  Host A and Host R see their Desmos calculator inverted wherever the `--pie-background` it renders on is dark, and Host S's calculator does too if it is Desmos. No listed host selects Cortex, and none is recorded selecting GeoGebra.
- Updated dependencies [52dcb0a]
- Updated dependencies [0363533]
- Updated dependencies [75750a7]
- Updated dependencies [c4b131c]
- Updated dependencies [d85a119]
- Updated dependencies [e739ce0]
- Updated dependencies [40fb8eb]
- Updated dependencies [e653c33]
- Updated dependencies [e538ab6]
  - @pie-players/pie-theme@1.0.0-beta.12
  - @pie-players/pie-calculator@1.0.0-beta.12

## 1.0.0-beta.11

### Patch Changes

- @pie-players/pie-calculator@1.0.0-beta.11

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
  - @pie-players/pie-calculator@1.0.0-beta.10

## 1.0.0-beta.9

### Patch Changes

- @pie-players/pie-calculator@1.0.0-beta.9

## 1.0.0-beta.8

### Patch Changes

- @pie-players/pie-calculator@1.0.0-beta.8

## 1.0.0-beta.7

### Patch Changes

- @pie-players/pie-calculator@1.0.0-beta.7

## 1.0.0-beta.6

### Patch Changes

- @pie-players/pie-calculator@1.0.0-beta.6

## 1.0.0-beta.5

### Patch Changes

- @pie-players/pie-calculator@1.0.0-beta.5

## 1.0.0-beta.4

### Patch Changes

- @pie-players/pie-calculator@1.0.0-beta.4

## 1.0.0-beta.3

### Patch Changes

- @pie-players/pie-calculator@1.0.0-beta.3

## 1.0.0-beta.2

### Patch Changes

- @pie-players/pie-calculator@1.0.0-beta.2

## 1.0.0-beta.1

### Patch Changes

- @pie-players/pie-calculator@1.0.0-beta.1

## 1.0.0-beta.0

### Major Changes

- 956f4be: Open the 1.0 line. 1.0.0 ships first as `1.0.0-beta.N` prereleases under the `beta` dist-tag, while `latest` stays on 0.3.75. Releases stay patch-only after 1.0, breaking changes included, so pin exact versions.

### Patch Changes

- Updated dependencies [956f4be]
  - @pie-players/pie-calculator@1.0.0-beta.0

## 0.3.75

### Patch Changes

- bcba901: `toolOverrides` applies as documented, the policy engine compares its inputs structurally, an embedded toolkit keeps the assessment its host bound, and the PNP debugger no longer overwrites settings. A toolbar that cannot load a tool's module withholds the tool and reports `tool-module-load`, fatal only when policy grants it; the inline calculator opens through its item's toolbar and only where that toolbar offers the calculator; GeoGebra calculators show their attribution; tool windows stack within their tool's z-index layer while the ToolCoordinator leaves display to the renderer; and element tool state ids containing `:` round-trip.
- d9f56e8: The toolkit root exports 185 names instead of 326: the names only tool packages use moved to `./tools/registration`, and the names nothing imports are removed, among them the backend activity-session adapters, the item loader and the session-storage helpers. The TypeScript examples in the READMEs match the current API.
- Updated dependencies [bcba901]
  - @pie-players/pie-calculator@0.3.75

## 0.3.74

### Patch Changes

- @pie-players/pie-calculator@0.3.74

## 0.3.73

### Patch Changes

- @pie-players/pie-calculator@0.3.73

## 0.3.72

### Patch Changes

- @pie-players/pie-calculator@0.3.72

## 0.3.71

### Patch Changes

- @pie-players/pie-calculator@0.3.71

## 0.3.70

### Patch Changes

- @pie-players/pie-calculator@0.3.70

## 0.3.69

### Patch Changes

- af438ca: Destroy the calculators a provider created when the provider is destroyed.

  `destroy()` is a host's one call to release a calculator provider, and both
  adapters released only their own fields: every calculator they had handed out
  stayed mounted, with its vendor instance running and its container populated. A
  host that swaps providers, or tears a section down without walking its
  calculators first, leaked all of them. Both providers now track live instances
  and destroy them, matching the Cortex adapter, and each calculator is destroyed
  at most once however many times it is asked.

  The Desmos adapter's four `console.log` calls are gone. The warnings that carry
  a diagnostic — the legacy unkeyed URL, a failed `setState`, a failed `focus`, a
  throwing telemetry callback — stay.
- cb99eae: Give the three calculator adapters one naming and narrowing convention.
  `<Vendor>CalculatorSettings` is the vendor option shape,
  `<Vendor>CalculatorProviderConfig` is `CalculatorProviderConfig` with `settings`
  narrowed to it, and `<Vendor>CalculatorProviderInit` exists only where the
  adapter narrows `CalculatorProviderInit`. Cortex already had all three and is the
  model; the rule is stated on the two contract interfaces so a host reading one
  adapter knows where to look in the others.

  GeoGebra's `GeoGebraCalculatorProviderConfig` typed its `initialize()` argument
  while the identically-suffixed Desmos type typed `createCalculator()` -- the same
  name for opposite lifecycles in sibling packages a host picks between. It is now
  `GeoGebraCalculatorProviderInit`, extends `Pick<CalculatorProviderInit,
  "onTelemetry">` rather than redeclaring that callback, and the freed name types
  `createCalculator()`'s argument as it does elsewhere. GeoGebra's embed takes no
  credential, so the narrowing is what says `apiKey` and `proxyEndpoint` cannot be
  honoured there, and narrowing `createCalculator` removed an
  `as GeoGebraCalculatorSettings` cast.

  Desmos's `DesmosCalculatorConfig` is renamed `DesmosCalculatorSettings`, since it
  is the settings shape and the other two adapters already said so. It takes
  `CalculatorProviderInit` whole -- Desmos is the one adapter that needs a
  credential -- so it declares no init alias, and the contract records that as the
  rule rather than an omission.

  Cortex exported `CortexCalculatorProviderInit` but typed `initialize()` with the
  un-narrowed contract type, so `initialize({ apiKey })` compiled against a local
  engine that has nothing to authenticate. The signature now uses the narrowed
  type.

  No consumer breaks: verified against all three consumer checkouts on 2026-08-27,
  none of which imports any calculator type, and no checkout offers GeoGebra.
- 8bb668b: Add a separately packaged GeoGebra calculator suite with provider, full tool,
  inline trigger, tests, documentation, and a section-player demo. Basic requests
  map to GeoGebra Scientific, while scientific and graphing use their matching
  embedded apps.

  Move calculator lifecycle and UI into a provider-neutral shared package, keep
  vendor settings in their implementation packages, and select implementations
  through the same `provider.init`, `provider.runtime`, and `settings` schema.
  Desmos remains the no-configuration default and preserves its unkeyed legacy
  load and runtime `proxyEndpoint` initialization for existing clients. The
  packaged composition selects the GeoGebra element and lazy bundle from the same
  provider config used by the toolkit.

  Document that PIE bundles only MIT-licensed adapter code, not either vendor
  application. Clarify the separate Desmos and GeoGebra license obligations,
  runtime credential boundary, attribution, and self-hosting restrictions.
- Updated dependencies [cb99eae]
- Updated dependencies [8bb668b]
- Updated dependencies [3544e9d]
  - @pie-players/pie-calculator@0.3.69
