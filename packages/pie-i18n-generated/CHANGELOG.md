# @pie-players/pie-i18n-generated

## 1.0.0-beta.15

### Patch Changes

- 9736c13: The answer eliminator takes an opt-in masking mode for parity with Learnosity's Response Masking: `toolParameters.answerEliminator.interaction: "masking"` (`interaction="masking"` on the element) lays a toggle over each whole choice, or has an inline or `display: contents` choice pass its clicks to a visually hidden one, so clicking a choice eliminates or restores it, and blocks selecting any choice while the tool is on. Turning the tool off frees the other choices and keeps the eliminated ones blocked, restorable only with the tool on again. Its toolbar button is then named Answer Masking, with an eye-slash icon, and its toggles "Mask {choice}"; `always-on` keeps the toggle interaction. `strategy` gains `hatch`, a hatched box over the whole choice with its text greyed. The default stays `strikethrough` with a toggle beside each choice. A toggle whose element names the choice from its text, as select-text does, no longer ends its name with the choice's "(eliminated)" announcement after the item re-renders. A toggle on a choice holding math takes the speech the toolkit labels the math with, which arrives after the toggle is named, so legacy multiple choice no longer names it by the expression's digits run together ("Eliminate 12" for one half).
- d7c5196: The highlighter gains keyboard annotation. Placing `annotationToolbar` on an item or passage toolbar now renders its Annotate button there, which starts a mode in that content: the arrow keys move a visible caret, the platform's word modifier moves it by word, Shift extends a selection and opens the annotation strip on it, Tab moves into the strip, and Escape or the button stops the mode with focus back on the button. Starting and stopping are announced, and the button reports its state through `aria-pressed`. Hosts R and S, which place `annotationToolbar` on item and passage toolbars, gain the button there. A host composing its own toolbars gets the contract from `@pie-players/pie-assessment-toolkit/tools/registration`: `KEYBOARD_SELECTION_REQUEST_EVENT`, `KEYBOARD_SELECTION_CHANGE_EVENT`, `KEYBOARD_SELECTION_ATTRIBUTE` and `KeyboardSelectionDetail`; a request no gateway claims is reported as a `tool-request-open` failure. The same entry now exports `flatTreeParentElement`, `walkFlatTree` and its `FlatTreeVisitResult`. Item toolbars call a `selection-gateway` registration's `renderToolbar`, and `filterToolIdsByActivation` accepts several activations.

  An item toolbar button takes focus when a pointer presses it, which WebKit does not give it, so in Safari closing a tool's window returns focus to its button. The section player's scroll hint no longer covers a control that keyboard focus scrolls to the bottom of the items pane. Escape in the strip no longer brings it straight back. On Hosts R and S, after an action in the strip, selecting the same text somewhere else, or growing the selection by a space, opens the strip again, where before it stayed down. In Safari, Shift+F10 no longer closes the strip as it takes focus, and Escape or an action in the strip returns focus to where it was, which it lost before. On Hosts A, C and R, which place `textToSpeech`, the reading panel that drops below its button when the space beside it is too narrow now opens above the button where below would leave the viewport, and pins to the viewport's bottom where neither holds it.

## 1.0.0-beta.14

### Patch Changes

- fcefc87: Item and passage content wider than its column now scrolls sideways inside the player instead of being cut off by the section player's panes or spilling out of the item player (WCAG 1.4.10 Reflow at 400% zoom). The item player makes its item and passage containers a focusable group named "Scrollable content" (new interface-locale key `player.scrollableContentA11y`, translated in every generated catalog) only while in-flow content or text overflows them: an authored `min-width`, preformatted text, a long URL, a fixed-width element layout. Tables and images keep their own scroll wrappers, and a container that fits stays a plain block. While a container scrolls, it reserves room below its content for a popup an element opens inside the item, such as a math keypad, so the popup shows whole and scrolls sideways with the content.
- 4af3527: Read-aloud says "blank" between two pauses at an answer blank the content draws, instead of reading its marks or its screen-reader label (PIE-1778): a run of underscores or dashes, brackets around space in an equation or full-width ones, a box in an equation written as text, or a line under space, shown or hidden from assistive technology and across markup within a line. A gap alone on its line, such as a separator rule, and a typed em dash (`---`) between words pause without the word. The word is the content language's, from the interface catalogs' new `tools.textToSpeech.spoken.answerBlank` key, with English and Spanish built in; any other language without the key pauses alone. `answerBlanks: "pause"` in the `textToSpeech` tool config pauses alone everywhere, and the TTS settings panel gains an Answer blanks field for it. An empty response slot marked `data-tts-blank` reads as a blank. In math, a box, an empty line, a rule, brackets around space, underscores, or an element MathML `intent` names a blank reads with the word in its place ("3 plus blank equals 5") instead of being named ("white medium square"). Read-aloud also reads an equation shown beside or inside an `aria-label` that speaks it for screen readers, and math holding a no-break space such as TeX's `\ `, both of which it skipped; the space is not spoken. Content that shows only answer blanks no longer offers read-aloud. Screen readers still say the label.

