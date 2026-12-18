# @pie-players/pie-players-shared

## 1.0.0-beta.15

### Patch Changes

- 9736c13: The answer eliminator takes an opt-in masking mode for parity with Learnosity's Response Masking: `toolParameters.answerEliminator.interaction: "masking"` (`interaction="masking"` on the element) lays a toggle over each whole choice, or has an inline or `display: contents` choice pass its clicks to a visually hidden one, so clicking a choice eliminates or restores it, and blocks selecting any choice while the tool is on. Turning the tool off frees the other choices and keeps the eliminated ones blocked, restorable only with the tool on again. Its toolbar button is then named Answer Masking, with an eye-slash icon, and its toggles "Mask {choice}"; `always-on` keeps the toggle interaction. `strategy` gains `hatch`, a hatched box over the whole choice with its text greyed. The default stays `strikethrough` with a toggle beside each choice. A toggle whose element names the choice from its text, as select-text does, no longer ends its name with the choice's "(eliminated)" announcement after the item re-renders. A toggle on a choice holding math takes the speech the toolkit labels the math with, which arrives after the toggle is named, so legacy multiple choice no longer names it by the expression's digits run together ("Eliminate 12" for one half).
- 5b3c030: A tool context resolver whose result leaves `visible` out, or that returns nothing, now leaves the tool to the item toolbar's relevance and applicability checks, where a PNP-granted tool survives relevance; it used to show the tool. Its `params` still reach the tool. `calculatorResolverFromMetadata({ key, values, otherwise })` builds the calculator's resolver from an item search metadata key the host names: a listed value shows that calculator type or, mapped to `none`, hides it. `sectionFromItem` takes a `searchMetaData` option and sets it on the item, where the helper reads it; Host S declares `sectionFromItem` locally, so it adds the option there before passing it. Hosts A and S answer `visible` in every calculator result, so their toolbars show what they did before (PIE-1805).
- 6aa7e77: Tab past an open calculator's last control now leaves the calculator. Focus used to stop on an invisible element at the calculator's end, where every further Tab did nothing, when the item's first control was hidden with `visibility: hidden`, as multiple-choice's "Show correct answer" toggle is. Focus now goes to the item's first control that takes focus, else the page's next stop after the calculator button, else that button. The calculator's focus guards no longer carry `aria-hidden`, which axe reported as `aria-hidden-focus`, and focus traps no longer count a `visibility: hidden` control as a stop. Host A and Host S, which open the calculator from the section player's item toolbar, get the fix.
- f423c61: Item session control's `feedback: "correctness"` now asks an element to withhold the correct response: a revealed item's env carries `revealCorrectResponse: false` beside `mode: "evaluate"` and `role: "student"`. Only an element that honours the field acts on it, marking the learner's own response and offering no Show correct answer toggle, so a learner who checks a wrong answer cannot read the key and copy it into the next Try. pie-elements-ng's element contract lists the elements that do, from their next release; any other element, and an earlier release of one, ignores the field and renders as before. The field is a rendering request, not answer-key protection: an unhosted player still ships the item model, `choices[].correct` included, to the browser. `feedback: "solution"` still projects `role: "instructor"` and now sets `revealCorrectResponse: true`, so a value the host set on its own env cannot leak into it. Under `"correctness"`, a section env whose own `role` is `"instructor"` keeps its correct-answer view. `Env` and `FeedbackEnvOverride` gain the optional field.
- cdbdb3b: The ESM loader trims slashes from CDN base URLs and view subpaths with a loop instead of a regular expression that backtracked quadratically on long runs of `/`.
- d7c5196: The highlighter gains keyboard annotation. Placing `annotationToolbar` on an item or passage toolbar now renders its Annotate button there, which starts a mode in that content: the arrow keys move a visible caret, the platform's word modifier moves it by word, Shift extends a selection and opens the annotation strip on it, Tab moves into the strip, and Escape or the button stops the mode with focus back on the button. Starting and stopping are announced, and the button reports its state through `aria-pressed`. Hosts R and S, which place `annotationToolbar` on item and passage toolbars, gain the button there. A host composing its own toolbars gets the contract from `@pie-players/pie-assessment-toolkit/tools/registration`: `KEYBOARD_SELECTION_REQUEST_EVENT`, `KEYBOARD_SELECTION_CHANGE_EVENT`, `KEYBOARD_SELECTION_ATTRIBUTE` and `KeyboardSelectionDetail`; a request no gateway claims is reported as a `tool-request-open` failure. The same entry now exports `flatTreeParentElement`, `walkFlatTree` and its `FlatTreeVisitResult`. Item toolbars call a `selection-gateway` registration's `renderToolbar`, and `filterToolIdsByActivation` accepts several activations.

  An item toolbar button takes focus when a pointer presses it, which WebKit does not give it, so in Safari closing a tool's window returns focus to its button. The section player's scroll hint no longer covers a control that keyboard focus scrolls to the bottom of the items pane. Escape in the strip no longer brings it straight back. On Hosts R and S, after an action in the strip, selecting the same text somewhere else, or growing the selection by a space, opens the strip again, where before it stayed down. In Safari, Shift+F10 no longer closes the strip as it takes focus, and Escape or an action in the strip returns focus to where it was, which it lost before. On Hosts A, C and R, which place `textToSpeech`, the reading panel that drops below its button when the space beside it is too narrow now opens above the button where below would leave the viewport, and pins to the viewport's bottom where neither holds it.
- 1a85804: Under `ndsIcons`, the calculator window's controls now follow a locale change. The window renamed a `<pie-nds-icon-button>` control only when it found the tag `nds-icon-button`, which the vendored button stopped registering when it became `pie-nds-icon-button`, so a screen reader kept the names of the locale the window opened in while the tooltips moved.

  `<pie-nds-icon-button>` now loads through one helper, `loadNdsIconButton` in `@pie-players/pie-players-shared/ui/fontawesome`, for the toolbar, the calculator window, the read-aloud trigger, the answer eliminator's toggles and the items pane's scroll hint. A bundle that fails to load is imported once and reported by one warning, like a FontAwesome stylesheet that fails; each control used to retry the import, and most warned on their own. Every one of those controls is then a plain button. The scroll hint and the window's controls used to stay undefined elements, which draw no button at all: the scroll hint now waits for the tag as the toolbar does, and the window rebuilds its controls as plain buttons once the load fails. The module also exports `NDS_ICON_BUTTON_TAG`, `isNdsIconButton`, `isNdsIconButtonDefined` and `installNdsIconButtonAssets`, the FontAwesome setup a mounted button needs.

  Host A, the one recorded host that sets `nds-icons`, passes no `locale`, so the label fix does not reach it. Its scroll hint is a plain button until the tag registers, then the NDS one, and a failed load now leaves it plain controls that work.
- 49e7986: The vendored `pie-nds-icon-button` now falls back to the theme when its host sets none of its colour hooks (PIE-1571). Each hook it reads (`--color-interactive-blue`, `--color-primary-white`, `--color-primary-black`, `--color-new-gray`, `--color-focus-blue`) falls back through `--pie-button-color`, `--pie-button-bg`, `--pie-text`, `--pie-background-dark` and `--pie-button-focus-outline` before upstream's fixed blue, white or black. The toolbar, TTS, scroll-hint and answer-eliminator buttons already set those hooks themselves, so they render as before. The danger variant's red is unchanged.
- b4ecee3: Tighten inline style and SVG attribute filtering in the item markup and tool icon sanitizers. An inline style now keeps a `url(#id)` that names an element in the same document, as an SVG gradient, mask or clip path does, which it used to drop.
- 73b1a96: The IIFE loader, math rendering, the SchoolCity TTS provider and the TTS settings panel trim trailing slashes with a loop instead of a regular expression that backtracked quadratically on long runs of `/`.
- @pie-players/pie-language-tags@1.0.0-beta.15

## 1.0.0-beta.14

### Patch Changes

- 1cc2fb1: `applyDebugAttribute` in `@pie-players/pie-players-shared` reads a player's `debug` attribute, and the item, section and assessment players now share it where each kept its own copy. The meaning is unchanged: `"false"` in any case, `"0"` and `""` turn logging off, any other value turns it on, and a player given a value writes it to `window.PIE_DEBUG`.
- fcefc87: Item and passage content wider than its column now scrolls sideways inside the player instead of being cut off by the section player's panes or spilling out of the item player (WCAG 1.4.10 Reflow at 400% zoom). The item player makes its item and passage containers a focusable group named "Scrollable content" (new interface-locale key `player.scrollableContentA11y`, translated in every generated catalog) only while in-flow content or text overflows them: an authored `min-width`, preformatted text, a long URL, a fixed-width element layout. Tables and images keep their own scroll wrappers, and a container that fits stays a plain block. While a container scrolls, it reserves room below its content for a popup an element opens inside the item, such as a math keypad, so the popup shows whole and scrolls sideways with the content.
- 43397dd: Surfaces that mean "page" read `--pie-background` in place of `--pie-white`: the section split-divider grip, the spinner and content loading scrims, the legacy table cell borders and the calculator backing, so a host that sets only `--pie-background` gets its page colour on them. The section scroll-hint fade ends in `--pie-background-dark`, the pane it sits over, and its fallback button takes the `--pie-button-*` pair. The graph tool's toolbar sits on `--pie-surface` with its labels in `--pie-text`, and the pressed tool is `--pie-background` on `--pie-text`, which holds 4.5:1 in every theme. The DaisyUI mapping takes `--pie-black` from `base-content`, so shadows mixed from it darken on a light DaisyUI page (PIE-1570).
- 2c47ede: `<pie-assessment-player-default>` no longer overflows the stack when a host assigns a `session` that refers to itself: the player resumes from it, and an echo of it is a no-op, as with any other session. The echo check also compares a `Date` or a `Map` in a session by identity, where it used to count any two as equal. `cloneDeep` in `@pie-players/pie-players-shared/object` now copies a value that contains itself with the same cycle; a value reached by two paths that are not a cycle is still copied once for each path.

  `@pie-players/pie-players-shared` adds the helpers the packages had each copied: `structurallyEqual` (cycle-safe equality for plain data, with an option to tell a key holding `undefined` from an absent one) and `cloneSnapshot` (a copy that never throws) on `/object`, and `escapeMarkupText` and `escapeMarkupAttribute` on `/security` and the root. The assessment toolkit, the item list, the item player, the section player, the magnifier and the event and session debuggers use them in place of their own copies, without a change in behaviour.
- 4af3527: Read-aloud says "blank" between two pauses at an answer blank the content draws, instead of reading its marks or its screen-reader label (PIE-1778): a run of underscores or dashes, brackets around space in an equation or full-width ones, a box in an equation written as text, or a line under space, shown or hidden from assistive technology and across markup within a line. A gap alone on its line, such as a separator rule, and a typed em dash (`---`) between words pause without the word. The word is the content language's, from the interface catalogs' new `tools.textToSpeech.spoken.answerBlank` key, with English and Spanish built in; any other language without the key pauses alone. `answerBlanks: "pause"` in the `textToSpeech` tool config pauses alone everywhere, and the TTS settings panel gains an Answer blanks field for it. An empty response slot marked `data-tts-blank` reads as a blank. In math, a box, an empty line, a rule, brackets around space, underscores, or an element MathML `intent` names a blank reads with the word in its place ("3 plus blank equals 5") instead of being named ("white medium square"). Read-aloud also reads an equation shown beside or inside an `aria-label` that speaks it for screen readers, and math holding a no-break space such as TeX's `\ `, both of which it skipped; the space is not spoken. Content that shows only answer blanks no longer offers read-aloud. Screen readers still say the label.
- @pie-players/pie-language-tags@1.0.0-beta.14

## 1.0.0-beta.13

### Patch Changes

- 2f7b7d2: A load error now says why each element failed to register. `ElementLoaderError` led with "Element registration failed; missing tags: …" and left the reason to `reasons` and the logs; its message now carries each distinct reason, then the tags, so the player's error state and its `player-error` and `framework-error` messages show it.

  Under `strategy="esm"`, an element version whose package `exports` lack the `./browser/*` build its view needs fails with the new reason `no-browser-esm`, read from those exports: for example "@pie-element/multiple-choice@13.4.3 has no browser ESM build (its package exports publish no ./browser/* entry); load it with the IIFE or preloaded strategy, or use a version that publishes browser ESM". It was a `module-load-failed` reason naming a URL that was never requested.
- c926cc3: `@pie-players/pie-players-shared` no longer depends on `semver` or `ipaddr.js`, and `@pie-players/tts-server-sc` no longer depends on `jose`, so hosts install three fewer third-party packages (PIE-1707). The loaders compare versions with their own SemVer 2.0.0 functions, which match `semver`'s strict-mode answers, and the build inlines `ipaddr.js` into the `security/private-hosts` entry. The SchoolCity provider signs its HS256 bearer token with `node:crypto`; the token carries the same header and claims.
- 54059e5: A failed IIFE element bundle now reports why. When the bundle `<script>` fails, the loader requests the URL again to read the bundle host's answer: a client error or a failed compile ends the retries at once with the host's message, and other server errors are retried as before under that message. A 401 or 403 is retried too, since that request cannot carry the cookies a `<script>` sends to another origin. `bundle-retry-status` gains a `failed` state for the early end. The section player's passages pane shows the load error where it stayed on "Loading passage content…".

  The loader's outer deadline now defaults to the IIFE retry window plus one attempt, so a bundle that never builds fails with the host's last answer instead of a generic "not defined within 120000 ms", and an `iifeBundleRetry.timeoutMs` above two minutes is honoured. Retry delays spread over ±20%, the request for the host's answer gives up after 10 seconds, and with an integrity hash it is the same request that checks the bytes.

  Host A, which exits the session on `section-error`, now gets it within one attempt on such a failure instead of after the two-minute retry window.
- @pie-players/pie-language-tags@1.0.0-beta.13

## 1.0.0-beta.12

### Patch Changes

- e74a2de: Element bundles can carry Subresource Integrity hashes (PIE-1580). `loaderOptions.integrity` maps a bundle or module URL to its `sha256`, `sha384` or `sha512` hash, and the browser refuses to run code whose bytes differ: the `iife` strategy sets the hash on the bundle's script, and browser ESM puts it in the import map and on each `package.json` read. Browsers before Chrome 127, Safari 18 and Firefox 138 ignore import-map hashes. A malformed hash fails the load, and `requireIntegrity: true` refuses any load without one. A refused load fails its elements with the `integrity-failed` reason, dispatches `pie-bundle-integrity-failed` on `window` with the URL, the expected hash and, when the bytes can be fetched again, their actual hash, and reports to the instrumentation provider. Once `integrity` holds an entry, a load it has no hash for goes ahead and reports `pie-bundle-integrity-unchecked` with its URL, once per URL, so a host sees hashes keyed by another URL and bundles without one before it sets `requireIntegrity`. The `iife` strategy stops retrying a bundle whose bytes do not match.

  Browser ESM loads, which include the item player's `esm` strategy, `<pie-print>` and the item list's pinned summaries, now admit only exact versions unless the host passes an `elementPackagePolicy`, so a dist-tag such as `latest` or a range fails the element's load. A host that loads tags passes `requireExactVersions: false`; `allowedPackages` is now optional and accepts `@scope/*`. `installTrustedTypesDefaultPolicy({ scriptUrlPrefixes })` from `@pie-players/pie-players-shared/security` installs a Trusted Types default policy for pages that enforce Trusted Types: it sanitizes the HTML legacy elements assign through `innerHTML`, admits only JSON as script text, and admits only script URLs under the host's prefixes.
- dd7683c: The focus rings of the split dividers, the passage and media-gated item cards, the section tabs, the assessment Back and Next buttons and the floating tool window's header and buttons now take each color scheme's `--pie-focus-keyboard-outline`, the ring item content draws, where most kept a fixed blue that fell below 3:1 against the page under three schemes each, yellow-on-navy at 1.5:1 (PIE-1561); under the default theme they resolve to that token's `#0952c8`, where they drew `#146eb3`, `#1d4ed8` or `#3b82f6`. The tool window's buttons no longer draw a ring when clicked.
- e538ab6: A `.pie-table-scroll` wrapper with nothing to scroll no longer clips what a PIE element opens inside the table. Previously the keypad of a math-inline or math-templated answer field in a table was cut off at the table's bottom edge; in a table that fits its column it now opens in full. The theme makes the wrapper a scroll container only while it is a region. The live item player keeps it a region only while the table is wider than its column. Markup sanitized outside the player keeps the region, and the scroll, on every wrapper. The wrapper is `display: flow-root` instead of `block`, so the table lays out the same either way.

  To decide whether a wrapper scrolls, the player now measures the wrapped table or image by its own width and inline-start margin, not by the wrapper's scroll width. An open keypad that reaches past the column therefore no longer reads as overflow and turns the wrapper back into a scroll container. Transformed content is still measured by the scroll width, which counts the transform. An image wrapper still scrolls as before. It no longer becomes a tab stop when the only thing past the edge is the image's empty end margin, or an overflow of 1px. A keypad in a table that does scroll is still clipped by it: escaping a scroll container is the element's to do, by positioning its popup `fixed`.
- @pie-players/pie-language-tags@1.0.0-beta.12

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
- 677f1e3: `sanitizeItemMarkup` no longer lists `mprescripts` among the MathML tags it adds
  to DOMPurify's allowlist, since DOMPurify keeps it already. Markup sanitizes as
  before.
- 66477a7: Toolbar buttons follow one appearance contract (PIE-986).
  - Under `ndsIcons`, every packaged tool's toolbar button now renders as `<pie-nds-icon-button>`, not only the calculator's: `pie-default-tool-loaders` gives each built-in icon name a FontAwesome glyph, so the toolbar is no longer a mix of circular NDS buttons and square framework buttons. The protractor takes `compass-drafting`, since FontAwesome draws no protractor.
  - An open tool's NDS toolbar button is now visibly on. The `tertiary` variant painted on and off alike, so the open state reached assistive tech only (WCAG 1.4.1, 1.4.11); it now takes the fill and glyph the plain button's on state paints.
  - The toolbar's on state, plain and NDS, honours `--pie-tool-trigger-active-background`, `-color` and `-border-color`, the hooks the inline TTS and calculator triggers already honour, so a host styles every open tool with one set. Unset, it paints what it painted before. Hovering an open plain button no longer swaps its glyph to the off-state hover colour.
  - The inline calculator trigger's border and ink read `--pie-button-border` and `--pie-button-color` ahead of `--pie-border` and `--pie-text`, like the toolbar's buttons, and its hover glyph follows `--pie-button-hover-color` through the theme instead of a fixed `#667eea`. A host that sets the button tokens now restyles this trigger with the toolbar; one that set only `--pie-border` or `--pie-text` sees it follow the button tokens instead. Of the recorded hosts, one sets `--pie-button-border`, `--pie-button-color`, `--pie-border` and `--pie-text`, so its trigger border and ink move to its button values, matching its toolbar; the other sets both pairs to `inherit` under a colour scheme, so it is unaffected. The trigger fill keeps reading `--pie-button-background-color` ahead of `--pie-button-bg`, the order a recorded host's `initial` override relies on.
  - The vendored NDS icon button is refreshed to NDS `v5.6.0` by a new `bun run sync:nds-icon-button` script, which builds it from an NDS checkout with this repository's toolchain and applies PIE's patches. The button now forwards `button-aria-pressed`, `expanded` and `controls` to its inner `<button>` itself, so the toolbar and the inline TTS trigger stop mirroring them by hand.
- a6f323c: A markup custom-element tag that `elements` does not declare and no model
  references is a config-contract warning instead of an error, so items that
  carry one, such as a leftover rubric tag, render again in the item and section
  players. The item player removes such tags from its runtime copy of the markup
  and keeps their content, through the new `removeUndeclaredMarkupTags`, so an
  undeclared tag never upgrades an element another item registered. A model whose
  element is undeclared still fails validation.
- @pie-players/pie-language-tags@1.0.0-beta.11

## 1.0.0-beta.10

### Patch Changes

- e566569: `pie-item-player` and `pie-assessment-toolkit` answer `interfaceLocaleContext` only once a host chooses a locale: `locale` set, or a supplied provider resolving a locale other than `en-US`. Before that a PIE element labels its chrome in the language its item declares, as on pie-elements, instead of in a default `en-US`; a host that wants English over the item's language sets `locale="en-US"`. `hostChoseInterfaceLocale` in `@pie-players/pie-players-shared/i18n` holds the rule.
- 022bb44: Players answer `interfaceLocaleContext` with the locale the host asked for, from the moment it is set, and `<pie-item-list>` and `<pie-item-summary>` forward `locale` so an explicit `en-US` is answered there too; a row or player handed a provider its owner already asked for that locale leaves it alone, so a failed catalog loads and reports once. The toolkit and section shell stamp `lang` and `dir` only once a host chose a locale. In the i18n engine, `getLocale()` names the locale actually served, a host override for `es-MX` layers over a shipped `es` catalog, and a host override of one plural category keeps the catalog's other forms instead of throwing.
- 3c450db: Nested `AssessmentSection.sections` now deliver. The assessment player's delivery plan walks test parts and top-level sections in document order and descends into nested sections, so a nested subtree becomes its own consecutive delivery steps instead of being silently dropped. Every section still becomes a step, including one that only groups its subsections, as content-less top-level sections always have.

  `AssessmentSession.completedAt` is stamped by the assessment player's `submit()` (first timestamp kept on a repeated submit) and the toolkit exports `markAssessmentSessionSubmitted` for hosts that roll their own submission flow.

  `TestPart.navigationMode` and `submissionMode` are optional: they are QTI 3.0 import metadata that no player reads, and requiring them made hosts author values the linear delivery cannot honor.
- e3e6da5: `validatePieConfigContract` reports a model with no `id`, two models sharing one and two markup elements sharing one in a new `bindingWarnings` list; they do not invalidate the config, since content carrying them has always rendered. `updatePieElement` now updates every matching element even when some fail and rejects once, after all elements settle, with one error naming each failed element; the `model not found` message carries the element's `id`.
- 6d4cba0: `@pie-players/pie-language-tags` is the new home of the language-tag lookup and matching that `@pie-players/pie-players-shared/i18n/language-tags` re-exports, and of the i18n conformance spec, so pie-elements-ng's i18n engine runs the same code and reads the same spec.
- b8ba5f4: The vendored NDS icon button now registers as `<pie-nds-icon-button>`. On a page that also loads NDS, the shared `nds-icon-button` name left whichever copy defined second skipped or throwing, so PIE's toolbar, read-aloud and scroll-hint buttons could render with the host's version. The `./nds-icon-button` export path, the `nds-icons` opt-in and the `nds-icon-button__*` BEM classes are unchanged; a host stylesheet that selects the old element name must select `pie-nds-icon-button`.
- cdedeb8: Every package now ships a `LICENSE` file, the published bundles keep the `@license` notices of the libraries they inline (DOMPurify, lit, MathJax, speech-rule-engine, MathLive, Compute Engine, JSXGraph), and every package that inlines third-party code ships a `THIRD-PARTY-LICENSES.txt` beside its bundles with each inlined package's version and full licence text; builds used to strip the notices. `@pie-players/pie-calculator-cortex`'s licence file is now the MIT text plus the third-party notices.
- cdedeb8: Every `exports` entry of every published package now lists a `default` condition straight after `import`, with the same target. `require.resolve` and any resolver that matches neither `import` nor `types` used to fail with `ERR_PACKAGE_PATH_NOT_EXPORTED` and now land on the ESM file. The packages stay ESM-only; none ships CommonJS, and `docs/install/packages.md` says so.
- da266bd: The content stylesheet no longer restyles a host page's own elements: the legacy content classes that are common words (`.abs`, `.variable`, `.whole`, `.noprint`, `.passage-title` and the rest) now match only inside `[data-pie-content]`, and only `kds-*`, `mjx-*`, `TEX-*` and `.frac` stay page-wide. Authored markup a host portals outside a `[data-pie-content]` subtree loses the confined rules.

  The item player and the print player adopt the content stylesheet into the ShadowRoot they sit in, through the new `adoptContentStylesInto` in `@pie-players/pie-players-shared/ui/content-styles`, so content mounted in a host's shadow tree is styled. The NDS icon button loads when `ndsIcons` is on instead of at import. The toolkit's CSS highlight names are now `pie-tts-word`, `pie-tts-sentence` and `pie-annotation-<colour>`, and the colour-scheme registry is shared across module copies on a page like the provider registry. `check:event-names` fails on a new event outside the `pie-` namespace.
- ed88428: Published bundles are fully minified, whitespace included, about a fifth smaller across the suite; licence and `/*!` comments stay, and `/* @__PURE__ */` annotations go. The Cortex calculator ships one copy of Compute Engine, shared by the main bundle and its evaluation worker, which cuts the package from about 14 MB to 8.4 MB, and the worker keeps its blob wrapper for cross-origin pages. Packages publish only the declaration files a type entry reaches. `check:bundle-safety` fails any Vite bundle that is not minified, and `check:declaration-reachability` fails a package that ships an unreachable declaration.
- c100692: The `@pie-players/pie-players-shared` root now lists its exports by name. The object helpers, attribute coercion and content styles are exported only from their subpaths (`/object`, `/ui/attribute-coercion`, `/ui/content-styles`), and the root no longer carries internal UI helpers that no published package or host imports from it: `createPointerRotateController`, `normalizeDegrees`, the safe-storage helpers, `isTabbable`, `scopeSelector`, the overlay geometry functions and placement step constants, and the pointer and overlay helper types. The test-only `resetContentStylesWarningForTesting` is gone from every entry.

  Every package exports `./package.json`, so a tool can read the installed version through the `exports` map.

  Only the four CDN entry points keep `unpkg` and `jsdelivr`. The section player's and the item list's now name their `dist/browser/` build, which is the file a CDN page loads; every other package drops both fields.
- Updated dependencies [6d4cba0]
  - @pie-players/pie-language-tags@1.0.0-beta.10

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

## 1.0.0-beta.8

### Patch Changes

- 551ffeb: Arabic content gets the same calculator, graph, ruler and periodic-table visibility as its English counterpart: the math and science gates read Arabic-Indic and Persian digits, Arabic punctuation and currency words, and Arabic science vocabulary. The dictionary and picture dictionary mark their results with the corpus language and direction, and the periodic table names elements in Arabic under an Arabic interface locale.
- 525c81c: `ItemEntity` and `PassageEntity` add optional `curriculumStandards` and `skillLevels`, and `./types` exports `CurriculumStandard` and `SkillLevel`. Both are interchange fields named after QTI 3 Curriculum Standards Metadata 1.1 and LOM classification: players carry them and never read them. The content-model page lists the provider ids and skill-level sources.
- da39465: `en-US` is the only catalog `players-shared` bundles. `BUNDLED_LOCALES` drops `nl-NL`, `BundledLocaleCode` narrows to `en-US`, and `loadBundledCatalog("nl-NL")` rejects — the provider treats that as the fallback chain, so a host whose loaders compose the generated tier resolves Dutch unchanged through the catch, while a host composing only `loadBundledCatalog` that requests `nl-NL` renders English where it rendered Dutch. The Dutch catalog itself — the framework's audit language, native-speaker-reviewed — moves verbatim into `@pie-players/pie-i18n-generated` as a `reviewed` catalog with its English snapshot, so a host that never installs the optional tier never fetches it. The provider unit tests exercise Dutch through a synthesized fixture now, and the item-list tests pin that a bare requested `locale` alone renders English while a composed host serves Dutch.
- e79c775: `negotiateContentLanguage` and `findClosestLanguageMatch` widen to a sibling only when it carries the request's variant and private-use subtags, so `en-GB` is never served `en-GB-x-gulf`, and `negotiateContentLanguage` ranks siblings source first, then by tag, so the order of `available` never decides. Read-aloud sends the content language without variant subtags, so `en-GB-x-gulf` is read by an `en-GB` voice. New export: `languageTagWithoutVariants`.
- ca970e3: `negotiateContentLanguage` records `substitution: "variety"` when its closest match is another variety of the requested language, one naming a different region or different variant subtags (`es-MX` served `es-ES`, `en-GB` served `en-US`); `es-MX` served `es` is not. `ContentSubstitution` gains `"variety"`, so hosts that branch on a served identity's `substitution` should handle it.
- d29b05c: The periodic table's phase value (solid, liquid, gas) now shows in the interface locale. A phase the catalog does not carry shows as the data file writes it.
- a9695b7: Toolbar glyphs no longer render blank (R-03, R-13, R-14, R-24). The FontAwesome that `<nds-icon-button>` needs comes from one place, `@pie-players/pie-players-shared/ui/fontawesome`, now used by the item toolbar, the inline TTS control and the section player's scroll hint, which under `ndsIcons` previously had no FontAwesome in its shadow root. The highlighter and strikethrough icon names gain built-in glyphs, and the answer eliminator's button draws its registration's icon. The annotation toolbar's screen-reader announcements follow the interface locale.
- dfa89e1: The section controller scores the section in the browser with `score()`, which resolves `{ items }` with each item's `provideScore()` outcomes in section order, and `commitPendingSessions()` commits pending element responses before a host reads or submits the session. The layout elements no longer have `provideScore()`; hosts call `getSectionController()?.score()` instead. An item player's load, error, backend and snapshot events reach the host as `item-player-event`, carrying the item's identity. `runtime.player.resolveItemProps(context)` sets player properties per item, and `runtime.player` is typed with the item player properties it forwards. Correct responses that `addCorrectResponse` fills render in a section's item players without entering the section session; the item player marks every `session-changed` it sends while they fill its session with `sessionSource: "correct-response"`, and neither saves nor snapshots that session: autosaves are skipped, and `saveSession()` and `score()` reject.
- 0e6352f: The SSML sanitizer and the SchoolCity TTS provider now classify hosts through one module, the new `@pie-players/pie-players-shared/security/private-hosts` entry (`isCloudMetadataHostname`, `isPrivateHostname`), so they can no longer drift apart. It classifies IP literals with `ipaddr.js` against the IANA special-purpose address registries in place of hand-written patterns, and treats every address outside public unicast space as private. Both checks now refuse carrier-grade NAT (`100.64.0.0/10`), multicast, broadcast, documentation and reserved ranges, all of `fc00::/7` and `fe80::/10`, and the NAT64, 6to4 and Teredo forms that embed an IPv4 address, as well as the IPv6 unspecified address `[::]` and `*.localhost`; IPv4-compatible IPv6, like IPv4-mapped, is judged by the IPv4 address it carries. The SSML sanitizer also gains the Oracle Cloud metadata host and IPv4-mapped IPv6, which the provider already refused. `@pie-players/tts-server-sc` now depends on `@pie-players/pie-players-shared`, and `@pie-players/pie-players-shared` on `ipaddr.js`.

## 1.0.0-beta.7

### Patch Changes

- 885b07e: The answer eliminator's `button-alignment` now takes `start`, `end` and `inline`, defaulting to `inline`. `start` and `end` resolve against the choice's direction, and `left` and `right` remain as their aliases. A standalone element that left the attribute unset moves from `right` to `inline`; set `button-alignment="end"` to keep the old placement. The toggle's accessible name and the "(eliminated)" announcement now come from the players' catalog in the interface locale, and carry its `lang` and `dir`.
- fedd6a0: Content that declares no language no longer takes the interface locale's `lang` and `dir` once a host sets `locale`: the item player stamps it `lang=""` with `dir="auto"`, so Arabic chrome over English content lays the content out left to right. A new `content-language` attribute on `pie-item-player` names the language instead, and a section passes `runtime.contentLanguage` to its item and passage players the same way. A host that sets neither `locale` nor a content language renders as before. The item player logs one warning when undeclared content's script contradicts a named default's direction, and read-aloud's `lang` lookup stops at an empty `lang`.
- c931537: `SettingsMetaData` and `SettingsMetaDataEntity` are removed, so `AssessmentSection` no longer declares `settings`, and `ItemEntity` and `PassageEntity` no longer declare `highlights`. No player reads either: one is backend settings metadata, the other a search response's highlights. Content that carries them still passes through at runtime. A host that writes either field into these types now gets a type error and drops it or types it on its own entity.
- 8259692: `SearchMetaData` and `SearchMetaDataEntity` are removed, and `ItemEntity`, `PassageEntity`, `AssessmentItemRef`, `AssessmentSection` and `AssessmentEntity` no longer declare `searchMetaData`. It is one backend's search index, which no player reads; content that carries it still passes through at runtime. A host that writes the field into these types now gets a type error and drops it or types it on its own entity.
- 75f1716: Locale resolution stays within the requested script. `zh-TW` and `zh-HK` reach a
  `zh-Hant` catalog, and render English when only the Simplified `zh` ships;
  `sr-ME` reaches `sr-Latn` and skips the Cyrillic `sr`. A request whose script
  matches resolves as before. `./i18n/language-tags` adds `languageTagScript` and
  `languageTagScriptsMatch`.
- 067cf18: Keys that commit or cancel an IME composition no longer act on player chrome: the annotation toolbar's keyboard shortcuts, Escape in a focus trap, and the magnifier's Escape ignore them, including Safari's committing Enter, which reports `keyCode` 229 with `isComposing` false. `@pie-players/pie-players-shared` exports the check as `isComposingKeyEvent`.
- 6da86de: Load only unresolved custom-element tags while keeping concurrent requests deduplicated by their original and unresolved maps. This allows an IIFE request for a newer package version when the older version is already registered, while retaining rejection of multiple unresolved versions in one legacy bundle. A request that loads controllers also loads its registered tags that lack one, and an IIFE request keeps the bundle URL naming every requested package unless two versions of one package conflict.
- 5c6cbe8: `LanguagePolicy` gains `matching`, which with `"exact"` stops a request such as `es-MX` being served `es`. `negotiateContentLanguage` takes it as an option, and its fallback now runs from the closest match for the default language through content that declares no language (a `null` entry) to an optional `source`. `fallback` documents item-grain fallback along that chain.
- 8bd5891: Reject an item and passage that assign different executable packages to the same full element tag, before metadata requests or loading. Previously the passage silently replaced the item's package. Both now use the shared aggregation contract; identical declarations still deduplicate and distinct versioned tags remain independent. Existing ItemEntity arrays remain accepted by aggregateElements.
- 584a754: An AfA profile's `item-translation` `language` becomes the `itemTranslation` tool parameter's `language`, typed on `ToolParameterMap`, for a host to pass to delivery as `requestedLanguages`.
- 584a754: Items and passages can be language variants. `ItemEntity` and `PassageEntity` add `language` (BCP 47) and `isAdaptationOf`, `AssessmentEntity` adds `languagePolicy`, and `./types` exports `AdaptationLink`, `LanguagePolicy`, `ContentSubstitution` and `ServedContentIdentity`. The section player sets `env.locale` to an item's or passage's `language` for that content alone and records it as the item session's `content`, which `TestAttemptItemSession` keeps. Item player delivery sends `backend.delivery.requestedLanguages` and, when a load response names the served version as `identity`, renders and scores under its `servedLanguage` and adds `identity` to `backend-load-complete`. `./i18n/language-tags` adds `negotiateContentLanguage`, `findClosestLanguageMatch` and `languageTagScriptLookupSequence`. Content and delivery configs without these fields behave as before.
- cb55fee: Resolve fetched stylesheet asset URLs against their stylesheet location before scoping, reject failed requests and redirects, and redact signed stylesheet URLs from diagnostics while logging the failure reason. Validate CSS resources against the host origin policy; reject @import and image-set forms that could load unchecked resources. Keep shared fetches, per-instance style cleanup, existing selector scoping and host-opted-in cross-origin stylesheet links.

## 1.0.0-beta.6

No changes in this release.

## 1.0.0-beta.5

### Patch Changes