## 1.0.0-beta.13

No changes in this release.

## 1.0.0-beta.12

No changes in this release.

## 1.0.0-beta.11

### Patch Changes

- 3b47fd3: The answer eliminator's toggle is a round icon button on the shared trigger
  tokens and the NDS icon button under `nds-icons`. `strategy` gains `cross`. An
  eliminated choice dims its content and is no longer marked `aria-disabled`.
  `button-alignment` and `--pie-answer-eliminator-toggle-color` are removed: the
  toggle always sits in flow as the choice container's last child, and its
  colours come from the `--pie-button-*` and `--pie-tool-trigger-active-*` tokens.
  The toggle is named "Eliminate {choice}" in every locale, ends a legacy
  multiple-choice row ahead of its rationale, and is absent where a choice cannot
  be eliminated, as in evaluate mode. There an eliminated choice keeps its toggle,
  pressed and disabled, and a struck legacy multiple-choice choice stays
  unselectable when the element re-renders its inputs. The NDS eliminator toggle
  and the NDS inline TTS trigger keep their accent when pressed, so
  `--pie-tool-trigger-active-color` no longer recolours either.

  Strikethrough and cross draw SVG marks in the choice's container, over the
  content and outside its dim, so a strike keeps its full colour and reaches
  images and MathJax output, and the content's markup stays as the element
  rendered it. The Highlight API paint and the
  `pie-answer-eliminator-eliminated-fallback`, `pie-answer-eliminator-image-strike*`
  and `pie-answer-eliminator-math-strike*` classes are removed. Choices an
  element renders after the tool turns on get toggles, turning the tool on again
  leaves tracked choices as they are, a strategy change repaints in place with
  the tool on or off, and focus follows a re-rendered choice to its new toggle.
  Toggles are named from an expression's spoken name and an image's alt text. A
  legacy element's session decides which choice is selected, so a shown correct
  answer hides no toggle. Every NDS mount bridges `--color-primary-white` to the
  button background, and the calculator's and the eliminator's pressed glyphs
  default to `--pie-white`.

## 1.0.0-beta.10

### Patch Changes

- 022bb44: Players answer `interfaceLocaleContext` with the locale the host asked for, from the moment it is set, and `<pie-item-list>` and `<pie-item-summary>` forward `locale` so an explicit `en-US` is answered there too; a row or player handed a provider its owner already asked for that locale leaves it alone, so a failed catalog loads and reports once. The toolkit and section shell stamp `lang` and `dir` only once a host chose a locale. In the i18n engine, `getLocale()` names the locale actually served, a host override for `es-MX` layers over a shipped `es` catalog, and a host override of one plural category keeps the catalog's other forms instead of throwing.
- cdedeb8: Every package now ships a `LICENSE` file, the published bundles keep the `@license` notices of the libraries they inline (DOMPurify, lit, MathJax, speech-rule-engine, MathLive, Compute Engine, JSXGraph), and every package that inlines third-party code ships a `THIRD-PARTY-LICENSES.txt` beside its bundles with each inlined package's version and full licence text; builds used to strip the notices. `@pie-players/pie-calculator-cortex`'s licence file is now the MIT text plus the third-party notices.
- 0e76c63: The published types of `@pie-players/pie-print-player`, `@pie-players/pie-i18n-generated` and `@pie-players/pie-section-player-tools-instrumentation-debugger` no longer name `lit`, `@pie-players/pie-assessment-toolkit` or `@pie-players/pie-players-shared`, so installing them no longer installs those packages. `PiePrint` is typed as the new framework-free `PiePrintElement`; the toolkit and players-shared shapes its API takes are stated structurally.
- cdedeb8: Every `exports` entry of every published package now lists a `default` condition straight after `import`, with the same target. `require.resolve` and any resolver that matches neither `import` nor `types` used to fail with `ERR_PACKAGE_PATH_NOT_EXPORTED` and now land on the ESM file. The packages stay ESM-only; none ships CommonJS, and `docs/install/packages.md` says so.
- ed88428: Published bundles are fully minified, whitespace included, about a fifth smaller across the suite; licence and `/*!` comments stay, and `/* @__PURE__ */` annotations go. The Cortex calculator ships one copy of Compute Engine, shared by the main bundle and its evaluation worker, which cuts the package from about 14 MB to 8.4 MB, and the worker keeps its blob wrapper for cross-origin pages. Packages publish only the declaration files a type entry reaches. `check:bundle-safety` fails any Vite bundle that is not minified, and `check:declaration-reachability` fails a package that ships an unreachable declaration.
- c100692: The `@pie-players/pie-players-shared` root now lists its exports by name. The object helpers, attribute coercion and content styles are exported only from their subpaths (`/object`, `/ui/attribute-coercion`, `/ui/content-styles`), and the root no longer carries internal UI helpers that no published package or host imports from it: `createPointerRotateController`, `normalizeDegrees`, the safe-storage helpers, `isTabbable`, `scopeSelector`, the overlay geometry functions and placement step constants, and the pointer and overlay helper types. The test-only `resetContentStylesWarningForTesting` is gone from every entry.

  Every package exports `./package.json`, so a tool can read the installed version through the `exports` map.

  Only the four CDN entry points keep `unpkg` and `jsdelivr`. The section player's and the item list's now name their `dist/browser/` build, which is the file a CDN page loads; every other package drops both fields.

## 1.0.0-beta.9

### Patch Changes

- 5eb7c60: Formative delivery is renamed for its mechanism, with no aliases left behind:
  - The authored policy is `itemSessionControl` on sections and item refs, typed `ItemSessionControlPolicy`, and the module is `@pie-players/pie-players-shared/item-session-control`.
  - The controller methods are `recordTry`, `retryItem`, `revealItemFeedback`, `hideItemFeedback` and `getTryProjection`, and the events are `item-try-recorded` and `item-feedback-reveal-changed`.
  - The persisted session slice and the composition key are `tries`.
  - The toolkit's internal event is `pie-try-action`.
  - The card's classes are `pie-section-player-check*`, and its data hooks are `data-pie-check-status` and `data-pie-check-action`.
  - The interface messages are `player.check.*`.
  - The timed-media Try budget value `"not-formative"` is `"none"`.

  Nothing flags old names. Content authored with `formative` delivers without the check control, and a session saved with a `formative` slice restores with its Try state cleared.
- Updated dependencies [5eb7c60]
  - @pie-players/pie-players-shared@1.0.0-beta.9

## 1.0.0-beta.8

### Patch Changes