- e0797ec: `cloneDeep` copies only arrays and plain objects and carries any other object over by reference, so a `Date` or a bson `ObjectId` in an item config survives `addRubricIfNeeded` and the element-version overrides intact instead of flattening to its own keys.
- db7d543: `setLocale` lets the last call win: a catalog load that finishes after a later `setLocale` call no longer overwrites that call's locale.
- 2dee856: Adds `<pie-item-list>`: `<pie-item-summary>` rows with a details column, host actions, the item's summary clipped below the first line of each of its `passages`, the entry's search `highlights` below it and a sticky expand button that mounts the item's players. An entry may leave `config` out and carry a `summary`, for a host that fetches the item on `expanded-changed`. A match snippet renders only its text and `<mark>` elements. `details`, `actions` and `highlights` take a custom element tag name, which receives the entry as `entry`, or a render function that may return an `{ update, destroy }` handle or a promise of one; a failing extension fires `extension-error`. `expandedIds` expands rows by id over `expanded`, and the list re-dispatches its rows' `load-complete` and `player-error` with the entry `id` and `part`. One i18n provider serves the list, its rows and their players. `<pie-item-summary>` and the list gain `loaderConfig`, passed to the player. The interface catalogs gain `player.list.expandA11y`, `player.list.collapse`, `player.list.playerError` and `player.list.highlights`, and the theme registers `--pie-item-list-clip-height` and `--pie-item-list-sticky-top`.
- f5e11b1: The item player renders math through `@pie-element/shared-math-rendering-mathjax` 0.1.7, the version `@pie-players/pie-item-list` converts TeX with, which adds the perpendicular and divide macros.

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
- e2f6bde: The developer panels render their visible strings through the interface catalog, closing out the hardcoded-string scan entirely: event/instrumentation/pnp/session-debugger chrome, the session-db payload labels, and the TTS settings' format, sample-rate and example placeholders. Instrumentation record-kind identifiers and session-db payload field names are keyed but carried verbatim across locales — they name the emitted data — while generic labels and status sentences translate. Two dev-panel strings normalize to their catalog forms in English (`dupes:` becomes `Duplicates:`, matching `debug.fieldDuplicates`), and the TTS settings preview mode keeps `SSML` verbatim per the product-name rule.
- 3f275b5: The dictionary, picture dictionary and calculator tools render their learner-visible strings through the interface catalog, so a localized player localizes them too: labels ("Word or phrase", "Look up"), the unconfigured and idle notices, the whole-phrase lookup status ("Looking up “{term}”…", "No entry for “{term}”.") and the calculator's initialization failure. The lookup status summary is a plural group selected by `Intl.PluralRules` rather than a `count === 1` branch, and both dictionary panels now stamp `lang` and `dir` on their host. English rendering is unchanged.
- 32eab13: `loaderOptions.esmCdnUrl` now covers every CDN load the players make. `<pie-print>` takes a `loaderOptions` property for its print modules; the item toolbar and the inline TTS tool load Font Awesome Free from the item player's ESM CDN; the IIFE math renderer loads its speech rules from it; and an import-map scope sends the root-path imports (`/npm/…`) inside jsDelivr-built `+esm` modules to the configured base, so a mirror serves one copy of each dependency. Adds `resolveEsmPackageFileUrl` and the `assetRoot` option of `initializeMathRendering` and `ensureItemPlayerMathRenderingReady`.
- 05e4137: The line reader keeps its place in the tool stack as it moves, returns focus to the control that opened it when it closes, and offers tap controls to move it and to change its reading window height, frame height and width one at a time, which wrap onto a second row in a narrow pane. Focus entering a tool mounted in the section toolbar no longer scrolls the page to the toolbar, and a tool dialog that closes on Escape marks the key handled.
- 074dfa6: Every `lang` the players write is canonical. A provider honours an unshipped
  locale tag as the host spelled it (it may be the key its host messages are
  registered under), so `getLocale()` can return `NL-nl` — a valid request, not a
  valid attribute value. `canonicalLanguageTag` (`Intl.getCanonicalLocales` over a
  usable primary subtag, the rule PIE elements apply to `model.language`) now runs
  at the seams that write attributes: `stampInterfaceLocale` and the `getLocale()`
  of the facade `resolveInterfaceI18n` returns, which every template stamp reads.
  The provider's own `getLocale()` keeps the resolved tag for lookups. The content
  stamp's helper, added earlier as `canonicalContentLanguageTag` and never
  released, takes the generic name. A host that spelled an unshipped tag `NL-nl`
  sees `lang="nl-NL"` stamped; a canonical tag is unchanged.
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
- 28edb54: `resolveInterfaceI18n` now delivers the locale formatters the `I18nProvider`
  contract promises: the facade forwards `formatNumber` and `formatDate`, and a
  provider that does not implement them falls through to `Intl` at the locale
  the provider resolves — the bundled provider's own behaviour. The returned
  type, `ResolvedInterfaceI18n`, states the promise. Section-player components
  resolving through `useInterfaceI18n` get the same two methods. No behaviour
  changes for the bundled provider or for hosts that never format through the
  facade; the first component that needed locale-aware output no longer has to
  reach past the sanctioned resolution path.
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
- 2f34312: Numeric placeholder values in interface strings now render through `Intl.NumberFormat` for the active interface locale, so digits and grouping follow CLDR locale defaults: `ar` renders Arabic-Indic digits, `fr` groups with narrow no-break spaces, `en-US` with commas. Latin-script locales with counts under 1,000 render exactly as before, and string values are untouched. A host overriding strings through `customMessages` is unaffected.
- 6d2dcb4: Adds `pseudoLocalize` with the `en-XA` and `ar-XB` pseudo-locale tags to `@pie-players/pie-players-shared/i18n`. It transforms the English catalog at runtime into accented, bracketed strings padded roughly 40% longer, with every key, plural category and `{placeholder}` untouched, so truncation, concatenation and right-to-left layout faults surface in a demo or e2e run before any reviewer sees a real locale. A host registers the result through `customMessages`; nothing ships it as a catalog.
- a3432aa: Corrections to all fourteen interface-locale catalogs from a review by three independent expert reviewers per locale (fidelity and terminology, grammar and linguistics, localization QA); a change landed only where at least two of the three agreed on it. The learner-visible repairs: the Spanish catalog moves its instructions and screen-reader guidance to the unstated-usted register its brief fixes (the catalog had been generated in tú); Korean and Japanese tool-move announcements name the destination coordinate instead of reading it as a distance; the Swedish text-to-speech tool and its announcements are spelled `uppläsning` (the brief carried the same misspelling and is corrected with them); Arabic repairs a garbled debugger label, a reversed developer instruction and two theme strings whose subject bound to the wrong theme; Welsh repairs a garbled protractor description, a missed soft mutation on the four "make taller" controls and the chemistry term for diatomic nonmetals; French names the Spanish dictionaries per its brief and removes a gender-agreement slip; Portuguese gives Previous its own label (it duplicated Back); Romanian announces rotation as `{degrees}°`, the only form grammatical for every value; Chinese pairs rewind with fast-forward (快退/快进) and uses full-width colons in the developer labels; en-GB converts the one `initialize` the delta missed and uses `coordinate grid`, and en-AU takes its own `Graphics Calculator` and `Cartesian plane`, now documented in its brief. The reviewed Dutch catalog takes seven small consistency fixes (`het onderdeel`, `aanbieder`, `Beste beschikbare stem`). Keys, placeholders and plural shapes are unchanged; status stays `generated`, and each manifest entry records the review.
- b6887bb: Add `@pie-players/pie-item-list`: `summarizeItem` (from `./summarize`, Node-safe) reduces a PIE item to a readable summary, and `<pie-item-summary>` renders it as one sanitized list row with math as MathML and answers for instructors only, loading no element code. No summarizer resolver ships yet, so elements summarize from their prompt or label. The row's labels add `player.summary.*` keys to the bundled and generated catalogs.
- 55033fa: `pie-item-player` takes `passage-layout="splitpane"` to render a stimulus passage beside the item instead of above it, stacking again below a player width of 768px. With `allowed-resize` the split gets a draggable, keyboard-operable divider. The default, `vertical`, keeps the stacked layout.
- 765ddbf: Add the magnifier (`magnification`, `<pie-tool-magnifier>`): a movable, resizable lens over a live copy of the page. The packaged tool set registers it at section level, and `createPersonalNeedsProfileFromAfa` maps AfA `magnification`'s `zoom-amount` (`all-content`, else the `selectMagnification` `text` amount) to its starting `zoom` tool parameter.
- b1f5a06: A floating tool window's tap resize controls now change its width and height one at a time, as its corner grips can: narrower, wider, shorter and taller buttons replace the shrink and grow pair, and Shift+arrow keys on the window's header resize along the arrow's axis. Hosts that override the `toolkit.window.shrinkA11y` or `growA11y` messages move to `narrowerA11y`, `widerA11y`, `shorterA11y` and `tallerA11y`.
- 9d1bab9: The TTS settings panel's `preview` custom-provider hook is now typed `Promise<CustomProviderPreviewResult | undefined>` rather than `Promise<void | CustomProviderPreviewResult>`: the same runtime contract, typed by its resolved value. Providers that return nothing are unchanged at runtime, though a bare `async` arrow with no return may need `return undefined` to satisfy the type. `scan-hardcoded` now parses the packages' Svelte templates and warns only on template text and static `aria-label`, `title` and `placeholder` literals — a scoped advisory report, run weekly by the new `i18n-hardcoded-scan` workflow instead of the previous quoted-string regex.

## 1.0.0-beta.3

### Patch Changes

- a9fb597: Image and table scroll wrappers take the node's inline vertical margins, so a table with a negative top margin is no longer clipped, and the item player keeps a wrapper a focusable region only while it scrolls.
- 66cb4d4: `registerPreloadedElements` reads an entry's `package` and `version` from the `piePackage` its `./browser/*` modules export, and defaults `tag` to the package name without its `@`, with `-` for `/`, so `{ element, controller }` registers a pie-elements-ng release that exports it. A `package` or `version` the entry also gives must match the modules, and an element module and controller module from different builds throw. Every entry's versioned tag is now validated before any is registered.

## 1.0.0-beta.2

### Patch Changes

- 8ca86da: The ESM element loader, the runtime-support probe and the print player's default resolver now refuse an element package spec unless it is a scoped npm name with an optional semver version or dist-tag, so an authored spec such as `@pie-element/x@1.0.0/../../../gh/owner/repo@main` can no longer load a module from another CDN path. The refused element fails on its own as `backend-rejected`, and print renders its missing-element placeholder, which now sets the failure message as text. `isScopedPackageSpec` is exported from `@pie-players/pie-players-shared/loaders`.
- 660d0e6: The toolkit no longer calls `Promise.allSettled`, so tool modules load on pages where the global `Promise` lacks it, as zone.js 0.9.1's replacement does; such pages failed with `Promise.allSettled is not a function`. `settleAll` is exported from `@pie-players/pie-players-shared/promise`, and the bundle-safety check now fails any built bundle that calls a `Promise` static other than `all`, `race`, `resolve` or `reject`.

## 1.0.0-beta.1

### Patch Changes

- 4825d4b: `createPersonalNeedsProfileFromAfa` builds a profile from an AfA PNP 3.0 record, and the PNP configuration guide gives each AfA feature's disposition. A profile's `activateAtInit` grants a tool and turns it on the first time a toolbar renders its button in a scope, under the new `pnp-activate-at-init` rule; `ToolPolicyEntry` carries the flag. A profile's `toolParameters` sit under the assessment's and item's, and the three layers now merge key by key where an item entry used to replace the assessment's whole. Read-aloud takes `rate`, `pitch` and `volume` from its `textToSpeech` parameters: `pie-tool-tts-inline` gains `base-rate`, `pitch` and `volume`, `TTSConfig` gains `volume`, and the server backend sends `pitch` on the `pie` transport.
- 21563ca: The answer eliminator is offered where an element declares the AfA PNP 3.0 `answer-masking` support as `static pieSupports` on its class, and takes its choices from the element's `pieSupportTargets('answer-masking')`, so an element built elsewhere gets it with no change here. `elementSupports(context)` reads the declarations from the registered classes, and the item toolbar re-checks when a lazily loaded element is defined. Multiple choice and EBSR releases that declare nothing keep the eliminator. Select-text releases that declare it get a toggle on each selectable token; earlier select-text releases and inline-choice no longer show it, since it found no choices there. When an element replaces its choices' markup, the eliminator reads them again and keeps their eliminations by id. `hasChoiceInteraction` is removed, as are the eliminator's `./adapters/adapter-registry` subpath and inline-dropdown adapter.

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
- aa71a77: `setLocale` selects a locale that only `customMessages` covers when a `loadCatalog` is configured. The loader is asked only for tags in `availableLocales`, so it no longer rejects such a locale and strands the previous one; missing keys resolve through the fallback locale.
- e78ec86: A feature decision no rule produced reports `rule: "none"` and `precedence: null`, in place of the `pnp-support` level it never reached. `ToolsPnpEnforcement` is renamed `PnpEnforcementMode`, the one name for the enforcement mode. The coordinator's no-assessment warning and the PNP debugger's banner now say that an item's `requiredTools` can still grant, and point at the toolkit's `assessment` property; the banner is translated, and stays hidden on the toolkit's own coordinator unless enforcement is `"on"`, as the warning does. The debugger reads placement, providers and the registry from the coordinator's bound policy inputs.
- 7a27a68: Internal readability pass: comments describe the current behavior, magic
  numbers are named constants, and repeated logic is folded into local helpers.
- db71789: `AssessmentSettings.toolConfigs` is renamed `toolParameters`, matching the item setting it falls back from. The region surface and content-dependency contexts type `parameters` as `Record<string, unknown>`.
- 1b0c09d: tts-inline follows the TTS service's run owner instead of a window-global slot: `speak` takes an `ownerId` and the rate the read starts at, and `getRunOwner()` names the run's owner, so a read another tool starts closes the inline panel. Content holding only a `data-catalog-idref` card is read, and the tool shows for it (`hasSpokenContent`). A read with nothing to speak says so, and a readiness failure reports `tools.textToSpeech.initFailed`, which replaces `tools.textToSpeech.inline.initFailed`. `setHighlightTargetResolverProvider` is required on `TtsServiceApi`.
- 97a00b8: The TTS settings panel drops its `adapters` prop and component-mode provider tabs; custom providers implement the exported `CustomProviderDescriptor`, whose context no longer carries `toolkitCoordinator` and whose apply and preview results no longer carry `message` or `note`. Apply waits for `ensureTTSReady()` and keeps the panel open with the error when the backend fails to start. Stopping a preview, switching tabs or starting a toolkit read ends the preview and releases its audio. The Google voice-type and gender filters stay in panel storage, and an unlisted Google voice applies as unset. The panel's strings are localised under `debug.tts.*`.
- e31114a: Tool parameters reach every tool policy shows, granted or not and whatever `pnpEnforcement` is: an item's `toolParameters` entry on its own toolbar and scope, else the assessment's `settings.toolParameters` entry. `ToolParameterMap` types the packaged tools' parameters, `ToolPolicyEntry.settings` is renamed `parameters`, `decideFeaturePolicy` types `parameters` by feature id, and tools read theirs through `ToolbarContext.getToolParameters`. The answer eliminator's strategy moves from `tools.providers.answerEliminator.strategy` to `toolParameters.answerEliminator.strategy`. The calculator opens the parameters' `type` when no resolver or request names one, and the inline calculator's buttons request their variant. Item `toolParameters` alone no longer turn PNP enforcement on. `AssessmentCalculatorConfig` and the `ToolRuntimeConfig` alias are removed.

## 0.3.75

### Patch Changes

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
- 53940c9: `sanitizeItemMarkup` marks the elements of item and passage markup that carry an
  authored color with the `data-pie-authored-ink`, `data-pie-authored-fill` and
  `data-pie-authored-border` attributes PIE elements put on their model HTML, and
  drops `!important` from the marked declarations, so a color scheme treats
  authored colors in item and passage markup as it treats them in element model
  HTML. The marking comes from `@pie-element/shared-utils`, now a dependency.
- 6b26e88: `load-complete` waits for the math in an item's and a passage's own markup to be
  typeset, for at most two seconds. It went out before that typeset started, so a
  host that reveals the item on it could show the markup's TeX raw for a moment,
  then typeset at a different scale from the elements' math, shifting the layout.
  A renderer that is torn down while it waits no longer emits `load-complete`.

  Hosts P and M gate on `load-complete`, and the section player's `content-loaded`
  and `pie-loading-complete`, which Host A counts, follow it: for an item whose
  markup holds math they now arrive once that math is typeset.
- f5465e5: `sanitizeItemMarkup` keeps MathML that authored item and passage markup uses and
  DOMPurify drops: elementary math (`mstack`, `mlongdiv` and their groups, rows,
  lines and carries, with their attributes), `mspace`'s `linebreak`, `semantics`,
  `annotation`, `mprescripts`, `none` and prefixed MathML such as `<mml:math>`.
  Stacked arithmetic and long division rendered as a row of digits, a TeX
  annotation showed as text and prefixed MathML as its bare text.
- 8edca42: A host that hands a mounted player a session with a different id, as a section card keyed by item id does when the next section shows the same item, no longer has the outgoing element's pending response written into the incoming session: the response is committed with the session it was given for first. An empty session with a new id now replaces the previous attempt's responses instead of being ignored, so a new attempt on the same item starts unanswered.
- c6b509c: Each section-player input has one tier: `nds-icons`, `locale` and `tool-config-strictness` are layout attributes only, and `assessmentId`, `onFrameworkError`, `onStageChange`, `onLoadingComplete` and tool config are `runtime` keys only, so a host that sets `assessment-id` or a callback property on a layout element moves it into `runtime`. The toolkit's `pnp-enforcement` attribute is gone; set `tools.pnpEnforcement`. Layout elements drop `selectComposition`, `selectNavigation`, `selectReadiness` and the readiness-phase types; read `getSnapshot()` and listen for `pie-stage-change`. The section player's entries are the root, `./browser`, the splitpane component subpath, `./contracts/runtime-host-contract`, `./contracts/host-hooks`, `./policies` and `./item-section`; a host importing another component subpath imports the root. The layout-contract constants, `SECTION_PLAYER_PUBLIC_EVENTS`, `isPreloadEnabled` and `isTelemetryEnabled` are removed; read `resolveSectionPlayerPolicies(policies)`. The toolkit's `./runtime/engine` no longer exports `createReadinessDetail`, `resolveOnFrameworkError`, `DEFAULT_ASSESSMENT_ID` or `EffectiveRuntime`.

  `ToolkitCoordinatorApi` drops `getServiceBundle`, `getInitStatus`, `isToolEnabled`, `registerToolContextResolver` and `setToolContextResolvers`, and the toolkit element drops `getServiceBundle()`; read the coordinator's service properties, `isReady()` and `getToolConfig()`, and pass resolvers as `runtime.toolContextResolvers`. A host-supplied coordinator must implement `onReadyChange`. `ToolkitInitStatus` and `ToolkitServiceBundle` are removed. `createEmptyPersonalNeedsProfile` moves to `@pie-players/pie-default-tool-loaders`, which drops `registerPackagedTools`, `registerDefaultToolModuleLoaders`, `PACKAGED_TOOL_ORDER`, `PACKAGED_TOOL_PLACEMENT`, `UNIVERSAL_SUPPORTS_PRESET` and the re-exported `ToolModuleLoader`. The policy source-tag types, `ToolPolicyEntry.sources` and `ToolPolicyDiagnostic.source` are removed; a decision's `rule` and a diagnostic's `details` carry attribution, and `"tts"` is no longer special-cased as a tool id. A profile's `prohibitedSupports` now outranks item and district requirements, so PNP precedence is one order: district block, `false` override, item restriction, prohibition, `true` override, item requirement, district requirement, profile support. `stimulusRefs` is removed from the shared types, and `toolConfigs` and `toolParameters` are object-valued records. `@pie-players/pie-tool-calculator-shared` drops its root entry; import `/calculator-element`. The PNP debugger and TTS settings panels dispatch `close` from the host element, without bubbling.

  Text-to-speech names a server provider one way: `backend: "server"` with `serverProvider: "polly" | "google" | "custom"`, so a host setting `backend: "polly"` or `"google"` moves the name to `serverProvider`, and a string `provider` is rejected. Keys nested under `settings` are no longer read; move them, `mathSpeech` included, to the top level. `TextToSpeechToolProviderConfig` is closed and exported in place of `ToolConfig` and `TTSToolConfig`. `TTSFeature` and `ITTSProvider.supportsFeature` are removed; a custom provider deletes the method. `DEFAULT_TTS_SPEED_OPTIONS`, `normalizeTTSSpeedOptions`, `resolveRuntimeProvider`, `resolveTTSBackend`, `resolveTransportMode` and `BrowserVoiceTraits` leave `./tools/registration`. `TtsServiceApi.onStateChange(callback)` returns its unsubscribe function and `offStateChange` is removed, and `bindTtsAudioHandoff` drops `listenerId`. A custom highlight coordinator implements `highlightTTSWordElement` and `highlightTTSSentenceElements`; `clearAll` leaves the interface. `TTSService.initialize` rejects when its provider fails to start, and the coordinator owns the browser fallback, reported as `pie-tool-init-fallback`. `<pie-tool-tts-inline>` defaults `layoutMode` to `left-aligned`, and reads `--pie-button-border` and `--pie-button-hover-bg` in place of `--pie-button-border-color` and `--pie-button-hover-background-color`. The annotation toolbar offers read-aloud only when a toolbar hosts `textToSpeech`. `--pie-background-light` leaves the theme token registry, the assessment player's navigation reads `--pie-background` in its place, and the dictionary and picture-dictionary panels read `--pie-secondary-background`. `PieThemeTokenScope` drops `"unsupported"` and `PieThemeTokenStatus` drops `"intentional-gap"`, which no entry uses.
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
- 6f57b31: The section-player layout elements take an `assessment` property, forwarded to the coordinator their toolkit builds; a section carrying `personalNeedsProfile` logs a warning, since policy reads the profile from the assessment. The toolkit coordinator logs `tool-policy.unknownSupportId` and `tool-policy.requiredToolBlocked` once per code and tool. `unknownSupportId` covers every policy list and names the fields that list the id, and `FeaturePolicyDecision.diagnostics` carries it on feature decisions. Passage-level decisions skip item settings and raise `tool-policy.itemSettingNotApplied`, as section and assessment toolbars do. A `true` `toolOverrides` entry now ranks below an item's `restrictedTools` and the profile's `prohibitedSupports`, which withdraw the tool and raise `tool-policy.overrideBlocked`; a `false` entry keeps its rank. `ToolSurfaceRenderContext.granted` is `false` for a section-placed capability with no grant. `AssessmentSettings` and `ItemSettings` drop their `[key: string]: any` index signatures, and `toolConfigs.textToSpeech` its typed shape. The PNP debugger decides item and passage levels under the section's real ids, shows the decisions' diagnostics and the coordinator's enforcement override, and lists only the policy inputs present.
- ad05203: Remove deprecated surfaces.
  - `pie-item-player` drops `customClassname`, `bundleHost`, `bundleEndpoints`, `disableBundler` and `reFetchBundle`; use `customClassName`, `loaderOptions.bundleHost` and `strategy="preloaded"`.
  - `pie-item-player` drops `updateElementModel()`; reassign `config` instead.
  - `scorePieItem` drops `outcomeArguments` and always calls `outcome(model, session, env)`.
  - The backend client no longer strips a trailing `/api` from `baseUrl`; pass the origin.
  - The Desmos provider throws at initialization without an `apiKey` or `proxyEndpoint` instead of requesting the unkeyed script.
  - `tools.providers.tts` reports `tools.unknownProviderKey`; the `tools.removedProviderKey` diagnostic is gone.