- da39465: `en-US` is the only catalog `players-shared` bundles. `BUNDLED_LOCALES` drops `nl-NL`, `BundledLocaleCode` narrows to `en-US`, and `loadBundledCatalog("nl-NL")` rejects — the provider treats that as the fallback chain, so a host whose loaders compose the generated tier resolves Dutch unchanged through the catch, while a host composing only `loadBundledCatalog` that requests `nl-NL` renders English where it rendered Dutch. The Dutch catalog itself — the framework's audit language, native-speaker-reviewed — moves verbatim into `@pie-players/pie-i18n-generated` as a `reviewed` catalog with its English snapshot, so a host that never installs the optional tier never fetches it. The provider unit tests exercise Dutch through a synthesized fixture now, and the item-list tests pin that a bare requested `locale` alone renders English while a composed host serves Dutch.
- 2e692fa: The international deployment set joins the tier: German (`de`, serves `de-AT`/`de-CH`), Italian (`it`), Polish (`pl`, four CLDR plural categories), Turkish (`tr`, serves `tr-CY`), Ukrainian (`uk`, four CLDR plural categories) and Greek (`el`, serves `el-CY`). Each catalog was authored against its own terminology brief with the calibration finding list applied at authoring time — exam-register domain terms (Polish zadanie/tekst, German Aufgabe/Text, Italian brano/prova, Turkish soru/metin, Greek ερώτηση/κείμενο, Ukrainian завдання/текст), impersonal or per-convention register, event-form state announcements, and the Slavic four-category plural systems with correct numeral rules. All six carry agent generation-and-review provenance in the manifest (`reviewedBy`; a native pass remains open work) and English snapshots anchoring them, so regeneration is surgical from here. The tier is now twenty-one reviewed locales.
- d29b05c: The periodic table's phase value (solid, liquid, gas) now shows in the interface locale. A phase the catalog does not carry shows as the data file writes it.
- a9695b7: Toolbar glyphs no longer render blank (R-03, R-13, R-14, R-24). The FontAwesome that `<nds-icon-button>` needs comes from one place, `@pie-players/pie-players-shared/ui/fontawesome`, now used by the item toolbar, the inline TTS control and the section player's scroll hint, which under `ndsIcons` previously had no FontAwesome in its shadow root. The highlighter and strikethrough icon names gain built-in glyphs, and the answer eliminator's button draws its registration's icon. The annotation toolbar's screen-reader announcements follow the interface locale.
- b87143e: The remaining roadmap waves land, fifteen locales in one tier expansion — the tier is now **thirty-six reviewed catalogs**.

  **Big US wave**: Russian (`ru`, Slavic one/few/many/other with numeral rules verified against sampled `Intl.PluralRules`), Filipino (`fil`, CLDR `fil` categories verified programmatically; exam register with deliberate homonym rejections — `regla` and `lupa` rejected), Haitian Creole (`ht`, reformed orthography, generic-`ou` impersonal).

  **Second RTL wave**: Urdu (`ur`), Persian (`fa`, full ZWNJ orthography), Hebrew (`he`, the wave's only CLDR `two` category, geresh/gershayim conventions pinned). These inherit the audited RTL layout contract — no new layout work.

  **Script variant**: `zh-Hant` — Taiwan-register Traditional Chinese authored from `en-US`, deliberately **not** a character conversion of the Simplified catalog, with the term divergences from a naive conversion (軟體/資訊/網路/朗讀…) documented in the brief. Regional tag: bare `zh` stays Simplified; `zh-TW`/`zh-HK` widen onto it.

  **State/regional wave**: Somali (`so`), White Hmong (`hmn`, RPA orthography, CLDR-undersourced), Khmer (`km`), Lao (`lo`), Bengali (`bn`), Punjabi (`pa`, Gurmukhi; Shahmukhi documented out of scope), Nepali (`ne`, Devanagari numerals pinned deliberately), Amharic (`am`, Ethiopic punctuation). Each brief carries a **Terminology confidence** section listing judgment calls made without strong evidence, and those README rows state that native review is strongly advised.

  All fifteen carry agent generation-and-review provenance in the manifest and English snapshots — regeneration is surgical from here.
- ebd3a05: The RTL layout audit that gated the Arabic locale's review has landed, and `ar` is promoted to `reviewed` on its agent string pass (the audit was the gate). The section player's rtl-layout spec grows from two cases to seven rendered ones against the `ar` demo — formative footer mirror, split-pane order flip, toolbar-pane flip, tool-window contents mirroring with screen-position stability, and a chrome-only clipping/overflow sweep collected through the custom elements' open shadow roots — plus a recorded screenshot inspection of the bidi-sensitive text. The audit found and repairs one defect: the toolbar pane's divider was a physical `border-left`/`border-right`, which under RTL rendered on the pane's outer screen edge instead of the content side; it now uses `border-inline-start`/`border-inline-end`, and the pane-flip assertion pins the geometry. Recorded without assertions: the toolbar scrolls (no overflow menu) and its tooltips are browser `title` rendering; Back/Next chrome belongs to the assessment player; the standalone item player has no locale-driven demo route (a follow-up would close that). With no native readers available, `reviewedBy` in the manifest records the agent provenance; the native pass remains open work.
- fb5c616: Vietnamese (`vi`) joins the generated locale tier as its fourteenth catalog: a bare tag, so `vi-VN` widens to it, generated against a new terminology brief (`briefs/vi.md`) under the same structural gate as the rest of the tier. The Spanish catalog takes a domain-register pass — impersonal `se`-form state announcements (`Se abrió la calculadora básica`), unmarked-masculine enums (`Todos`/`Ninguno`), the `Seleccionar` graph mode, noun phase values (`Gas`), curly quotes over guillemets, singular dictionary misses, and `conjunto de herramientas`/`anfitrión` in place of the `toolkit`/`host` loanwords — with every decision pinned into `briefs/es.md` so a regeneration reproduces it. With no native readers available, the maintainer accepted agent review in their place: `es`, `en-GB` and `en-AU` are now `reviewed` with English snapshots anchoring the passes (`reviewedBy` in the manifest records the agent provenance; the native pass remains open work and corrects in place under the surgical regime). en-GB and en-AU were verification passes: delta sets complete, no missed anglicizations, nothing to correct. The package README gains the RTL layout audit checklist that gates the `ar` review pass, and records that the card-header geometry spec already exists.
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

## 1.0.0-beta.7

### Patch Changes

- 885b07e: The answer eliminator's `button-alignment` now takes `start`, `end` and `inline`, defaulting to `inline`. `start` and `end` resolve against the choice's direction, and `left` and `right` remain as their aliases. A standalone element that left the attribute unset moves from `right` to `inline`; set `button-alignment="end"` to keep the old placement. The toggle's accessible name and the "(eliminated)" announcement now come from the players' catalog in the interface locale, and carry its `lang` and `dir`.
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

## 1.0.0-beta.6

### Patch Changes

- @pie-players/pie-players-shared@1.0.0-beta.6

## 1.0.0-beta.5

### Patch Changes

- 2dee856: Adds `<pie-item-list>`: `<pie-item-summary>` rows with a details column, host actions, the item's summary clipped below the first line of each of its `passages`, the entry's search `highlights` below it and a sticky expand button that mounts the item's players. An entry may leave `config` out and carry a `summary`, for a host that fetches the item on `expanded-changed`. A match snippet renders only its text and `<mark>` elements. `details`, `actions` and `highlights` take a custom element tag name, which receives the entry as `entry`, or a render function that may return an `{ update, destroy }` handle or a promise of one; a failing extension fires `extension-error`. `expandedIds` expands rows by id over `expanded`, and the list re-dispatches its rows' `load-complete` and `player-error` with the entry `id` and `part`. One i18n provider serves the list, its rows and their players. `<pie-item-summary>` and the list gain `loaderConfig`, passed to the player. The interface catalogs gain `player.list.expandA11y`, `player.list.collapse`, `player.list.playerError` and `player.list.highlights`, and the theme registers `--pie-item-list-clip-height` and `--pie-item-list-sticky-top`.
- Updated dependencies [e0797ec]
- Updated dependencies [db7d543]
- Updated dependencies [2dee856]
- Updated dependencies [f5e11b1]
  - @pie-players/pie-players-shared@1.0.0-beta.5

## 1.0.0-beta.4

### Patch Changes

- 87c6776: Add nine machine-generated locales to the optional tier, chosen against the edtech markets the suite ships into: `en-GB` and `en-AU` (British/Australian English delta catalogs), `es` (Latin-American neutral Spanish), `fr` (France French), `ar` (Modern Standard Arabic — the suite's first RTL locale, whose six CLDR plural categories run the full plural machinery), `pt` (Brazilian Portuguese), `ko` (Korean), `ja` (Japanese) and `zh` (Simplified Chinese). Each ships with a terminology brief, enters as `generated` (unreviewed, freshness-gated), and registers under a tag chosen for variant reach: bare `es`/`fr`/`ar`/`pt`/`ko`/`ja`/`zh` catch every regional host through RFC 4647 widening, while `en-GB`/`en-AU` stay regional so bare `en` keeps resolving to bundled English. Also adds `scripts/validate-catalog.ts`, the self-check a generation run makes before a locale registers. Arabic's layout audit (RTL mirroring, fonts) is still owed before a Middle East host promotes it.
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
- 52ade60: Add a Romanian generated locale. Registered under the bare `ro` tag so `ro`,
  `ro-RO` and `ro-MD` all widen to it; standard Romanian as written in Romania,
  with the imperative on controls and `tu` where a possessive is unavoidable,
  comma-below diacritics, Romanian quotation marks, and all three CLDR plural
  forms — `other` takes `de` before the noun (`20 de încercări`), and `102` is
  `few` again. Enters as `generated` (unreviewed, freshness-gated) with a
  terminology brief in `briefs/ro.md`; a Moldovan host overrides per key through
  `customMessages`.
- a3432aa: Corrections to all fourteen interface-locale catalogs from a review by three independent expert reviewers per locale (fidelity and terminology, grammar and linguistics, localization QA); a change landed only where at least two of the three agreed on it. The learner-visible repairs: the Spanish catalog moves its instructions and screen-reader guidance to the unstated-usted register its brief fixes (the catalog had been generated in tú); Korean and Japanese tool-move announcements name the destination coordinate instead of reading it as a distance; the Swedish text-to-speech tool and its announcements are spelled `uppläsning` (the brief carried the same misspelling and is corrected with them); Arabic repairs a garbled debugger label, a reversed developer instruction and two theme strings whose subject bound to the wrong theme; Welsh repairs a garbled protractor description, a missed soft mutation on the four "make taller" controls and the chemistry term for diatomic nonmetals; French names the Spanish dictionaries per its brief and removes a gender-agreement slip; Portuguese gives Previous its own label (it duplicated Back); Romanian announces rotation as `{degrees}°`, the only form grammatical for every value; Chinese pairs rewind with fast-forward (快退/快进) and uses full-width colons in the developer labels; en-GB converts the one `initialize` the delta missed and uses `coordinate grid`, and en-AU takes its own `Graphics Calculator` and `Cartesian plane`, now documented in its brief. The reviewed Dutch catalog takes seven small consistency fixes (`het onderdeel`, `aanbieder`, `Beste beschikbare stem`). Keys, placeholders and plural shapes are unchanged; status stays `generated`, and each manifest entry records the review.
- b6887bb: Add `@pie-players/pie-item-list`: `summarizeItem` (from `./summarize`, Node-safe) reduces a PIE item to a readable summary, and `<pie-item-summary>` renders it as one sanitized list row with math as MathML and answers for instructors only, loading no element code. No summarizer resolver ships yet, so elements summarize from their prompt or label. The row's labels add `player.summary.*` keys to the bundled and generated catalogs.
- 277b122: Add the optional machine-generated locale tier: `@pie-players/pie-i18n-generated` ships provenance-marked, unreviewed catalogs generated from the English source against per-locale terminology briefs, starting with Thai (`th-TH`). Hosts opt in by installing the package and composing its loaders after the bundled ones in `createPieI18n`; a host that never sets a generated locale loads nothing. `check:i18n-generated` gates key, placeholder and plural shape against `en-US` and fails when English has moved and a catalog has not been regenerated. A Dutch calibration run against the audited `nl-NL` catalog (`calibration/nl-NL-calibration.md`) measures what the pipeline delivers and scopes the native review pass.
- 7a68d92: The Thai catalog covers the passage-and-question resize handle and its passage-width readout, which fell back to English.
- a63c2cc: Add Welsh (`cy`) and Swedish (`sv`) generated locale catalogs, alongside UK
  English (`en-GB`) and Arabic (`ar`) already in this package and US English
  (`en-US`), the bundled fallback in `players-shared`. Both new catalogs are
  machine-generated and unreviewed at 517/517 keys against the current English
  source; Welsh carries all six CLDR plural categories on every plural group.
  Hosts opt in by adding `cy`/`sv` to `availableLocales` — nothing loads until a
  host requests them.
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