- 4e9913f: `@pie-players/pie-tool-text-to-speech` is no longer published; its last release stays on npm. Read-aloud is `pie-tool-tts-inline` in item and passage toolbars and the annotation toolbar's read-aloud for a selection. `TtsServiceApi.hasSpokenAlternate`, which only that panel called, is removed, and so are the panel's interface messages under `tools.textToSpeech` other than `name`, `description` and `inline`. Hosts A and R declare the package without importing it, so their ranges keep resolving to its last release.
- cdc3dd7: The section player layouts and `pie-assessment-player-default` take a `session` property. The section controller applies it in place of hydrating from the persistence strategy, before it is published, and a later assignment follows `pie-item-player`'s rules: an equal value is a no-op and a response-free item session keeps recorded responses. `sectionFromItem`, from the new `@pie-players/pie-section-player/item-section` subpath, turns one item config and its session into the `section` and `session` a layout takes; a referenced item and its passage may now omit `baseId` and `version`.
- dcc7375: Returning to a section fires `pie-loading-complete` once its newly mounted items load; it used to fire at once from the earlier visit's state. A shell's events after its section is left reach that section's controller: its unregister, its pending response and its errors, which were lost or reached the next section. A `session` set for a section that has not started yet no longer reaches the next section. `FrameworkErrorModel` gains `scope` (`cohort` or `runtime`): a fatal `cohort` error fails only its section, a `runtime` one every later section. A failed tool-state load or save and a failed controller dispose are now recoverable, and a provider that fails to register follows the tool start-failure policy. `section-ready` carries the section's `controller` and `attemptId`, and advances that section's stage chain to `engine-ready` in place of a 2.5-second wait.
- 78491f2: The section player's runtime engine is the only stage emitter: `<pie-assessment-toolkit>` emits no stages and drops `onStageChange`, a non-recoverable framework error before `interactive` ends the chain with the current stage `failed` and the rest `skipped`, and `pie-stage-change`, `pie-loading-complete` and `framework-error` bubble on to `document`, once each. The stage tracker leaves `@pie-players/pie-players-shared/pie`, and telemetry attributes keep an event's data and drop its live objects, such as the coordinator.

  A section switch commits the outgoing section's pending responses while the host's item subscriptions still receive them; a section that fails to start, or a revisited section that fails to update, delivers `section-error` to the host's section subscriptions and the next start clears its banner; a `subscribe*` call during a switch binds to the incoming section; `getSectionController()` and `waitForSectionController()` no longer advance the stage chain; the stage cohort and the controller share one section id; a shell moved to a nearer runtime re-announces its loaded content; and a failed `loadToolState` is reported once and leaves the coordinator ready.
- 7aeddb9: The `star-0326-ng` preloaded set takes the latest stable elements, whose mc-populated-blank 0.3.3 lays out picture choices with no empty tiles or scroll bars, and the item player's markup math moves to adapter 0.1.4.
- 3ac0028: `ToolProviderApi` takes no config type parameter: it is `ToolProviderApi<TInstance>`, and an implementation narrows its config in its own method signatures. `pie-loading-complete` no longer carries `loadedCount`, which always equalled `itemCount`. The browser TTS provider reports `supportsWordBoundary: true`, since it forwards the boundaries its voice sends, and keeps sentence highlighting as its default through the new `TTSProviderCapabilities.defaultHighlightMode`.
- d7c46ac: The toolkit drops surface that nothing constructs or calls: `ThemeProvider` with `ThemeConfig`, `FontSize` and `ThemeProviderApi`; `I18nService` and its `./services/I18nService` subpath; the Svelte context keys `TOOL_POLICY_ENGINE_KEY` and `SECTION_RUNTIME_ENGINE_KEY` with their context types; `normalizeToolAlias`; `ToolkitCoordinator.updateToolPlacement`; and the runtime context's `reportSessionChanged`. `AssessmentSettings.themeConfig` leaves the shared types. On the runtime engine, `SectionRuntimeEngine` loses `getEffectiveRuntime`, `setInstrumentationHook` and the `coordinator` and `instrumentationHook` attach options, and `runtime/internal` loses the coordinator and instrumentation bridges.

  In their place: `createPieI18n` from `@pie-players/pie-players-shared/i18n` for `I18nService`, `updateToolsPlacement({ [level]: ids })` for `updateToolPlacement`, and `engine.subscribe(...)` for an instrumentation hook. The i18n types stay exported from the toolkit root.
- 1ec8e34: `<pie-item-scope>`, from `@pie-players/pie-assessment-toolkit/components/item-scope-element`, holds a plain item player for the toolkit's tools: the toolbar inside it takes the item from it, read-aloud reads its content region, and the toolkit files the item's accessibility catalogs. It publishes through `createShellScope`, as `<pie-item-shell>` and `<pie-passage-shell>` now do, and registers once it finds its toolkit, so it may mount first. The shells now republish a changed scope to tools already subscribed, which kept the first value before.

  A tool whose provider fails to start now reports itself unavailable and leaves the section on screen, unless policy grants it as an accommodation; a server speech provider that browser speech replaces is never fatal. `lazyInit` is honoured: text-to-speech starts at the first speak, or at composition when policy grants it, and `<pie-assessment-toolkit>`'s `lazy-init` now defaults to `false`, which is when every host's speech already started. A speak before speech has started starts it, and the read-aloud tools show the interface catalog's message when it cannot. `<pie-assessment-toolkit>` emits `runtime-ready` once per coordinator, and without a section its stage chain ends at `engine-ready` and it no longer emits a null `composition-changed`. A section completes loading once every registered item has loaded, and holds a load that arrives before its registration. The section player's error state resets on a section or attempt change for section-scoped failures, and the missing-provider check follows coordinator readiness instead of polling. `<pie-item-toolbar>` takes its registry from its toolkit, and the toolkit warns once per page about an unclaimed registration, a toolbar whose registry is empty and a scope no toolkit answers.
- 8122e1e: A `testAdministration.toolOverrides` grant now holds on the item toolbar as a profile support does, and the PNP debugger shows only the bound assessment's profile. `PersonalNeedsProfile.activateAtInit`, `districtPolicy.policies`, `testAdministration.mode`, `startDate` and `endDate`, and `AssessmentSection.personalNeedsProfile` are removed because policy read none of them, and a `testAdministration` without a `toolOverrides` entry no longer turns automatic PNP enforcement on; a host that puts a profile on a section binds it as the assessment's with `updateAssessment`.
- bcba901: `toolOverrides` applies as documented, the policy engine compares its inputs structurally, an embedded toolkit keeps the assessment its host bound, and the PNP debugger no longer overwrites settings. A toolbar that cannot load a tool's module withholds the tool and reports `tool-module-load`, fatal only when policy grants it; the inline calculator opens through its item's toolbar and only where that toolbar offers the calculator; GeoGebra calculators show their attribution; tool windows stack within their tool's z-index layer while the ToolCoordinator leaves display to the renderer; and element tool state ids containing `:` round-trip.
- d9f56e8: The toolkit root exports 185 names instead of 326: the names only tool packages use moved to `./tools/registration`, and the names nothing imports are removed, among them the backend activity-session adapters, the item loader and the session-storage helpers. The TypeScript examples in the READMEs match the current API.
- 55d97fd: A pause or stop issued while a read loads holds, media started during loading pauses the read, and a word spanning several text nodes highlights whole. `ITTSProviderImplementation.updateSettings` is required and `HighlightCoordinator.highlightTTSWord` takes the word's ranges; the TTS settings panel picks browser voices for the content language, `TTSToolProvider` reports its speech provider's features, a failed speech-rule-engine load is retried on the next read and warned about once, server TTS telemetry names the tool `textToSpeech`, and read-aloud's debug lines log only under `PIE_TTS_DEBUG`.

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
- 8b24361: The players install no global content stylesheet when the host already loads
  its own copy, scoped or not, and remove theirs when a host copy arrives after
  them. `<html data-pie-content-styles="host">` still opts out explicitly.
- 377146f: An item holding an element whose package has no controller, such as a legacy
  `@pie-element/protractor`, loads under `client-player.js`, where it failed with a
  player error. The element renders the model it is given, as `<pie-player>` passed
  it through.
- 5fb7902: When the elements that did not register all failed to load, the item player
  reports `player-error` at once instead of after the registration timeout. The
  error's detail carries a `cause` that names each element and why it failed, such
  as the module URL that did not load.
- 3cb91c5: PIE elements receive their models as authored again. Since 0.3.49 the player
  rewrote every model string holding an `<img>` or `<table>` to insert the
  overwide scroll wrapper, and elements that copy model strings into the session
  stored that markup: image-cloze-association scored correct answers 0, and
  select-text misplaced its tokens when its text held an image or a table. The
  wrapper is now applied to the rendered DOM only, and `wrapModelRichContent` is
  removed from the package root and its `./security` entry. New sessions no longer
  carry the wrapper, so a host that strips it from answer values before scoring
  needs that step only for sessions stored by 0.3.49 to 0.3.73.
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
- 05845a3: The graph and periodic table tools can be placed on an item toolbar, so a toolkit composed without a section player can offer them. A `graphingCalculator` profile support no longer also grants the graph tool: it grants the calculator, whose graphing type the host selects through render params, and the graph tool's name and description now call it a coordinate plane.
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
- d860667: Exports `DEFAULT_ESM_CDN_URL`, the jsDelivr base the players fall back to when
  `loaderOptions.esmCdnUrl` is unset.
- 3841938: Remove `createResourceMonitor` and the global resource-request tracking
  (`initializeResourceRequestTracking`, `getTrackedResourceRequests`,
  `clearTrackedResourceRequests`) from `dist/pie/resource-monitor.js`, and
  `dist/pie/component-context.js`, which only that tracking used. Nothing called
  them and no `exports` entry reaches either file, so only a deep import past the
  `exports` map is affected.
- 9d51813: Add `@pie-players/pie-players-shared/media`, a side-effect-free entry holding
  the media validation helpers: `isSafeMediaSrc`, `normalizeMediaSources`,
  `normalizeMediaFragment`, `isUnsupportedMediaAssetVersion`,
  `SUPPORTED_MEDIA_ASSET_VERSION`, `applyMediaFragment`, `enforceMediaFragment`
  and `trimmedOrUndefined`. A PIE element can now validate authored media URLs
  without importing the assessment toolkit, whose root entry brings TTS and the
  calculator with it. The toolkit root re-exports the same names from the new
  entry.
- 2bbda17: Exports `createOverlayPlacement`, the controller the ruler and protractor now share for dragging, turning, keyboard and tap-control placement.
- 05b698f: `pie-players-shared` lists only its vendored NDS elements in `sideEffects`, so
  bundlers drop the modules a host does not import. A single-file build no longer
  carries a second, unused MathJax 3 module of about 1.7 MB.
- cadfcf9: With `strategy="preloaded"`, content can author a package under another base tag
  than the page registered it under, such as `multiple-choice` for a package
  registered as `pie-element-multiple-choice`. Before asserting, the item player
  and the section player's pre-warm define each such versioned tag from the
  registered element, with its controller and bundle type, through
  `defineAuthoredPreloadedTags` in `@pie-players/pie-players-shared/loaders`. A tag
  whose package the page did not register still fails `assertRegistered`.
- a2a97eb: The protractor drags and rotates with its own pointer handling in place of
  Moveable, turning about its vertex through a 44px rotation handle. Pointer and
  keyboard moves share the ruler's bound: it may overhang the card it opens on
  but keeps 100px inside it. `createPointerGesture`, which both tools now use to
  claim a press and end the gesture on `pointercancel`, and
  `rotationCentreShift` are exported from `@pie-players/pie-players-shared`.
  With neither tool using it, `moveable` is no longer bundled and the unreleased
  `@pie-players/pie-players-shared/moveable` entry is gone.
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
- fbb61b6: The ruler drags and rotates with its own pointer handling in place of Moveable,
  through `createPointerRotateController`, `rotatedExtent` and
  `clampOffsetOverlappingBlock`, now exported from
  `@pie-players/pie-players-shared`. Its rotation handle has a 44px touch target.
  Pointer and keyboard moves share one bound: the ruler may overhang the card it
  opens on but keeps 100px inside it, where a drag could previously lose it
  behind the card's edge and a keyboard move could not overhang at all. The
  origin marker Moveable drew, which moved nothing, is gone.
- da37ba4: The ruler and protractor show move and rotate buttons while focused, so they can be placed without dragging.
- 771def2: A commit is now marked with `sessionCommitReason` on `item-session-changed`, on
  the toolkit's `session-changed`, and on the section controller's
  `item-session-data-changed` and `item-session-meta-changed`, and the
  controller's two events carry `sectionId`. A commit at navigation reports the
  item being left, so a host that sets its current item from these events should
  leave that state alone on a commit and still persist its session.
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
- 5a0bcb1: The `pie-tool-*` bundles import the toolkit and `pie-players-shared` from the
  host's `node_modules` instead of inlining them, and the section player imports
  `@pie-players/pie-item-player`, so a page with both players defines one
  `pie-item-player` and fetches one MathJax module. The toolkit's `sideEffects`
  lists only its custom elements.

  The section player's `./contracts/*` and `./policies` subpaths register no
  element and import in Node. Each exports only its own module's names, so import
  anything else from the package root. `pie-players-shared` drops
  `./server/npm-registry` and `./server/npm-auth-env`.
  `pie-tool-calculator-shared`'s root entry no longer exports the calculator
  shells: it registers `<pie-tool-calculator>`, as `./calculator-element` does,
  and the package no longer depends on `svelte`. `speech-rule-engine` is pinned to
  `5.0.0-rc.4`, whose locale tables the toolkit imports by file path, and math
  rendering imports `@pie-lib/math-rendering-module/module/index.js`, which
  webpack's fully-specified ESM resolution finds.
- 22bcd83: TTS tool settings accept `headers` and `assetOrigins` and pass them to
  `ServerTTSProvider`. `pie-tool-tts-inline` fires `pie-tool-active-change` only
  when its active state changes. Answer-eliminator toggles carry
  `aria-pressed="false"` from creation. The TTS settings panel uses the shared
  focus trap, so Tab order reaches controls inside a provider's shadow root and
  closing the panel returns focus to an opener inside one.
  `@pie-players/pie-players-shared/pie/tag-names` exports `parseVersionedTagName`.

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

## 0.3.72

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
- 6c089fd: Keep tabs, read-aloud buttons, calculator controls, and scroll hints usable in
  narrow delivery hosts. Stop estimating browser zoom from outer/inner window
  widths: a normal 320px host could render the plain read-aloud trigger at 3.66px.
  Controls now follow browser scaling; plain and NDS triggers keep matching sizes.
  Item and passage toolbars wrap when enlarged text needs more space. Section
  toolbar buttons retain their size and scroll fully into view on keyboard focus.
  Calculator headers wrap while the tool content scrolls independently. Reading
  panels fit beside or below their trigger, remain reachable in a short magnified
  viewport, and paint above the question pane's scroll hint.
  Assessment demos scroll their diagnostic chrome when magnified instead of
  squeezing the nested player to zero height.

  Remove the `@pie-players/pie-players-shared/ui/zoom-compensation` export
  and its internal Svelte wrapper. Retain `--pie-section-player-tab-zoom-comp` in
  the registry as deprecated; it no longer affects layout. Hosts A and R use the
  affected delivery surfaces in the consumer inventory. Their controls change
  size under constrained layouts and magnification; recorded imports name neither
  retired surface, with a fresh checkout check still pending.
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

## 0.3.70

### Patch Changes

- e8ab025: Encode element package specs per segment when building build-service bundle
  URLs.

  `getPieElementBundlesUrl` and the IIFE adapter's `buildBundleUrl` both ran the
  `+`-joined package list through `encodeURI`, which leaves `/`, `?`, `#` and `%`
  unescaped. `config.elements` is authored content, so a spec carrying any of
  those rewrote the request path on the host's own build service: `#` truncated
  the URL at a fragment, `?` turned the remainder into a query string (in
  `buildBundleUrl`, also displacing the real `elements=` parameter), and `/`
  plus a `..` segment left the `/bundles/` route entirely.

  Each spec is now encoded individually and the encoded specs are joined with a
  literal `+`, which the legacy IIFE bundle route uses as its package separator.
  `/` and `@` stay literal because a scoped spec
  (`@pie-element/multiple-choice@9.9.1`) spans path segments in that route;
  everything outside the RFC 3986 unreserved set plus those two is escaped, and a
  spec containing a `.` or `..` segment has all its slashes escaped so the URL
  parser cannot resolve the path upward.

  No change for any spec that is a valid npm package name and version — those
  round-trip byte-for-byte.

  `encodeElementPackageSpecs` is exported from
  `@pie-players/pie-players-shared/pie` so the preloaded-player CLI builds the
  same route the same way.
- 9868ee1: External stylesheet loading now defaults to same-origin.

  `validateExternalStyleUrl` enforced its origin allow-list only when a host
  supplied one, and `allowed-style-origins` is unset by default, so any `http(s)`
  origin was accepted. The reachable input is authored —
  `itemConfig.resources.stylesheets[*].url`, alongside the `external-style-urls`
  attribute — so an item could name any origin and pull CSS from it on every
  render.

  The asymmetry made it worse than an open allow-list sounds. Same-origin CSS is
  fetched and rewritten by `scopeStylesheetCss`, confined to
  `.pie-item-player.<scope>`. Cross-origin CSS cannot be fetched and rewritten
  without CORS, so the player injects it as a `<link>` in `<head>` and the browser
  applies it page-wide. The untrusted case was getting the weaker treatment.

  With no allow-list configured, only same-origin URLs now pass; a cross-origin
  URL is rejected with `reason: "disallowed-origin"` and a message naming
  `allowed-style-origins`. Naming an origin there is unchanged and is now the
  explicit opt-in to unscoped, page-wide CSS. A call supplying neither an
  allow-list nor a usable `baseUrl` is also rejected, since there is no origin to
  compare against.

  Behaviour change for consumers: a cross-origin `external-style-urls` entry or
  `resources.stylesheets[*].url` stops loading until its origin is added to
  `allowed-style-origins`. The failure is logged by the player rather than silent.
  No consumer recorded in `docs/integrations/consumer-api-dependencies.md` uses
  either surface.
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
- 8b4e0e4: The shared item renderer no longer dispatches its events on `window`.

  `dispatch()` in `players-shared`'s `PieItemPlayer` fired a DOM event alongside
  each callback, and the call was a bare `dispatchEvent(event)` with no local
  binding — which resolves to `window.dispatchEvent`. Every public event the
  renderer emitted therefore fired on `window`: `load-complete`, `player-error`,
  `model-updated`, `model-loaded`, and `session-changed`, whose detail carries the
  learner's responses. Any script sharing the host page — an analytics tag, a
  browser extension content script — could read every item's responses off
  `window`, with no way to attribute them to a player instance and no host opt-in.

  `<pie-item-player>` already owned DOM emission for all five events through
  `handlePlayerEvent`, which dispatches from the host element with
  `bubbles: true, composed: true`. The window dispatch was duplicate reach rather
  than the only route, so it is removed and the callback props are the whole path.

  Host-facing behaviour is unchanged for element-level and `document`-level
  listeners, which is every route recorded in
  `docs/integrations/consumer-api-dependencies.md` and every listener in this
  repository. A host that listened on `window` for these five names stops
  receiving them and should listen on the `<pie-item-player>` element or at
  `document` instead.

  `PiePreviewLayout` gains the `onModelLoaded` pass-through it was missing. It
  already forwarded the other four callbacks, so `model-loaded` had been reaching
  its consumers only through the window dispatch; without this it would have been
  dropped.
- ab1b1a9: Make `loadPieModule` reject on every failure instead of leaving its promise
  pending for the life of the page.

  `script.onerror` threw. A throw inside a DOM event handler does not propagate to
  the surrounding async function — it becomes an uncaught error on the window —
  and the promise the function awaited had no reject parameter and no `error`
  listener at all. A 404, a blocked request, or a CSP refusal therefore left
  `await loadPieModule(...)` pending forever, and so did a request that simply
  stalled, because nothing bounded the wait. Two further paths never settled for
  the same reason: `registerPieElementsFromBundle` throws synchronously for a
  package missing from the bundle and for a client-player bundle with no
  controller, and a rejection among the registration promises was dropped by a
  one-argument `.then`.

  All four now reject, and every rejection names the bundle URL and removes the
  injected `<script>` so a retry starts from a clean head. `defaultLoadBundleScript`
  in the IIFE `ElementLoader` adapter was already the right pattern; this brings
  the older path to it.

  The fifth case was reporting success. A script that loaded without populating
  `window.pie` logged an error and _resolved_, which told the caller a bundle had
  loaded when nothing had been registered. That is now a rejection.
  `initializePiesFromLoadedBundle` still tolerates the same missing global,
  deliberately: there the host's own `ElementLoader` owns registration and the
  global is irrelevant. In `loadPieModule` this function owns registration, so
  there is no other party whose work could still arrive — the same reasoning the
  IIFE adapter already applies when `window.pie.default` is missing after its own
  bundle load.

  `LoadPieElementsOptions` gains an optional `loadTimeoutMs`, named and defaulted
  to match `EnsureRegisteredOptions.loadTimeoutMs` on the `ElementLoader`
  primitive — `DEFAULT_IIFE_BUNDLE_RETRY_CONFIG.timeoutMs`, 120s — so a bundle
  gets one budget whichever path a host loads it through. `0` disables the
  deadline for a host that wants the old unbounded wait back.

  This is an observable contract change on a published export: an error a host
  previously saw as an uncaught window error now arrives as a rejected promise, and
  a host that awaits `loadPieModule` (or `loadPieModuleFromString`, which routes
  through it) without a `catch` gets an unhandled rejection where it used to get a
  promise that never settled. No consumer in the dependency pad imports either
  function: `pie-players-shared` reaches recorded hosts for instrumentation
  providers and types only, and the one host with a `loadPieModule` call site calls
  its own vendored fork of this module rather than the package. That fork is
  unaffected and carries the original defect.
- f10fa7d: Fix keyboard placement of the ruler and the protractor.

  Both tools read their current offset by parsing `style.transform` and fell back
  to `window.innerWidth / 2` and `window.innerHeight / 2` when there was none.
  Before the first drag there is none, so the first arrow key wrote roughly half
  the viewport as if it were a 10px nudge, and the tool jumped to the middle of the
  screen. The write then put `translate(-50%, -50%)` back into the inline
  transform, which `DOMMatrix` refuses to parse — values must be resolvable at
  parse time — so every press after that threw and keyboard placement stopped
  working altogether.

  The offset now comes from the computed transform, which is always a resolved
  matrix, with the centring's half-box added back to recover the offset the tool
  has actually been moved by. That reads correctly at rest and after a pointer
  drag, so a nudge continues from wherever the tool is.

  Keyboard movement is also clamped to the box the tool is positioned against.
  Moveable bounds a pointer drag, but a keyboard move writes `style.transform`
  directly and was bounded by nothing. `clampOffsetWithinBlock` and
  `resolveContainingBlockRect` in `@pie-players/pie-players-shared` are that
  clamp, shared rather than written twice.

  The line reader adopts the same helpers. It arrived at the same containing-block
  resolution independently and clamps an absolute centre point where the
  measurement tools clamp a translate offset; `clampPointWithinBlock` is that
  clamp in point coordinates, conjugate to the offset one by a translation of half
  the block. Behaviour is unchanged.
- 3d6acc6: Scope late-arriving PIE element binding to the player's own container, and
  release it when the player unmounts.

  Registering a bundle installed a `MutationObserver` on `document.body` at
  `window._pieElementObserver` and read its config, session and container from
  `window._pieCurrentContext`. Nothing disconnected it, so it outlived every
  player and kept running `querySelectorAll("*")` plus a `contains()` check per
  descendant for every DOM insertion anywhere on the host page. And the context
  was one slot that each registration overwrote, so a late element in any player
  but the most recently registered failed the container check and never bound —
  including a passage element, which an item player registers immediately after
  its item config. The callback also closed over the first registration's
  `options`, dropping later players' `eventListeners`.

  Both globals are gone. `observePieElements(container, getContext)` observes one
  container and returns the release for that registration; a container's observer
  serves every registration made against it and disconnects when the last is
  released. Scoping to the container is what removes the `contains()` walk: a
  mutation elsewhere on the page never reaches the callback. `getContext` is read
  when an element arrives rather than captured at registration, because a player
  recomputes its session and env on render — a captured value is stale by the time
  a late element needs it, and re-registering on every recomputed value would open
  a disconnected window on each parent render.

  Observation is now the container owner's resource rather than a side effect of
  loading a bundle, which is why the loaders no longer install one:
  `initializePiesFromLoadedBundle`, `loadPieModule` and `loadPieModuleFromString`
  bind what is already in `options.container` and nothing more, with their
  signatures unchanged. `PieItemPlayer` observes its own root in an `$effect`,
  so a late element binds against the session the player holds now rather than the
  empty one the STEP 1 registration passes, and the observer is released with the
  component. That also makes the behaviour uniform:
  an item player inside a section player takes the update-only registration path,
  which never defined a tag from a bundle module and so never got an observer at
  all.

  `pieElementContextsWithin(root)` resolves the contexts registered for `root` or
  a container inside it — a host holds the custom element it mounted while the
  player registers its inner root. `apps/backend-demos` used the removed global to
  recover the resolved models for its repair pass and now reads through this,
  which also fixes it: the single slot held the passage config when there was one,
  so the item's own models were unreachable.

  Additive to the package's public surface; no existing export changed shape.
- 47ae660: Coalesce `PieItemPlayer`'s post-render overwide-wrap pass and stop it retriggering itself.

  The pass exists so images and tables a PIE element paints into its own light DOM
  get the same `pie-image-scroll` / `pie-table-scroll` reflow affordance as authored
  markup (PIE-94, WCAG 1.4.10). It observed the item subtree with
  `{ childList: true, subtree: true }` and re-ran `wrapOverwideImagesInElement` +
  `wrapOverwideTablesInElement` on every mutation tick, each a `querySelectorAll`
  over the whole subtree. A PIE element that re-renders per keystroke or selection
  change therefore bought a full re-scan per mutation batch, with no coalescing.

  The wrap also inserts elements, so it queued records that re-fired the observer
  that scheduled it. That converged only because the wrap is idempotent — one
  wasted full scan per productive pass — and an element that re-renders over its
  own subtree and drops the inserted wrapper would have turned it into a sustained
  wrap → mutation → wrap loop.

  Batches now coalesce into a single deferred pass, and the observer ignores a batch
  that is entirely the wrap's own output, so the self-retrigger is gone rather than
  absorbed. Measured in Chromium: late element-painted content settles at two
  passes where it previously took three. A timer rather than
  `requestAnimationFrame` schedules the pass, because a document with no compositor
  never runs a frame callback — the PIE-885 failure mode — and a wrap that never
  lands is a reflow regression in exactly the headless and CI contexts the e2e
  suites run in.

  What gets wrapped and the markup produced are unchanged: the live-DOM pass still
  emits byte-identical wrappers to the string pipeline in `sanitizeItemMarkup`, and
  the print player's `wrapOverwideContent: false` opt-out is untouched.

  New exports: `isOverwideImageWrapMutation` and `isOverwideTableWrapMutation`,
  which report whether a `MutationRecord` mentions nothing but the corresponding
  wrapper's own live-DOM output. Any host running its own observer-driven wrap pass
  needs the same test.
- c9267e5: Sanitizers now filter the declarations inside a `style` attribute.

  DOMPurify lists `style` among its URI-safe attributes, so it permitted the
  attribute and inspected nothing inside it. Two things reached the page through
  an authored inline style as a result: a URL-fetching function, which makes the
  browser request an arbitrary origin every time the item renders and reports back
  which learner saw which item, and `position: fixed`, which leaves the item's box
  and covers the host page — `pie-item-player` renders in light DOM
  (`shadow: "none"`), so nothing else confined it.

  `sanitizeItemMarkup` and `sanitizeSvgIcon` now drop any declaration whose value
  carries `url()`, `image-set()`, `-webkit-image-set()` or `src()`, and any
  `position: fixed`. Every other declaration is kept, and an attribute with
  nothing forbidden in it is returned byte-identical, so a shorthand stays a
  shorthand. Filtering runs against the parsed CSSOM rather than the raw string,
  so escaped spellings (`\75 rl(`), comments and quoted semicolons are normalized
  before the check.

  `position: absolute` and `position: sticky` are deliberately kept. Sticky cannot
  leave its containing block. Absolute is load-bearing for accessibility —
  MathJax's `mjx-assistive-mml` carries `position: absolute; width: 1px;
  height: 1px; overflow: hidden` to expose MathML to a screen reader while hiding
  it visually.

  An authored absolute overlay therefore remains possible. Measured in Chromium: a
  containing block on the player's container (`position: relative` or
  `contain: layout`) moves the overlay's origin onto the item, which protects host
  chrome laid out above it, while the box still extends a full viewport beyond the
  container — a partial mitigation rather than a fix. Only paint containment
  contains, and it clips, which would cut off the `overflow-x: auto` reflow
  wrappers this same sanitizer inserts for WCAG 1.4.10. What stays reachable is
  visual disruption by whoever authors the item's content, with no channel behind
  it: `<script>`, `<form>` and `<style>` are forbidden and `url()` is filtered
  here, so an overlay can cover but cannot transmit or execute. That follows from
  the deliberate light-DOM choice and is documented rather than filtered.

  Behaviour change for consumers: an authored `background-image: url(…)` or
  `position: fixed` in a `style` attribute is removed. Background images belong in
  `<img>`, whose `src` already goes through the sanitizer's URI checks. Hosts that
  trust their own content keep both existing escape hatches, `trust-markup` and a
  caller-supplied `sanitizeMarkup`.
- da5b9da: Sanitizers now strip `<style>` elements from authored markup and tool icons.

  `<style>` is a document-global stylesheet, and `pie-item-player` renders in
  light DOM (`shadow: "none"`), so a `<style>` that survived sanitization applied
  to the whole host page rather than to the item. DOMPurify's defaults already
  dropped a top-level HTML `<style>`, but its SVG profile keeps one, so
  `<svg><style>…</style></svg>` passed `sanitizeItemMarkup` and its rules reached
  host chrome outside the player — verified in Chromium, where authored CSS hid an
  element belonging to the host. `sanitizeSvgIcon` had the same gap through the
  shared forbid-list.

  `style` is now in `SANITIZER_FORBIDDEN_TAGS`, which covers both sanitizers. It
  is also in DOMPurify's default `FORBID_CONTENTS`, so the CSS text is dropped
  with the tag instead of surfacing as item text.

  Behaviour change for consumers: authored item or passage markup that carried a
  `<style>` block inside an `<svg>` loses it. Per-element styling through `style`
  attributes, `class`, and the theme tokens is unaffected, and hosts that
  deliberately trust their content can still opt out of sanitization entirely with
  `trust-markup` or supply their own sanitizer via `sanitizeMarkup`.

  Inline `style` attributes are handled separately, by the declaration filter in
  the companion changeset.

## 0.3.69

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
- d68c01b: Add dictionary and picture dictionary tools, and make the shell's focus trap
  shadow-aware so a hosted tool's own controls are reachable by keyboard.

  `pie-tool-dictionary` and `pie-tool-picture-dictionary` are floating panels opened from
  the toolbar, each with a term field and a results area. Neither ships an endpoint: the
  corpus behind a dictionary is licensed per programme, so a host supplies one through
  `endpoint` for the built-in POST shaping, or assigns the element's `lookup` property to
  use its own client. With neither, the panel says no service is configured rather than
  offering a field that fails silently.

  Neither declares a universal support id. A dictionary is a granted accommodation, and on
  a vocabulary item it is construct-relevant, so handing it to every learner by default
  would change what the item measures.

  Both accept a `term` from whatever selection affordance a host offers, and neither
  depends on one. A sighted keyboard-only learner cannot originate a text selection in
  non-editable content — Chromium does not extend one with Shift+Arrow there without caret
  browsing, an OS toggle absent on mobile — so a selection-only dictionary is unreachable
  for them. The panel's field is the keyboard route, which is why it exists.

  That route did not work until the focus trap was fixed. `createFocusTrap` collected
  focusables with `querySelectorAll`, which stops at a shadow boundary; every tool in this
  repo renders into `shadow: "open"`, so the trap saw only the shell's own chrome. Tab
  cycled those nine controls and the hosted tool's content was unreachable by keyboard
  entirely — for the calculator, graph, periodic table and theme panels as much as for
  these two. Collection now descends into open shadow roots, and skips `tabindex="-1"`,
  which belongs to programmatic focus rather than the tab order.

  A lookup distinguishes "no entry for this word" from "the service did not answer",
  because collapsing them tells a learner their word is not real when the network is down.
  A term longer than four words is refused without a request. Picture URLs that are not
  `https:`, protocol-relative, or same-origin are dropped rather than rendered, and a
  picture's caption becomes its `alt` — the picture is the definition, so it is never
  decorative.

  Covered by unit tests over the lookup and focus-collection logic, and by
  `packages/section-player/tests/section-dictionary-tools.spec.ts`, which drives the tool
  from the keyboard alone in a browser.
- 3f5e968: Offer a dictionary per language: `dictionarySpanish` and `pictureDictionarySpanish` join
  the packaged set, and the registrations become factories so a host can compose any other
  language.

  The language of a definition belongs to the learner, not to the content. The base
  capabilities take their lookup language from the toolbar's content-alternate language,
  which serves the reader who wants a definition in the language they are already reading —
  but the learner who needs a Spanish gloss is reading an English passage, and one capability
  following the content cannot express that. It also could not be granted separately: the
  four support ids on `dictionary` are four names for one grant.

  Each variant claims its own PNP support ids — `spanishDictionary`,
  `spanishPictureDictionary` and their glossary spellings — and shares none with the base
  capabilities, so a programme grants Spanish independently of English in either direction.
  Neither variant declares a universal support, on the same grounds as the base capabilities:
  a dictionary on a vocabulary item is construct-relevant.

  A variant carries its corpus language and that language outranks the content-alternate
  language, since a variant that followed the content would be indistinguishable from the
  base capability on exactly the content it exists for. A language the host names in the
  tool's render params still wins over both, so a host serving `es-MX` specifically can say
  so. Both variants render the same elements as the capabilities they vary: two capability
  ids, one panel implementation, one module load.

  `createDictionaryToolRegistration` and `createPictureDictionaryToolRegistration` are
  exported for any other language, taking a `toolId`, `pnpSupportIds`, a `lookupLanguage` and
  optionally a `messageKeyPrefix` for a host's own catalogue; a key that does not resolve
  falls back to the registration's literal name. `dictionaryToolRegistration` and
  `pictureDictionaryToolRegistration` remain exported and unchanged in behaviour, and are
  now built from those factories.

  Interface strings for both variants ship in every declared locale.
- 67f286c: Reword sixteen English interface strings that the i18n adoption deliberately
  carried over unchanged, and settle one naming rule for the nine toolbar tool
  buttons.

  Adopting the interface locale held English byte-identical on purpose, so that a
  host who opted into nothing saw exactly the chrome they already had and no text
  change hid inside a refactor. That left a set of strings keyed but not fixed. This
  is that follow-up, and it is a text change with nothing else in it.

  Most of them are accessible names, which is why they are worth the entry: a screen
  reader reads them aloud, and a host may be asserting the exact string.
  - `tools.protractor.toolA11y` no longer ends "Current rotation displayed via
    Moveable.js". A learner does not need the name of the drag library, and the
    clause said nothing about how to use the tool. The keyboard instructions in
    front of it are unchanged apart from `PageUp/PageDown` becoming "PageUp or
    PageDown", which a screen reader reads as words rather than a path.
    `tools.ruler.applicationA11y` carries the same instruction and gets the same
    treatment.
  - `tools.graph.toolA11y`, `tools.graph.canvasA11y` and
    `tools.periodicTable.toolA11y` were Title Case with a hyphen standing in for a
    break ("Graph Tool - Draw points and lines…"). Now sentence case with an em
    dash. The periodic table's also said "Click elements", which excludes keyboard
    and touch, and now reads "select an element to view its details".
  - `tools.textToSpeech.toolA11y` was "Text-to-Speech Tool", now "Text-to-speech
    tool", matching every other `toolA11y`.
  - The four `tools.graph.mode*Hint` strings capitalised the word after the colon
    ("Point: Click on the grid"). Now lowercase, as running text.
  - Five `debug.tts.*` messages spelled the abbreviation "TTS" at a learner. They
    now say "text-to-speech", or drop the word where the surrounding sentence
    already establishes it.
  - `debug.liveUpdatesDisconnected` and `debug.tts.applying` used three ASCII dots
    where `common.loading` uses an ellipsis. Now consistent.

  One key pair is removed rather than reworded. `tools.ruler` carried three forms of
  each unit name because the pre-adoption code rendered three: Title Case on the
  button, lowercase in the announcement, and the raw `'inches' | 'cm'` state token in
  the accessible name and the image alt — so the same tool said "inches" for one unit
  and "cm" for the other, in a string a screen reader speaks as two letters. The
  abbreviation pair is gone and both of those now interpolate the spelled-out
  in-sentence form, leaving two forms per unit instead of three.

  ## Toolbar button accessible names

  Every toolbar tool button is a toggle: the toolbar mirrors its active state onto
  the button as `aria-pressed`. Two of the nine names contradicted that by naming an
  action — "Open ruler tool" announced as "Open ruler tool, toggle button, pressed"
  once the ruler was open. The rest used a `Name - Description` form whose hyphen a
  screen reader renders as an unpredictable pause, and two of them collided outright:
  `tools.highlighter` and `tools.annotationToolbar` both resolved to "Highlight
  text" for different buttons.

  All nine now follow one rule. The name contains the button's visible tooltip
  verbatim, per WCAG 2.5.3 Label in Name, and adds a comma-separated purpose clause
  only where the tooltip alone does not identify the tool — so "Ruler" and
  "Protractor" stand alone, while "Theme" becomes "Theme, change colors and
  contrast". No name encodes an action, because the pressed state already carries it.
  `tools.answerEliminator.buttonA11y` previously did not contain its own tooltip
  ("Strike Through") at all, which is the 2.5.3 failure rather than a style
  preference.

  `tools.annotationToolbar.tooltip` changes from "Highlight" to "Annotate": two
  toolbar buttons carrying the same _visible_ label is a defect, and this tool also
  underlines, removes and clears.

  The calculator's name no longer swaps between "Open …" and "Close …" as it opens.
  Three unlocalized strings surfaced while making that change, all of them built by
  splicing a raw type token into an English template, and all of them rendered:
  `Close ${name.toLowerCase()}` as the toolbar button's tooltip, `Close ${type}
  calculator` as the inline calculator's tooltip, and `${type} calculator opened`
  in the inline calculator's live region. All three now resolve from the catalog,
  which gains a name and two announcements for each of the three variants the Desmos
  provider implements — including `graphing`, which the inline element accepts from
  its host and which the old template rendered while the catalog had no key for it —
  and drops the six open/close keys the swap needed.

  ## nl-NL

  The rewordings above leave it alone: a translation was never obliged to reproduce
  an English flaw, and it already rendered the protractor's help without the
  Moveable.js clause. The button naming rule is not an English matter, so all nine
  Dutch `buttonA11y` values move with their English counterparts, and
  `tools.annotationToolbar.tooltip` becomes "Aantekenen" for the same reason it
  becomes "Annotate". Both catalogs stay complete.

  ## Downstream impact

  This is the only part of the interface-locale work that changes what a host
  renders with no `locale` supplied. Host A is the affected consumer — it drives
  live delivery with the toolbar placed — and Host R renders the same buttons.
  Neither asserts, styles, nor selects on any of the retired strings, so the
  exposure is screen-reader output only. See `docs/integrations/consumer-api-dependencies.md`.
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
- fc71c91: Add formative delivery: Try state, feedback reveal, and section mastery.

  PIE could score an item in the browser and could not deliver a formative one. The
  scoring half already shipped — `scorePieItem(...)` calls each element
  controller's `outcome(model, session, env)` under `mode: "evaluate"`, and
  `pie-item-player.provideScore()` exposes that imperatively. What was missing was
  the delivery state around it: how many times a learner may submit one item, when
  its feedback becomes visible, and how a section reports how much was mastered.
  This adds exactly that and no new evaluation machinery. `provideScore()` is
  called, not modified, and keeps its `pie-item contract compatibility` exemption
  unchanged.

  The vocabulary is **Try** — one submitted-for-checking pass over one item —
  deliberately not "attempt". `TestAttemptSession` is the assessment
  administration and `TestAttemptItemSession.attemptCount` counts distinct PIE
  session ids for an item, so a third "attempt" at the item level would be read as
  one of those. Try maps cleanly onto QTI 3's `numAttempts`, and the policy fields
  map onto `qti-item-session-control`: `maxTries` ↔ `max-attempts`
  (`"unlimited"` ↔ `0`), `feedback` ↔ `show-feedback` / `show-solution`. QTI's
  `allow-comment`, `allow-skipping` and `validate-responses` are not represented,
  because there is no candidate-comment surface, no skip gate and no
  response-validation step to honour them with, and declaring fields PIE ignores is
  worse than omitting them. No conformance is claimed; the mapping exists so a
  `pie-qti` adapter inherits the vocabulary instead of reinterpreting it.

  Authoring is one optional field. `AssessmentSection.formative` sets the section
  default and `AssessmentItemRef.formative` overrides it field by field — the order
  QTI 3 uses for `qti-item-session-control` on an item ref versus its section.
  Absent, or `enabled: false`, and delivery is byte-identical to before: no
  control, no state, no env override, and `getSession()` does not even carry the
  key.

  Feedback reveal is a projection rather than a UI. PIE renders no feedback of its
  own; a revealed item gets `mode: "evaluate"` over the section env — with
  `role: "instructor"` under `feedback: "solution"`, the element convention for
  also showing the authored correct response — and the element draws the rest.
  `env.role` has never been an authorization boundary: it selects a rendering, the
  host decides whether a learner may see solutions by setting the policy, and PIE
  enforces that by not projecting the role otherwise. This is also the per-item
  `env` seam the section runtime never had — `PieSectionPlayerBaseElement` derives
  one section-wide env and hands the same object to every card, so revealing one
  item while its neighbours stay editable was previously impossible. The override
  is applied at the single point item params are built, so no layout gains an
  env-resolution order, and because `applyPlayerParams` diffs env by signature the
  override reaches a mounted player as a property assignment — the item keeps its
  session across a reveal and across the retry that withdraws it. A host's
  `resolveBackend` callback deliberately keeps seeing the section env: which
  delivery backend serves an item is not a function of whether its feedback is on
  screen, and passing the override would let a reveal flip a host's backend
  selection mid-session.

  Correctness is derived, never authored, and has four values. Aggregation follows
  the policy the persisted API scoring path already documents — one scored outcome
  used directly, several averaged as normalized fractions — so a browser-derived
  formative result and a server-derived score do not disagree about what a
  multi-element item is worth. The fourth value carries the weight: an item holding
  a rubric element, or one whose bundle exposes no `outcome`, is `"unknown"` rather
  than `"incorrect"`, and the mastery rollup excludes it from its denominator
  instead of reporting a false negative. An _untried_ item is not excluded — nothing
  yet says it cannot be scored — which is what keeps a section from reading as
  mastered after one correct answer.

  Runtime ownership follows the existing shape rather than adding a layer.
  `SectionController` owns the live state because it already owns the equivalent
  aggregate: per-item completion keyed by canonical id, rolled up and emitted on
  change. Try state is the same shape with a different predicate, so splitting it
  out would put two rollups over one item set in two packages. The pure policy,
  aggregation, reducer and rollup live in
  `@pie-players/pie-players-shared/formative` — no DOM, no timers, no element
  registry — so the contract is testable without a browser and an adapter can
  import it without pulling in a player. The projection rides on
  `SectionCompositionModel`, which the runtime republishes on every controller
  event, so a recorded Try reaches the cards through the channel that already
  exists; no new host-facing event channel was added. Three controller events join
  the union. `formative-try-recorded` reports a Try; `formative-reveal-changed`
  reports every reveal transition a Try did not cause — a learner dismissing
  feedback, a host forcing or withdrawing a reveal — with `source` naming which; and
  `section-mastery-changed` emits on rollup change exactly as
  `section-items-complete-changed` does for completion.

  A host can drive it too, through the handle it already uses for
  `getSession`/`applySession`: `revealFormativeItem({ itemId, feedback })` and
  `hideFormativeItem({ itemId })` are host authority for a teacher-driven "show the
  answer". They spend no Try, ignore the Try budget and `revealOn`, and work on an
  item with no Try yet, because none of those bound a decision the host has already
  taken; `retryFormativeItem` stays the learner action and keeps respecting the
  budget. `feedback` is stated rather than defaulted, because a reveal under
  `feedback: "none"` would project nothing, and a learner retry clears it so a
  forced solution does not silently upgrade every later reveal on that item. No new
  element surface: every layout's `getSectionController()` already returns this
  handle, and forwarding four methods through layout → kernel → scaffold → base
  would be passthrough for nothing.

  `FormativeTryOutcome` retains the raw per-element outcomes as `elementOutcomes`,
  for a host rendering its own feedback instead of the element's evaluate-mode
  rendering. Empty slots are dropped — every real entry identifies its own model,
  and a `null` hole in a persisted array carries nothing a host could use — while
  `totalElementCount` still counts them. A trade: these persist inside the session
  slice, so a snapshot grows by whatever the elements put in their outcomes, and
  some include a scoring trace.

  The learner action takes the route `pie-item-session-changed` and
  `pie-content-loaded` already take: the item card owns the control because it owns
  the item player node, and `provideScore()` is an imperative method on that node.
  It reports the outcomes it got rather than interpreting them, over a new internal
  `pie-formative-action` event, and the controller derives correctness — one
  aggregation policy wherever a Try is recorded. The reducer is a no-op when an item
  cannot currently be checked, so a double submit costs nothing on either side.

  One thing that republish needed, found only in a browser: the toolkit coalesces
  composition emits behind a revision key over section id, current item,
  renderables and item sessions. Recording a Try changes none of those, so
  formative state joins that key. Without it the controller holds correct state and
  the card never learns its feedback was revealed — a failure no unit test can see,
  which is why this ships with Playwright coverage of the round trip rather than
  three more unit tests.

  State persists through `SectionControllerSessionState.formative`, versioned and
  hydratable. Existing snapshots stay valid: the slice is optional and its absence
  is indistinguishable from a pre-formative save. A slice whose version this build
  cannot read is rejected whole and formative state restarts, while item sessions in
  the same snapshot are applied untouched — a formative version bump must never cost
  a learner their responses.

  The control satisfies WCAG 2.2 AA: a native `<button>` in tab order, a polite live
  region present in the DOM before it has content so the first announcement is not
  lost (4.1.3), focus held on the control rather than moved to the feedback above it,
  correctness carried in words and never by colour (1.4.1), the control removed
  rather than disabled once Tries are spent so no focusable element is left without
  an explanation, and 24×24 minimum target size (2.5.8) painted only from `--pie-*`
  chains so it follows every base theme and colour scheme. The control is also
  never disabled while a check is in flight — the keyboard test caught that
  disabling the focused element drops focus to the document body, leaving a learner
  who pressed Enter to tab back to a control whose label had changed under them.
  `aria-busy` carries the state instead, and re-entry was already dropped by the
  handler and by the reducer.

  Consumer impact: audited against both client-facing host checkouts, and neither is
  exposed. One imports only `pie-item-player` and `pie-theme`, neither of which this
  touches. The other drives `pie-section-player-splitpane` but declares every
  `@pie-players` module as `export {}` in its own `typings.d.ts`, so it takes no
  types at all and the widened `SectionControllerEvent` union is invisible to its
  compile. At runtime it calls `waitForSectionController`, `getSession`, `persist` and
  `applySession` with optional-call syntax; `getSession()` returns its base object
  unchanged unless a section carries `formative`, so its snapshots stay
  byte-identical. Its template binds only `(toolkit-ready)`, so the new internal
  `pie-formative-action` event reaches no listener of its own, and its CSS targets
  `pie-section-player-item-card` as an element with no positional or `data-region`
  selectors — the card's DOM is unchanged when formative is off, since the footer
  `<div>` already existed and stays empty. The composition revision key gained a
  formative component, but for content with no `formative` policy the added
  component is constant, so emission cardinality is unchanged.

  Every type member added is optional. `AssessmentSection`, `AssessmentItemRef`,
  `SectionControllerSessionState`, `SectionControllerHandle` and
  `SectionCompositionModel` gain optional members, and
  `@pie-players/pie-players-shared/formative` is a new export path. On
  `SectionCompositionModel.formative` absent reads exactly as `null`, so a host
  layout, an adapter or a test double assembling that model never has to declare a
  feature it does not use — the projection is PIE-produced and PIE-consumed, and
  requiring the key bought nothing but a compile error for everyone else. The one
  addition no default covers is the widened `SectionControllerEvent` union, where a
  host switching exhaustively with no `default` gains three unhandled variants.

  Sequencing, and why this came before timed media: a cue's interesting gate
  condition is "answered correctly", which needs the per-item evaluation seam this
  adds. Building cues first would have forced `responded` as the only expressible
  condition and then revised a shipped section slice when correctness arrived.
  Recorded as `docs/adr/0001-formative-delivery-before-timed-media.md`; the contract
  is `docs/prds/formative-delivery-contract.md`. Branching is explicitly out of
  scope — Try state is its prerequisite, and folding it in would have swallowed a
  contract that is otherwise three additions to the section layer.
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
- 6e1e053: Match catalog card languages by BCP-47 lookup, and fix lazy locale loading under Node.

  Catalog language matching was strict string equality, so a card the Learnosity
  transform emits as POSIX `es_ES` matched no request for BCP-47 `es-ES`. It
  surfaced only through the final no-language-constraint rung, and only when nothing
  else of its type existed — with an English card also present the Spanish one was
  unreachable. `es-MX` likewise never reached a card tagged plain `es`. This is the
  defect the audio-accommodations PRD describes as resolution by accident, and it is
  the shape that passes every test written against one language.

  `@pie-players/pie-players-shared/i18n/language-tags` is a new entry point carrying
  `normalizeLanguageTag`, `languageTagsEqual`, `languageTagLookupSequence` and
  `findBestLanguageMatch`. It holds no locale data and touches no DOM, and it is
  deliberately not reachable through `./i18n`, whose index re-exports the loader and
  therefore pulls the eagerly-bundled English catalog — the catalog resolver and TTS
  voice selection both need tag matching and neither wants a message catalog.

  `AccessibilityCatalogResolver` now expands each requested tag into its RFC 4647
  lookup sequence, one rung per truncation, preserving the existing most-specific-first
  ordering and the rule that form is preferred within a language rung and never
  across one. A sibling region is still never substituted: `es-ES` is not an answer
  to an `es-MX` request, because offering the wrong locale is worse than offering
  nothing. `getAllAlternatives` keys on the normalized tag, so two syntaxes of one
  language collapse into the single alternate resolution can actually return rather
  than reporting two.

  Separately, `loadTranslations` could only ever load English. The static English
  imports carried `with { type: "json" }` and the lazy per-locale imports did not,
  so Node's ESM loader rejected every other locale with
  `ERR_IMPORT_ATTRIBUTE_MISSING` — which the surrounding `catch` reported as
  "Translation files not found", sending readers to look for files that were sitting
  in `dist` the whole time. Bundlers infer the type from the extension and so were
  unaffected, which is why English-only use never showed it, but `players-shared` is
  on the publish policy's `nodeSafe` list. The attributes are now present on every
  import and the failure preserves its `cause` instead of substituting a misleading
  message.

  `I18nService` was a near-verbatim second copy of `SimpleI18n` — same fields, same
  lookup chain, same `selectPluralForm` — and is now a delegating wrapper that adds
  only the toolkit's logging and `initialize()`. `detectBrowserLocale` is exported
  from `players-shared` and has one implementation instead of two. Both public entry
  points behave as before.
- e94b097: Declare the players-shared modules that siblings resolve from source in one place,
  and add the gate that keeps them declared.

  `components`, `ui/use-promise` and `ui/use-zoom-compensation` carry Svelte runes or
  are components, and this package builds with plain `tsc`, whose config excludes
  both — so they never reach `dist` and three sibling Vite configs each aliased the
  source with their own copy of the path. The set of source-resolved modules was
  whatever each build file happened to list.

  `svelte-source-aliases.ts` now holds that list, at the package root so it stays out
  of `dist` and unpublished. These paths are deliberately still absent from the
  `exports` map: putting them there means publishing the source and making
  `PieItemPlayer.svelte` and the rune helpers public API, which is a consumer-facing
  decision rather than a packaging detail.

  `check-undeclared-subpaths` is the new gate. Every cross-package `@pie-players/*`
  import must name a subpath the owner declares, with the three source-resolved ones
  as a visible allowlist; it also checks that a config spelling an alias out agrees
  with the declaration, so the copies cannot drift back apart. Nothing enforced this
  before — `check-consumer-boundaries` walks `apps/` only, which is how the three
  tables accumulated.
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
- 979e643: Stop a PIE element's own `session-changed` at the item player boundary, so one
  name carries one contract.

  A PIE element emits `session-changed` on itself with the element contract's
  metadata detail — `complete`, `component`, and no `session` — as its signal to the
  player. The player listens for it, resolves the session, and re-emits a canonical
  `session-changed` from its own host. The element's event kept bubbling, so a host
  listening on `<pie-item-player>` received two events per change under one name: the
  canonical one carrying `detail.session`, then the element's carrying
  `detail.session === undefined`. A host reading the last value it saw got nothing,
  and the undefined was indistinguishable from `resolveSessionChangedForwarding`'s
  deliberate `session: null` plus `intent: "metadata-only"` signal, which is the
  supported way to say "metadata changed, the response did not".

  Now every `session-changed` that leaves the player is readable without guessing:
  either it carries a session, or it declares `intent: "metadata-only"` with an
  explicit null. `event.stopPropagation()` runs before the re-entry guard so the raw
  event does not escape on the early-return paths either. The player's own
  re-dispatch is a separate event object and is unaffected.

  No behavioural risk to the known consumers, all of which were checked. The quiz
  engine player's payload handler is fed by section-player's item-event coordinator
  (`item-session-data-changed`), not by the DOM event; its DOM handlers are
  `@HostListener('document:session-changed')` and `document:item-session-changed`,
  which take no argument, read no detail, and only trigger a snapshot and persist —
  and the canonical event still reaches `document`, so they still fire.
  knowledge-check does not reference `session-changed` at all. Inside this repo,
  section-player's `ItemShellElement` carries fingerprint and cross-shell dedupe
  specifically to absorb duplicate session events; it now has one fewer to discard.
  The players-shared item renderer is never nested inside another instance — a
  stimulus layout is one instance rendering both passage and item — so stopping
  propagation at its root cannot hide an inner element's change from an outer player.

  Covered by `packages/item-player/tests/item-player-session-changed-contract.spec.ts`,
  which fails without the change.
- 1d9f2d3: One term-lookup implementation behind both dictionaries, and three defaults that no longer need a host to know about them.

  The two dictionaries shipped as near-copies: term normalisation and the headword guard were character-identical, the POST clients differed only in error strings, and each panel carried its own copy of the same state machine. That is now one module, `@pie-players/pie-players-shared/tools/term-lookup`, and each tool supplies only what a result of its own carries — an entry, or a picture. The subtle part, a superseded lookup not overwriting the newer one's state, exists once and is tested once. A lookup result is `{ status, items }` rather than `entries`/`pictures`.

  **An endpoint alone is now the whole configuration.** The client sent `credentials: "omit"` and documented `headers` as the way to authorise, but `headers` was unreachable: the element exposed no such property and the factory taking it was never exported. A host that put its dictionary route behind the assessment's own session — which the tool host contract asks for — got a 401 on every lookup and a learner-facing "the dictionary is unavailable (401)". Endpoints are called `same-origin`, so that route answers with nothing further configured; `headers` and `credentials` are now real properties for a host authorising some other way, and neither is required.

  **Plain `http:` picture URLs are refused.** The validator accepted `https?:` while its own comment said anything else with a scheme was refused, so `http://cdn.example/cat.png` reached `src` and was mixed-content-blocked on every https deployment — the broken image the guard exists to prevent. Protocol-relative and same-origin paths still pass, and "same-origin" is now checked by resolving rather than by looking for a leading slash: `/\evil.example/x.png` looks like a path and resolves to another host, because a backslash is a path separator for special schemes and a tab is stripped outright. Both still resolve to https, so neither defeated the mixed-content guard — but same-origin is what the function claims.

  **A requested term is answered once per request, not once per term.** Params reach a tool through a seam reapplied on every sync, so the term alone cannot distinguish a re-render from a fresh ask. Keyed on the panel's last search, every reopen re-issued the selection that opened it and discarded the word the learner had typed since. Requests now carry a `termRequestId`, which both dictionary panels accept as an optional property; a host assigning `term` directly can leave it unset and gets term identity, enough to stop a re-render re-issuing.

  **A tool-open request falls back off section scope.** Requests defaulted to `"section"` and resolved only there, so a host placing a capability at item scope only had the selection action silently vanish: the tool was granted, hosted and visible, with no action on the selection and nothing to say why. Resolution now prefers section scope and falls back to any level that hosts the capability. Naming a level in the request still makes it a constraint, honoured strictly.

  Both panels' effects now write their reactive state under `untrack`, matching the rule AGENTS.md sets for effect bodies that read what they write. `check:capability-neutrality` gained `dictionary` and `pictureDictionary`, so its guard covers the packaged set its own comment claims to track.

  Also: `requestTool`, `canRequestTool`, `registerToolRequestTarget` and `onToolRequestTargetsChange` are optional on `ToolkitCoordinatorApi`. They were declared required while both call sites duck-typed them away for a host coordinator predating the seam, which made such a coordinator structurally non-conformant for no benefit. Both dictionary packages dropped two declared dependencies that nothing imported.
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
- cb11691: Deliver timed-media sections: cues that reveal and gate questions against a media
  timeline.

  A section that sets `sectionType: "timed-media"` carries a `timedMedia` block with
  a required `stimulusRef`, a cue timeline and a playback policy. The stimulus is a
  passage — a `class: "stimulus"` rubric block whose PIE config mounts the media
  element — so media keeps a Catalog Owner and its captions, transcript and signed
  alternates resolve through the accessibility-catalog rail that already serves them.
  `timedMedia` carries no media payload at all.

  The section reaches media only through a **Media Time Source** port shaped after
  `HTMLMediaElement`, never through a library API. `createMediaElementTimeSource`
  adapts a native `<video>`/`<audio>` in a few lines, and a host can register its own
  implementation for a third-party player through the same `pie-media-time-source`
  event the stimulus card uses — so delivering timed media needs no PIE element. The
  port declares `canPause` and `canRestrictSeeking`; where a capability is missing the
  matching policy degrades from enforced to **advisory** — cues still fire, state is
  still recorded, the projection reports `enforcement: "advisory"`, and a recoverable
  framework warning of kind `timed-media` says which policy lost its teeth. A seek
  lock that does not lock must not read as one that does.

  Cue gate conditions name the shipped formative vocabulary rather than defining
  their own: `responded` (which reads item completion, so it works in a section that
  does not deliver formatively), `correct`, and `partial-or-better`. A gate on
  correctness must state `onUnknownCorrectness`, because an item no controller can
  score is a real state and neither answer may be assumed. Three authoring mistakes
  are refused loudly rather than delivered silently: a `stimulusRef` that resolves to
  nothing; a correctness gate over an item without unlimited Tries, where a learner
  who spent a finite budget could never release playback again; and a `stimulusRef`
  that resolves to a renderable exposing no time source, which is reported once the
  section's content has loaded and no source has attached — whether a renderable
  mounts media is not knowable from authored data, so that half of the rule is a
  runtime report rather than a validation error. All three deliver the section with
  every item visible; a cue timeline nothing can drive would otherwise leave a pane of
  questions no cue can ever reveal.

  New public surface: `@pie-players/pie-players-shared/timed-media` (data types, the
  port, validation, the cue reduction, the session slice and the native adapter),
  `sectionType` / `timedMedia` on `AssessmentSection`, `timedMedia` on the section
  composition model and on the persisted session snapshot,
  `attachMediaTimeSource` / `detachMediaTimeSource` / `getTimedMediaProjection` on
  `SectionControllerHandle` (`attachMediaTimeSource` takes an optional
  `renderableId`, checked against the renderable `stimulusRef` resolved to so a
  second video passage cannot drive the timeline), `pauseMediaForCompetingAudio` on
  the same handle, and four controller events — `timed-media-cue-changed`,
  `timed-media-audio-started`, `timed-media-policy-degraded`, `timed-media-invalid`.
  A host switching exhaustively over `SectionControllerEvent["type"]` with no
  `default` gains four variants; everything else is optional and absent reads as
  `null`.

  Cue state joins the toolkit's composition revision key, without the clock: a cue
  firing changes neither the renderables nor the item sessions, so the emit would be
  coalesced away and no card would ever see it — while folding media position in
  would republish four times a second for a change nothing renders.

  Read-aloud and media audio never overlap, on a last-action-wins rule: starting
  read-aloud pauses the media, starting media pauses read-aloud, and neither side
  resumes what it silenced. The section supplies the two halves it can — the
  `pauseMediaForCompetingAudio()` method and the `timed-media-audio-started` event —
  and the toolkit arbitrates, because only the toolkit holds both the TTS service and
  the section. A port reporting `canPause: false` cannot yield and read-aloud proceeds
  over it: withholding an accommodation to protect a policy the port already said it
  cannot keep is the worse failure, and that gap is already reported at attach. Media
  carrying no audio still pauses read-aloud, because no portable signal distinguishes
  a silent track from a narrated one.

  That rule already existed for the signing region, and now has one statement instead
  of two: `bindTtsAudioHandoff` and `pauseTtsForMediaAudio` are exported from
  `@pie-players/pie-assessment-toolkit`, and `@pie-players/pie-tool-sign-language`
  binds them in place of its own copy. Signing behavior is unchanged — the states that
  count as speaking, the pause-not-stop rule, and the tolerance for a torn-down
  service are the same, and now carry unit coverage neither call site had.

  Two things outside timed media change. The section content service now records how
  a `stimulusRef` resolves to a rendered renderable, rather than leaving each caller
  to re-derive it. And the engine's controller subscription isolates the new
  `onControllerEvent` handler it routes events through, so a diagnostic that throws
  cannot abort the listener before the composition republish and stop every
  controller event in the section behind a console warning. That guard is hardening
  around the new route, not a fix for a defect on `develop`: before this the
  subscription took no event and only republished.

  `scoringPolicy` accepts `sum-child-outcomes`, `average-child-outcomes` and
  `host-defined`. It is validated, persisted and carried to the host unchanged; PIE
  derives no aggregate from any of them and assigns no default, so a section that omits
  it is not silently given one. `weighted-child-outcomes` is deliberately absent: no
  weight is authorable on a cue, an item ref or the section, so the entry would name a
  capability PIE does not have. A host holding its own weights says `host-defined`.

  Existing content is untouched: no `sectionType` means no projection, no session
  slice and no cue behavior, and cue-gated cards are the only cards that ever carry
  `hidden`.

## 0.3.67

### Patch Changes

- b264ab2: Detect a host's content stylesheet wherever it sits in the cascade, so a host
  that confines its copy is no longer told it shipped nothing.

  `components.css` carries bare `h1`-`h6`, `table` and `th` normalisation plus
  `.text-center`'s `!important`, and the player installs it into the host document
  unscoped. A host with its own chrome therefore has to confine its copy —
  `@scope (.item-content) { … }` is the shape that reaches — and both detection
  paths were blind to exactly that. `declaresContentStylesSentinel` read
  `.style` off top-level rules only, and a grouping rule holds no declarations of
  its own, so a confined copy presented one rule with an empty `.style` and read
  as absent. Sentinel detection now recurses into `CSSGroupingRule.cssRules`,
  which covers `@scope`, `@media`, `@supports` and `@layer` alike.

  Both consequences were real. An opted-out host with a working scoped copy was
  warned `No PIE content stylesheet found` on every page load, the one message
  that is meant to fire only when authored content is genuinely unstyled. And the
  `loaded twice` warning — the diagnostic that catches a host copy pinned to an
  older `@pie-players/pie-theme` silently overriding newer player rules — could
  never fire against a scoped copy, so the duplicate it exists to surface stayed
  silent.

  `contentStylesPresent` gains the sheet scan as a fallback rather than a
  replacement. The computed sentinel on `<html>` stays authoritative for a
  document-wide stylesheet; it cannot see a confined one, because the `:root` rule
  that declares the sentinel can never match inside a scoping root that `<html>`
  is not a descendant of. CSS-wide values (`unset`, `inherit`, …) are still
  rejected at every depth, so Svelte's dev-mode custom-element reset does not read
  as a host copy from inside a grouping rule either.

  No API change, and a host doing nothing unusual is unaffected: a document-wide
  copy is still found by the computed property on the first probe.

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
- 5e6fcde: Make accessibility catalog ownership one resolver contract.

  Mounted items and passages now register all entity-root, extracted, and model
  catalogs through one owner transaction. Content surfaces observe a bound owner
  view and give capabilities an immutable, deterministic catalog snapshot instead
  of exposing the raw entity, resolver, and separately assembled owner context.
  Signing and transcript capabilities now own only their card interpretation.

  Capability authors should read `ToolContentDependencyContext.catalogs` and no
  longer use the removed catalog-collection exports. Direct resolver clients,
  including inline TTS, retain `getAlternative(...)` and
  `catalogOwnerContextFor(...)`. Existing catalog IDs, card and payload shapes,
  `data-catalog-idref`, scoped lookup precedence, TTS fallback behavior, and
  section-player custom-element contracts are unchanged. Invalid optional catalog
  data remains recoverable: it is warned about and omitted without blocking the
  primary assessment content.

- 2bcd9fa: Paint the shared content stylesheet from the active theme instead of white-page
  literals.

  `components.css` is installed in the host document by every player, and its
  authored-content classes carried the colours the content was written against: a
  `lightgray` fill under `kds-*` table headers, `border: 1px solid black` grids and
  fill-in boxes, a white `.pie-loading` scrim, `#dee2e6` rules on the
  bootstrap-style `.table` family, and `color: red` emphasis. None of it could be
  reached by swapping the theme, so a dark theme or colour scheme rendered
  near-white header text on light grey (~1.2:1) and invisible table grids.

  Ink resolves through `--pie-text`, page-coloured fills — the scrim and the
  deliberately edgeless `.kds-verdana2t` border — through `--pie-white`, table
  header fills through `--pie-background-dark`, and the loading ring through
  `--pie-primary` at the 90% share the Figma indigo already was. Each keeps its
  original literal as the no-theme last resort.

  The subtle grid rules take an inline `color-mix` of `--pie-text` at 15% rather
  than `--pie-border-light`: the DaisyUI mapping fills that token from base-200, a
  surface, so a border taken from it disappears into the page. The mix stays inline
  instead of being hoisted into a shared custom property, because a custom property
  substitutes `var(--pie-text)` where it is declared, and a
  `<pie-theme scope="self">` below `:root` would not reach it.

  `.content-emphasis` moves to the new `--pie-content-emphasis` token; see the
  separate entry for why a red mixed toward the ink was not enough.

  `PieSpinner` duplicates the `.pie-loading` rules and follows the same change.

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

- 1f29de7: Make theme resolution one observable contract instead of separate runtime and
  stylesheet palettes.

  The light and dark Base Theme defaults and the two previously under-contrast
  built-in palettes now satisfy the named WCAG text, control-boundary, feedback,
  focus, and annotation relationships enforced by the theme contract. Hosts keep
  the same token names and can still override them through the normal cascade.

  `@pie-players/pie-theme` now owns light and dark base themes, complete built-in
  color schemes, custom-scheme registration, accessibility diagnostics, and
  generated CSS from one side-effect-free TypeScript definition. The public
  runtime interface is `resolvePieTheme`, `listPieColorSchemes`,
  `observePieColorSchemes`, and `registerPieColorSchemes`. Registration returns a
  generation-aware, idempotent receipt whose `unregister()` removes only the
  definition it registered. Built-in ids are reserved, invalid custom entries are
  rejected atomically, and valid entries from the same batch still register.

  Upgrade note: `listPieColorSchemes()` now returns an immutable snapshot rather
  than a mutable array of raw palette definitions. Raw built-in/base constants,
  authored preview values, and the one-off get/resolve/unregister scheme helpers
  are no longer public. Consumers should render `snapshot.schemes`, derive values
  through `resolvePieTheme()`, observe catalog changes when mounted, and retain the
  registration receipt when they need to unregister custom schemes.

  An unknown requested scheme is no longer silently replaced. `<pie-theme>` keeps
  the requested id in `scheme` and `data-color-scheme`, applies the safe base and
  provider result plus explicit variables, and automatically resolves it if
  registration arrives later. This preserves a CSS-only selector hook while
  making registered custom schemes the managed path. CSS-only schemes use the
  normal cascade in stylesheet-only integrations; a rule competing with a mounted
  `<pie-theme>`'s inline tokens must deliberately use `!important`.

  `@pie-players/pie-tool-theme` now follows that observable catalog and derives
  previews from resolved tokens. If a saved scheme is unavailable, the picker
  keeps the preference, shows a disabled unavailable option and status message,
  and restores the scheme after late registration. The old `schemes` and
  `schemeCatalog` inputs are removed; no recorded client-facing host depends on
  them.

  The shared focus trap now resolves and restores focus inside open shadow roots,
  so keyboard containment and Escape restoration work for the theme picker's
  shadow-DOM controls.

  The checked-in `tokens.css` and `color-schemes.css` files remain at their exact
  published paths and remain unlayered so host token declarations and
  `!important` overrides keep working. They are generated explicitly and checked
  for staleness; package builds verify them without rewriting tracked source.
  Importing the package root still registers `<pie-theme>`, while importing
  `@pie-players/pie-theme/theme-element` remains side-effect-free.

## 0.3.65

### Patch Changes

- c5fbf21: `baseHeadingLevel` and `includeSrHeading` reflect to attributes on `<pie-item-player>`, so a host controls the item's heading outline for the whole session rather than only its first paint.

  A PIE element resolves both itself: it walks up to the nearest `pie-player` / `pie-item-player`, reads the property, falls back to the `base-heading-level` / `include-sr-heading` attribute, and re-renders on a MutationObserver watching those two attributes. The player therefore has to put the value where the element looks. `baseHeadingLevel` was registered without `reflect`, and `includeSrHeading` was not a declared prop at all — it reached the element as an expando. Both were honoured at first paint and inert after it, which made the accommodation unusable anywhere the host adjusts it in response to the learner's profile or a change of surrounding page structure.

  `includeSrHeading` is now declared, typed on `PieItemPlayerElement`, and reflected. Because its default is `true`, hosts turn it off through the property: reflection then clears the attribute, and a present boolean attribute means on whatever its value.

  No host code changes. A host already passing either prop starts getting live updates; one passing neither is unaffected.

  The documented level arithmetic was off by one and is corrected. `baseHeadingLevel` names the level the item's heading occupies, not the level the element emits: the element puts its visually-hidden item heading there when `includeSrHeading` is on, and expects the host's own natural heading there when it is off. Authored `data-heading` content nests one level below either way, so `baseHeadingLevel: 2` yields `h2` for the item heading and `h3`/`h4` for `heading1`/`heading2`. The old text described `@pie-element/*` before it read the host at all, when the rewrite ran off a hardcoded default.

## 0.3.64

### Patch Changes

- 9b2f37d: `CatalogCard.payload` is the only name for a card's structured content; the `signLanguage` alias is removed.

  `pie-elements-ng` (PIE-879) and the `pie-api-aws` Learnosity importer (PIE-881) had both landed with the signing payload under `signLanguage`, so this repo accepted that spelling on input and folded it into `payload` during resolution. That kept imported items rendering, and it introduced a worse failure than the one it prevented: only the resolution path knew about the alias, so an imported card rendered its signing video _and_ reported that the item had no signed alternate to anything that enumerated alternates. One fact under two names means every read path is a place to forget one of them, and the enumeration path forgot.

  Both producers now emit `payload`, on branches that land alongside this one, so the alias has nothing left to accept. It is gone from `CatalogCard`, from `resolveCard`, and from `resolveSignLanguageMedia`.

  `resolveSignLanguageMedia` now warns on _any_ `sign-language` card it cannot resolve, not only one carrying a string in `content`. A card written against the old spelling arrives with no payload at all, and the previous code returned `null` for it in silence — which is the shape of bug that reaches a learner and no one else. The new message names `payload` and says the card needs re-importing.

  Sequencing matters for anyone landing these: a host that ships this player against content built by the older `pie-elements-ng` types or the older importer will see signing cards stop resolving, with that warning as the signal. Re-import, or take all three changes together.

- bb1a90b: `ItemEntity.passage` accepts `null`, which is what importers actually write.

  JSON has no `undefined`, so an item transformed from another format carries an explicit `passage: null` for "no passage" — the Learnosity import in `pie-api-aws` emits exactly that. The type allowed only `string | PassageEntity | undefined`, so real importer output failed to type-check on any typed path, and a host had to cast the null away to use it.

  The runtime was never the problem: `isPassageEntity` has always tested `passage !== null`, a check that was unreachable under the declared type and load-bearing in practice. Widening the field is what makes that check mean something, and it is additive — every value that type-checked before still does.

  Found by committing verbatim transform output as a fixture rather than hand-writing the shape the importer was assumed to produce.

- a5241b9: Render `sign-language` accessibility catalog cards. `sign-language` has been a declared `CatalogType` with no consumer since catalogs landed — only `spoken` was wired, through `TTSService` — so an item carrying an ASL video showed the question and no video. This adds the four pieces that make signed alternates appear, deliberately shaped as a second instance of the spoken/TTS path rather than as new machinery.

  ## Card payload

  `CatalogCard.content` is a flat string, so a signing card could only hold a bare URL — no second source, no MIME type, no poster, no time range, all of which QTI 3 expresses inside `qti-card-entry`. `CatalogCard` gains an optional structured `payload`, and `players-shared` gains the media vocabulary it uses (`MediaAssetRef`, `MediaSource`, `TextTrackRef`, `TranscriptRef`, `MediaFragmentRange`, `SignLanguageCardPayload`).

  A card carries **either** `content` **or** `payload`, never both. QTI gives `qti-card` one content slot and names the type in `@support`, which PIE already models as `CatalogCard.catalog`; so `content` is the string form for types a string can express (SSML for `spoken`), `payload` is the structured form for types it cannot, and `catalog` is the only discriminator. Two consequences, both deliberate:
  - **`content` becomes optional.** A signing card has no string form at all. Nothing is projected or mirrored into `content`, so there is never a second copy of the payload's primary URL to fall out of sync with it — and no precedence rule silently deciding which copy wins. `ResolvedCatalog.content` is optional for the same reason; `TTSService` treats a card with no string form as "no catalog", falling through to generated speech.
  - **The payload carries no `kind` tag.** Restating `catalog` inside the payload would be a second source of truth for the type that can disagree with the first. Consumers select a card by catalog type and then validate the payload structurally, which they must do anyway for authored wire data.

  One media vocabulary rather than two: `MediaAssetRef` is defined against both this consumer and prospective stimulus media, with the required subset resolved per consumer instead of by making every field optional at the type level — a type where nothing is required stops catching anything. For signing, sources and language are required, poster and duration do not apply, and `tracks`/`transcript` are actively meaningless, since captions on a signing video would be the English text already on screen. Stated explicitly so no future policy adds a caption requirement to signed content.

  Validation is "treat as absent, never as text": a payload with no usable source resolves to `null` instead of rendering an empty player or a URL as visible content, and a `sign-language` card carrying a bare URL in `content` is reported and ignored rather than half-rendered. Source URLs are restricted to schemes a media element can actually fetch, so an authored `javascript:` or `file:` URL cannot ride into the DOM.

  ## Extraction

  `SignLanguageExtractor` is the signing counterpart of `SSMLExtractor` and exists for the same reason: authors carry the accessibility material inline, and the runtime needs catalog cards. It probes content for `data-sign-language` regions, lifts the video into a card with sources, poster and an optional `data-sign-language-start` / `-end` range, removes it from the visible markup, and docks the catalog on the content it translates via `data-catalog-idref`.

  Removing the video from visible content is the substantive divergence from Learnosity, where a signing video is ordinary item content that renders unconditionally with nothing to gate. In PIE it becomes catalog data that policy decides on.

  An existing `data-catalog-idref` is never overwritten. The attribute is one canonical name with two readers, and clobbering it would break TTS resolution for that node; the synthesized catalog is still emitted and still resolves, because the region finds cards through the item's catalog set rather than by walking the DOM.

  ## Resolution

  Lookup goes through `AccessibilityCatalogResolver.getAlternative(catalogId, { type: "sign-language", language })`, so assessment/item/scoped priority and owner scoping are not re-implemented. `ResolvedCatalog` now carries the card's `payload`.

  Owner scoping needed one consolidation to make that true. Catalogs are placed dynamically — a shell registers what its entity carries on mount, and readers resolve by identifier within an owner scope — so registration and lookup have to agree on where a catalog is filed, and the resolver matches contexts field by field, meaning a disagreement resolves nothing rather than failing loudly. The walk over the three places catalogs hang off an entity, and the construction of the context each is filed under, now live in one place: `collectEntityCatalogRegistrations` and `catalogOwnerContextFor`, both exported from `pie-assessment-toolkit`, with the runtime registration event handler reduced to an adapter over the first. The media region borrows the walk rather than repeating it, so a lookup cannot name a scope registration never wrote.

  One behaviour is deliberately stricter than the resolver's default. Its last fallback rung matches any card of the requested type regardless of language, which is helpful for spoken content and wrong for signing: ASL, BSL and LSF are not interchangeable, so handing an ASL learner a BSL recording is worse than handing them nothing. A card reached by that rung is accepted only if its language matches, or if it asserts no language at all — a card that names no language cannot be shown to be a mismatch, while one that positively claims another language can.

  ## Policy

  Signing is gated on the `signLanguage` PNP support id through the existing six-level `PnpPolicySource` precedence. Because the region is not a toolbar surface, a placement-scoped `decide(...)` would answer the wrong question — absent because it was never placed, not because policy said no — so `ToolPolicyEngine.decideFeature(featureId)` and `ToolkitCoordinator.decideFeaturePolicy(featureId)` resolve one feature id independent of placement. `PnpPolicySource.resolveFeature(...)` reuses the existing rule evaluation rather than copying the six levels, so the two cannot drift.

  `pnpEnforcement` is not consulted for a feature decision: that flag governs whether profile policy _refines_ an otherwise-visible tool set, and a feature with no placement has no unrefined baseline to fall back to, so skipping the profile read would make the accommodation permanently unavailable rather than merely unrefined.

  `computeDefaultSupports()` now excludes `ACCOMMODATION_ONLY_SUPPORT_IDS`, which lists `signLanguage`. That function derives the fallback profile from every registered tool's `pnpSupportIds`, which is right for universal features and wrong for an accommodation: signing requires a documented need, so inheriting it by default would invert the eligibility tier. Excluded by id rather than by declining to register, so the guarantee holds however a signing tool later reaches the registry. Hosts that supply their own profile are unaffected.

  ## Region

  `SectionItemCard.svelte` gains a `data-region="media"` region beside its existing `header` and `content` regions, holding a resolved catalog card. Named for the slot rather than its first tenant — audio description is the same "docked alternate media, gated by PNP" shape.

  `item-player` needs no changes and learns nothing about signing.
  - **Fixed to the right of the content.** Not below: signing is re-checked _while_ an answer is being formed, so a bottom placement means scrolling between video and choices repeatedly. Side by side keeps both visible however long the item is, and the region is sticky within the card so it follows a long question down. Being parallel rather than sequential also sidesteps a problem an above/below split cannot solve, since `item-player` renders prompt and choices as one opaque block.
  - **Resizable** via a keyboard-accessible `role="separator"` divider following `SectionSplitDivider.svelte`'s shape rather than reusing it — that component is wired to the passage/items grid and converts a drag with a fixed 0.1%-per-pixel factor. Inside a card the same drag has to mean the same thing whether the card is wide or narrow, so the math here is container-relative.
  - **Sized for legibility** by an aspect-ratio target with a height floor, not a flat width percentage, which either wastes space on a short clip or crushes signing on a narrow device. Retunable via `--pie-section-player-item-media-aspect-ratio`, `--pie-section-player-item-media-min-height` and `--pie-section-player-item-media-max-height`. Below a 560px card width the region stacks and the divider withdraws.
  - No orientation toggle and no free repositioning. Free 2D positioning is the floating-tool pattern, built for movable utility windows; the `toolParameters` seam is the right place for a policy-driven generalization, and nothing hangs there yet.

  The split wrapper is always present and the content region always occupies the same slot within it, so a card resolving after mount adds siblings rather than re-creating the item player. An item with no signing markup comes back from extraction by reference, so nothing downstream sees config churn.

  Playback is a minimal `<video>` wrapper: the clips are seconds long, so sharing a player with a section-scale stimulus element buys nothing. Its own audio is muted by default, its accessible name states the language ("American Sign Language") rather than saying "video", and starting it pauses TTS — the action the learner just took wins.

  ## Availability

  Signing appears when **both** conditions hold: the item carries a matching card, and policy grants eligibility. Both are checked independently and neither is a default. The content half is AfA's resource-side declaration (QTI approximates DRD in-band — the presence of a card _is_ the declaration) and is what keeps the region off the overwhelming majority of items, so a learner with the accommodation still sees no dead affordance where no signing was authored.

  ## Also

  `AssessmentSection` gains an optional `personalNeedsProfile`. Section players already read it (falling back to `settings.personalNeedsProfile`, then to the computed default) through an `any` cast; this types an existing runtime contract.

- acee584: Accept `signLanguage` as an input alias for a sign-language card's `payload`, so cards from the two producers that already shipped resolve.

  `CatalogCard.payload` was the only accepted name for a signing card's structured media. Two landed implementations disagree with that: `pie-elements-ng` declares the payload as `signLanguage` (PIE-879), and the `pie-api-aws` Learnosity importer emits `signLanguage` (PIE-881). A card from either validated, imported, stored and then resolved to `null` — no signing video, no error a learner or proctor would ever see. That is the exact failure mode the accommodation model exists to prevent, and it is invisible precisely to the people who depend on it.

  `CatalogCard.signLanguage` is now accepted and folded into `payload` at the one point where `AccessibilityCatalogResolver` projects a card, so a single field still reaches every consumer and nothing downstream learns two names. `resolveSignLanguageMedia` reads the alias too, for callers that hand it a raw card. `payload` wins when a card somehow carries both.

  Tolerated on input, never canonical. Which name the three repos settle on is a separate decision; this stops content from silently losing its accommodation while that decision is made.

- b3acac4: `SignLanguageCardPayload.signLang` is optional, matching how it has always been read.

  The card's `language` is QTI's `xml:lang` on the card entry and the only field catalog resolution selects on — resolution runs before anything knows the card is a signing card, so it can only key on the generic field. `signLang` is read afterwards, to name the language in the media region's accessible label and to refuse a card in a sign language the learner did not ask for, and it has always fallen back to the card's `language` when absent. Typing it required made the redundant case look mandatory: nearly every card carries the same code twice, and authors had no way to tell which copy mattered.

  It earns its place only where the two differ — a card tagged with the item's content language (`language: "en-US"`, `signLang: "ase"`) so resolution reaches it by the default-language rung. The sign-language demo drops it accordingly.

- 25511d7: Play recorded audio as a `spoken` alternate.

  PIE's `spoken` card was a string, so it could carry a reading script but never
  "play this file for this node" — and some programs prefer a human voice to
  synthesis. QTI 3 treats the two as the _same_ support, with recorded audio
  referenced by file and MIME type on a `spoken` card, so this adds a form of an
  existing accommodation rather than a new one. No new PNP entitlement: a recording
  played by the player is still computer-delivered speech.

  `SpokenAudioCardPayload` carries a `MediaAssetRef` of `kind: "audio"` plus an
  optional time range. `resolveSpokenAudioMedia` validates it with the same
  "absent, never partially valid" posture as sign-language cards, refusing
  non-audio media so signing and speech cards cannot quietly swap roles, and
  staying silent for a plain script card — which arrives on that path routinely,
  since form resolution is a preference.

  Highlighting is the docked node as a block for the clip's duration. A recording
  emits no word-boundary events, and deriving them from its duration would
  highlight the wrong words confidently rather than the right region vaguely; word
  -level highlighting stays available on the synthesized path. The rate setting
  applies through `playbackRate`, a time range becomes a Media Fragments URI with
  the end bound enforced by the player, and the first source is used because an
  `<audio>` element with alternative `<source>` children reports failure through a
  path that is awkward to observe reliably.

  A clip that will not play degrades to the node's `content` card through the
  existing speak-time fallback — which is the concrete reason QTI's guidance keeps
  the script alongside the audio. With no script, the failure is reported rather
  than silently skipped. `stop()` and seeking cancel a playing clip and settle its
  pending playback, so a superseded run cannot wedge the chunk loop, and
  `data-tts-suppress` withholds a recording exactly as it withholds a script.

  Also extracts the media-URL allow-list, source and fragment normalization shared
  by signing and spoken-audio cards into one module, rather than keeping two copies
  of a security-relevant allow-list.

## 0.3.63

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

- 001486e: Preserve authored attributes and children through the print tag swap, and sanitize print markup by default.

  `processMarkup` previously carried only `id`, `pie-id`, and `data-original-tag` onto the freshly built print element, so everything else authored on that element was silently dropped:
  - `class`, `style`, `lang`, `dir`, `aria-*`, and `data-*` were lost. An item authored as `<multiple-choice id="1" class="noprint">` lost its print-suppression hook and printed anyway on hosts that load `@pie-players/pie-theme/components.css`.
  - Child nodes were lost, discarding authored fallback content and destroying nested interactive elements — a nested element could even be reported in the returned node list while being absent from the returned markup.

  All attributes are now copied and children are moved across. `id`, `pie-id`, and `data-original-tag` are still set by the processor so they win over any authored value of the same name.

  `<pie-print>` now also sanitizes authored `item.markup` through `@pie-players/pie-players-shared/security` by default, matching `<pie-item-player>`. Hosts can opt out with the `trust-markup` attribute or supply their own sanitizer via the `sanitizeMarkup` property. The interactive element tags from `item.elements` and their hashed print variants are allow-listed so sanitizing does not strip them.

  `sanitizeItemMarkup` gains a `wrapOverwideContent` option (default `true`, unchanged for the screen players). The print player passes `false`: the overwide image/table wrappers are `overflow-x: auto` reflow affordances with no `@media print` override, and `overflow` clips rather than scrolls in print media, so wide images and tables would be cut off.

  Also drops the `static styles` block from `PiePrint`. It declared a `:host` border, padding and `max-width`, none of which ever applied: `createRenderRoot()` returns `this` for light-DOM rendering, so Lit never calls `adoptStyles`. Removing dead declarations, no rendered change.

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

## 0.3.61

## 0.3.60

## 0.3.59

## 0.3.58

### Patch Changes

- 8df52bf: Add an opt-in allow-list for executable element packages. The default policy mode requires exact versions without build metadata so legacy IIFE bundle separators cannot be injected. Existing hosts that omit the policy retain their current loading behavior.
- d5cc905: Preserve distinct full custom-element tags when multiple PIE element versions coexist, while keeping the established tag encoder and existing single-version behavior unchanged. Legacy IIFE bundles now reject unrepresentable maps containing multiple specs for one package instead of aliasing distinct tags to one constructor.

## 0.3.57

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.56

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.55

### Patch Changes

- 7f45877: Forward metadata-only item session changes when renderer snapshots leave response data unchanged, without reclassifying those echoes as response data.

## 0.3.54

## 0.3.53

## 0.3.52

### Patch Changes

- 017f5a9: Treat identity-only PIE element session echoes as metadata-only updates so restored sessions do not emit learner response data changes, while preserving explicit response clears and derived session state updates.

## 0.3.51

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.50

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.49

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.48

### Patch Changes

- 0c20d0f: Fix PIE-631: EBSR (and any element with `lockChoiceOrder: false`) no longer triggers an infinite render loop. A controller's persisted derived state (e.g. shuffled choice order) now round-trips back into the authoritative item session via a new `ItemController.mergeElementSession` and an `onElementSessionUpdate` callback on `updatePieElements`, so the order is reused across renders instead of being regenerated non-deterministically each cycle.
- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.47

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.46

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.45

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.44

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.42

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.41

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.40

### Patch Changes

- 3a167a8: Declare Svelte as an optional peer for `pie-players-shared` raw Svelte source exports so pnpm consumers resolve the app's Svelte runtime without installing a nested copy.
- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.39

### Patch Changes

- 0072fad: Move Svelte out of published runtime dependencies and add a release check that rejects future accidental `svelte` runtime dependency declarations. Assessment toolkit custom-element outputs now bundle their Svelte runtime helpers so consumers do not install a second Svelte runtime through player packages.
- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.38

### Patch Changes

- f856362: Bump `@pie-lib/math-rendering-module` to `5.0.0` for the PIE-423 math accessibility rendering update.
- c8d46d7: Remove PIE-owned focus-placement APIs and automatic section navigation focus movement.

  This is a breaking cleanup for pre-1.0 hosts: `pie-item-player.focusFirst()`, section-player layout `focusStart()`, `SectionPlayerFocusPolicy.autoFocus`, `DEFAULT_FOCUS_POLICY`, and `resolveAutoFocusStrategy` are no longer exported. The shared `queryFirstFocusableDeep()` and `focusFirstFocusableInElement()` helpers were also removed; `FOCUSABLE_SELECTOR` and `isProgrammaticFocusTarget()` remain for focus-trap internals.

  Hosts should own skip links, landmarks, and page-level focus placement while section player preserves natural tab order into actionable controls.

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.37

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.36

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.35

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.34

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.33

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.32

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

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

## 0.3.30

### Patch Changes

- 0981bc3: Bump `@pie-lib/math-rendering-module` from `4.0.7` to `4.1.2` (PIE-147 / PIE-423).

  `math-rendering@4.1.0-next.1` regressed screen-reader support by dropping the
  `mjx-assistive-mml` MathML sibling that MathJax attaches for assistive
  technologies, so screen readers in the item player fell back to reading raw
  glyphs (e.g. "9 1 8") for prompt math. `4.1.2` — via
  [pie-framework/pie-lib#2201](https://github.com/pie-framework/pie-lib/pull/2201) —
  restores the assistive MathML attachment, so VoiceOver / NVDA announce prompt
  and answer-choice math correctly again.

  `players-shared` is the single source of truth for this dependency (enforced by
  `scripts/check-math-rendering-version.mjs`); every consumer — including
  `@pie-players/pie-item-player` — picks this up transitively on their next
  build/publish.

  The existing vite `patch-math-rendering-module-eval` hook in `item-player`
  still neutralizes the `return eval('require')` pattern in the upstream module
  (confirmed present in `4.1.2`), and `assert-no-eval-require-in-output` passes.

- 698aa82: Add `focusFirst()` to `pie-item-player` and nest it after section navigation focuses the current item card.
  - Export `queryFirstFocusableDeep`, `focusFirstFocusableInElement`, `isProgrammaticFocusTarget`, and `FOCUSABLE_SELECTOR` from `@pie-players/pie-players-shared` (deep traversal into **open** shadow roots; same selector basis as the focus trap).
  - `pie-item-player.focusFirst()` moves focus to the first visible interactive control inside the item.
  - Section player scaffold calls `focusFirst()` after programmatic focus lands on an item card (`start-of-content` without passage, and `current-item`).

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.29

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.28

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.27

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.26

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.25

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.25

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.24

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.23

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.22

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.21

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.20

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.19

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.18

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.17

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.16

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.15

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.14

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.13

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.12

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.11

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.10

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.9

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.10

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.9

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.8

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.7

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.6

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.5

### Patch Changes

- Publish a patch release for all publishable pie-players packages.

## 0.3.4

## 0.3.3

### Patch Changes

- Prepare a patch release for the latest framework fixes, math-rendering hardening, and packaging safety improvements.

## 0.3.2

### Patch Changes

- @pie-players/math-renderer-core@0.3.2
- @pie-players/math-renderer-mathjax@0.3.2

## 0.3.1

### Patch Changes

- @pie-players/math-renderer-core@0.3.1
- @pie-players/math-renderer-mathjax@0.3.1

## 0.3.0

### Minor Changes

- Adopt monorepo-wide fixed versioning and establish the first lockstep release train at 0.3.0.

### Patch Changes

- 9385ce0: Release all publishable packages in the repository.

  This intentionally triggers a full patch release sweep across all non-private workspace packages.

- Updated dependencies
- Updated dependencies [9385ce0]
  - @pie-players/math-renderer-core@0.3.0
  - @pie-players/math-renderer-mathjax@0.3.0

## 0.2.6

### Patch Changes

- beffcc0: Release all publishable packages.
- Updated dependencies [beffcc0]
  - @pie-players/math-renderer-core@0.1.5
  - @pie-players/math-renderer-mathjax@0.1.5

## 0.2.5

### Patch Changes

- 71a9581: Update publishing documentation and regenerate custom element inventory to reflect current custom element registration entrypoints and publishable package scope.
- Updated dependencies [71a9581]
  - @pie-players/math-renderer-core@0.1.4
  - @pie-players/math-renderer-mathjax@0.1.4
