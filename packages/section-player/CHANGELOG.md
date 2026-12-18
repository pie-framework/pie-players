# @pie-players/pie-section-player

## 1.0.0-beta.15

### Patch Changes

- 5b3c030: A tool context resolver whose result leaves `visible` out, or that returns nothing, now leaves the tool to the item toolbar's relevance and applicability checks, where a PNP-granted tool survives relevance; it used to show the tool. Its `params` still reach the tool. `calculatorResolverFromMetadata({ key, values, otherwise })` builds the calculator's resolver from an item search metadata key the host names: a listed value shows that calculator type or, mapped to `none`, hides it. `sectionFromItem` takes a `searchMetaData` option and sets it on the item, where the helper reads it; Host S declares `sectionFromItem` locally, so it adds the option there before passing it. Hosts A and S answer `visible` in every calculator result, so their toolbars show what they did before (PIE-1805).
- f423c61: Item session control's `feedback: "correctness"` now asks an element to withhold the correct response: a revealed item's env carries `revealCorrectResponse: false` beside `mode: "evaluate"` and `role: "student"`. Only an element that honours the field acts on it, marking the learner's own response and offering no Show correct answer toggle, so a learner who checks a wrong answer cannot read the key and copy it into the next Try. pie-elements-ng's element contract lists the elements that do, from their next release; any other element, and an earlier release of one, ignores the field and renders as before. The field is a rendering request, not answer-key protection: an unhosted player still ships the item model, `choices[].correct` included, to the browser. `feedback: "solution"` still projects `role: "instructor"` and now sets `revealCorrectResponse: true`, so a value the host set on its own env cannot leak into it. Under `"correctness"`, a section env whose own `role` is `"instructor"` keeps its correct-answer view. `Env` and `FeedbackEnvOverride` gain the optional field.
- d7c5196: The highlighter gains keyboard annotation. Placing `annotationToolbar` on an item or passage toolbar now renders its Annotate button there, which starts a mode in that content: the arrow keys move a visible caret, the platform's word modifier moves it by word, Shift extends a selection and opens the annotation strip on it, Tab moves into the strip, and Escape or the button stops the mode with focus back on the button. Starting and stopping are announced, and the button reports its state through `aria-pressed`. Hosts R and S, which place `annotationToolbar` on item and passage toolbars, gain the button there. A host composing its own toolbars gets the contract from `@pie-players/pie-assessment-toolkit/tools/registration`: `KEYBOARD_SELECTION_REQUEST_EVENT`, `KEYBOARD_SELECTION_CHANGE_EVENT`, `KEYBOARD_SELECTION_ATTRIBUTE` and `KeyboardSelectionDetail`; a request no gateway claims is reported as a `tool-request-open` failure. The same entry now exports `flatTreeParentElement`, `walkFlatTree` and its `FlatTreeVisitResult`. Item toolbars call a `selection-gateway` registration's `renderToolbar`, and `filterToolIdsByActivation` accepts several activations.

  An item toolbar button takes focus when a pointer presses it, which WebKit does not give it, so in Safari closing a tool's window returns focus to its button. The section player's scroll hint no longer covers a control that keyboard focus scrolls to the bottom of the items pane. Escape in the strip no longer brings it straight back. On Hosts R and S, after an action in the strip, selecting the same text somewhere else, or growing the selection by a space, opens the strip again, where before it stayed down. In Safari, Shift+F10 no longer closes the strip as it takes focus, and Escape or an action in the strip returns focus to where it was, which it lost before. On Hosts A, C and R, which place `textToSpeech`, the reading panel that drops below its button when the space beside it is too narrow now opens above the button where below would leave the viewport, and pins to the viewport's bottom where neither holds it.
- 1a85804: Under `ndsIcons`, the calculator window's controls now follow a locale change. The window renamed a `<pie-nds-icon-button>` control only when it found the tag `nds-icon-button`, which the vendored button stopped registering when it became `pie-nds-icon-button`, so a screen reader kept the names of the locale the window opened in while the tooltips moved.

  `<pie-nds-icon-button>` now loads through one helper, `loadNdsIconButton` in `@pie-players/pie-players-shared/ui/fontawesome`, for the toolbar, the calculator window, the read-aloud trigger, the answer eliminator's toggles and the items pane's scroll hint. A bundle that fails to load is imported once and reported by one warning, like a FontAwesome stylesheet that fails; each control used to retry the import, and most warned on their own. Every one of those controls is then a plain button. The scroll hint and the window's controls used to stay undefined elements, which draw no button at all: the scroll hint now waits for the tag as the toolbar does, and the window rebuilds its controls as plain buttons once the load fails. The module also exports `NDS_ICON_BUTTON_TAG`, `isNdsIconButton`, `isNdsIconButtonDefined` and `installNdsIconButtonAssets`, the FontAwesome setup a mounted button needs.

  Host A, the one recorded host that sets `nds-icons`, passes no `locale`, so the label fix does not reach it. Its scroll hint is a plain button until the tag registers, then the NDS one, and a failed load now leaves it plain controls that work.
- Updated dependencies [9736c13]
- Updated dependencies [6d28609]
- Updated dependencies [5b3c030]
- Updated dependencies [6aa7e77]
- Updated dependencies [f423c61]
- Updated dependencies [cdbdb3b]
- Updated dependencies [32e878f]
- Updated dependencies [d7c5196]
- Updated dependencies [1a85804]
- Updated dependencies [49e7986]
- Updated dependencies [04f0a49]
- Updated dependencies [b4ecee3]
- Updated dependencies [73b1a96]
- Updated dependencies [ac27f13]
- Updated dependencies [79e127f]
- Updated dependencies [1f7af9f]
  - @pie-players/pie-default-tool-loaders@1.0.0-beta.15
  - @pie-players/pie-players-shared@1.0.0-beta.15
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.15
  - @pie-players/pie-item-player@1.0.0-beta.15
  - @pie-players/pie-context@1.0.0-beta.15

## 1.0.0-beta.14

### Patch Changes

- 7a7479c: The section player layouts and `<pie-section-player-kernel-host>` take `card-toolbar-position`: `top` keeps each item and passage card's toolbar in its header row, as before, and `right` lays it out as a rail along the card's trailing edge, which flips under a right-to-left direction. On a card narrower than 480px the rail shows at the top, and it returns once the card would be 544px wide in the rail. Each card's frame reports the position it shows in `data-pie-card-toolbar-position`. While the rail shows, the card header is `display: contents`, so host rules written against `.pie-section-player-content-card-header`'s own box (its background, border or padding) stop applying; style the heading and the rail through `--pie-section-player-card-header-background` instead.
- fcefc87: Item and passage content wider than its column now scrolls sideways inside the player instead of being cut off by the section player's panes or spilling out of the item player (WCAG 1.4.10 Reflow at 400% zoom). The item player makes its item and passage containers a focusable group named "Scrollable content" (new interface-locale key `player.scrollableContentA11y`, translated in every generated catalog) only while in-flow content or text overflows them: an authored `min-width`, preformatted text, a long URL, a fixed-width element layout. Tables and images keep their own scroll wrappers, and a container that fits stays a plain block. While a container scrolls, it reserves room below its content for a popup an element opens inside the item, such as a math keypad, so the popup shows whole and scrolls sideways with the content.
- 43397dd: Surfaces that mean "page" read `--pie-background` in place of `--pie-white`: the section split-divider grip, the spinner and content loading scrims, the legacy table cell borders and the calculator backing, so a host that sets only `--pie-background` gets its page colour on them. The section scroll-hint fade ends in `--pie-background-dark`, the pane it sits over, and its fallback button takes the `--pie-button-*` pair. The graph tool's toolbar sits on `--pie-surface` with its labels in `--pie-text`, and the pressed tool is `--pie-background` on `--pie-text`, which holds 4.5:1 in every theme. The DaisyUI mapping takes `--pie-black` from `base-content`, so shadows mixed from it darken on a light DaisyUI page (PIE-1570).
- 1b772be: Two section players on one page no longer share element ids. A card's heading and its lead and docked-media regions, and the splitpane and tabbed layouts' panes, tabs and tab panels, now take ids that are unique on the page, where they were built from the item, passage or section id. A second player showing the same item or section repeated the first player's ids, so its media resize handle, passages divider and tabs named the first player's regions to assistive technology. The ids keep their prefixes and endings; classes and attributes are unchanged.
- 43c71db: In Chromium-based browsers, Tab again reaches each item's toolbar and the item's own controls, such as multiple-choice answers. Since 1.0.0-beta.13 the only stops inside the section player were the section toolbar's, so keyboard-only users could neither answer nor open an item tool. Keyboard order follows the section toolbar's configured side, as it does in other browsers, including where the narrow layout shows a `right` toolbar at the top.
- 4b4386d: The section player's passages and items divider now follows a pen or touch drag, where it answered only a mouse, and stays under the pointer at any width, where it moved 0.1% of the split per pixel. Under a right-to-left locale, where the passages pane sits on the right, its arrow keys and drag move it the way they point; the section card's media divider now does the same, as the item player's passage divider already did. All three dividers now share this behaviour: Escape during a drag puts the divider back wherever focus is, where it worked only on a focused divider and not at all on the passages divider, and Escape with no drag in progress is left alone. Their classes, attributes and keyboard bounds are unchanged.
- 3081d90: `--pie-tool-trigger-background` sets the resting fill of every tool button: the section, passage and item toolbars, the inline read-aloud, calculator and answer-eliminator triggers, and the NDS icon buttons the players render under `nds-icons`. It inherits, so one declaration on the player element reaches the section toolbar, which the player renders inside its own shadow root where no host selector reaches. Until now an NDS button's fill followed only `--pie-background-dark`, the token the section player also paints its backdrop from, so a host clearing that backdrop cleared the section toolbar's button fills with it. Unset, every button keeps the fill it has today.
- Updated dependencies [268468c]
- Updated dependencies [1cc2fb1]
- Updated dependencies [44b7249]
- Updated dependencies [fcefc87]
- Updated dependencies [3e13cfc]
- Updated dependencies [43397dd]
- Updated dependencies [801fb61]
- Updated dependencies [2700860]
- Updated dependencies [2f88a73]
- Updated dependencies [8f89743]
- Updated dependencies [2c47ede]
- Updated dependencies [4b4386d]
- Updated dependencies [3081d90]
- Updated dependencies [ced9cff]
- Updated dependencies [4af3527]
- Updated dependencies [8d28c4a]
- Updated dependencies [0b452c8]
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.14
  - @pie-players/pie-players-shared@1.0.0-beta.14
  - @pie-players/pie-item-player@1.0.0-beta.14
  - @pie-players/pie-default-tool-loaders@1.0.0-beta.14
  - @pie-players/pie-context@1.0.0-beta.14

## 1.0.0-beta.13

### Patch Changes

- d396c35: `<pie-section-player-splitpane>` keeps its items mounted when it crosses its narrow breakpoint, so item audio no longer restarts or stops when a learner zooms past it (175% on a 1920px screen at the default 1100px) (PIE-1693). The split, tabbed and vertical modes now render the same pane nodes and switch classes and roles; entering the tabbed mode opens the tab that holds focus, and the items pane's scroll hint follows the scroller when the vertical mode moves it to the column. The pane wrappers are `<div>`s carrying the `main`, `complementary`, `tabpanel` or `region` role instead of `<main>`, `<aside>` and `<section>`; the pane classes are unchanged. `<pie-section-player-tabbed>` and `<pie-section-player-vertical>` share that component, so their manifests also list the other modes' classes, and the vertical one the tab tokens, which they do not render or paint. The section toolbar keeps its node at the same crossing too, so a section tool left open, and the focus inside the toolbar, survive the move from the side to the top; its keyboard order follows the configured `toolbar-position`, and follows the shown side where the browser supports `reading-flow`.
- 54059e5: A failed IIFE element bundle now reports why. When the bundle `<script>` fails, the loader requests the URL again to read the bundle host's answer: a client error or a failed compile ends the retries at once with the host's message, and other server errors are retried as before under that message. A 401 or 403 is retried too, since that request cannot carry the cookies a `<script>` sends to another origin. `bundle-retry-status` gains a `failed` state for the early end. The section player's passages pane shows the load error where it stayed on "Loading passage content…".

  The loader's outer deadline now defaults to the IIFE retry window plus one attempt, so a bundle that never builds fails with the host's last answer instead of a generic "not defined within 120000 ms", and an `iifeBundleRetry.timeoutMs` above two minutes is honoured. Retry delays spread over ±20%, the request for the host's answer gives up after 10 seconds, and with an integrity hash it is the same request that checks the bytes.

  Host A, which exits the session on `section-error`, now gets it within one attempt on such a failure instead of after the two-minute retry window.
- Updated dependencies [effc992]
- Updated dependencies [2f7b7d2]
- Updated dependencies [c926cc3]
- Updated dependencies [7a1a629]
- Updated dependencies [54059e5]
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.13
  - @pie-players/pie-players-shared@1.0.0-beta.13
  - @pie-players/pie-item-player@1.0.0-beta.13
  - @pie-players/pie-default-tool-loaders@1.0.0-beta.13
  - @pie-players/pie-context@1.0.0-beta.13

## 1.0.0-beta.12

### Patch Changes

- dd7683c: The focus rings of the split dividers, the passage and media-gated item cards, the section tabs, the assessment Back and Next buttons and the floating tool window's header and buttons now take each color scheme's `--pie-focus-keyboard-outline`, the ring item content draws, where most kept a fixed blue that fell below 3:1 against the page under three schemes each, yellow-on-navy at 1.5:1 (PIE-1561); under the default theme they resolve to that token's `#0952c8`, where they drew `#146eb3`, `#1d4ed8` or `#3b82f6`. The tool window's buttons no longer draw a ring when clicked.
- 6979be4: Switching `section` on a mounted section player no longer leaves the new section's stage chain unfinished on Svelte 5.58.1 and later. The effect that installs the section controller factory wrote the previous factory back onto `<pie-assessment-toolkit>` from its teardown, and that property is a custom-element accessor that flushes synchronously, so the toolkit's pending section effect ran against the previous section's values. The effect now reads the section, attempt and coordinator untracked and its teardown only detaches the `toolkit-ready` listener.
- e538ab6: A `.pie-table-scroll` wrapper with nothing to scroll no longer clips what a PIE element opens inside the table. Previously the keypad of a math-inline or math-templated answer field in a table was cut off at the table's bottom edge; in a table that fits its column it now opens in full. The theme makes the wrapper a scroll container only while it is a region. The live item player keeps it a region only while the table is wider than its column. Markup sanitized outside the player keeps the region, and the scroll, on every wrapper. The wrapper is `display: flow-root` instead of `block`, so the table lays out the same either way.

  To decide whether a wrapper scrolls, the player now measures the wrapped table or image by its own width and inline-start margin, not by the wrapper's scroll width. An open keypad that reaches past the column therefore no longer reads as overflow and turns the wrapper back into a scroll container. Transformed content is still measured by the scroll width, which counts the transform. An image wrapper still scrolls as before. It no longer becomes a tab stop when the only thing past the edge is the image's empty end margin, or an overflow of 1px. A keypad in a table that does scroll is still clipped by it: escaping a scroll container is the element's to do, by positioning its popup `fixed`.
- Updated dependencies [52dcb0a]
- Updated dependencies [e74a2de]
- Updated dependencies [0363533]
- Updated dependencies [e653c33]
- Updated dependencies [dd7683c]
- Updated dependencies [e538ab6]
- Updated dependencies [6551002]
- Updated dependencies [f07994a]
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.12
  - @pie-players/pie-players-shared@1.0.0-beta.12
  - @pie-players/pie-item-player@1.0.0-beta.12
  - @pie-players/pie-default-tool-loaders@1.0.0-beta.12
  - @pie-players/pie-context@1.0.0-beta.12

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
- 46dd86e: The section player's `./browser` build exports `SECTION_PLAYER_PREFERRED_TOOL_PLACEMENT` and `createUniversalPersonalNeedsProfile`, so a page that loads the build reads the packaged placement and universal profile from the release it renders. `@pie-players/pie-theme` exports `PIE_THEME_CONTRAST_RELATIONSHIPS` and its `ThemeContrastRelationship` type, the pairs the theme's contrast diagnostics measure. Host R keeps local copies of all three and can adopt the exports.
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
  - @pie-players/pie-default-tool-loaders@1.0.0-beta.11
  - @pie-players/pie-players-shared@1.0.0-beta.11
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.11
  - @pie-players/pie-item-player@1.0.0-beta.11
  - @pie-players/pie-context@1.0.0-beta.11

## 1.0.0-beta.10

### Patch Changes

- 022bb44: Players answer `interfaceLocaleContext` with the locale the host asked for, from the moment it is set, and `<pie-item-list>` and `<pie-item-summary>` forward `locale` so an explicit `en-US` is answered there too; a row or player handed a provider its owner already asked for that locale leaves it alone, so a failed catalog loads and reports once. The toolkit and section shell stamp `lang` and `dir` only once a host chose a locale. In the i18n engine, `getLocale()` names the locale actually served, a host override for `es-MX` layers over a shipped `es` catalog, and a host override of one plural category keeps the catalog's other forms instead of throwing.
- b8ba5f4: The vendored NDS icon button now registers as `<pie-nds-icon-button>`. On a page that also loads NDS, the shared `nds-icon-button` name left whichever copy defined second skipped or throwing, so PIE's toolbar, read-aloud and scroll-hint buttons could render with the host's version. The `./nds-icon-button` export path, the `nds-icons` opt-in and the `nds-icon-button__*` BEM classes are unchanged; a host stylesheet that selects the old element name must select `pie-nds-icon-button`.
- 1bee4e8: Stop marking the section player's current item card `aria-current="true"` (PIE-1466). The attribute sat on a wrapper with no role around the whole item, so screen readers repeated it inside the card: JAWS said "current current" after every formula in a multiple-choice item's answer choices. The current item is still marked by the card host's reflected `is-current` attribute, and the navigation status region and the item headings still tell a screen-reader user where they are. A host that selected the current card through `[aria-current]` should select `pie-section-player-item-card[is-current]` instead; a host with its own question-number navigation or pager puts `aria-current="step"` on the control for the current item.
- 3b35730: Keep the section items pane's warmup-resolution `$effect` wiring-only: it reads the readiness and the renderables fingerprint tracked, and writes the remembered fingerprint inside `untrack`, per the subscription-safety rule the rest of the pane follows. No behavior change.
- 161b980: Build the packaged tool registry only when no `toolRegistry` is supplied. The base element and the layout kernel each built one unconditionally at init, so every layout built two and discarded one, and a host that supplied its own registry paid for both. The default stays synchronous and backed by `@pie-players/pie-default-tool-loaders`, which remains a dependency of the section player.
- cdedeb8: Every package now ships a `LICENSE` file, the published bundles keep the `@license` notices of the libraries they inline (DOMPurify, lit, MathJax, speech-rule-engine, MathLive, Compute Engine, JSXGraph), and every package that inlines third-party code ships a `THIRD-PARTY-LICENSES.txt` beside its bundles with each inlined package's version and full licence text; builds used to strip the notices. `@pie-players/pie-calculator-cortex`'s licence file is now the MIT text plus the third-party notices.
- 80f5264: The section player's and item list's npm builds no longer inline `@pie-players/pie-assessment-toolkit`, `@pie-players/pie-players-shared` or `@pie-players/pie-context`. They import them from the host's `node_modules`, as every tool already does, so they share one copy of each with the toolkit and the tools. The item player still inlines its own players-shared and pie-context, since its one `dist` is also its CDN file. The section player's npm entry drops from about 1.1 MB to 330 KB and the item list's from 720 KB to 580 KB. `@pie-players/pie-context` moves to the section player's `dependencies`, and `speech-rule-engine` leaves them, since the toolkit owns that import. The `./browser` builds stay self-contained.
- cdedeb8: Every `exports` entry of every published package now lists a `default` condition straight after `import`, with the same target. `require.resolve` and any resolver that matches neither `import` nor `types` used to fail with `ERR_PACKAGE_PATH_NOT_EXPORTED` and now land on the ESM file. The packages stay ESM-only; none ships CommonJS, and `docs/install/packages.md` says so.
- af92439: Every custom element these packages register now has a typed interface and an `HTMLElementTagNameMap` entry, so `document.querySelector("pie-item-scope")` and the like return the element's properties and methods instead of `HTMLElement`. The section player's kernel host, base, shell, passage shell, item and passage cards and the two panes, the toolkit's four elements, the four tools and the assessment player's shell are covered. `check:custom-elements:dist` now fails when a registered tag has no map entry reachable from a package's type entries.
- da266bd: The content stylesheet no longer restyles a host page's own elements: the legacy content classes that are common words (`.abs`, `.variable`, `.whole`, `.noprint`, `.passage-title` and the rest) now match only inside `[data-pie-content]`, and only `kds-*`, `mjx-*`, `TEX-*` and `.frac` stay page-wide. Authored markup a host portals outside a `[data-pie-content]` subtree loses the confined rules.

  The item player and the print player adopt the content stylesheet into the ShadowRoot they sit in, through the new `adoptContentStylesInto` in `@pie-players/pie-players-shared/ui/content-styles`, so content mounted in a host's shadow tree is styled. The NDS icon button loads when `ndsIcons` is on instead of at import. The toolkit's CSS highlight names are now `pie-tts-word`, `pie-tts-sentence` and `pie-annotation-<colour>`, and the colour-scheme registry is shared across module copies on a page like the provider registry. `check:event-names` fails on a new event outside the `pie-` namespace.
- ed88428: Published bundles are fully minified, whitespace included, about a fifth smaller across the suite; licence and `/*!` comments stay, and `/* @__PURE__ */` annotations go. The Cortex calculator ships one copy of Compute Engine, shared by the main bundle and its evaluation worker, which cuts the package from about 14 MB to 8.4 MB, and the worker keeps its blob wrapper for cross-origin pages. Packages publish only the declaration files a type entry reaches. `check:bundle-safety` fails any Vite bundle that is not minified, and `check:declaration-reachability` fails a package that ships an unreachable declaration.
- c100692: The `@pie-players/pie-players-shared` root now lists its exports by name. The object helpers, attribute coercion and content styles are exported only from their subpaths (`/object`, `/ui/attribute-coercion`, `/ui/content-styles`), and the root no longer carries internal UI helpers that no published package or host imports from it: `createPointerRotateController`, `normalizeDegrees`, the safe-storage helpers, `isTabbable`, `scopeSelector`, the overlay geometry functions and placement step constants, and the pointer and overlay helper types. The test-only `resetContentStylesWarningForTesting` is gone from every entry.

  Every package exports `./package.json`, so a tool can read the installed version through the `exports` map.

  Only the four CDN entry points keep `unpkg` and `jsdelivr`. The section player's and the item list's now name their `dist/browser/` build, which is the file a CDN page loads; every other package drops both fields.
- Updated dependencies [e566569]
- Updated dependencies [022bb44]
- Updated dependencies [e38d28c]
- Updated dependencies [6ab52cc]
- Updated dependencies [3c450db]
- Updated dependencies [e3e6da5]
- Updated dependencies [6d4cba0]
- Updated dependencies [b8ba5f4]
- Updated dependencies [388d44c]
- Updated dependencies [cdedeb8]
- Updated dependencies [cdedeb8]
- Updated dependencies [af92439]
- Updated dependencies [da266bd]
- Updated dependencies [ed88428]
- Updated dependencies [c100692]
  - @pie-players/pie-item-player@1.0.0-beta.10
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.10
  - @pie-players/pie-players-shared@1.0.0-beta.10
  - @pie-players/pie-context@1.0.0-beta.10
  - @pie-players/pie-default-tool-loaders@1.0.0-beta.10

## 1.0.0-beta.9

### Patch Changes

- 5eb7c60: `policies.checkControl.enabled: false` removes the Check answer / Try again button from section player item cards and keeps the status line. The section controller gains `checkItem({ itemId })`, which scores a rendered item and records the Try as the button does.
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
- Updated dependencies [5eb7c60]
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.9
  - @pie-players/pie-players-shared@1.0.0-beta.9
  - @pie-players/pie-default-tool-loaders@1.0.0-beta.9
  - @pie-players/pie-item-player@1.0.0-beta.9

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
- a9695b7: Toolbar glyphs no longer render blank (R-03, R-13, R-14, R-24). The FontAwesome that `<nds-icon-button>` needs comes from one place, `@pie-players/pie-players-shared/ui/fontawesome`, now used by the item toolbar, the inline TTS control and the section player's scroll hint, which under `ndsIcons` previously had no FontAwesome in its shadow root. The highlighter and strikethrough icon names gain built-in glyphs, and the answer eliminator's button draws its registration's icon. The annotation toolbar's screen-reader announcements follow the interface locale.
- ebd3a05: The RTL layout audit that gated the Arabic locale's review has landed, and `ar` is promoted to `reviewed` on its agent string pass (the audit was the gate). The section player's rtl-layout spec grows from two cases to seven rendered ones against the `ar` demo — formative footer mirror, split-pane order flip, toolbar-pane flip, tool-window contents mirroring with screen-position stability, and a chrome-only clipping/overflow sweep collected through the custom elements' open shadow roots — plus a recorded screenshot inspection of the bidi-sensitive text. The audit found and repairs one defect: the toolbar pane's divider was a physical `border-left`/`border-right`, which under RTL rendered on the pane's outer screen edge instead of the content side; it now uses `border-inline-start`/`border-inline-end`, and the pane-flip assertion pins the geometry. Recorded without assertions: the toolbar scrolls (no overflow menu) and its tooltips are browser `title` rendering; Back/Next chrome belongs to the assessment player; the standalone item player has no locale-driven demo route (a follow-up would close that). With no native readers available, `reviewedBy` in the manifest records the agent provenance; the native pass remains open work.
- dfa89e1: The section controller scores the section in the browser with `score()`, which resolves `{ items }` with each item's `provideScore()` outcomes in section order, and `commitPendingSessions()` commits pending element responses before a host reads or submits the session. The layout elements no longer have `provideScore()`; hosts call `getSectionController()?.score()` instead. An item player's load, error, backend and snapshot events reach the host as `item-player-event`, carrying the item's identity. `runtime.player.resolveItemProps(context)` sets player properties per item, and `runtime.player` is typed with the item player properties it forwards. Correct responses that `addCorrectResponse` fills render in a section's item players without entering the section session; the item player marks every `session-changed` it sends while they fill its session with `sessionSource: "correct-response"`, and neither saves nor snapshots that session: autosaves are skipped, and `saveSession()` and `score()` reject.
- f486194: The section player records the identity a backend reports in an item's delivery `backend-load-complete`, including `family` and `substitution`, as that item session's `content`. Items loaded without one keep the identity they declare.
- Updated dependencies [bfd0d5f]
- Updated dependencies [551ffeb]
- Updated dependencies [ff8ab38]
- Updated dependencies [525c81c]
- Updated dependencies [da39465]
- Updated dependencies [08d1f9a]
- Updated dependencies [e79c775]
- Updated dependencies [ca970e3]
- Updated dependencies [d29b05c]
- Updated dependencies [4c6773a]
- Updated dependencies [a9695b7]
- Updated dependencies [18ef9e6]
- Updated dependencies [dfa89e1]
- Updated dependencies [f486194]
- Updated dependencies [0e6352f]
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.8
  - @pie-players/pie-default-tool-loaders@1.0.0-beta.8
  - @pie-players/pie-players-shared@1.0.0-beta.8
  - @pie-players/pie-item-player@1.0.0-beta.8

## 1.0.0-beta.7

### Patch Changes

- fedd6a0: Content that declares no language no longer takes the interface locale's `lang` and `dir` once a host sets `locale`: the item player stamps it `lang=""` with `dir="auto"`, so Arabic chrome over English content lays the content out left to right. A new `content-language` attribute on `pie-item-player` names the language instead, and a section passes `runtime.contentLanguage` to its item and passage players the same way. A host that sets neither `locale` nor a content language renders as before. The item player logs one warning when undeclared content's script contradicts a named default's direction, and read-aloud's `lang` lookup stops at an empty `lang`.
- 584a754: Items and passages can be language variants. `ItemEntity` and `PassageEntity` add `language` (BCP 47) and `isAdaptationOf`, `AssessmentEntity` adds `languagePolicy`, and `./types` exports `AdaptationLink`, `LanguagePolicy`, `ContentSubstitution` and `ServedContentIdentity`. The section player sets `env.locale` to an item's or passage's `language` for that content alone and records it as the item session's `content`, which `TestAttemptItemSession` keeps. Item player delivery sends `backend.delivery.requestedLanguages` and, when a load response names the served version as `identity`, renders and scores under its `servedLanguage` and adds `identity` to `backend-load-complete`. `./i18n/language-tags` adds `negotiateContentLanguage`, `findClosestLanguageMatch` and `languageTagScriptLookupSequence`. Content and delivery configs without these fields behave as before.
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
- Updated dependencies [b607537]
- Updated dependencies [cb55fee]
- Updated dependencies [584a754]
  - @pie-players/pie-players-shared@1.0.0-beta.7
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.7
  - @pie-players/pie-item-player@1.0.0-beta.7
  - @pie-players/pie-default-tool-loaders@1.0.0-beta.7

## 1.0.0-beta.6

### Patch Changes

- Updated dependencies [782d395]
  - @pie-players/pie-item-player@1.0.0-beta.6
  - @pie-players/pie-default-tool-loaders@1.0.0-beta.6
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.6
  - @pie-players/pie-players-shared@1.0.0-beta.6

## 1.0.0-beta.5

### Patch Changes

- 5a33154: The section player's element pre-warm now loads through the item player's backend and tags, so in author mode or under a named ESM view it registers the editor and view tags its item players expect, and an author `env.mode` no longer switches it to the editor bundle while the players load delivery. `pie-item-player` exports `itemPlayerBackend` and `itemPlayerElementTags`, and `preloadItemElements` takes an `instrumentationProvider` and an `onBundleRetryStatus` option.
- Updated dependencies [e0797ec]
- Updated dependencies [db7d543]
- Updated dependencies [2dee856]
- Updated dependencies [f5e11b1]
- Updated dependencies [f02f97f]
- Updated dependencies [5a33154]
  - @pie-players/pie-players-shared@1.0.0-beta.5
  - @pie-players/pie-item-player@1.0.0-beta.5
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.5
  - @pie-players/pie-default-tool-loaders@1.0.0-beta.5

## 1.0.0-beta.4

### Patch Changes

- 269099c: Take the Cortex calculator out of the packaged tool loaders, so a host bundle no longer carries its engine. The packaged registration offers `calculator-desmos` and `calculator-geogebra`; a host that selects `calculator-cortex` composes it in with `createCalculatorToolRegistration`, which the section player's `./browser` build also exports, and gets an unsupported-provider error until it does.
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
- f995687: The passage and item cards push end-of-row controls (the item toolbar, the
  formative button) to the card header's trailing edge with
  `margin-inline-start: auto` instead of `margin-left: auto`, so the control
  follows the writing direction instead of sticking to the physical left. Under
  `dir="rtl"` the toolbar previously sat against the card title at the start
  side; it now sits at the inline end, mirroring the left-to-right layout. A new
  `section-player-rtl-layout` spec holds the flip to geometry, which an
  attribute assertion cannot see.
- 32eab13: The `iife-bundle-host` attribute takes effect: it sets `loaderOptions.bundleHost` for the pre-warm and the rendered item players when `runtime.player.loaderOptions.bundleHost` is unset, where the default bundle host used to win. Host R's playground passes it, so its IIFE previews now load bundles from the host it names.
- 6175413: The section player refuses an item or passage id that is neither a string nor a number with a `TypeError` naming its path in the section. Such an id used to crash with an opaque `trim` error, or stringify to `[object Object]` for an item. A numeric passage id now reads as its decimal string, as item ids already did.
- b35df65: The section layouts and the kernel host gain `provideScore()`, which resolves each item's `<pie-item-player>` `provideScore()` result in section order as `SectionItemScore` (`{ canonicalItemId, outcomes }`). `runtime.player.addCorrectResponse` is typed and documented; it reaches every embedded item player.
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
- Updated dependencies [a3432aa]
- Updated dependencies [129a41f]
- Updated dependencies [b6887bb]
- Updated dependencies [55033fa]
- Updated dependencies [765ddbf]
- Updated dependencies [67112f8]
- Updated dependencies [b1f5a06]
- Updated dependencies [9d1bab9]
  - @pie-players/pie-players-shared@1.0.0-beta.4
  - @pie-players/pie-item-player@1.0.0-beta.4
  - @pie-players/pie-default-tool-loaders@1.0.0-beta.4
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.4

## 1.0.0-beta.3

### Patch Changes

- 95de24f: Add `sessionCommitContext` and the item player's `idleSaveDelayMs` (`idle-save-delay-ms`), which sets how long a response editor waits for the learner to pause before committing; `0` commits on blur only. The section player takes it as `runtime.player.idleSaveDelayMs`.
- 36a21f8: Item and passage cards collapse their header, divider included, while `hooks.cardTitleFormatter` hides the title and the card's toolbar has no tool or host button to show; the heading stays in the document as the card's accessible name. `<pie-item-toolbar>` reflects that state as `data-pie-toolbar-empty`. The card frame's border color reads the new `--pie-section-player-card-border`, falling back to `--pie-border-light`, so `transparent` removes the frame without restyling borders inside item content.
- Updated dependencies [95de24f]
- Updated dependencies [a9fb597]
- Updated dependencies [66cb4d4]
- Updated dependencies [36a21f8]
- Updated dependencies [ec6fd81]
  - @pie-players/pie-item-player@1.0.0-beta.3
  - @pie-players/pie-players-shared@1.0.0-beta.3
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.3
  - @pie-players/pie-default-tool-loaders@1.0.0-beta.3

## 1.0.0-beta.2

### Patch Changes

- f873088: `hooks.cardTitleFormatter` can return `{ visible: false }` to hide an item or passage card title. The header and its toolbar stay, and the heading stays in the document, visually hidden and carrying the default title as the card's accessible name. Every other return keeps its current meaning: an empty, non-string or throwing return still shows the default title. Host C blanks item titles with a zero-width space, which keeps working until it switches to `{ visible: false }`.
- Updated dependencies [8ca86da]
- Updated dependencies [660d0e6]
  - @pie-players/pie-players-shared@1.0.0-beta.2
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.2
  - @pie-players/pie-default-tool-loaders@1.0.0-beta.2
  - @pie-players/pie-item-player@1.0.0-beta.2

## 1.0.0-beta.1

### Patch Changes

- Updated dependencies [4825d4b]
- Updated dependencies [21563ca]
- Updated dependencies [7a85780]
- Updated dependencies [19f6a7c]
  - @pie-players/pie-players-shared@1.0.0-beta.1
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.1
  - @pie-players/pie-default-tool-loaders@1.0.0-beta.1
  - @pie-players/pie-item-player@1.0.0-beta.1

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
- 7a27a68: Internal readability pass: comments describe the current behavior, magic
  numbers are named constants, and repeated logic is folded into local helpers.
- c15eb92: The layouts' `element-preload-retry` and `element-preload-error` events bubble and are composed, and a section readies only on a `section-ready` for its own section that carries a controller. A failure from a toolkit nested in the section no longer fails its stage chain. The toolkit keys a section with no `section-id` or identifier by its `assessment-id` alone, as the layout does, where a toolkit without one keyed it by a generated id and the section never reached `engine-ready`. A toolkit's unmount disposes the controller of every section it bound on a coordinator the host passes or an outer toolkit lends, where it disposed only the current section's, and a shell holds its events while its toolkit is replaced, delivering them to the next one.
- 1549c19: A section that fails to start after the learner has moved on no longer fails the section they moved to. A `cohort`-scoped `FrameworkErrorModel` now carries the section it was reported for in `cohort` (`FrameworkErrorCohort`), and the section player latches it only while that section is current.
- 3636ed7: The section controller runs `persist()` saves one at a time in call order, each with the session copied at the call, so a slow older save can no longer land after a newer one; a failed save rejects only its own caller. The item player resends a failed autosave once at the next flush (a `backend.delivery` repoint, the page going hidden, or teardown) when no later save for the same session replaced it.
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
- Updated dependencies [1ca251a]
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
- Updated dependencies [fe2ec1a]
- Updated dependencies [d83c044]
- Updated dependencies [8235283]
- Updated dependencies [1b0c09d]
- Updated dependencies [743b8e4]
- Updated dependencies [97a00b8]
- Updated dependencies [e31114a]
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.0
  - @pie-players/pie-players-shared@1.0.0-beta.0
  - @pie-players/pie-item-player@1.0.0-beta.0
  - @pie-players/pie-default-tool-loaders@1.0.0-beta.0

## 0.3.75

### Patch Changes

- faf16b9: `components.css` no longer styles layout tables: a `.table` marked `.table-no-border` or `role="presentation"` gets no grid, full width or cell padding, so migrated items Host P renders lay out as they did under the legacy player, without a rule above the first row or tiles pushed apart. Bordered data tables keep the grid.
- aa9e608: A `.table.lrn_width_auto` in `components.css` sizes to its content again (PD-194). Migrated content Host P renders carries the class.
- 3f3eb08: The toolkit and TTS client READMEs name AfA PNP 3.0 as the profile baseline and call `speak` with an element, and the section runtime engine's comments say the kernel learns of the controller from `section-ready`.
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
- c6b509c: Each section-player input has one tier: `nds-icons`, `locale` and `tool-config-strictness` are layout attributes only, and `assessmentId`, `onFrameworkError`, `onStageChange`, `onLoadingComplete` and tool config are `runtime` keys only, so a host that sets `assessment-id` or a callback property on a layout element moves it into `runtime`. The toolkit's `pnp-enforcement` attribute is gone; set `tools.pnpEnforcement`. Layout elements drop `selectComposition`, `selectNavigation`, `selectReadiness` and the readiness-phase types; read `getSnapshot()` and listen for `pie-stage-change`. The section player's entries are the root, `./browser`, the splitpane component subpath, `./contracts/runtime-host-contract`, `./contracts/host-hooks`, `./policies` and `./item-section`; a host importing another component subpath imports the root. The layout-contract constants, `SECTION_PLAYER_PUBLIC_EVENTS`, `isPreloadEnabled` and `isTelemetryEnabled` are removed; read `resolveSectionPlayerPolicies(policies)`. The toolkit's `./runtime/engine` no longer exports `createReadinessDetail`, `resolveOnFrameworkError`, `DEFAULT_ASSESSMENT_ID` or `EffectiveRuntime`.

  `ToolkitCoordinatorApi` drops `getServiceBundle`, `getInitStatus`, `isToolEnabled`, `registerToolContextResolver` and `setToolContextResolvers`, and the toolkit element drops `getServiceBundle()`; read the coordinator's service properties, `isReady()` and `getToolConfig()`, and pass resolvers as `runtime.toolContextResolvers`. A host-supplied coordinator must implement `onReadyChange`. `ToolkitInitStatus` and `ToolkitServiceBundle` are removed. `createEmptyPersonalNeedsProfile` moves to `@pie-players/pie-default-tool-loaders`, which drops `registerPackagedTools`, `registerDefaultToolModuleLoaders`, `PACKAGED_TOOL_ORDER`, `PACKAGED_TOOL_PLACEMENT`, `UNIVERSAL_SUPPORTS_PRESET` and the re-exported `ToolModuleLoader`. The policy source-tag types, `ToolPolicyEntry.sources` and `ToolPolicyDiagnostic.source` are removed; a decision's `rule` and a diagnostic's `details` carry attribution, and `"tts"` is no longer special-cased as a tool id. A profile's `prohibitedSupports` now outranks item and district requirements, so PNP precedence is one order: district block, `false` override, item restriction, prohibition, `true` override, item requirement, district requirement, profile support. `stimulusRefs` is removed from the shared types, and `toolConfigs` and `toolParameters` are object-valued records. `@pie-players/pie-tool-calculator-shared` drops its root entry; import `/calculator-element`. The PNP debugger and TTS settings panels dispatch `close` from the host element, without bubbling.

  Text-to-speech names a server provider one way: `backend: "server"` with `serverProvider: "polly" | "google" | "custom"`, so a host setting `backend: "polly"` or `"google"` moves the name to `serverProvider`, and a string `provider` is rejected. Keys nested under `settings` are no longer read; move them, `mathSpeech` included, to the top level. `TextToSpeechToolProviderConfig` is closed and exported in place of `ToolConfig` and `TTSToolConfig`. `TTSFeature` and `ITTSProvider.supportsFeature` are removed; a custom provider deletes the method. `DEFAULT_TTS_SPEED_OPTIONS`, `normalizeTTSSpeedOptions`, `resolveRuntimeProvider`, `resolveTTSBackend`, `resolveTransportMode` and `BrowserVoiceTraits` leave `./tools/registration`. `TtsServiceApi.onStateChange(callback)` returns its unsubscribe function and `offStateChange` is removed, and `bindTtsAudioHandoff` drops `listenerId`. A custom highlight coordinator implements `highlightTTSWordElement` and `highlightTTSSentenceElements`; `clearAll` leaves the interface. `TTSService.initialize` rejects when its provider fails to start, and the coordinator owns the browser fallback, reported as `pie-tool-init-fallback`. `<pie-tool-tts-inline>` defaults `layoutMode` to `left-aligned`, and reads `--pie-button-border` and `--pie-button-hover-bg` in place of `--pie-button-border-color` and `--pie-button-hover-background-color`. The annotation toolbar offers read-aloud only when a toolbar hosts `textToSpeech`. `--pie-background-light` leaves the theme token registry, the assessment player's navigation reads `--pie-background` in its place, and the dictionary and picture-dictionary panels read `--pie-secondary-background`. `PieThemeTokenScope` drops `"unsupported"` and `PieThemeTokenStatus` drops `"intentional-gap"`, which no entry uses.
- 6ee4cb8: Remove surfaces nothing reads. `ReadinessPolicyAdapter` is no longer exported from `@pie-players/pie-section-player`; a host that imported the type gets a compile error. `TTSConfigExtensions.organizationId` and `region` are gone from `@pie-players/pie-tts`; a config literal that sets them no longer type-checks. The TTS inline control no longer receives a `tool-id` attribute, which it never read. `@pie-players/pie-assessment-toolkit/tools/registration` exports `waitForBrowserVoices`, and with a configured voice, the browser TTS provider now waits for the voice inventory once, during initialization, up to two seconds.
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
- 6f57b31: The section-player layout elements take an `assessment` property, forwarded to the coordinator their toolkit builds; a section carrying `personalNeedsProfile` logs a warning, since policy reads the profile from the assessment. The toolkit coordinator logs `tool-policy.unknownSupportId` and `tool-policy.requiredToolBlocked` once per code and tool. `unknownSupportId` covers every policy list and names the fields that list the id, and `FeaturePolicyDecision.diagnostics` carries it on feature decisions. Passage-level decisions skip item settings and raise `tool-policy.itemSettingNotApplied`, as section and assessment toolbars do. A `true` `toolOverrides` entry now ranks below an item's `restrictedTools` and the profile's `prohibitedSupports`, which withdraw the tool and raise `tool-policy.overrideBlocked`; a `false` entry keeps its rank. `ToolSurfaceRenderContext.granted` is `false` for a section-placed capability with no grant. `AssessmentSettings` and `ItemSettings` drop their `[key: string]: any` index signatures, and `toolConfigs.textToSpeech` its typed shape. The PNP debugger decides item and passage levels under the section's real ids, shows the decisions' diagnostics and the coordinator's enforcement override, and lists only the policy inputs present.
- 240f300: `<pie-item-shell>` is removed. Section-player item cards render `<pie-item-scope>`, the toolkit's item element, which now takes `region-policy`; `data-pie-shell-root="item"` and the card's classes are unchanged, so a host selecting the tag selects `pie-item-scope` instead. The theme's font-size rules scale `pie-item-scope`, around a host's own item player too.
- 880bb53: Under a color scheme, `components.css` overrides the colours authored into
  content that PIE elements mark (PIE-1119): ink and borders take the scheme's
  text and border colours, a near-white fill turns transparent, and any other fill
  inverts to the scheme's ink with its content in the scheme's page colour. The
  default theme keeps authored colours. Host R, the one host that sets a scheme,
  sees authored colours follow it; a host whose own scoped copy sits inside the
  scheme root gets the same, one whose scheme root is outside its scope does not.
- cdc3dd7: The section player layouts and `pie-assessment-player-default` take a `session` property. The section controller applies it in place of hydrating from the persistence strategy, before it is published, and a later assignment follows `pie-item-player`'s rules: an equal value is a no-op and a response-free item session keeps recorded responses. `sectionFromItem`, from the new `@pie-players/pie-section-player/item-section` subpath, turns one item config and its session into the `section` and `session` a layout takes; a referenced item and its passage may now omit `baseId` and `version`.
- dcc7375: Returning to a section fires `pie-loading-complete` once its newly mounted items load; it used to fire at once from the earlier visit's state. A shell's events after its section is left reach that section's controller: its unregister, its pending response and its errors, which were lost or reached the next section. A `session` set for a section that has not started yet no longer reaches the next section. `FrameworkErrorModel` gains `scope` (`cohort` or `runtime`): a fatal `cohort` error fails only its section, a `runtime` one every later section. A failed tool-state load or save and a failed controller dispose are now recoverable, and a provider that fails to register follows the tool start-failure policy. `section-ready` carries the section's `controller` and `attemptId`, and advances that section's stage chain to `engine-ready` in place of a 2.5-second wait.
- b1a8561: `<pie-section-player-kernel-host>` takes a host-built layout: its element children are the layout, and `<pie-section-player-items-pane>` and `<pie-section-player-passages-pane>` placed among them render the section; with no element children it renders its stock body. The panes take no properties or attributes and fire no events of their own, so values set on a pane are ignored and a listener on a pane no longer hears `elements-loaded-change`, `element-preload-retry` or `element-preload-error`; the layout elements still fire the last two. A layout element inside another component's shadow root dispatches its events on itself instead of on that component, the kernel host's events carry `sourceCe: "pie-section-player-kernel-host"`, and split-pane's pre-warm reports name `pie-section-player-splitpane` in its narrow layout too.
- b2945cd: Readiness follows the cohort it was reported for. An element warmup failure from
  the previous section no longer fails the next one, a new attempt on a section
  whose elements failed to load now fails instead of never finishing its stage
  chain, and a toolkit bootstrap failure clears once the host's corrected runtime
  gives the toolkit a new coordinator. Warmup error reports and instrumentation
  carry the section id the section resolves to.

  Host A swaps sections in place on one player, so the first of these could fail a
  section that loaded correctly.
- 7c162ea: A section whose readiness is met before its controller resolves now reaches the `interactive` stage when the controller resolves. It stopped at `engine-ready`, since no later readiness change arrived to move it on. Preloaded elements make that order likely: their items load in the same flush as the section's composition.
- 78491f2: The section player's runtime engine is the only stage emitter: `<pie-assessment-toolkit>` emits no stages and drops `onStageChange`, a non-recoverable framework error before `interactive` ends the chain with the current stage `failed` and the rest `skipped`, and `pie-stage-change`, `pie-loading-complete` and `framework-error` bubble on to `document`, once each. The stage tracker leaves `@pie-players/pie-players-shared/pie`, and telemetry attributes keep an event's data and drop its live objects, such as the coordinator.

  A section switch commits the outgoing section's pending responses while the host's item subscriptions still receive them; a section that fails to start, or a revisited section that fails to update, delivers `section-error` to the host's section subscriptions and the next start clears its banner; a `subscribe*` call during a switch binds to the incoming section; `getSectionController()` and `waitForSectionController()` no longer advance the stage chain; the stage cohort and the controller share one section id; a shell moved to a nearer runtime re-announces its loaded content; and a failed `loadToolState` is reported once and leaves the coordinator ready.
- 0e00095: After a section switch, the new section's subscriptions receive `content-loaded` and `section-loading-complete` for its own renderables only, where the previous section's loads used to be replayed into it. The section player's `pie-loading-complete` fires when the new section's elements are ready rather than at the switch.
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
- d7c46ac: The toolkit drops surface that nothing constructs or calls: `ThemeProvider` with `ThemeConfig`, `FontSize` and `ThemeProviderApi`; `I18nService` and its `./services/I18nService` subpath; the Svelte context keys `TOOL_POLICY_ENGINE_KEY` and `SECTION_RUNTIME_ENGINE_KEY` with their context types; `normalizeToolAlias`; `ToolkitCoordinator.updateToolPlacement`; and the runtime context's `reportSessionChanged`. `AssessmentSettings.themeConfig` leaves the shared types. On the runtime engine, `SectionRuntimeEngine` loses `getEffectiveRuntime`, `setInstrumentationHook` and the `coordinator` and `instrumentationHook` attach options, and `runtime/internal` loses the coordinator and instrumentation bridges.

  In their place: `createPieI18n` from `@pie-players/pie-players-shared/i18n` for `I18nService`, `updateToolsPlacement({ [level]: ids })` for `updateToolPlacement`, and `engine.subscribe(...)` for an instrumentation hook. The i18n types stay exported from the toolkit root.
- bb9c165: A subscribing `ContextConsumer` installs one `ContextRoot` per document, on `documentElement` and shared by every copy of the package on the page, so a provider that connects late answers requests made before it. `ensureDocumentContextRoot` is exported. `connectContextWithRetry` relies on that replay and no longer polls. A provider answering a consumer again keeps its subscription, so updates keep reaching it after a re-request.

  The toolkit and the shells no longer attach context roots of their own. A shell's registration carries the `runtimeId` of the toolkit that answered it, a toolkit claims an event carrying a `runtimeId` only when the id is its own, and a shell that a nearer toolkit takes over moves its registration to it. `ShellScope.send` dispatches an event addressed the same way, holding up to 50 until a toolkit answers, and the shells and `<pie-item-scope>` send their internal events through it. A nested toolkit inherits an outer one that is already providing when it connects; one that finds none keeps the coordinator it builds.

  `waitForSectionController` resolves on `toolkit-ready` instead of polling, with the same timeout and result.
- 1ec8e34: `<pie-item-scope>`, from `@pie-players/pie-assessment-toolkit/components/item-scope-element`, holds a plain item player for the toolkit's tools: the toolbar inside it takes the item from it, read-aloud reads its content region, and the toolkit files the item's accessibility catalogs. It publishes through `createShellScope`, as `<pie-item-shell>` and `<pie-passage-shell>` now do, and registers once it finds its toolkit, so it may mount first. The shells now republish a changed scope to tools already subscribed, which kept the first value before.

  A tool whose provider fails to start now reports itself unavailable and leaves the section on screen, unless policy grants it as an accommodation; a server speech provider that browser speech replaces is never fatal. `lazyInit` is honoured: text-to-speech starts at the first speak, or at composition when policy grants it, and `<pie-assessment-toolkit>`'s `lazy-init` now defaults to `false`, which is when every host's speech already started. A speak before speech has started starts it, and the read-aloud tools show the interface catalog's message when it cannot. `<pie-assessment-toolkit>` emits `runtime-ready` once per coordinator, and without a section its stage chain ends at `engine-ready` and it no longer emits a null `composition-changed`. A section completes loading once every registered item has loaded, and holds a load that arrives before its registration. The section player's error state resets on a section or attempt change for section-scoped failures, and the missing-provider check follows coordinator readiness instead of polling. `<pie-item-toolbar>` takes its registry from its toolkit, and the toolkit warns once per page about an unclaimed registration, a toolbar whose registry is empty and a scope no toolkit answers.
- d89f462: An item's policy settings now arrive through its `<pie-item-scope>` `settings` property, which the section player fills from each item ref, and govern only that item's own toolbar and content features; a section- or assessment-level toolbar reports a tool an item restricts or requires with `tool-policy.itemSettingNotApplied`. The toolkit's `currentItemRef` property and `ToolkitCoordinator.updateCurrentItemRef` are removed: set `settings` on the item's scope, or call `registerItemSettings`, instead.
- cb93fdd: A nested toolkit that built its own coordinator reports, once, an outer toolkit's coordinator arriving later. The section player's layout keeps one card context provider for its lifetime.
- f80f159: Read-aloud, its highlighting and the annotation toolbar reach content rendered into open shadow roots, in rendering order, with highlight styles adopted into each shadow root and annotations that round-trip through them. Read-aloud reads a shell's `data-region="content"` region, and the annotation toolbar opens only for a selection inside one, so a card's header, lead surfaces and media no longer offer it. Content language is the nearest `lang` between the read content and its shell, else the new `content-language` attribute on `pie-assessment-toolkit` (`runtime.contentLanguage` on the section-player layouts), else `en-US`; it picks catalog cards, and the browser voice's language when markup or the host names it, the voice otherwise following the browser's language as before. `resolveContentRegion` is exported from `@pie-players/pie-assessment-toolkit/tools/registration`.
- 8d94ae3: The toolkit's `./runtime/internal` and `./policy/internal` entries are removed, and `./tools/internal` is renamed `./tools/registration`, a stable entry for writing and rendering a `ToolRegistration`; `./runtime/engine` now carries the engine's input vocabulary, and the root carries the shell event bridge. The provider registry's `ToolProviderConfig` is renamed `ToolProviderRegistration`.
- d9f56e8: The toolkit root exports 185 names instead of 326: the names only tool packages use moved to `./tools/registration`, and the names nothing imports are removed, among them the backend activity-session adapters, the item loader and the session-storage helpers. The TypeScript examples in the READMEs match the current API.
- 5b15d5c: Tool elements read the toolkit's services from the runtime context only, so the calculator, annotation toolbar, answer eliminator and sign-language elements drop their coordinator, service and `providerId` properties. Providers register under their tool's id (`calculator`, `textToSpeech`), and the toolkit reports a tool by that id as `toolId` only: lifecycle hooks pass it as their first argument, `ToolkitErrorContext.providerId` becomes `toolId`, and `ProviderLifecycleContext.providerId`, `ToolConfigDiagnostic.providerId` and the `providerId` telemetry repeated beside `toolId` are removed. `ToolProviderApi.providerId`, `getProviderId`, `resolveToolProviderId`, `ToolkitCoordinator.getToolProvider` and `AnswerEliminatorToolConfig` are removed, and `sanitizeConfig` / `validateConfig` move from the provider descriptor to `ToolRegistration`.
- 4e9f832: An open calculator remounts on a provider that a tool-config update replaces, answer eliminations are kept per element, toolbar-seeded tools release their coordinator entries, and one `<pie-tool-calculator>` element and one loader set serve every calculator provider and host shape. Removed: the toolkit's `./tools/client` subpath, `connectAssessmentToolkitRuntimeContext`, `connectAssessmentToolkitShellContext` and `connectAssessmentToolkitRegionScopeContext` (use the `connectTool…` functions), the singular `toolComponentFactory` override, `ToolCoordinator.resetZIndices`, the loader options `calculatorProviderConfig`, `createDefaultToolModuleLoaders`, `createSectionToolModuleLoaders`, `ITEM_TOOL_MODULE_LOADERS`, `SECTION_TOOL_MODULE_LOADERS` and `registerSectionToolModuleLoaders` (use `DEFAULT_TOOL_MODULE_LOADERS` and `tools.providers.calculator`), the `pie-tool-calculator-geogebra`, `-cortex`, `-inline-geogebra` and `-inline-cortex` packages (use `<pie-tool-calculator>` and `<pie-tool-calculator-inline>`), and the answer eliminator's `globalElementId` prop, replaced by `elementStateKeys`; `ToolbarContext.getGlobalElementId` now takes the element id.
- Updated dependencies [d58f703]
- Updated dependencies [363a8d9]
- Updated dependencies [faf16b9]
- Updated dependencies [aa9e608]
- Updated dependencies [7632e52]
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
  - @pie-players/pie-default-tool-loaders@0.3.75
  - @pie-players/pie-item-player@0.3.75
  - @pie-players/pie-players-shared@0.3.75

## 0.3.74

### Patch Changes

- 8b24361: Boolean attributes on the custom elements read `"false"`, `"0"`, `"off"` and
  `"no"` as false instead of treating any present value as true, so
  `trust-markup="false"` no longer skips sanitization.
- cbfd88f: Chunks built from other workspace packages are named the same whichever
  checkout builds them.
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
- 3e88cac: A `ToolkitCoordinator` constructed without `toolRegistry` adopts the registry of the toolkit it is bound to, such as the section player's, so its config is validated and its tool providers register: server text-to-speech and a placed calculator work without passing the registry to the coordinator. A registry passed at construction is never replaced, and the missing-registry warnings appear only once a coordinator is known to have none.
- 17afe85: A coordinator built without `toolRegistry` prints `tools.registryUnavailable`
  once, instead of again on every `updateToolConfig()` and
  `updateToolsPlacement()`. A provider descriptor that throws is reported as a
  `provider-register` framework error with a console warning, where it was an
  unhandled rejection. `updateToolConfig()` registers the provider a tool's new
  config names, and unregisters the previous one when the provider id changed, as
  a text-to-speech reconfigure does.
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
- 0d36cde: The item player's own MathJax takes the explorer highlight, the selection outline and the
  speech, braille, magnifier and tooltip regions from the `--pie-*` theme tokens, as the
  elements' copies of `@pie-element/shared-math-rendering-mathjax` 0.1.2 do.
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
- 435bb29: A coordinator built without `toolRegistry` registers no tool providers, and its
  console now says so. The registry-unavailable validation warning names that
  consequence; a text-to-speech config with a non-browser backend warns once
  when, with no `tts` provider registered, it falls back to browser speech; and
  the section player warns once per placed tool whose provider a host-supplied
  `runtime.coordinator` has not registered. Each warning names
  `createPackagedToolRegistry()` as the remedy. `./tools/internal` exports
  `resolveToolProviderId`.
- fa3ade0: The vendored module shim no longer breaks webpack builds that run source-map-loader over node_modules, such as Angular development builds.
- cadfcf9: With `strategy="preloaded"`, content can author a package under another base tag
  than the page registered it under, such as `multiple-choice` for a package
  registered as `pie-element-multiple-choice`. Before asserting, the item player
  and the section player's pre-warm define each such versioned tag from the
  registered element, with its controller and bundle type, through
  `defineAuthoredPreloadedTags` in `@pie-players/pie-players-shared/loaders`. A tag
  whose package the page did not register still fails `assertRegistered`.
- 0eb3943: The README's reason for installing every pie-elements-ng package from one
  release is now the MathJax the elements share on a page. The `npm ls` check it
  replaces inspected library copies the `./browser/*` builds never import.
- 5c5481e: The README's one-release rule now says only elements that typeset on
  `window.MathJax` share the page's MathJax; elements that bundle their own share
  none.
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
- e3e2a6a: `@pie-players/pie-section-player/browser` is a self-contained ES module build in
  `dist/browser/`. A page loads it by full file path from jsDelivr, with no import
  map and no bundler. It also exports `createPackagedToolRegistry` and
  `DEFAULT_TOOL_MODULE_LOADERS`, so a host that adds its own tool registration
  builds the packaged set from the same build.
- 7bc44f3: A listener on a section-player layout element now receives each toolkit event
  once: `session-changed`, `composition-changed`, `runtime-owned` and
  `runtime-inherited` used to arrive three times and `framework-error` twice.
  Errors reported by a coordinator passed as `runtime.coordinator` now also
  reach the layout's `framework-error` event and
  `onFrameworkError`, without the toolkit's initialization banner. The runtime's
  internal registration and session events stop at the toolkit, and an answer no
  longer re-registers every item shell. A second item shell's identical response
  is no longer dropped; apart from that response, `document` listeners receive
  what they did before.
- dae9198: The layout elements' host methods are defined as soon as the element is created,
  so a host can call them before it mounts: `waitForSectionController()` waits for
  the controller, and the other methods return what they return while the player
  loads.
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
- 3e88cac: The section player's element pre-warm passes the host's `loaderConfig` (`trackPageActions`, the instrumentation provider and IIFE bundle retry) to the loader, as the item players do.
- 7c4b13d: A section player given a new `section-id` and then a new `section` on the same
  element now renders the new section. Under the bundled Svelte 5.57.0 the player
  stopped updating after that sequence and kept showing the previous section's
  items, while `pie-stage-change` reported the new section as composed. The
  packages now bundle Svelte 5.57.1, which fixes it with
  https://github.com/sveltejs/svelte/pull/18508.
- 3ddbe89: A rejected element warmup, which leaves a section's items unmounted, is now also
  reported once as the section controller's `section-error`, with source
  `section-runtime`, next to the `element-preload` framework error.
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
- 0bd34af: The toolkit's math speech no longer fetches speech-rule-engine's locale tables
  from jsDelivr. In a browser the toolkit hands SRE a loader over the `base`, `en`
  and `es` tables from `speech-rule-engine/lib/mathmaps`, which the host's bundler
  emits as lazy chunks served from its own origin. Math in any other locale is
  spoken with English words, and SRE logs `Unable to load locale`, unless
  `mathSpeech.engineOptions.json` or `.custom` names a source for its table.
  Either option now also covers `base` and `en`, the two tables SRE loads at
  start-up, which had come from jsDelivr regardless. The MathJax 3 renderer that
  IIFE and preloaded elements use still loads the tables of its own SRE copy from
  jsDelivr.

  The toolkit and the section player import `speech-rule-engine` from the host's
  `node_modules` and share one copy. A build that inlines every dynamic import
  into one file gains the three tables, about 0.8 MB.
- 8e13d3d: Scoped CSS class names, and the identifiers the minifier derives alongside
  them, are the same whichever checkout builds the package.
- a0e15b9: The toolkit's custom elements, which the section player bundles, now ship
  production Svelte. Players no longer patch `Array.prototype` on the host page or
  run Svelte's dev-only checks.
- b2476be: These packages no longer declare dependencies that their builds inline or never
  import, so installing them installs fewer packages. A host that imports one of
  those packages itself, such as `@pie-players/pie-theme`'s stylesheets, declares
  it in its own `package.json`.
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
- Updated dependencies [6d49601]
- Updated dependencies [5fb7902]
- Updated dependencies [3cb91c5]
- Updated dependencies [549de08]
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
- Updated dependencies [937fd1c]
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
- Updated dependencies [3e88cac]
- Updated dependencies [63b75e6]
- Updated dependencies [549de08]
- Updated dependencies [d860667]
- Updated dependencies [3841938]
- Updated dependencies [9d51813]
- Updated dependencies [2bbda17]
- Updated dependencies [05b698f]
- Updated dependencies [cadfcf9]
- Updated dependencies [69f0b76]
- Updated dependencies [a2a97eb]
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
- Updated dependencies [7bc44f3]
- Updated dependencies [ec632eb]
- Updated dependencies [7c4b13d]
- Updated dependencies [3ddbe89]
- Updated dependencies [a8c0d7f]
- Updated dependencies [8f4b1da]
- Updated dependencies [8b24361]
- Updated dependencies [ff7c2bc]
- Updated dependencies [5a0bcb1]
- Updated dependencies [0bd34af]
- Updated dependencies [8e13d3d]
- Updated dependencies [598ac56]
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
- Updated dependencies [799b592]
- Updated dependencies [b2476be]
  - @pie-players/pie-assessment-toolkit@0.3.74
  - @pie-players/pie-players-shared@0.3.74
  - @pie-players/pie-item-player@0.3.74
  - @pie-players/pie-default-tool-loaders@0.3.74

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
- Updated dependencies [e2fd6b8]
- Updated dependencies [83d30e3]
  - @pie-players/pie-players-shared@0.3.73
  - @pie-players/pie-item-player@0.3.73
  - @pie-players/pie-assessment-toolkit@0.3.73
  - @pie-players/pie-default-tool-loaders@0.3.73
  - @pie-players/pie-context@0.3.73

## 0.3.72

### Patch Changes

- @pie-players/pie-item-player@0.3.72
  - @pie-players/pie-default-tool-loaders@0.3.72
  - @pie-players/pie-assessment-toolkit@0.3.72
  - @pie-players/pie-context@0.3.72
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
- Updated dependencies [181b124]
- Updated dependencies [69f354e]
- Updated dependencies [6c089fd]
- Updated dependencies [ee795c8]
  - @pie-players/pie-assessment-toolkit@0.3.71
  - @pie-players/pie-item-player@0.3.71
  - @pie-players/pie-players-shared@0.3.71
  - @pie-players/pie-default-tool-loaders@0.3.71
  - @pie-players/pie-context@0.3.71

## 0.3.70

### Patch Changes

- 599c657: Position frameless tool overlays against the content they are placed on.

  A frameless overlay was appended next to the toolbar buttons, so whichever
  element happened to be positioned became its containing block. At `passage` and
  `item` placement that is `pie-item-toolbar`, a header-sized box, and the line
  reader's opening position — derived from the viewport — put the panel outside
  the card. Auto-focus then scrolled the pane across to reveal it, taking the
  passage off screen. At `section` placement no positioned ancestor exists, so the
  same coordinates resolved against the initial containing block and looked right.

  `ToolRenderElement` gains `container`. A registration declaring
  `container: 'content-boundary'` has its element appended to the nearest
  `data-pie-tool-overlay-boundary` element — the box a host already marks as the
  content a tool belongs to — and the section player's item and passage cards make
  themselves the containing block for what lands there. The composition layer sets
  it for frameless overlays, so the toolbar honours a declaration rather than
  inferring intent from a tool's surface. A host declaring no boundary keeps the
  previous in-toolbar mount, so section-level placement is unchanged.

  The line reader derives its opening position from that containing block instead
  of the viewport, centring on the part of it currently on screen — the midpoint
  of a card several screens tall is not visible. Position and width are clamped to
  the containing block on open, on drag, on keyboard movement, on resize and on
  window resize, and it focuses with `preventScroll` so revealing it cannot scroll
  an ancestor pane.

  Ruler and protractor position by percentage, so they now self-centre in the card
  they are placed on rather than in whatever box was positioned above it.
- b8f8712: Coalesce the items-pane scroll-hint's layout read into one deferred pass, and read each box metric once.

  `updateScrollable` in `SectionItemsPane` ran on every notification from a `ResizeObserver`, a `MutationObserver` over the whole items subtree (`childList`, `subtree`, `characterData`) and a passive `scroll` listener, and each run read `scrollHeight` twice plus `scrollTop` and `clientHeight`. Every one of those reads flushes layout for the container that holds every item card and every live PIE element in the section. Typing 105 characters into a hosted rich-text element produced 105 mutation batches and 214 container `scrollHeight` reads; after the change the same input produces 106.

  Measured on a two-card pane (360 elements), one such read costs 0.1 ms median and 0.3 ms at the maximum, and it scales with pane size. The three sources now share one pending read, the pass already scheduled is kept rather than re-armed so an unbroken mutation stream cannot push it back indefinitely, and teardown cancels a pending pass so no read lands on a detached container.

  A zero-delay timer schedules the read rather than `requestAnimationFrame`, matching the post-render overwide-wrap pass in `players-shared`'s `PieItemPlayer`. A document with no compositor never runs a frame callback, which is the PIE-885 failure recorded in `assessment-toolkit/src/runtime/composition-emit-scheduler.ts`. On a frame-based read the hint stayed permanently hidden in that document — the cards mount after `onMount`, so every update that arms the hint arrives through the observer — which is the below-the-fold discoverability regression PIE-549 exists to prevent, in exactly the headless and CI contexts the e2e suites run in.

  The observer keeps `characterData` and `subtree`, both load-bearing. A separate 200-character run produced 200 mutation batches, 199 of them carrying characterData records and no childList record, against exactly one change in the container's `scrollHeight` — soft-wrapping a line inside an existing text node grows the content and emits no childList record, so dropping `characterData` would leave the hint stale while a learner types past the fold. `subtree` is required because the container's only child is the pane custom element and the item cards are its grandchildren.

  Behaviour is unchanged: the hint still appears when content sits below the fold, hides at the bottom, re-arms when content grows, and scrolls the pane on click. The gradient, the zoom cap at 200%, the gradient drop past 300% and the pointer-events split from PIE-625, PIE-717, PIE-730 and PIE-731 are untouched. `packages/section-player/tests/section-player-scroll-hint.spec.ts` covers those four behaviours plus the non-painting document, and polls, because the read is deliberately deferred.
- 77b5686: Resolve the items-pane scroll hint's container as the nearest scrolling ancestor, so the vertical layout gets a working hint instead of a permanent one.

  PIE-549 took the pane element's parent as the scroll container. That is the scrolling box in the split-pane and tabbed layouts. In the vertical layout it is `<section class="pie-section-player-items-section">`, which is `overflow: visible`; the scroller is one level up, `.pie-section-player-vertical-content`. Measured on `/three-questions?mode=candidate&layout=vertical` at 1280x500, that section reported `scrollHeight` 1290 against `clientHeight` 1274 — the 16px is the sticky hint's own box overflowing the section, so the hint was what made its own measurement true. `isScrollable` was therefore permanently true, `atBottom` unreachable on an element whose `scrollTop` stays 0, and the control's `scrollBy` a no-op: a "Scroll down" button always on screen and always inert. Against the correct container the same content reports `scrollHeight` equal to `clientHeight` when it fits.

  PIE-549 specs the hint conditionally — "if there is content below the fold" — and exists to stop a learner clicking "Next >" with questions unseen, which an always-on indicator undercuts. PIE-717 is the other cost: a permanently present overlay is what made answer choices under the 56px gradient unclickable, and the mitigation recorded there rests on the hint disappearing at the end of the scroll.

  `auto`, `scroll` and `overlay` count as scrolling; `hidden` does not, because its scrollport is unreachable and hinting at content below the fold of a region nobody can scroll is the same defect from the other end. The walk is bounded at `<body>`: every layout in this package supplies its own scrolling pane, and falling through to the host document's scroller would hint at a region the pane does not own. Where no scrolling ancestor exists the hint stays hidden.

  The container is bound on the first deferred pass rather than in `onMount`, because computed style is what identifies it and there is none yet at mount: `getComputedStyle` returns an empty declaration for every element between the pane and `pie-section-player-base`, so `overflowY` reads `""`. One task later it resolves, and any later pass retries until it does. The `MutationObserver` moved from the container to the pane element, which needs no computed style to identify and carries the item cards as its children; in the split-pane and tabbed layouts the container's only child is that element, so it is the same record stream.

  Only the reference app exercises the vertical layout, so no external host sees this change; the consumer pad records no host touching scroll behaviour at all.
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
  - @pie-players/pie-default-tool-loaders@0.3.70
  - @pie-players/pie-item-player@0.3.70
  - @pie-players/pie-context@0.3.70

## 0.3.69

### Patch Changes

- 01eb0f9: Add `--pie-section-player-card-header-background-dark`, a card header fill applied under dark themes. A host whose brand tint is legible on a light card gets a near-white title on that same tint once a dark theme is active; this is the hook for giving the dark theme its own fill. It falls back to `--pie-section-player-card-header-background` when unset, so a host that sets only the light hook is unaffected. The passage card bridges the dark value to `--pie-passage-header-background` as well, so a hosted passage-player follows. Dark is detected with the same selectors the theme package writes its dark tokens under: `[data-theme="dark"]` on an ancestor, or `pie-theme[theme="dark"]`.
- 7ca30ab: Source the pane scrollbar thumb from `--pie-border-gray`, so a host that clears the generic boundary token keeps a visible scrollbar.

  The three scrolling panes — split-pane passages and items, tabbed content, vertical content — defaulted `--pie-scrollbar-thumb` through `--pie-border`. A host that wants borderless tool chrome on its player subtree sets `--pie-border: transparent` alongside `--pie-button-border: transparent`, which is a supported thing to do with a canonical token, and got a transparent thumb on every pane: scrollbars present, invisible, in both regions. Before the thumb defaulted through a canonical token it fell back to a literal `#6b7280`, so the host's override was inert and the breakage arrived with the theme-tracking change.

  `--pie-border-gray` is in the same boundary family, carries the same DaisyUI 3:1-against-surface correction, and is not one of the chrome knobs a host repoints to restyle buttons. Track and hover keep `--pie-background-dark` and `--pie-border-dark`. A host that wants different scrollbar chrome still sets `--pie-scrollbar-thumb` / `-track` / `-thumb-hover` directly. Those three stay package-private and unregistered, so the fallback chain is the contract rather than the token names.

  The durable shape is `pie-theme` owning `--pie-scrollbar-*` as registered tokens rather than every pane defaulting through a boundary token; the three hooks are unregistered today, so any canonical token behind them stays reachable by a host override.
- 3deb7a2: Stop driving the split-pane pane backdrop from `--pie-passage-header-background` and read the canonical `--pie-background-dark` directly. The pane rule is a grouped selector covering the items pane as well, so a host that set the passage header hook to color a hosted passage-player's header also repainted both pane backdrops — including a pane that holds no passage header. `--pie-background-dark` is what the panes already resolved to whenever the hook was unset, so appearance is unchanged. The backdrop deliberately gets no pane-specific hook: it stays with the theme. `--pie-passage-header-background` keeps its documented job, the passage card bridging it to `--pie-section-player-card-header-background`.
- Updated dependencies [ced07e0]
- Updated dependencies [004d38e]
- Updated dependencies [cb99eae]
- Updated dependencies [f24e425]
- Updated dependencies [8bb668b]
- Updated dependencies [787ad8f]
- Updated dependencies [3544e9d]
- Updated dependencies [6e2d488]
- Updated dependencies [cb99eae]
  - @pie-players/pie-assessment-toolkit@0.3.69
  - @pie-players/pie-default-tool-loaders@0.3.69
  - @pie-players/pie-item-player@0.3.69
  - @pie-players/pie-context@0.3.69
  - @pie-players/pie-players-shared@0.3.69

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
- 76003e2: Fold two pinned accents into the palette when a colour scheme asks for one.

  The section player's selected passage/questions pill was a fixed `#1D7375` that no
  scheme could reach. Its own white-on-teal text is legible, but as the mark of which
  tab is selected the fill owes 1.4.11's 3:1 against the track, and it measured
  1.42:1 under Yellow on Navy, 2.26:1 under Light Gray on Dark Gray and 2.80:1 under
  Black on Violet.

  The inline calculator's open-state trigger was worse, because there the pinned
  value was the ink: the fill already followed `--pie-primary` while the text stayed
  `white`. On the schemes whose primary is a pale yellow that pairing is about 1:1 —
  1.06:1 under Yellow on Blue, 1.07:1 under White on Black, 1.05:1 under Yellow on
  Navy — so the glyph vanished on three of the palettes chosen for legibility.

  Both now use the `--pie-fixed-hue-collapse` mechanism the periodic table
  established: the pinned value is exact at 0%, which is every Base Theme, and at
  100%, which is every scheme, the fill resolves to `--pie-primary` and the ink to
  `--pie-background`. That pairing holds at 5.44:1 or better on every built-in
  scheme, and because the track and the trigger's surroundings paint
  `--pie-background`, the same ratio separates the fill from what it sits on. Mixing
  rather than substituting keeps the ink clear of the light Base Theme's transparent
  `--pie-background`, where a substitution would render it invisible.

  Two consequences worth knowing. The calculator's deeper hover fill collapses to
  `--pie-primary` rather than `--pie-primary-dark`, since that darker slot pairs
  with the page colour at 3.56:1 under Light Gray on Dark Gray; under a scheme the
  hover therefore matches the open state and the affordance rests on the border. And
  the host override hooks still win in both components, unchanged.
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
- eba2683: Keep the passage/questions toggle's unselected label legible under every color
  scheme.

  `--pie-section-player-tab-color` is a host hook, and its fallback was the literal
  `#111827`. No theme token sat in that chain, so a host that does not set the hook
  got near-black ink whatever the scheme resolved to: 1.18:1 against the track under
  White on Black, and the same collision under Yellow on Blue and Yellow on Navy.
  The hook now falls back through `--pie-text`, which is the certified
  ordinary-text pair against the track's `--pie-background` and measures at or above
  6.2:1 across the ten built-in schemes.

  The track's boundary keeps `--pie-border-gray`, which already clears 3:1 in every
  scheme and is stepped to that minimum under the DaisyUI provider. Its literal
  moves from `#D9DADA` to `#767676`: the literal only reaches a host that mounts the
  player with no theme at all, where the old value left the track at 1.2:1 against
  the frame.

  A Playwright case walks the toggle through all ten schemes and asserts both the
  label and the boundary, and refuses to run against a route with no theme host —
  the unthemed `/tabbed-layout/*` routes resolve every token to its literal, which
  would pass the loop without measuring a scheme at all.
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
- 4f0cb3f: Move `tool-surface-host` from the section player into the assessment toolkit, so a
  renderer other than the section player can host tool surfaces.

  The module resolves a surface name to the tools registered against it and keeps a
  snapshot in step with the registry. Nothing in it is specific to sections, but living
  in `packages/section-player/src/components/shared/` made the section player the only
  renderer that could use it — any other host would have had to depend on the section
  player to render a surface, which inverts the layering.

  It is reachable at `@pie-players/pie-assessment-toolkit/tools/internal`. Framework
  errors and console warnings previously hard-coded `pie-section-player` as their
  `source`; the host now passes a `hostLabel`, so a warning names the renderer that
  actually raised it. The section player passes `"pie-section-player"` and behaviour
  there is unchanged.

  A pure move with no behavioural change: the 15 existing tests moved with the module
  and pass unaltered apart from the new option. `section-player-default-tool-registry.test.ts`
  dropped four assertions that pinned the module's old path.
- Updated dependencies [f71c7c1]
- Updated dependencies [2d8ce6a]
- Updated dependencies [27284f8]
- Updated dependencies [e94b097]
- Updated dependencies [5de2375]
- Updated dependencies [951c222]
- Updated dependencies [67a3d7e]
- Updated dependencies [d68c01b]
- Updated dependencies [3f5e968]
- Updated dependencies [27284f8]
- Updated dependencies [67f286c]
- Updated dependencies [55016b5]
- Updated dependencies [fc71c91]
- Updated dependencies [e94b097]
- Updated dependencies [00b8a71]
- Updated dependencies [9631742]
- Updated dependencies [6e1e053]
- Updated dependencies [e94b097]
- Updated dependencies [7c9fb28]
- Updated dependencies [979e643]
- Updated dependencies [1d9f2d3]
- Updated dependencies [e94b097]
- Updated dependencies [27284f8]
- Updated dependencies [54742db]
- Updated dependencies [f61c7c7]
- Updated dependencies [0dc9c96]
- Updated dependencies [cb11691]
- Updated dependencies [4f0cb3f]
- Updated dependencies [e94b097]
  - @pie-players/pie-item-player@0.3.68
  - @pie-players/pie-players-shared@0.3.68
  - @pie-players/pie-assessment-toolkit@0.3.68
  - @pie-players/pie-default-tool-loaders@0.3.68
  - @pie-players/pie-context@0.3.68

## 0.3.67

### Patch Changes

- 141fc8a: Style the card title at whatever heading level the section player published.

  Both cards render the title through `<svelte:element this={`h${level}`}>` and then
  styled it as `.pie-section-player-content-card-header h2`. `base-heading-level`
  defaults to 2, so the shipped default matched and the gap was invisible; a host
  that published any other level — the reason the prop exists — got a title with the
  browser's `h3` size and weight inside the card header, and no signal that it had
  happened.

  The selector takes `:is(h1, h2, h3, h4, h5, h6)`, which keeps the same specificity
  as the type selector it replaces, so a host rule that already overrides the title
  still wins exactly as before.

- fe9b4f0: `tools.policy.blocked` now decides feature-scoped capabilities too, so a host can
  decline one that renders as its own surface.

  `decideFeature(...)` consulted only the PNP source. The host gates —
  `tools.policy.blocked`, and `tools.policy.allowed` read as an allow-list — were
  applied in `composeDecision(...)`, which serves the placement-scoped path only.
  So the one lever that names capabilities rather than placements was inert for
  exactly the capabilities it was the sole lever for: configuration validation
  rejects a `region` capability from `tools.placement`, and the feature path
  deliberately ignores placement, which left a host with nothing to write.

  That became load-bearing when the audio transcript shipped as a packaged
  capability. It declares `resolvesWithoutGrant`, and an authored
  `visibility: "always"` card resolves without consulting the grant at all, so no
  profile, district policy or test administration could keep it off the page.
  Declining it meant adopting `@pie-players/pie-default-tool-loaders` and composing
  a registry by hand — the programmatic path, for a host that had deliberately
  stayed on the custom-element one.

  A host denial outranks `resolvesWithoutGrant`. The flag says the capability may
  answer from the content when policy granted nobody; a blocklist entry says the
  capability has no place in this delivery, which is not a question the content gets
  to reopen. The gate covers the registration's `toolId` as well as its
  `pnpSupportIds`, because `tools.policy` names capabilities and a host blocking
  `transcript` means the capability whatever support id it resolves through — gate
  only, since a grant still has to come from a declared support id.

  That precedence lives in `resolveContentCapabilities`, which both the section
  player and print resolve through, so the answer cannot differ between the screen
  and paper: policy answers it in three states — `granted`, `silent`, `denied` —
  where two could not tell a host's off switch from an unconfigured feature. Print
  binds no tools config today, so nothing can deny there yet; it reads the same rule
  so that stays true when one does.

  `provider-disabled` and `placement-membership` stay out of the feature path: both
  are statements about a toolbar the capability was never on.

  Two additive surfaces come with it. `FeaturePolicyDecision.rule` widens to
  `FeaturePolicyRule`, adding the `host-blocked` and `host-allowlist` members
  `ToolPolicyDecisionRule` already carried, and `precedence` admits `0` — the same
  values `composeDecision(...)` records, so a policy debugger reads one vocabulary
  for both paths. `isHostDeniedFeature(decision)` is the predicate that tells a host
  gate apart from an absent grant.

- 61d6aa0: Print resolves accessibility catalogs, so an alternate representation reaches paper. `<pie-print>` takes an `accessibility` config carrying the learner's profile.

  Print renders from the item model alone, so an alternate carried as a catalog card reached paper only where some element happened to render it from a legacy model field. With the transcript moved onto a card and rendered by the toolkit, print was the last consumer of `model.audioTranscript` — and braille, simplified-language and extended-description all arrive the same way.

  ```js
  player.config = {
    item,
    options: { role: "student" },
    accessibility: {
      personalNeedsProfile: { supports: ["transcript"] },
      // district blocks and test-administration overrides, when a program has them
      settings,
      // this item's required/restricted supports
      itemSettings,
    },
  };
  ```

  Three things worth knowing about it:
  - **A print job is one learner with one profile, decided once**, so print has no coordinator and nothing to toggle. It asks the same question the section player asks continuously — given this item and this profile, which alternates are in play — through the same policy engine, the same catalog resolver, and the grant-AND-content rule now shared as `resolveContentCapabilities` in `@pie-players/pie-assessment-toolkit/tools/internal`. A second reader for the one-shot case would be two renderers disagreeing about the same card.
  - **Policy answers that rule in three states, not two.** A host gate is not the absence of a grant: `resolvesWithoutGrant` lets a capability answer from the content when nobody was granted anything, so a host that switched the capability off has to be distinguishable from silence or the content would reopen it. The rule owns the scan across a capability's support ids, the gate-only probe of its tool id (a host gate names capabilities, and a block must not double as a grant), and denial's precedence over both a grant and the content exception — so a renderer supplies one `policyFor(featureId)` and cannot drift on any of it.
  - **An alternate the item declares as authored presentation prints with no `accessibility` config at all.** An item family designed to be delivered with its transcript on screen is not an accommodation, and print resolves unconditionally for that reason. An accommodation card with no profile supplied still prints nothing.
  - **Print opens the in-flow host slot and not the docked-media one.** That is a property of paper rather than a preference: a signed alternate is a video, and on paper a video is a blank rectangle. Every alternate that can be read in order reaches print by declaring the slot, with no change in print.

  The capability's accessible name is rendered as a visible label above its content and pointed at with `aria-labelledby`. Paper has no accessibility tree, and an unlabelled block of prose above an item reads as part of the item.

  The default capability set is `CONTENT_ALTERNATE_REGISTRATIONS` from `@pie-players/pie-default-tool-loaders` — the packaged capabilities that carry an authored alternate and render it as a region, pinned against the packaged composition in both directions so an alternate added there cannot quietly fail to reach print. A deployment composing its own set passes `accessibility.registrations`.

- Updated dependencies [b264ab2]
- Updated dependencies [fe9b4f0]
- Updated dependencies [61d6aa0]
  - @pie-players/pie-players-shared@0.3.67
  - @pie-players/pie-assessment-toolkit@0.3.67
  - @pie-players/pie-default-tool-loaders@0.3.67
  - @pie-players/pie-item-player@0.3.67
  - @pie-players/pie-context@0.3.67

## 0.3.66

### Patch Changes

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

- 2bcd9fa: Bridge the vendored NDS icon button's palette to the PIE token families.

  `nds-icon-button` paints from the NDS design-system names — `--color-new-gray`,
  `--color-primary-white`, `--color-primary-black`, `--color-focus-blue` — and no
  PIE theme sets any of them, so the vendored literals were what every host
  rendered: a `#f3f5f7` tertiary pill and a `#2b87ff` focus ring under every theme.
  Remapping only the glyph made the dark-theme case worse, since a light
  `base-content` glyph then sat on that near-white pill and disappeared. Every host
  that opts into `nds-icons` saw it: the calculator button, the inline-TTS trigger,
  the items-pane scroll-down control and the floating tool shell's window controls.

  The tertiary fill now resolves through `--pie-background-dark`, the on-accent
  glyph through `--pie-white`, the hover ring through `--pie-text` and the focus
  ring through `--pie-button-focus-outline`, each keeping the NDS literal as the
  no-theme last resort. Glyph-on-pill measures 14.3:1 under `dracula`, 16.7:1 under
  `light`, 17.3:1 under `pastel` and 4.9:1 under `valentine`; the light theme is
  visually unchanged, since `--pie-background-dark` resolves to `#ecedf1` against
  the `#f3f5f7` it replaces.

  The bridge is declared at each element that mounts a button rather than in one
  stylesheet: the vendored bundle is a build artifact we do not re-author, and two
  of the mounts sit inside a shadow root a document stylesheet cannot reach. The
  tool shell's window controls are created imperatively, so the shell element
  carries the properties directly — its scoped CSS never matches them.
  `check:theme-tokens` now fails if a mount is added without the bridge or if the
  copies drift.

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

- 5e6fcde: Make section-player tool surfaces share one failure-isolated lifecycle.

  `content-lead`, `content-media`, and `section-overlay` now delegate discovery,
  policy and catalog invalidation, lazy loading, ordered mounting,
  synchronization, and teardown to one internal Tool Surface Host. Existing
  section-player custom-element tags, card placement, DOM hooks, CSS variables,
  surface names, and host setup remain unchanged.

  `ToolRegistry.onRegistryChange(listener)` is an additive synchronous observer
  for successful registration, override, removal, clear, component-override, and
  module-loader changes. Section-player uses it automatically: capabilities can
  appear after mount, overrides remount the affected registration, and removal
  destroys the mounted element without a host-forced rerender.

  Surface lifecycle failures now emit an isolated `tool-surface` framework
  warning with `recoverable: true`. A failing optional capability is omitted or
  keeps its last working element while the assessment and other capabilities
  continue. Recoverable framework warnings remain observable through the existing
  event, hook, and coordinator routes but no longer force section readiness to
  `error`; nonrecoverable errors retain the existing blocking behavior.

- 5f133be: The audio transcript is a packaged capability rendering into a new `content-lead` host surface. No element and no host names a transcript.

  The shipping implementation had `mc-populated-blank` render `model.audioTranscript` and reveal it from an `.rli-with-audio-transcript` class on an ancestor. A DOM class is invisible to policy — no support id is consulted, so district, test-administration and item-level precedence cannot reach it and the PNP debugger cannot explain it. `pie-elements-ng` now renders no transcript at all, the Learnosity import writes a `transcript` catalog card carrying its own visibility, and this is the half that resolves the card and puts the text on the page.

  ## Content without a grant

  `ToolRegistration.resolvesWithoutGrant` says a content-dependent capability must be consulted even when policy granted none of its support ids, and `ToolContentDependencyContext.granted` is how `resolve` learns which case it is in.

  Availability as grant AND content is the right default and stays the default. A transcript is the exception, because the card is authored for one of two different jobs: an item family designed to be delivered with its transcript on screen carries `visibility: "always"` and no student profile grants or revokes it, while a family whose construct a visible transcript would invalidate carries `onGrant` and is the accommodation. Only the content knows which, so the capability has to be able to answer from the content alone — and it still returns null for an `onGrant` card with no grant, which is where fail-closed lives.

  Registration rejects `resolvesWithoutGrant` without `requiresAuthoredContent`: there would be no `resolve` to reach, so the flag would claim a behaviour nothing implements.

  ## The `content-lead` surface

  Full-width, in flow, above the content body. `content-media` is a sticky side column sized to its media's aspect ratio — correct for a signed video, wrong for multiple sentences of prose that should be met on the way into the item.

  Surface names still belong to the host: core defines none, and `CONTENT_LEAD_SURFACE` is section-player's own geometry rather than anything the capability declares.

  ## One resolution path for both surfaces

  `resolveSurfaceCapabilities` decides eligibility and resolves content for every surface, and `SectionCardMediaSplit` now calls it instead of carrying its own copy — the second surface is what made the duplication a fork rather than a coincidence. It tries each `pnpSupportIds` entry, falls back to `toolId`, skips ungranted tools unless they declare `resolvesWithoutGrant`, and treats a resolver that returns null or throws as nothing to show.

  `SectionCardSurfaceStack` mounts what comes back, on both the item and passage cards. It carries over the write-only-when-the-signature-changed guard from the split pane, which is not an optimisation: re-rendering the card re-applies `item`, which re-registers the item's catalogs, which makes the resolver emit again, and one unconditional write per emission is self-sustaining until Svelte aborts at its depth limit with the DOM half-applied.

  ## Reading order instead of a description

  The region is labelled and placed immediately before the element's content. The alternative was preserving the `aria-describedby` from the audio control, which would have required a described-by id channel in the delivery contract so the player could reach a control inside an element it does not own — and a description is announced as a flat string on focus, so pointing one at a multi-sentence transcript is worse to listen to than reading order.

  ## Scope

  The packaged-registration invariant that no default-granted capability declares a content dependency now permits one that declares `resolvesWithoutGrant`, since such a capability reaching a learner is a statement about the item rather than about the grant list.

  Print has no toolkit and renders `model.audioTranscript` directly; print resolving catalogs itself is PIE-904.

- Updated dependencies [556c422]
- Updated dependencies [2a741c6]
- Updated dependencies [5e6fcde]
- Updated dependencies [2bcd9fa]
- Updated dependencies [2bcd9fa]
- Updated dependencies [5e6fcde]
- Updated dependencies [e8a6f0e]
- Updated dependencies [2bcd9fa]
- Updated dependencies [1f29de7]
- Updated dependencies [5e6fcde]
- Updated dependencies [5f133be]
- Updated dependencies [9a183cf]
  - @pie-players/pie-assessment-toolkit@0.3.66
  - @pie-players/pie-players-shared@0.3.66
  - @pie-players/pie-default-tool-loaders@0.3.66
  - @pie-players/pie-item-player@0.3.66
  - @pie-players/pie-context@0.3.66

## 0.3.65

### Patch Changes

- 8e0342a: Enabling a delivery backend at runtime no longer remounts every item.

  `resolvePlayerRuntime` sets `hosted: true` when a delivery backend is enabled and the host has not said otherwise, and `hosted` is one of the inputs to the items pane's element-warmup signature — correctly, because it changes how bundles are requested. But the pane rendered its cards only while that warmup was resolved, so re-warming tore every card out of the DOM and built a new one.

  Two consequences, both invisible in the DOM after the fact. Every item player was destroyed and recreated, discarding whatever session state the learner had in progress. And each item POSTed its delivery `load` twice — once from the dying instance and once from its replacement — so a host whose load endpoint starts an attempt or stamps a timestamp saw it happen twice per item.

  The placeholder now covers a first paint and a genuine content swap. Once a warmup has resolved for an element set, the cards stay mounted through any later invalidation that leaves that set alone; item players re-register their own elements on demand either way.

  Also corrects two stale assertions in the preloaded e2e spec, which expected three item shells on a fixture that dropped to two items in PIE-619.

- c4c3aca: The packaged capability set moves out of the generic toolkit into the composition layer. `@pie-players/pie-assessment-toolkit` now names no capability.

  Eleven concrete registrations, the element tag map and the placement presets lived inside the generic package, so the registry and policy core knew every capability by name and a host could not contribute one without a PR against that package. They are now in `@pie-players/pie-default-tool-loaders`, which already owned the deployment's capability set for module loading.

  ## Moved

  `createPackagedToolRegistry`, `registerPackagedTools`, `PACKAGED_TOOL_REGISTRATIONS`, the six registration modules, `PACKAGED_TOOL_TAG_MAP` (was `DEFAULT_TOOL_TAG_MAP`), `PACKAGED_TOOL_PLACEMENT`, `SECTION_PLAYER_PREFERRED_TOOL_PLACEMENT` and `PACKAGED_TOOL_ORDER` (was `DEFAULT_TOOL_ORDER`). Each registration is also exported individually, for a host composing a subset.

  Import them from `@pie-players/pie-default-tool-loaders` instead of the toolkit. Section-player already depended on that package for `DEFAULT_TOOL_MODULE_LOADERS`, so a host using the section-player elements needs no manifest change.

  ## Kept in the toolkit

  `ToolRegistry`, the registration contract, `createDefaultToolRegistry`, the toolbar button/overlay helpers, `createToolElement` / `resolveToolTag` / `toToolIdFromTag`, and `DEFAULT_TOOL_PLACEMENT`. It knows `featureId`, placement levels, activation kinds and precedence rules, and knows no capability ids.

  Three of those kept the name and changed what they do:
  - **`createDefaultToolRegistry()` builds an empty registry.** Its option bag changed with it: `overrides` (a toolId-keyed map replacing a packaged registration) became `registrations` (the registrations to register); `includePackagedTools` and `toolIds` are gone, because there is no packaged set here to include or filter; and `toolTagMap` no longer merges a built-in map, so a partial map is now the whole map. For the packaged set, call `createPackagedToolRegistry()` from the composition package.
  - **`DEFAULT_TOOL_PLACEMENT` is empty at every level.** A host using it as a starting preset gets no tools and no diagnostic. `PACKAGED_TOOL_PLACEMENT` and `SECTION_PLAYER_PREFERRED_TOOL_PLACEMENT` in the composition package are the populated presets.
  - **`toToolIdFromTag` reads only supplied overrides.** It returns `undefined` for a packaged tag with no installed map, where it previously resolved from the built-in one.

  A new `@pie-players/pie-assessment-toolkit/tools/internal` entry point carries what a package needs to _write_ a registration — the contract types, the context predicates, scoped-id and element helpers, the toolbar helpers, and the two provider descriptors. A separate entry point for the same reason `runtime/internal` and `policy/internal` exist: it serves sibling packages, and widening `.` with two dozen registration-authoring helpers would make each one something a host could expect us to keep. A host writing its own capability package imports from here too — the same mechanism our registrations use.

  ## Migration

  If you call `createToolsConfig` / `normalizeAndValidateToolsConfig`, or construct a `ToolkitCoordinator`, **without** passing a `toolRegistry`, add the composition package and pass one:

  ```ts
  import { createPackagedToolRegistry } from "@pie-players/pie-default-tool-loaders";

  const result = createToolsConfig({
    source,
    tools,
    toolRegistry: createPackagedToolRegistry(),
  });
  ```

  Without it your tool ids, levels and provider keys are no longer validated — see the diagnostic below. Tools still render: a host using the section-player elements gets its registry from the player, which builds one itself.

  ## Consequences

  **No fallback registry anywhere in the toolkit.** `ToolkitCoordinator` and `<pie-item-toolbar>` used to build a packaged registry when the host supplied none; they now use an empty one. A toolbar with no registry renders no buttons, which is the honest answer — with nothing registered there is nothing whose visibility or render contract could be consulted.

  **Tool-id validation reports when it cannot run.** With no registry there is nothing to check ids against, so `normalizeAndValidateToolsConfig` emits one `tools.registryUnavailable` diagnostic at `warning` severity naming the missing registry, and skips the id, level and provider checks. Two deliberate choices there: not throwing, because that would turn an existing working host setup into a construction failure; and not skipping silently, because downgrading "your ids are valid" to "nobody looked" with no signal is how a typo reaches a learner.

  `strictness: "error"` now rejects only `severity: "error"` diagnostics. Every diagnostic was `"error"` before this one, so nothing else changes.

  **`resolveToolTag` has no built-in map.** It reads only the overrides it is handed, which `createPackagedToolRegistry` installs via `setComponentOverrides`. Asking for an unmapped, non-hyphenated tool id throws naming the missing mapping rather than reporting a hyphen rule the caller did not break. `ToolRegistry.renderForSurface(toolId, context)` is new and is how a host should mount a surface capability: it merges the registry's component overrides the way `renderForToolbar` always has, so a capability can resolve its element tag.

  ## Guard

  `bun run check:capability-neutrality` fails when a capability id or `pie-tool-*` tag appears in the generic core — policy, the registry, catalog resolution, tools-config validation, the registry/tag factories. Without it the regression returns with the next capability, which is how these arrived: each reasonable on its own, each a name in a file that should not have had it. Wired into `verify:pre-commit`, `verify:ci-lint-typecheck` and `verify:publish`.

  It carries one reviewable exception: the `providers.tts` → `providers.textToSpeech` migration diagnostic in tools-config validation. That is one capability's rename in generic code and a legacy shim of the kind this repo disallows outside the `pie-item` contract, but deleting it drops a useful migration error and generalising it (a `deprecatedProviderKeys` declaration on the registration) is a design change rather than part of this move.

  `services/tts/**`, `TTSService`, `TTSToolProvider`, `DesmosToolProvider` and `tools/calculators/` stay in the toolkit; moving them is separate, larger work. The `pie-calculator` and `pie-tts` dependencies therefore remain — contrary to what PIE-886 assumed, they never came from the registrations. Both are interface-only packages with no dependencies of their own, imported type-only by `TTSService`, `interfaces.ts` and the provider descriptors.

- 2b015a9: Render docked alternates on the passage card, not only the item card.

  A catalog card docks to a content node, and a passage owns content nodes exactly
  as an item does — so a signed reading of a shared passage is authored once, on the
  passage, under the owner scope `<pie-passage-shell>` already registers. Resolution
  worked; nothing rendered it, because the media region existed only on the item
  card.

  The region moves to `SectionCardMediaSplit`, shared by both cards, so there is one
  implementation of grant-plus-content availability, mount reconciliation and split
  sizing rather than a copy per card kind. The host surface is renamed
  `item-media` → `content-media`, since item cards and passage cards open the same
  slot and a capability should declare it once: `@pie-players/pie-tool-sign-language`
  now exports `CONTENT_MEDIA_SURFACE` in place of `ITEM_MEDIA_SURFACE` and declares
  `supportedLevels: ["item", "passage"]`. A host capability that declared
  `surfaces: ["item-media"]` must declare `"content-media"` to keep mounting.

- 411b2cd: **Breaking.** The core no longer synthesizes a default personal-needs profile. A host that supplied none now has none.

  What this does **not** change is which toolbar tools appear. Toolbar candidates come from `tools.placement`, and `PnpPolicySource` only evaluates support ids that appear somewhere in the bound policy inputs — so an empty profile blocks nothing and mandates nothing, and a placement-driven toolbar renders exactly as before. If your tools come from placement, this entry costs you nothing.

  What does change is `ToolkitCoordinator.decideFeaturePolicy(supportId)`. For the 38 ids the derivation used to produce it answered `granted: true` for every host that supplied no profile, and now answers `granted: false` with reason `Feature "…" not configured`. That is the path capabilities without a toolbar placement are gated on — a host surface capability, and any host code asking "is this granted for this learner" outside a toolbar. Supply a profile if you rely on it; the one-line adoption is below.

  `computeDefaultSupports()` derived the fallback profile from every registered tool's `pnpSupportIds`, which reads _registry membership_ as _eligibility tier_. Registration means a capability is policy-addressable; it does not mean "universal, on by default". So an accommodation-tier capability was granted to every student of every host that supplied no profile. The remedy was `ACCOMMODATION_ONLY_SUPPORT_IDS`, a compile-time array naming `signLanguage` — which worked for the one accommodation shipped in this repo and gave a host contributing its own accommodation nothing to add to.

  Which capabilities a deployment grants by default is a property of the program, not of a capability: TTS is a universal feature in one program and a documented accommodation in another. It belongs in policy configuration, alongside the district and test-administration levels that already live there.

  ## What changed

  `@pie-players/pie-assessment-toolkit` drops `computeDefaultSupports()`, `DEFAULT_PERSONAL_NEEDS_PROFILE`, `ACCOMMODATION_ONLY_SUPPORT_IDS` and `createDefaultPersonalNeedsProfile()`. In their place, `createEmptyPersonalNeedsProfile()` returns a profile granting nothing. No alias for the old name: a function called "default" is what invited a populated default in the first place, and the rename is the signal that the return value changed.

  `@pie-players/pie-default-tool-loaders` gains `UNIVERSAL_SUPPORTS_PRESET` and `createUniversalPersonalNeedsProfile()` — the 38 support ids the old derivation produced, frozen as data. Adopt it, extend it, or replace it. It is pinned by a test rather than recomputed, so a diff there is a deliberate program decision instead of a side-effect of registering a tool. It excludes any capability declaring `requiresAuthoredContent`, asserted against `registry.getContentDependentSupportIds()` rather than against a list of ids — which is what lets a host's own accommodation get the same guarantee.

  `section-player` stops injecting a profile into a section that carries none. `pnpEnforcement` auto-detection engages on any non-empty profile, so the injected default silently turned enforcement on for every host — a gate whose profile granted everything, so it could not deny anything. Enforcement now engages only on real host policy material: a profile, a district policy, a test administration block, or item-level tool settings.

  The PNP debugger no longer labels its fallback "toolkit default profile (derived)". Nothing derives one, and that label over an empty `supports` array read as a broken derivation rather than as an unconfigured section.

  ## Migration

  A host that wants the previous grants adds one line at the point it builds a section or assessment:

  ```ts
  import { createUniversalPersonalNeedsProfile } from "@pie-players/pie-default-tool-loaders";

  const section = {
    ...authoredSection,
    personalNeedsProfile: createUniversalPersonalNeedsProfile(),
  };
  ```

  A host already supplying `personalNeedsProfile` is unaffected. The one case that changes a toolbar: a host that relied on the implicit default _and_ supplies `settings.districtPolicy` or `settings.testAdministration`. Enforcement stays on from that material, and there are now no supports to satisfy a `requiredTools` entry or to survive a `blockedTools` one.

  `@pie-players/pie-item-player` consumers are unaffected — it does not depend on the toolkit.

  This supersedes the statement in the sign-language catalog media region entry, which described `signLanguage` being filtered out of the computed default by id. Both the computation and the filter are gone; signing stays out of a wholesale grant because it declares a content dependency, not because it is named.

- f588924: Section-player's section-scoped overlay is registry-driven. It no longer names `annotationToolbar`.

  `PieSectionPlayerBaseElement.svelte` named that tool id in three places — the policy check, the module load and the `<pie-tool-annotation-toolbar>` element — so a host could not contribute a second section-scoped capability without a PR against this repo. The base element now offers a named surface, `section-overlay`, and asks `registry.getToolsBySurface("section-overlay")` what can fill it. Nothing in section-player names a capability, an element tag, or a package.

  `annotationToolbarRegistration` declares `surfaces: ["section-overlay"]` and owns the mounting it used to have done for it: resolving its element tag through the component-override map, setting `enabled`, `ttsService` and `highlightCoordinator`, and returning a `sync` so a policy change reapplies props instead of remounting. Remounting would drop the element's own state and, for a selection gateway, the learner's current selection. It keeps `activation: "selection-gateway"` and its `renderToolbar`, so nothing about the toolbar path changes.

  Three behaviours the generic path has to keep, and does:
  - **Same grant check.** The three-level `decideToolPolicy` sweep over section, item and passage runs per discovered capability against its own `toolId`, with the same scope shape, so a custom `PolicySource` reading `assessmentId` cannot disagree with a toolbar's verdict for the same level.
  - **Same module gating.** A capability stays unmounted until `ensureToolModuleLoaded` resolves and its element is defined, so an optional package that is not installed leaves the surface empty rather than mounting an undefined element. The registration declines by returning `null` if its tag is still unknown.
  - **One instance.** The mount effect reconciles against what is already mounted, so a capability that stays granted is never torn down and remounted, and one that loses its grant is unmounted and destroyed.

  A capability returning `null` from `renderSurface` means "nothing to show", which is a legitimate answer and not an error. One throwing is logged against its tool id and skipped, so a broken capability cannot take the surface down with it.

  The mount point is an always-present `<div data-pie-tool-surface="section-overlay">` inside `<pie-assessment-toolkit>`, so a capability granted mid-session has somewhere to land and the toolkit's context requests still bubble to the provider from a mounted element.

- 23da920: **Heading structure changes for every section-player host.** The player now publishes the heading level its cards occupy, and every descendant derives its outline from it. New `base-heading-level` attribute (1–6, default 2) on `pie-section-player-splitpane`, `-vertical`, `-tabbed` and `-kernel-host`.

  Card headings were a hardcoded `<h2>` and nothing was published downward, which produced three defects with one cause:
  - **The item's heading was announced twice at one level.** The card renders "Question 3" as an `h2`; the PIE element then rendered a screen-reader-only "Multiple Choice Question" as another `h2`, so assistive technology heard the item type as a sibling of the question rather than a description of it. The item player is now told the level is already filled.
  - **Passage structure was flat.** A passage's own title sat at the level of the card's "Passage" group label. The passage player now starts one level deeper, putting the title beneath its label.
  - **Authored `data-heading` markup was inert.** A PIE element promotes `<p data-heading="headingN">` to a heading element only once a level is published. Nothing published one, so the semantic passage and prompt headings added in PIE-151 rendered as paragraphs in every host — a completed feature, with content authored against it, producing no structure and no warning.

  At the default this yields card `h2` → passage title `h3` → passage content `h4`, and question `h2` → prompt content `h3`, which is the outline PIE-159 specifies for a host that furnishes its own question headings.

  The two content kinds derive different levels from the one published value, deliberately: an item card's heading _is_ the item's heading, so the element must not add a second at that level; a passage card's heading is a group label, so the passage's title belongs beneath it.

  **What hosts should check.** Rendered heading structure changes with no configuration:
  - Screen-reader output has one fewer heading per item, and real nesting inside passages.
  - Passage titles move from `h2` to `h3`, and new heading elements appear inside passage and prompt content. CSS selecting `h2` inside a passage will stop matching; selectors keyed on `[data-heading]` are unaffected, because the element preserves that attribute through the promotion.
  - A host that furnishes no question headings of its own, and therefore wants the element to keep furnishing them, overrides per player: `runtime.player.includeSrHeading = true`. Host values in `runtime.player` continue to win over the published defaults.

  The pattern this follows — a fact only the container knows, published for whichever descendant needs it, with a resolution order, a graceful default and a change signal — is written up in `docs/architecture/composition-context.md`, along with the two places in this repo where a missing change signal made resolvers pin the first value they saw.

- 3f6e33a: Signing becomes a capability package. New `@pie-players/pie-tool-sign-language`, and no package in the player names signing any more.

  The last capability-specific code in the generic core was signing's: the toolkit validated `sign-language` catalog cards, and section-player's item card knew the `signLanguage` support id, the catalog type, the language-matching rule and the region element by name. So the one accommodation PIE most needs hosts to be able to add was the one thing only we could add.

  ## The new package

  `@pie-players/pie-tool-sign-language` owns `signLanguageRegistration` (`activation: "region"`, `surfaces: ["item-media"]`, `supportedLevels: ["item"]`, `requiresAuthoredContent`), the card validators and language matching that were `services/sign-language-cards.ts` in the toolkit, the content resolver that was the signing half of section-player's `section-item-media.ts`, and `<pie-tool-sign-language>`, which was `SectionItemMediaRegion.svelte`.

  It is authored against `@pie-players/pie-assessment-toolkit/tools/internal` — the same entry point our packaged registrations use — and it is the worked example of a capability contributed from outside the player. A host opts in with two lines:

  ```ts
  import { signLanguageRegistration } from "@pie-players/pie-tool-sign-language";
  registry.register(signLanguageRegistration);
  ```

  Importing the package registers the element, so there is no module-loader entry to add.

  **Deliberately not in `createPackagedToolRegistry` or `DEFAULT_TOOL_MODULE_LOADERS.`** An accommodation with an authored-content dependency is a deployment's decision: a default that granted it would hand signing to every learner whose item happened to carry a card. The `apps/section-demos` `sign-language` route now registers it itself, which is the demonstration that a host can contribute a capability with no id of ours involved.

  ## What section-player kept and what it lost

  `SectionItemCard.svelte` iterates `getToolsBySurface("item-media")`, decides each capability against **its own** `pnpSupportIds`, calls its `requiresAuthoredContent.resolve`, and mounts through `ToolRegistry.renderForSurface`. It names no capability, no support id, no catalog type and no element tag, and it does not depend on the signing package — `check:player-tool-boundaries` forbids even the string.

  The region's own layout stays here, because it is the card's geometry rather than the capability's: `MEDIA_REGION_*`, `clampMediaRegionPercent`, `mediaRegionPercentFromDrag` and `SectionCardSplitDivider`. The three `--pie-section-player-item-media-*` tokens keep their names — hosts set them and PIE-880 is in testing against them — but the registry now records the signing package as their owner.

  Two behaviours the old file documented are preserved and re-keyed generically, because both were load-bearing: the `onCatalogsChange` re-resolve with a resolve-once-on-subscribe, and the write-only-when-the-signature-changed guard. That guard is not an optimisation. Re-rendering the card re-applies `item` on `<pie-item-shell>`, which re-registers the item's catalogs, which makes the resolver emit again; one unconditional write per emission makes the cycle self-sustaining and Svelte aborts at its depth limit with the DOM half-applied.

  ## Contract changes

  `isVisibleInContext` is now optional on `ToolRegistration`, required for the two toolbar activations and rejected only when present and not a function. A region capability has no toolbar presence to be relevant to, and the question it would answer — is there anything to show here — is `requiresAuthoredContent`. A registration that omits it is never returned by `getVisibleTools`. Callers that invoke it on a registration they wrap need `?.` — the one in-repo case was a demo decorator.

  `applyMediaFragment` reached the public surface through `sign-language-cards.js`; it is now exported from `services/catalog-media.js` directly, along with `isSafeMediaSrc`, `normalizeMediaSources`, `normalizeMediaFragment` and `trimmedOrUndefined` — the validators any capability package needs to read a media payload. The signing-specific exports (`SIGN_LANGUAGE_CATALOG_TYPE`, `AMERICAN_SIGN_LANGUAGE`, `describeSignLanguage`, `isSignLanguageCard`, `matchesRequestedSignLanguage`, `resolveSignLanguageMedia`, `SignLanguageMedia`) move to the new package.

  `packages/players-shared`'s `SignLanguageCardPayload` stays. It is authored wire data alongside `CatalogCard`, and a published shape for a standard support id is not a core dependency on a capability — the same argument that exempts `pnp-standard-features.ts`.

  ## Behaviour

  Unchanged, and that is the whole point. PIE-880 is in testing, so the guard is that its specs pass with import-path edits and **no assertion changes**: `section-player-sign-language-region.spec.ts` and `pie881-imported-asl-integration.spec.ts` (14 specs, including the re-registration-loop and keyboard-divider cases), plus the unit tests, now split between `sign-language-content.test.ts` in the new package and the sizing half left behind.

  `check:fixed-versioning` treated a 404 from npm as a failure, so adding any publishable package broke it. A never-published package is now reported and excluded from the version-sequence comparison; a network or auth failure still stops the gate, because "cannot tell" must not read as "fine".

- 13cfc61: `splitPaneMinRegionWidth` now bounds the region, not the grid track it sits in.

  Each pane spends `0.5rem` on each side as margin rather than padding, so the
  gutter sits outside its scroll box. The bound was computed against the track, so
  a host asking for 280px to keep a passage legible got a 280px track holding a
  264px region, and the shortfall grows with the gutter. The gutter is now measured off the pane and added to the track
  the percentage has to reach, so the region is the width that was asked for.

  Hosts setting this get a slightly wider minimum than before, which is the width
  they configured. A host that tuned the value against the old behaviour and wants
  the previous geometry should reduce it by the pane gutter (16px by default).

- 3972f16: **Breaking for capability packages.** `ToolSurfaceRenderResult.sync` takes the current render context: `sync?: (context: ToolSurfaceRenderContext) => void`.

  It took no argument, so a registration had nothing to read but the context captured when it rendered. A host reconciles surface capabilities by `toolId` and calls `sync` rather than remounting — a `<video>` recreated mid-playback restarts the recording — so `sync` is the _only_ path a re-resolve has to an element already on screen, and with a captured context it re-applied the values the host already had. Two live consequences: a signed alternate re-resolved to a different recording (a `signLang` parameter change, or a catalog registering after first paint) left the learner watching the previous one, and a host calling `updateAssessment(...)` mid-session left the annotation gateway wired to the previous coordinator. Both were silent.

  Update a registration by reading the parameter instead of the closure:

  ```diff
  -const applyProps = () => {
  -  element.media = context.content;
  +const applyProps = (current: ToolSurfaceRenderContext) => {
  +  element.media = current.content;
   };
  -applyProps();
  +applyProps(context);
   return { element, sync: applyProps };
  ```

  ## Host surfaces a region capability can actually reach

  `section-overlay` gated every capability on `decideToolPolicy`, whose candidates are seeded only from `tools.placement` — and placing an `activation: "region"` capability is a `tools.unplaceableActivation` error at `error` severity. A capability that is only ever a region was therefore unreachable on that surface in both directions, and the mechanism worked for exactly the one capability that motivated it, which also has a toolbar activation. Region capabilities are now gated on `decideFeaturePolicy`, matching the item-media surface; placement-driven ones keep the placement question, which is where their candidacy comes from.

  `item-media` now awaits `ensureToolModuleLoaded` before mounting, so a capability registered through the documented lazy module-loader path renders instead of silently missing its element. This costs a capability that registers its element eagerly one microtask.

  `requiresAuthoredContent` is resolvable only on a surface the host renders per item or per passage. `CatalogOwnerContext` names an item model or a passage and never a section, because a DRD resource pairs with content rather than with a container — so `section-overlay` now declines a capability declaring one, with a console warning, instead of mounting it with `content: undefined`. That is documented on the contract; `resolve` must also be synchronous and return JSON-serializable content, both of which hosts already relied on and neither of which was stated.

  ## Item media region lifecycle

  Three fixes in `SectionItemCard`, all reachable by toggling an accommodation at runtime:
  - **Losing the last grant destroys the region, and the mount effect treated a missing anchor as "nothing to do."** The capability's `destroy()` never ran, so a detached `<video>` kept playing audio, and its entry stayed in the mounted map — so the next grant found an "existing" mount that was no longer in the document and the region stayed blank for the rest of the session. It now tears down, matching what the section-overlay surface already did.
  - **The region and its keyboard-focusable resize divider followed the grant count, not what mounted.** `renderSurface` returning `null` is a legitimate answer — a host that remapped the element tag through `toolTagMap` to one it never defined takes that path — which produced an empty 34% column with a handle dividing nothing. Both now follow the mounted count.
  - **Both surface anchors are `display: contents`.** They were always-present elements generating their own box: the overlay anchor as a permanent flex item shifting `gap` and child-index selectors, the media anchor breaking any `height: 100%` chain between the region and the capability's element.

  ## Guarantee that was asserted but not enforced

  `UNIVERSAL_SUPPORTS_PRESET`'s exclusion of content-dependent accommodations was a hardcoded `not.toContain("signLanguage")`, with a comment deferring the declaration-driven form to the step that has now landed. It reads `registry.getContentDependentSupportIds()`, which had no caller outside its own unit test, and a second assertion covers the other half: no packaged registration declares a content dependency, so a twelfth one could not pass by being invisible to the first check.

  ## PNP debugger

  Region capabilities no longer get per-level placement toggles or an "all available tools" entry. Clicking one wrote config that fails `tools.unplaceableActivation` at `error` severity, and the "visible" marker beside it read a placement-scoped decision a region capability is never in — so it reported "not visible" while the capability was correctly rendering. Rows show `host surface (not placed)` and, for a content-dependent capability, what has to be authored, which is what `contentDependencyDescription` was added for.

- Updated dependencies [35f1cc9]
- Updated dependencies [c5fbf21]
- Updated dependencies [c4c3aca]
- Updated dependencies [2b015a9]
- Updated dependencies [411b2cd]
- Updated dependencies [f0d5802]
- Updated dependencies [f588924]
- Updated dependencies [3f6e33a]
- Updated dependencies [3972f16]
- Updated dependencies [5183654]
- Updated dependencies [c59396b]
  - @pie-players/pie-assessment-toolkit@0.3.65
  - @pie-players/pie-item-player@0.3.65
  - @pie-players/pie-players-shared@0.3.65
  - @pie-players/pie-default-tool-loaders@0.3.65
  - @pie-players/pie-context@0.3.65

## 0.3.64

### Patch Changes

- acee584: `onCatalogsChange` on the catalog resolver and the toolkit coordinator, replacing a timed retry in the item card's signing region.

  A reader that _renders_ a catalog card has to answer "is there content for this item" before the catalogs exist: registration is driven by an item shell's mount event, which lands after a card rendered alongside that item has already computed its first answer. TTS never hit this because it resolves by DOM lookup at the moment it speaks. The signing region did, and it compensated with a bounded retry — 20 attempts, 50 ms apart — after which it stopped for good. No budget is right for that: a second is too short when element bundles load slowly, and running out of it left an eligible learner with no signing video and nothing logged. An accommodation that fails this way is invisible to everyone except the person who needed it.

  `AccessibilityCatalogResolver.onCatalogsChange(listener)` now reports registrations and removals, with `ToolkitCoordinator.onCatalogsChange` delegating to it exactly as `onPolicyChange` delegates to the policy engine. The event names what changed (`scoped-registered`, `scoped-removed`, `item-added`, `item-cleared`) and carries the owner context for the scoped reasons, but no resolved cards: listeners re-query with their own lookup context, which keeps the resolver free of assumptions about who is reading. It fires after the mutation, so re-querying from a listener sees the new state. Subscriber errors are swallowed and dispatch iterates a copy of the listener set, so one bad listener can neither break registration nor cause its neighbours to be skipped.

  `SectionItemCard` holds the resolved alternate in state and rewrites it from that stream **only when the resolved value actually changes**, rather than bumping a version counter a `$derived` reads. The counter is the pattern this file already uses for `onPolicyChange`, and for policy it is fine, but for catalogs it closes a feedback loop. Re-rendering the card re-applies the `item` prop on `<pie-item-shell>`, whose registration effect re-runs and re-registers the item's catalogs, which makes the resolver emit again. One unconditional write per emission is enough to make that cycle self-sustaining: measured 1000 register/unregister rounds per item before Svelte aborted the update at its depth limit — and an aborted update leaves the DOM half-applied, so the media region mounted while the container it lives in never got its side-by-side layout. It was not confined to signing either; any page with the toolkit hit it, including TTS demos with no signing content, because every card subscribes.

  Comparing before writing breaks the cycle at the only point where neither side has to know about the other: a re-registration that changes nothing resolves to the same value and stops there. The comparison is structural, because each resolution builds a fresh object and identity would report a change every time.

  `onCatalogsChange` is required on the coordinator interface rather than optional. It ships with its only consumer, so there are no pre-existing host stubs to stay assignable to, and `AGENTS.md` rules out internal-API compatibility shims without a documented exception.

  Any future region rendering a catalog card — a transcript region, braille, simplified language — subscribes instead of adding a second retry loop, and should guard its writes the same way for the same reason.

  Still latent underneath: `<pie-item-shell>` re-dispatches registration whenever its `item` prop is re-applied, even when the value is unchanged, so any future source of card re-renders will re-register catalogs and re-attach session listeners. Harmless now that nothing feeds it in a cycle, and worth a guard on the shell's side independently.

- c811bf2: `<pie-item-shell>` and `<pie-passage-shell>` now dispatch `pie-register` only when the registration's own values change, and `pie-unregister` only on teardown.

  Both shells dispatched registration from the effect that attached their listeners, with `pie-unregister` in that effect's cleanup — so every re-run announced a teardown and a rebuild of state that had not moved. The runtime takes those announcements literally: a `pie-register` unregisters and re-registers the content's accessibility catalogs, re-runs `sectionEngine.register`, and re-notifies the section controller. Between the unregister and the register, content the learner is looking at has no catalogs at all.

  It was also the far half of a cycle. Any reader that re-renders in response to a catalog change re-applies a shell's props, which re-registers, which changes catalogs again. That shipped once and was measured at roughly a thousand rounds per item, ending in Svelte abandoning the update at its depth limit with the DOM half-applied — and every assertion about the rendered output passed while it was happening, because the elements were present; only the classes and grid columns the aborted update never reached were wrong. The reader was fixed on its own side; this is the half that stops the next one from re-opening the circuit.

  Listener attachment now depends on `host` alone, which in the item shell is also what makes the session dedupe state outlive a prop change instead of being rebuilt — and forgetting what it had already forwarded — on each one. The dispatch decision moved to `createShellRegistrationDispatcher` in `components/shared/shell-registration.ts`, shared by both shells: it compares `kind`, `host`, `itemId`, `canonicalItemId`, `contentKind` and `item` against what was last dispatched, `item` by identity, because the churn being guarded against re-applies the same object while a genuinely new item object means content whose catalogs may differ. No unregister precedes that re-register: both registration paths in the toolkit are keyed by element and replace what is there, so the unregister only ever created the gap.

  Teardown replays the identity it registered under rather than reading the current props, since by then the props may already describe the replacement.

  `packages/section-player/tests/section-player-item-shell-registration.spec.ts` counts the events per content id and kind on demo pages: one register per mounted shell, zero unregisters while mounted, and replaced content that re-registers without an unregister in between.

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

- 0dcec2e: Remove `SignLanguageExtractor`. A signed alternate is a catalog card, authored or imported, never lifted out of item markup at render time.

  The extractor mirrored `SSMLExtractor` for signing: it found `[data-sign-language]` video regions in an item's markup, prompts and choice labels, turned each into a `sign-language` card, removed the video from the visible content and docked the card via `data-catalog-idref`. Section-player ran it on every item card mount.

  Nothing produced that inline form. The Learnosity transform in `pie-api-aws` writes `accessibilityCatalogs` directly, and signing is new enough in PIE that no legacy content carries a video inline — the attribute's only producer was this repo's own demo. The symmetry with `SSMLExtractor` was the whole case for it, and it does not hold: inline `<speak>` is real authored content PIE does not control.

  It also failed in the wrong direction. Extraction needed `DOMParser`, so under SSR it no-opped, and a parse error took the same path — in both cases the `<video>` stayed in the visible prompt and rendered to every learner, granted the accommodation or not. A card cannot leak that way, because it was never in the content. Its synthesized catalog ids were positional (`auto-sign-prompt-q1-0`), so inserting a signing region renumbered the reference docking another one.

  Breaking for anyone importing `SignLanguageExtractor`, `SIGN_LANGUAGE_ATTRIBUTE` or `SignLanguageExtractionResult` from `@pie-players/pie-assessment-toolkit`, and for `prepareSignLanguageItem` from section-player's shared components: author the card on `accessibilityCatalogs` instead, at item or model level. Resolution, gating and rendering are unchanged — `collectSignLanguageCatalogRefs` reads the same three places catalogs hang off an entity as it always did. `SSMLExtractor` is untouched.

- Updated dependencies [82118ce]
- Updated dependencies [9b2f37d]
- Updated dependencies [acee584]
- Updated dependencies [9b2f37d]
- Updated dependencies [5749bc1]
- Updated dependencies [bb1a90b]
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
  - @pie-players/pie-item-player@0.3.64
  - @pie-players/pie-default-tool-loaders@0.3.64
  - @pie-players/pie-context@0.3.64

## 0.3.63

### Patch Changes

- @pie-players/pie-default-tool-loaders@0.3.63
- @pie-players/pie-assessment-toolkit@0.3.63
- @pie-players/pie-context@0.3.63
- @pie-players/pie-item-player@0.3.63
- @pie-players/pie-players-shared@0.3.63

## 0.3.62

### Patch Changes

- a1edde5: Minify and code-split the assessment toolkit custom-element bundles. The three CE artifacts are now produced by a single bundler invocation that shares code through `dist/components/chunks/`, so the Svelte runtime, services layer, and policy engine are no longer duplicated per artifact, and `SectionToolBar` no longer inlines a second copy of `ItemToolBar`. Splitting also restores the lazy `speech-rule-engine` boundary that `math-speech.ts` already asked for: it moves to a chunk fetched only when math speech runs, instead of being flattened into the eager bundle. Eager CE bytes drop from 1,993 KB to 346 KB, and the section player's main bundle drops from roughly 2.6 MB to 1.4 MB. Entry filenames, the `exports` map, and per-entrypoint custom-element registration side effects are unchanged.
- 3b4e461: Keep every runtime dependency external in the assessment toolkit's custom-element build, and stop publishing sourcemaps.

  Inlining a dependency into a prebuilt custom-element chunk creates a copy a consumer's bundler cannot deduplicate, because its module id is the chunk file rather than the dependency's path in `node_modules`. `speech-rule-engine` was reaching the section player twice for exactly that reason — once through `services/tts/math-speech.js` and once inside the prebuilt chunk — about 1.3 MB of duplicate payload. Externalizing the manifest's dependencies collapses that to one copy. It asks nothing new of consumers: these artifacts already emitted bare `@pie-players/*` specifiers, so they always required a bundler or an import map.

  Publishable packages ship only `dist`, so a usable sourcemap also required `inlineSources`, which embedded every TypeScript source into the tarball. That cost roughly 2.5 MB across the tsc-built packages while every Vite-built package in the repo already shipped none. Sourcemaps are now off everywhere.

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
  - @pie-players/pie-item-player@0.3.62
  - @pie-players/pie-default-tool-loaders@0.3.62
  - @pie-players/pie-context@0.3.62

## 0.3.61

### Patch Changes

- @pie-players/pie-assessment-toolkit@0.3.61
- @pie-players/pie-context@0.3.61
- @pie-players/pie-default-tool-loaders@0.3.61
- @pie-players/pie-item-player@0.3.61
- @pie-players/pie-players-shared@0.3.61

## 0.3.60

### Patch Changes

- 6a18740: Fall back to the theme-aware `--pie-background-dark` token for split-pane passage and item pane backgrounds so the panes follow dark themes and color schemes when the host passage-player does not set `--pie-passage-header-background`.
  - @pie-players/pie-assessment-toolkit@0.3.60
  - @pie-players/pie-context@0.3.60
  - @pie-players/pie-default-tool-loaders@0.3.60
  - @pie-players/pie-item-player@0.3.60
  - @pie-players/pie-players-shared@0.3.60

## 0.3.59

### Patch Changes

- Add an opt-in `nds-icons` flag so hosts can render the vendored `<nds-icon-button>` per environment. Enable it with the `nds-icons` attribute on a section-player element (`<pie-section-player-splitpane nds-icons={true}>`, and likewise on `-vertical`, `-tabbed`, and `-base`) or via `runtime.ndsIcons: true`. When on, the toolbar tool buttons, the calculator shell controls, the inline-TTS play/pause trigger, and the section scroll-hint render as NDS icon buttons; the flag flows through the toolkit runtime context. It defaults to off, so unless a host explicitly opts in these controls render as plain `<button>`s.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.59
  - @pie-players/pie-default-tool-loaders@0.3.59
  - @pie-players/pie-context@0.3.59
  - @pie-players/pie-item-player@0.3.59
  - @pie-players/pie-players-shared@0.3.59

## 0.3.58

### Patch Changes

- 8df52bf: Add an opt-in allow-list for executable element packages. The default policy mode requires exact versions without build metadata so legacy IIFE bundle separators cannot be injected. Existing hosts that omit the policy retain their current loading behavior.
- Updated dependencies [8df52bf]
- Updated dependencies [d5cc905]
  - @pie-players/pie-players-shared@0.3.58
  - @pie-players/pie-item-player@0.3.58
  - @pie-players/pie-assessment-toolkit@0.3.58
  - @pie-players/pie-default-tool-loaders@0.3.58
  - @pie-players/pie-context@0.3.58

## 0.3.57

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.57
  - @pie-players/pie-context@0.3.57
  - @pie-players/pie-default-tool-loaders@0.3.57
  - @pie-players/pie-item-player@0.3.57
  - @pie-players/pie-players-shared@0.3.57

## 0.3.56

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.56
  - @pie-players/pie-context@0.3.56
  - @pie-players/pie-default-tool-loaders@0.3.56
  - @pie-players/pie-item-player@0.3.56
  - @pie-players/pie-players-shared@0.3.56

## 0.3.55

### Patch Changes

- Updated dependencies [7f45877]
  - @pie-players/pie-players-shared@0.3.55
  - @pie-players/pie-item-player@0.3.55
  - @pie-players/pie-assessment-toolkit@0.3.55
  - @pie-players/pie-default-tool-loaders@0.3.55
  - @pie-players/pie-context@0.3.55

## 0.3.54

### Patch Changes

- f44aa3b: Add a section-player runtime backend resolver so hosts can configure item-player delivery backends once and have embedded items receive concrete per-item backend identities.
- 1748ed5: Add namespaced backend delivery and authoring support, including server-backed model refresh, authoring load/save/release and media hooks, and indirect section/assessment runtime configuration for item backends.
- Updated dependencies [1748ed5]
- Updated dependencies [bead424]
  - @pie-players/pie-item-player@0.3.54
  - @pie-players/pie-assessment-toolkit@0.3.54
  - @pie-players/pie-default-tool-loaders@0.3.54
  - @pie-players/pie-context@0.3.54
  - @pie-players/pie-players-shared@0.3.54

## 0.3.53

### Patch Changes

- ee6c081: Add the initial PIE theme token registry contract, source-usage gate, theme parity checks, compatibility fallback chains, and broad theming accessibility planning artifacts for safer host theme overrides.
  - @pie-players/pie-item-player@0.3.53
  - @pie-players/pie-default-tool-loaders@0.3.53
  - @pie-players/pie-assessment-toolkit@0.3.53
  - @pie-players/pie-context@0.3.53
  - @pie-players/pie-players-shared@0.3.53

## 0.3.52

### Patch Changes

- 905080d: Add a runtime TTS highlight target resolver so hosts can remap spoken ranges to visible highlight targets while PIE Players keeps default identity highlighting, painting, and cleanup.
- 017f5a9: Treat identity-only PIE element session echoes as metadata-only updates so restored sessions do not emit learner response data changes, while preserving explicit response clears and derived session state updates.
- c2ac471: Default section-player passage and question card title color to the themed `--pie-text` variable (with `--pie-header-text` still an opt-in host override) so card titles stay legible across DaisyUI dark and high-contrast themes instead of being stuck at a hardcoded near-black.
- Updated dependencies [905080d]
- Updated dependencies [017f5a9]
  - @pie-players/pie-assessment-toolkit@0.3.52
  - @pie-players/pie-players-shared@0.3.52
  - @pie-players/pie-default-tool-loaders@0.3.52
  - @pie-players/pie-item-player@0.3.52
  - @pie-players/pie-context@0.3.52

## 0.3.51

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.51
  - @pie-players/pie-context@0.3.51
  - @pie-players/pie-default-tool-loaders@0.3.51
  - @pie-players/pie-item-player@0.3.51
  - @pie-players/pie-players-shared@0.3.51

## 0.3.50

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.50
  - @pie-players/pie-context@0.3.50
  - @pie-players/pie-default-tool-loaders@0.3.50
  - @pie-players/pie-item-player@0.3.50
  - @pie-players/pie-players-shared@0.3.50

## 0.3.49

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.49
  - @pie-players/pie-context@0.3.49
  - @pie-players/pie-item-player@0.3.49
  - @pie-players/pie-players-shared@0.3.49
  - @pie-players/pie-tool-annotation-toolbar@0.3.49
  - @pie-players/pie-tool-calculator-desmos@0.3.49
  - @pie-players/pie-tool-text-to-speech@0.3.49
  - @pie-players/pie-tool-tts-inline@0.3.49

## 0.3.48

### Patch Changes

- 3a95675: Remove the separate `@pie-players/pie-toolbars` facade package. Section player now imports toolbar custom-element registration entrypoints directly from `@pie-players/pie-assessment-toolkit/components/item-toolbar-element` and `@pie-players/pie-assessment-toolkit/components/section-toolbar-element`.
- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [0c20d0f]
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.48
  - @pie-players/pie-item-player@0.3.48
  - @pie-players/pie-assessment-toolkit@0.3.48
  - @pie-players/pie-context@0.3.48
  - @pie-players/pie-tool-annotation-toolbar@0.3.48
  - @pie-players/pie-tool-calculator-desmos@0.3.48
  - @pie-players/pie-tool-text-to-speech@0.3.48
  - @pie-players/pie-tool-tts-inline@0.3.48

## 0.3.47

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.47
  - @pie-players/pie-context@0.3.47
  - @pie-players/pie-item-player@0.3.47
  - @pie-players/pie-players-shared@0.3.47
  - @pie-players/pie-tool-annotation-toolbar@0.3.47
  - @pie-players/pie-tool-calculator-desmos@0.3.47
  - @pie-players/pie-tool-text-to-speech@0.3.47
  - @pie-players/pie-tool-tts-inline@0.3.47
  - @pie-players/pie-toolbars@0.3.47

## 0.3.46

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.46
  - @pie-players/pie-context@0.3.46
  - @pie-players/pie-item-player@0.3.46
  - @pie-players/pie-players-shared@0.3.46
  - @pie-players/pie-tool-annotation-toolbar@0.3.46
  - @pie-players/pie-tool-calculator-desmos@0.3.46
  - @pie-players/pie-tool-text-to-speech@0.3.46
  - @pie-players/pie-tool-tts-inline@0.3.46
  - @pie-players/pie-toolbars@0.3.46

## 0.3.45

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
- Updated dependencies [fd140a3]
  - @pie-players/pie-assessment-toolkit@0.3.45
  - @pie-players/pie-context@0.3.45
  - @pie-players/pie-item-player@0.3.45
  - @pie-players/pie-players-shared@0.3.45
  - @pie-players/pie-tool-annotation-toolbar@0.3.45
  - @pie-players/pie-tool-calculator-desmos@0.3.45
  - @pie-players/pie-tool-text-to-speech@0.3.45
  - @pie-players/pie-tool-tts-inline@0.3.45
  - @pie-players/pie-toolbars@0.3.45

## 0.3.44

### Patch Changes

- Lockstep release covering develop since 0.3.42:
  - PIE-548: Integrate `<nds-icon-button>` for the calculator icon in `ItemToolBar`.
  - PIE-565: Add `splitPaneInitialPassageWidth` prop to section-player layout components (split-pane / tabbed / vertical).
  - PIE-553: Section-demos keyboard-navigation demo page; align `partLabels` default with KC.
  - Test stability: audit and wire package test coverage; stabilize item-source-editor and section TTS e2e flows; keep item-player test mocks in sync.

  Note: 0.3.43 was published manually from feat/PIE-546 without merging back to develop. This release re-issues the develop branch onto npm at 0.3.44 and brings local manifests back in sync with the published lockstep version.

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.44
  - @pie-players/pie-context@0.3.44
  - @pie-players/pie-item-player@0.3.44
  - @pie-players/pie-players-shared@0.3.44
  - @pie-players/pie-tool-annotation-toolbar@0.3.44
  - @pie-players/pie-tool-calculator-desmos@0.3.44
  - @pie-players/pie-tool-text-to-speech@0.3.44
  - @pie-players/pie-tool-tts-inline@0.3.44
  - @pie-players/pie-toolbars@0.3.44

## 0.3.42

### Patch Changes

- 6496dda: Add host tool context resolvers so integrations can attach per-item render params, such as calculator type, after policy and PNP gates but without overriding packaged tool registrations.
- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [6496dda]
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.42
  - @pie-players/pie-context@0.3.42
  - @pie-players/pie-item-player@0.3.42
  - @pie-players/pie-players-shared@0.3.42
  - @pie-players/pie-tool-annotation-toolbar@0.3.42
  - @pie-players/pie-tool-calculator-desmos@0.3.42
  - @pie-players/pie-tool-text-to-speech@0.3.42
  - @pie-players/pie-tool-tts-inline@0.3.42
  - @pie-players/pie-toolbars@0.3.42

## 0.3.41

### Patch Changes

- Apply the section-player focus ring consistently to passage content and the split-pane divider without restoring player-owned focus placement behavior.
- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.41
  - @pie-players/pie-context@0.3.41
  - @pie-players/pie-item-player@0.3.41
  - @pie-players/pie-players-shared@0.3.41
  - @pie-players/pie-tool-annotation-toolbar@0.3.41
  - @pie-players/pie-tool-calculator-desmos@0.3.41
  - @pie-players/pie-tool-text-to-speech@0.3.41
  - @pie-players/pie-tool-tts-inline@0.3.41
  - @pie-players/pie-toolbars@0.3.41

## 0.3.40

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [3a167a8]
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.40
  - @pie-players/pie-assessment-toolkit@0.3.40
  - @pie-players/pie-context@0.3.40
  - @pie-players/pie-item-player@0.3.40
  - @pie-players/pie-tool-annotation-toolbar@0.3.40
  - @pie-players/pie-tool-calculator-desmos@0.3.40
  - @pie-players/pie-tool-text-to-speech@0.3.40
  - @pie-players/pie-tool-tts-inline@0.3.40
  - @pie-players/pie-toolbars@0.3.40

## 0.3.39

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [0072fad]
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.39
  - @pie-players/pie-players-shared@0.3.39
  - @pie-players/pie-context@0.3.39
  - @pie-players/pie-item-player@0.3.39
  - @pie-players/pie-tool-annotation-toolbar@0.3.39
  - @pie-players/pie-tool-calculator-desmos@0.3.39
  - @pie-players/pie-tool-text-to-speech@0.3.39
  - @pie-players/pie-tool-tts-inline@0.3.39
  - @pie-players/pie-toolbars@0.3.39

## 0.3.38

### Patch Changes

- ef29724: Rename generic QTI policy APIs and diagnostics to PNP/profile terminology, including the built-in policy source, default enforcement helpers, provenance tags, and required-tool diagnostics.

  Enhance the editable PNP debugger and section demos so hosts can exercise all available tools and PNP/profile enforcement behavior end-to-end.

- c8d46d7: Remove PIE-owned focus-placement APIs and automatic section navigation focus movement.

  This is a breaking cleanup for pre-1.0 hosts: `pie-item-player.focusFirst()`, section-player layout `focusStart()`, `SectionPlayerFocusPolicy.autoFocus`, `DEFAULT_FOCUS_POLICY`, and `resolveAutoFocusStrategy` are no longer exported. The shared `queryFirstFocusableDeep()` and `focusFirstFocusableInElement()` helpers were also removed; `FOCUSABLE_SELECTOR` and `isProgrammaticFocusTarget()` remain for focus-trap internals.

  Hosts should own skip links, landmarks, and page-level focus placement while section player preserves natural tab order into actionable controls.

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [f856362]
- Updated dependencies [ef29724]
- Updated dependencies [c8d46d7]
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.38
  - @pie-players/pie-assessment-toolkit@0.3.38
  - @pie-players/pie-item-player@0.3.38
  - @pie-players/pie-context@0.3.38
  - @pie-players/pie-tool-annotation-toolbar@0.3.38
  - @pie-players/pie-tool-calculator-desmos@0.3.38
  - @pie-players/pie-tool-text-to-speech@0.3.38
  - @pie-players/pie-tool-tts-inline@0.3.38
  - @pie-players/pie-toolbars@0.3.38

## 0.3.37

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [2818f93]
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.37
  - @pie-players/pie-context@0.3.37
  - @pie-players/pie-item-player@0.3.37
  - @pie-players/pie-players-shared@0.3.37
  - @pie-players/pie-tool-annotation-toolbar@0.3.37
  - @pie-players/pie-tool-calculator-desmos@0.3.37
  - @pie-players/pie-tool-text-to-speech@0.3.37
  - @pie-players/pie-tool-tts-inline@0.3.37
  - @pie-players/pie-toolbars@0.3.37

## 0.3.36

### Patch Changes

- 9ef211c: PIE-512 Phase D cleanup: drop prior `sectionId` / `attemptId` args from internal subscribe call sites; sharpen the migration narrative for typed integrations.

  This is a follow-up to `0.3.35` — same active-cohort contract, no functional behavior change. It cleans up internal code that was still passing the now-ignored args, and adds an explicit migration recipe for typed integrators.

  ### BREAKING CHANGE (re-stated from `0.3.35` for clarity)

  `coordinator.subscribeSectionEvents` / `subscribeItemEvents` / `subscribeSectionLifecycleEvents` no longer accept `sectionId` / `attemptId` arguments at the type level. The runtime silently ignores any extra unknown properties, so untyped or loosely-typed call sites continue to work, but **typed integrations that import `SectionEventSubscriptionArgs`, `SectionItemEventSubscriptionArgs`, or `SectionScopedEventSubscriptionArgs` directly and pass `sectionId` / `attemptId` will fail to compile against `>=0.3.35`.**

  #### What this changes for typed integrations

  | Before (`<0.3.35`)                                                                            | After (`>=0.3.35`)                                                                                                       |
  | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
  | `subscribeItemEvents({ sectionId, attemptId, listener })`                                     | `subscribeItemEvents({ listener })`                                                                                      |
  | Listener bound to one controller; manual re-subscribe needed on cohort change                 | Listener follows the active cohort automatically; single subscribe survives navigation                                   |
  | `subscribe*` was a no-op when called with an unknown `sectionId`                              | `subscribe*` throws if **no** active cohort exists; call it after the first `getOrCreateSectionController(...)` resolves |
  | Subscribing the same listener function with different filter args added a second subscription | Subscribing the same listener function replaces the prior subscription (filter args from the second call win)            |
  | Listener throws bubbled up to the dispatcher and could break fan-out                          | Listener throws are caught and `console.warn`-logged; fan-out to other listeners continues                               |

  #### Action required
  - **Drop** `sectionId` / `attemptId` from every `subscribeSectionEvents`, `subscribeItemEvents`, `subscribeSectionLifecycleEvents` call site. The args have no runtime effect under `>=0.3.35`.
  - **Move the subscribe call** to _after_ the first `getOrCreateSectionController(...)` resolves (rather than synchronously on `toolkit-ready`).
  - **Remove any re-subscribe-on-navigation logic.** A single subscribe call after the first controller-resolve is sufficient — the listener migrates automatically and gets a snapshot replay (`content-loaded` × N then `section-loading-complete`) on every cohort transition. **This is the most common breakage pattern**: hosts that previously detached and re-subscribed on every `toolkit-ready` (correct under the pre-Phase D pinned-subscription contract) will now observe **double snapshot replays** on every section navigation — once via Phase D auto-migration, then again from the manual re-subscribe. Listener handlers that are not strictly idempotent will fire twice (e.g. analytics `pageAction`s, increment counters that aren't Set-deduplicated, side-effecting hydration calls).
  - **For intentionally-pinned subscriptions to a non-active section** (e.g. a host UI that wants to keep watching section A while displaying B), use `coordinator.getSectionController({ sectionId, attemptId })` and subscribe directly on the controller handle via `controller.subscribe?.(...)`. That binding is pinned to one controller instance and does not migrate.
  - **Hand-rolled local structural types** that duplicate the public arg shape: drop the `sectionId` / `attemptId` properties from the local type so the local declaration matches the public contract. Otherwise the local type is misleadingly-wrong dead code at runtime.

  #### Concrete simplification example

  If your wrapper used the pre-Phase D detach-and-re-subscribe pattern on every `toolkit-ready` event:

  ```typescript
  public handleToolkitReady(event: Event): void {
    const coordinator = (event as CustomEvent).detail?.coordinator;
    if (!coordinator) return;

    // Pre-Phase D: rebind for the new section.
    this.controllerUnsubscribe?.();
    const itemUnsub = coordinator.subscribeItemEvents({
      sectionId: this.sectionId, // pinned to currently-displayed section
      listener: handleItemEvent,
    });
    const sectionUnsub = coordinator.subscribeSectionLifecycleEvents({
      sectionId: this.sectionId,
      listener: handleSectionEvent,
    });
    this.controllerUnsubscribe = () => { itemUnsub?.(); sectionUnsub?.(); };
  }
  ```

  …simplify to subscribe **once** and let Phase D follow the active cohort:

  ```typescript
  public handleToolkitReady(event: Event): void {
    const coordinator = (event as CustomEvent).detail?.coordinator;
    if (!coordinator) return;
    this.toolkitCoordinator = coordinator;

    // Phase D: subscribe once; the listener follows the active cohort
    // across all subsequent navigation. Bail if already subscribed.
    if (this.controllerUnsubscribe) return;

    const itemUnsub = coordinator.subscribeItemEvents({
      listener: handleItemEvent,
    });
    const sectionUnsub = coordinator.subscribeSectionLifecycleEvents({
      listener: handleSectionEvent,
    });
    this.controllerUnsubscribe = () => { itemUnsub?.(); sectionUnsub?.(); };
  }
  ```

  The full migration recipe with before/after code samples is in `packages/assessment-toolkit/README.md` under "Migrating from `<0.3.35`".

  ### Internal cleanup

  Drops `sectionId` / `attemptId` from:
  - `packages/section-player-tools-event-debugger/EventPanel.svelte` — local `ToolkitCoordinatorLike` structural type and the two coordinator subscribe call sites.
  - `packages/section-player-tools-session-debugger/SectionSessionPanel.svelte` — same shape.
  - `packages/section-player/tests/section-player-pie-512-cross-section-events.spec.ts` — the `EventPanelHandle` type and the in-page subscribe call sites.

  These were dead-args at runtime under Phase D — the runtime ignores them, but their presence was misleading: the local types claimed args that the public API no longer accepts, and any future maintainer copy-pasting from those panels would write code that's TS-broken against the public types. No test or behavior change; the cleanup is purely contract-shape hygiene.

  Also fixes a single overlooked `sectionId,` arg in `docs/section-player/client-architecture-tutorial.md` (post-0.3.35 doc-sweep straggler) and adds explicit migration notes to `packages/assessment-toolkit/README.md` and `packages/section-player/README.md`.

  ### Coverage

  No new tests — this is a code-shape cleanup of internal call sites. Coverage for the Phase D contract itself is in:
  - `packages/assessment-toolkit/tests/pie-512-phase-d-active-cohort-tracking.test.ts` (12 cases)
  - `packages/assessment-toolkit/tests/runtime/adapter/coordinator-bridge-cohort-handoff.test.ts` (3 cases)
  - `packages/assessment-toolkit/tests/pie-512-cross-section-event-delivery.test.ts` (3 cases)
  - `packages/section-player/tests/section-player-pie-512-cross-section-events.spec.ts` (Playwright e2e, narrow-viewport A→B→A traversal)

  All pass with the cleanup applied.

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [9ef211c]
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.36
  - @pie-players/pie-context@0.3.36
  - @pie-players/pie-item-player@0.3.36
  - @pie-players/pie-players-shared@0.3.36
  - @pie-players/pie-tool-annotation-toolbar@0.3.36
  - @pie-players/pie-tool-calculator-desmos@0.3.36
  - @pie-players/pie-tool-text-to-speech@0.3.36
  - @pie-players/pie-tool-tts-inline@0.3.36
  - @pie-players/pie-toolbars@0.3.36

## 0.3.35

### Patch Changes

- 286418e: fix(PIE-512): make `subscribeSectionEvents` follow the active section cohort across navigation (Phase D)

  Phase B/C addressed engine-side replay and same-section `updateInput` regressions but
  left a final residual flake: `coordinator.subscribeItemEvents` and
  `coordinator.subscribeSectionLifecycleEvents` bound a listener to the section
  controller that was active **at subscribe time**. A host that subscribes once
  on `toolkit-ready` and then navigates between sections — without re-subscribing
  — stayed pinned to the original controller and silently missed `content-loaded`
  / `section-loading-complete` events from the new cohort. Demos that remounted
  the layout custom element on navigation (via `{#key}` or equivalent) avoided
  the bug; a host that keeps the element persistent (the supported pattern) hit
  it on every cross-section navigation.

  ### What changes
  - `subscribeSectionEvents`, `subscribeItemEvents`, and
    `subscribeSectionLifecycleEvents` now bind to the toolkit's _active section
    cohort_ and automatically migrate across cohort transitions. On every
    migration the listener is detached from the old controller, attached to the
    new one, and replayed the new cohort's snapshot (`content-loaded` × N in
    registration order, then `section-loading-complete` if applicable) — the
    same ordering a fresh subscriber would have observed.
  - `subscribeSectionEvents` now throws when no active cohort exists; host code
    must call `getOrCreateSectionController(...)` at least once before
    subscribing. (`toolkit-ready` alone is not sufficient.) The typical
    pattern is a single subscribe right after the first
    `getOrCreateSectionController(...)` resolves — that subscription then
    follows all subsequent navigation without further wiring.
  - Subscribing the same listener function twice replaces the prior
    subscription (filter args from the second call win); the dedup key is
    listener identity alone, no per-section key.
  - A listener that throws is caught and `console.warn`-logged; the throw does
    not interrupt fan-out to other listeners (matches the
    `FrameworkErrorBus` isolation pattern).
  - `SectionEventSubscriptionArgs`, `SectionItemEventSubscriptionArgs`, and
    `SectionScopedEventSubscriptionArgs` no longer declare `sectionId?` /
    `attemptId?` properties. **Type-level breaking change** for consumers
    importing these types directly. Runtime tolerates extra unknown
    properties, so existing call sites that still pass `sectionId` /
    `attemptId` continue to run unchanged — the args are simply ignored
    and the subscription follows the active cohort.
  - `getSectionController({ sectionId, attemptId })` is **unchanged**; it is
    still keyed by id and remains the right call when reading state from
    inactive (persisted) sections.

  ### Why this is expected to be the final pass on PIE-512
  - Removes the only remaining subscribe-time staleness path. No new corner-case
    branches, no timing dependency, no flag — single canonical contract.
  - Coordinator-side dead code (`resolveSectionSubscriptionEntry`,
    `resolveSectionControllerForSubscription`,
    `detachSectionEventSubscriptionsForMapKey`, the listener-id /
    composite-key bookkeeping) is deleted; the active-cohort registry
    collapses subscription state to one Map keyed by listener identity.

  ### Coverage
  - `packages/assessment-toolkit/tests/pie-512-phase-d-active-cohort-tracking.test.ts`
    (new) — 12 coordinator-only synthetic-harness tests covering active-cohort
    binding, migration with replay, replay ordering, the no-active-cohort
    throw, listener throw isolation, snapshot-safe unsubscribe during
    fan-out, same-cohort `updateInput` no-op, re-entrant subscribe during
    migration replay, and contract tolerance of prior `sectionId` args.
  - `packages/assessment-toolkit/tests/runtime/adapter/coordinator-bridge-cohort-handoff.test.ts`
    (new) — bridge + real-`ToolkitCoordinator` integration test mirroring
    Darin's persistent-host wrapper pattern: `resolveSectionController(A) →
resolveSectionController(B)` migrates a coordinator-bound listener with
    replay, `bridge.dispose()` detaches, and stale token rollovers do not
    dispatch a duplicate `section-controller-resolved` core input.
  - `packages/assessment-toolkit/tests/pie-512-cross-section-event-delivery.test.ts`
    — pre-existing PIE-512 regression pins, with `sectionId` arg dropped to
    match the Phase D shape; the three tests still pin live delivery on
    cohort flips, A→B→A round-trips, and asymmetric multi-item replays.
  - `packages/assessment-toolkit/tests/toolkit-coordinator-section-events.test.ts`
    — cleanup pass: rewrote "replaces existing subscription" to pin
    listener-identity dedup, deleted "ambiguous without attempt id"
    (no longer reachable), dropped `sectionId` args from all subscribes.

  ### Pre-fix failure gate

  Before any production code changed, the new + edited tests were run against
  the pre-fix source: 10 of 17 targeted tests failed in the expected ways
  (ambiguous-section throws, missed migrations, no throw isolation, missing
  contract tolerance, missing bridge replay). The 7 that passed against
  pre-fix source pin orthogonal invariants (single-cohort replay ordering,
  dispose-detach, snapshot-safe iteration). All 27 pass against the Phase D
  implementation.

  ### Migration notes for type consumers

  If your code imports `SectionEventSubscriptionArgs`,
  `SectionItemEventSubscriptionArgs`, or `SectionScopedEventSubscriptionArgs`
  directly, drop the `sectionId?` / `attemptId?` properties from your call
  sites — the runtime ignores them. Hosts using local hand-rolled structural
  types (e.g. an Angular wrapper) need no changes at compile time and pick
  up the runtime fix automatically.

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [286418e]
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.35
  - @pie-players/pie-context@0.3.35
  - @pie-players/pie-item-player@0.3.35
  - @pie-players/pie-players-shared@0.3.35
  - @pie-players/pie-tool-annotation-toolbar@0.3.35
  - @pie-players/pie-tool-calculator-desmos@0.3.35
  - @pie-players/pie-tool-text-to-speech@0.3.35
  - @pie-players/pie-tool-tts-inline@0.3.35
  - @pie-players/pie-toolbars@0.3.35

## 0.3.34

### Patch Changes

- af850c0: fix(PIE-512): preserve controller lifecycle on same-section updateInput and always replay registry into resolved controller (Phase C)

  Phase B (released as `0.3.33`) replayed the engine's `RuntimeRegistry` into the
  new cohort's controller when the cohort flip resolved to a fresh controller —
  fixing the persistent-shell case. It left two related gaps that surfaced as
  intermittent regressions in the consumer's narrow-viewport (passage-only)
  flow:
  - `SectionController.initialize` ran `resetLifecycleTracking()` unconditionally,
    so any `updateInput` (which `ToolkitCoordinator.resolveExistingSectionController`
    always invokes when the engine resolves the existing controller) wiped
    `trackedRenderables`, `loadedRenderableKeys`, and `sectionLoadingComplete`.
    A subscriber that attached between the wipe and the next live event saw
    empty `runtimeState.loadedRenderables` and missed `content-loaded` /
    `section-loading-complete` for shells that were already mounted and
    loaded.
  - `SectionRuntimeEngine.initialize` only re-fed the registry into the
    controller when the resolved controller was a NEW instance
    (`resolved !== previousController`). Same-cohort `updateInput` resolves
    to the existing controller, so replay was skipped and the wipe above
    was not undone.

  Phase C closes both gaps:
  - `SectionController.initialize` now only calls `resetLifecycleTracking()`
    when the section identifier actually changes between the previous
    input and the next. Same-section refreshes preserve lifecycle state.
  - `SectionController.handleContentRegistered` and `handleContentLoaded`
    short-circuit on already-tracked / already-loaded renderable keys —
    no duplicate `content-loaded` emit, no spurious re-evaluation of
    `section-loading-complete`, and the engine's replay stays safe to
    run on every `initialize` call.
  - `SectionRuntimeEngine.initialize` drops the
    `resolved !== previousController` gate and unconditionally re-feeds
    the registry into the resolved controller. Combined with the
    controller-side idempotence above, the replay is a true no-op when
    the controller already knows about the registered shells, and a
    recovery seeding when an `updateInput` cohort refresh has wiped
    state.

  Coverage:
  - `packages/section-player/tests/section-controller-pie-512-phase-c.test.ts` —
    five new Bun unit tests pinning the controller-side invariants
    (no wipe on same-section `updateInput`; idempotent register / load;
    late subscriber on same-section `updateInput` observes preserved
    `runtimeState`).
  - `packages/assessment-toolkit/tests/pie-512-persistent-shell-cohort-handoff.test.ts` —
    new same-controller engine integration test covering the
    drop-the-gate change.
  - The existing PIE-512 cross-section A → B → A Playwright spec
    continues to pass unchanged. End-to-end coverage of the
    same-cohort `updateInput` path is intentionally left to the
    engine integration test (under `@happy-dom`) which exercises
    the exact engine→controller seam where the bug lived; a
    Playwright spec that drives a second `engine.initialize`
    imperatively from `page.evaluate` (mirroring the real
    consumer's plain-HTML pattern) is a useful follow-up but is
    not required for this fix.

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [af850c0]
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.34
  - @pie-players/pie-context@0.3.34
  - @pie-players/pie-item-player@0.3.34
  - @pie-players/pie-players-shared@0.3.34
  - @pie-players/pie-tool-annotation-toolbar@0.3.34
  - @pie-players/pie-tool-calculator-desmos@0.3.34
  - @pie-players/pie-tool-text-to-speech@0.3.34
  - @pie-players/pie-tool-tts-inline@0.3.34
  - @pie-players/pie-toolbars@0.3.34

## 0.3.33

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [70612af]
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.33
  - @pie-players/pie-context@0.3.33
  - @pie-players/pie-item-player@0.3.33
  - @pie-players/pie-players-shared@0.3.33
  - @pie-players/pie-tool-annotation-toolbar@0.3.33
  - @pie-players/pie-tool-calculator-desmos@0.3.33
  - @pie-players/pie-tool-text-to-speech@0.3.33
  - @pie-players/pie-tool-tts-inline@0.3.33
  - @pie-players/pie-toolbars@0.3.33

## 0.3.32

### Patch Changes

- 0355143: Fix PIE-512: replay `content-loaded` events for late subscribers after
  cohort transitions.

  `ToolkitCoordinator.subscribeSectionEvents` already replays a single
  `section-loading-complete` event to subscribers that attach after a
  controller finishes loading, but had no equivalent for the per-renderable
  `content-loaded` events that fire earlier in the sequence. Consumers that
  attached their listeners after the section player had bootstrapped (e.g.
  wrapper hosts that subscribe in response to `pie-section-controller-ready`,
  or hosts navigating across asymmetric sections in a narrow split-pane
  layout where the controller is recreated per cohort) silently missed every
  `content-loaded` event for renderables that had already loaded.

  The coordinator now replays one synthesized `content-loaded` event per
  renderable reported as loaded by the controller's runtime state, in
  registration order, immediately before the existing
  `section-loading-complete` replay. The replay is strict: only renderables
  explicitly reported in `runtimeState.loadedRenderables` are replayed, so
  synthetic test harnesses and older controllers that don't populate the
  field stay on the existing single-replay path.

  `SectionControllerRuntimeState` gains an optional
  `loadedRenderables: ReadonlyArray<{ itemId; canonicalItemId; contentKind }>`
  field, populated by `SectionController.getRuntimeState` from
  `loadedRenderableKeys` ∩ `trackedRenderables` in registration order. The
  field is purely additive; existing consumers that ignore it are
  unaffected.

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [0355143]
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.32
  - @pie-players/pie-context@0.3.32
  - @pie-players/pie-item-player@0.3.32
  - @pie-players/pie-players-shared@0.3.32
  - @pie-players/pie-tool-annotation-toolbar@0.3.32
  - @pie-players/pie-tool-calculator-desmos@0.3.32
  - @pie-players/pie-tool-text-to-speech@0.3.32
  - @pie-players/pie-tool-tts-inline@0.3.32
  - @pie-players/pie-toolbars@0.3.32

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
  - @pie-players/pie-assessment-toolkit@0.3.31
  - @pie-players/pie-players-shared@0.3.31
  - @pie-players/pie-context@0.3.31
  - @pie-players/pie-item-player@0.3.31
  - @pie-players/pie-tool-annotation-toolbar@0.3.31
  - @pie-players/pie-tool-calculator-desmos@0.3.31
  - @pie-players/pie-tool-text-to-speech@0.3.31
  - @pie-players/pie-tool-tts-inline@0.3.31
  - @pie-players/pie-toolbars@0.3.31

## 0.3.30

### Patch Changes

- 96b66d1: Ship the framework-side focus contract for Skip-to-Main (PIE-102).
  - Promote `<pie-section-player-passage-card>` and `<pie-section-player-item-card>` to public focus targets: each custom element now carries `tabindex="-1"`, `role="region"`, and `aria-labelledby` pointing at its heading, plus a `:focus-visible` outline scoped to the tag so the indicator wraps the whole card box. The inner `data-section-item-card` div remains as an internal hook.
  - Replace `SectionPlayerFocusPolicy.autoFocusFirstItem: boolean` with `SectionPlayerFocusPolicy.autoFocus: 'none' | 'start-of-content' | 'current-item'` (default `'start-of-content'`). The strategy governs both mount and navigation focus moments: `start-of-content` focuses the passage when present else the first item card; `current-item` focuses the newly-active `pie-section-player-item-card[is-current]` for stacked/list layouts; `none` disables framework-driven focus movement entirely.
  - Keep `autoFocusFirstItem` as a deprecated alias (`true` → `'start-of-content'`, `false` → `'none'`) with a one-time console warning. Existing hosts continue to work unchanged.
  - Expose a `focusStart(): boolean` imperative method on `pie-section-player-splitpane`, `pie-section-player-vertical`, `pie-section-player-tabbed`, `pie-section-player-kernel-host`, and `pie-section-player-base`. It always focuses start-of-content and is the escape hatch hosts call from Skip-to-Main handlers — strategy-agnostic by design.
  - Export `DEFAULT_FOCUS_POLICY`, `SectionPlayerAutoFocusStrategy`, and `resolveAutoFocusStrategy` alongside the existing policy types.

- 698aa82: Add `focusFirst()` to `pie-item-player` and nest it after section navigation focuses the current item card.
  - Export `queryFirstFocusableDeep`, `focusFirstFocusableInElement`, `isProgrammaticFocusTarget`, and `FOCUSABLE_SELECTOR` from `@pie-players/pie-players-shared` (deep traversal into **open** shadow roots; same selector basis as the focus trap).
  - `pie-item-player.focusFirst()` moves focus to the first visible interactive control inside the item.
  - Section player scaffold calls `focusFirst()` after programmatic focus lands on an item card (`start-of-content` without passage, and `current-item`).

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [0981bc3]
- Updated dependencies [698aa82]
- Updated dependencies
  - @pie-players/pie-players-shared@0.3.30
  - @pie-players/pie-item-player@0.3.30
  - @pie-players/pie-assessment-toolkit@0.3.30
  - @pie-players/pie-context@0.3.30
  - @pie-players/pie-tool-annotation-toolbar@0.3.30
  - @pie-players/pie-tool-calculator-desmos@0.3.30
  - @pie-players/pie-tool-text-to-speech@0.3.30
  - @pie-players/pie-tool-tts-inline@0.3.30
  - @pie-players/pie-toolbars@0.3.30

## 0.3.29

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.29
  - @pie-players/pie-context@0.3.29
  - @pie-players/pie-item-player@0.3.29
  - @pie-players/pie-players-shared@0.3.29
  - @pie-players/pie-tool-annotation-toolbar@0.3.29
  - @pie-players/pie-tool-calculator-desmos@0.3.29
  - @pie-players/pie-tool-text-to-speech@0.3.29
  - @pie-players/pie-tool-tts-inline@0.3.29
  - @pie-players/pie-toolbars@0.3.29

## 0.3.28

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.28
  - @pie-players/pie-context@0.3.28
  - @pie-players/pie-item-player@0.3.28
  - @pie-players/pie-players-shared@0.3.28
  - @pie-players/pie-tool-annotation-toolbar@0.3.28
  - @pie-players/pie-tool-calculator-desmos@0.3.28
  - @pie-players/pie-tool-text-to-speech@0.3.28
  - @pie-players/pie-tool-tts-inline@0.3.28
  - @pie-players/pie-toolbars@0.3.28

## 0.3.27

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.27
  - @pie-players/pie-context@0.3.27
  - @pie-players/pie-item-player@0.3.27
  - @pie-players/pie-players-shared@0.3.27
  - @pie-players/pie-tool-annotation-toolbar@0.3.27
  - @pie-players/pie-tool-calculator-desmos@0.3.27
  - @pie-players/pie-tool-text-to-speech@0.3.27
  - @pie-players/pie-tool-tts-inline@0.3.27
  - @pie-players/pie-toolbars@0.3.27

## 0.3.26

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.26
  - @pie-players/pie-context@0.3.26
  - @pie-players/pie-item-player@0.3.26
  - @pie-players/pie-players-shared@0.3.26
  - @pie-players/pie-tool-annotation-toolbar@0.3.26
  - @pie-players/pie-tool-calculator-desmos@0.3.26
  - @pie-players/pie-tool-text-to-speech@0.3.26
  - @pie-players/pie-tool-tts-inline@0.3.26
  - @pie-players/pie-toolbars@0.3.26

## 0.3.25

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.25
  - @pie-players/pie-context@0.3.25
  - @pie-players/pie-item-player@0.3.25
  - @pie-players/pie-players-shared@0.3.25
  - @pie-players/pie-tool-annotation-toolbar@0.3.25
  - @pie-players/pie-tool-calculator-desmos@0.3.25
  - @pie-players/pie-tool-text-to-speech@0.3.25
  - @pie-players/pie-tool-tts-inline@0.3.25
  - @pie-players/pie-toolbars@0.3.25

## 0.3.25

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.25
  - @pie-players/pie-context@0.3.25
  - @pie-players/pie-item-player@0.3.25
  - @pie-players/pie-players-shared@0.3.25
  - @pie-players/pie-tool-annotation-toolbar@0.3.25
  - @pie-players/pie-tool-calculator-desmos@0.3.25
  - @pie-players/pie-tool-text-to-speech@0.3.25
  - @pie-players/pie-tool-tts-inline@0.3.25
  - @pie-players/pie-toolbars@0.3.25

## 0.3.24

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.24
  - @pie-players/pie-context@0.3.24
  - @pie-players/pie-item-player@0.3.24
  - @pie-players/pie-players-shared@0.3.24
  - @pie-players/pie-tool-annotation-toolbar@0.3.24
  - @pie-players/pie-tool-calculator-desmos@0.3.24
  - @pie-players/pie-tool-text-to-speech@0.3.24
  - @pie-players/pie-tool-tts-inline@0.3.24
  - @pie-players/pie-toolbars@0.3.24

## 0.3.23

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.23
  - @pie-players/pie-context@0.3.23
  - @pie-players/pie-item-player@0.3.23
  - @pie-players/pie-players-shared@0.3.23
  - @pie-players/pie-tool-annotation-toolbar@0.3.23
  - @pie-players/pie-tool-calculator-desmos@0.3.23
  - @pie-players/pie-tool-text-to-speech@0.3.23
  - @pie-players/pie-tool-tts-inline@0.3.23
  - @pie-players/pie-toolbars@0.3.23

## 0.3.22

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.22
  - @pie-players/pie-context@0.3.22
  - @pie-players/pie-item-player@0.3.22
  - @pie-players/pie-players-shared@0.3.22
  - @pie-players/pie-tool-annotation-toolbar@0.3.22
  - @pie-players/pie-tool-calculator-desmos@0.3.22
  - @pie-players/pie-tool-text-to-speech@0.3.22
  - @pie-players/pie-tool-tts-inline@0.3.22
  - @pie-players/pie-toolbars@0.3.22

## 0.3.21

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.21
  - @pie-players/pie-context@0.3.21
  - @pie-players/pie-item-player@0.3.21
  - @pie-players/pie-players-shared@0.3.21
  - @pie-players/pie-tool-annotation-toolbar@0.3.21
  - @pie-players/pie-tool-calculator-desmos@0.3.21
  - @pie-players/pie-tool-text-to-speech@0.3.21
  - @pie-players/pie-tool-tts-inline@0.3.21
  - @pie-players/pie-toolbars@0.3.21

## 0.3.20

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.20
  - @pie-players/pie-context@0.3.20
  - @pie-players/pie-item-player@0.3.20
  - @pie-players/pie-players-shared@0.3.20
  - @pie-players/pie-tool-annotation-toolbar@0.3.20
  - @pie-players/pie-tool-calculator-desmos@0.3.20
  - @pie-players/pie-tool-text-to-speech@0.3.20
  - @pie-players/pie-tool-tts-inline@0.3.20
  - @pie-players/pie-toolbars@0.3.20

## 0.3.19

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.19
  - @pie-players/pie-context@0.3.19
  - @pie-players/pie-item-player@0.3.19
  - @pie-players/pie-players-shared@0.3.19
  - @pie-players/pie-tool-annotation-toolbar@0.3.19
  - @pie-players/pie-tool-calculator-desmos@0.3.19
  - @pie-players/pie-tool-text-to-speech@0.3.19
  - @pie-players/pie-tool-tts-inline@0.3.19
  - @pie-players/pie-toolbars@0.3.19

## 0.3.18

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.18
  - @pie-players/pie-context@0.3.18
  - @pie-players/pie-item-player@0.3.18
  - @pie-players/pie-players-shared@0.3.18
  - @pie-players/pie-tool-annotation-toolbar@0.3.18
  - @pie-players/pie-tool-calculator-desmos@0.3.18
  - @pie-players/pie-tool-text-to-speech@0.3.18
  - @pie-players/pie-tool-tts-inline@0.3.18
  - @pie-players/pie-toolbars@0.3.18

## 0.3.17

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.17
  - @pie-players/pie-context@0.3.17
  - @pie-players/pie-item-player@0.3.17
  - @pie-players/pie-players-shared@0.3.17
  - @pie-players/pie-tool-annotation-toolbar@0.3.17
  - @pie-players/pie-tool-calculator-desmos@0.3.17
  - @pie-players/pie-tool-text-to-speech@0.3.17
  - @pie-players/pie-tool-tts-inline@0.3.17
  - @pie-players/pie-toolbars@0.3.17

## 0.3.16

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.16
  - @pie-players/pie-context@0.3.16
  - @pie-players/pie-item-player@0.3.16
  - @pie-players/pie-players-shared@0.3.16
  - @pie-players/pie-tool-annotation-toolbar@0.3.16
  - @pie-players/pie-tool-calculator-desmos@0.3.16
  - @pie-players/pie-tool-text-to-speech@0.3.16
  - @pie-players/pie-tool-tts-inline@0.3.16
  - @pie-players/pie-toolbars@0.3.16

## 0.3.15

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.15
  - @pie-players/pie-context@0.3.15
  - @pie-players/pie-item-player@0.3.15
  - @pie-players/pie-players-shared@0.3.15
  - @pie-players/pie-tool-annotation-toolbar@0.3.15
  - @pie-players/pie-tool-calculator-desmos@0.3.15
  - @pie-players/pie-tool-text-to-speech@0.3.15
  - @pie-players/pie-tool-tts-inline@0.3.15
  - @pie-players/pie-toolbars@0.3.15

## 0.3.14

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.14
  - @pie-players/pie-context@0.3.14
  - @pie-players/pie-item-player@0.3.14
  - @pie-players/pie-players-shared@0.3.14
  - @pie-players/pie-tool-annotation-toolbar@0.3.14
  - @pie-players/pie-tool-calculator-desmos@0.3.14
  - @pie-players/pie-tool-text-to-speech@0.3.14
  - @pie-players/pie-tool-tts-inline@0.3.14
  - @pie-players/pie-toolbars@0.3.14

## 0.3.13

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.13
  - @pie-players/pie-context@0.3.13
  - @pie-players/pie-item-player@0.3.13
  - @pie-players/pie-players-shared@0.3.13
  - @pie-players/pie-tool-annotation-toolbar@0.3.13
  - @pie-players/pie-tool-calculator-desmos@0.3.13
  - @pie-players/pie-tool-text-to-speech@0.3.13
  - @pie-players/pie-tool-tts-inline@0.3.13
  - @pie-players/pie-toolbars@0.3.13

## 0.3.12

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.12
  - @pie-players/pie-context@0.3.12
  - @pie-players/pie-item-player@0.3.12
  - @pie-players/pie-players-shared@0.3.12
  - @pie-players/pie-tool-annotation-toolbar@0.3.12
  - @pie-players/pie-tool-calculator-desmos@0.3.12
  - @pie-players/pie-tool-text-to-speech@0.3.12
  - @pie-players/pie-tool-tts-inline@0.3.12
  - @pie-players/pie-toolbars@0.3.12

## 0.3.11

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.11
  - @pie-players/pie-context@0.3.11
  - @pie-players/pie-item-player@0.3.11
  - @pie-players/pie-players-shared@0.3.11
  - @pie-players/pie-tool-annotation-toolbar@0.3.11
  - @pie-players/pie-tool-calculator-desmos@0.3.11
  - @pie-players/pie-tool-text-to-speech@0.3.11
  - @pie-players/pie-tool-tts-inline@0.3.11
  - @pie-players/pie-toolbars@0.3.11

## 0.3.10

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.10
  - @pie-players/pie-context@0.3.10
  - @pie-players/pie-item-player@0.3.10
  - @pie-players/pie-players-shared@0.3.10
  - @pie-players/pie-tool-annotation-toolbar@0.3.10
  - @pie-players/pie-tool-calculator-desmos@0.3.10
  - @pie-players/pie-tool-text-to-speech@0.3.10
  - @pie-players/pie-tool-tts-inline@0.3.10
  - @pie-players/pie-toolbars@0.3.10

## 0.3.9

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.9
  - @pie-players/pie-context@0.3.9
  - @pie-players/pie-item-player@0.3.9
  - @pie-players/pie-players-shared@0.3.9
  - @pie-players/pie-tool-annotation-toolbar@0.3.9
  - @pie-players/pie-tool-calculator-desmos@0.3.9
  - @pie-players/pie-tool-text-to-speech@0.3.9
  - @pie-players/pie-tool-tts-inline@0.3.9
  - @pie-players/pie-toolbars@0.3.9

## 0.3.10

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.10
  - @pie-players/pie-context@0.3.10
  - @pie-players/pie-item-player@0.3.10
  - @pie-players/pie-players-shared@0.3.10
  - @pie-players/pie-tool-annotation-toolbar@0.3.10
  - @pie-players/pie-tool-calculator-desmos@0.3.10
  - @pie-players/pie-tool-text-to-speech@0.3.10
  - @pie-players/pie-tool-tts-inline@0.3.10
  - @pie-players/pie-toolbars@0.3.10

## 0.3.9

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.9
  - @pie-players/pie-context@0.3.9
  - @pie-players/pie-item-player@0.3.9
  - @pie-players/pie-players-shared@0.3.9
  - @pie-players/pie-tool-annotation-toolbar@0.3.9
  - @pie-players/pie-tool-text-to-speech@0.3.9
  - @pie-players/pie-tool-tts-inline@0.3.9
  - @pie-players/pie-toolbars@0.3.9

## 0.3.8

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.8
  - @pie-players/pie-context@0.3.8
  - @pie-players/pie-item-player@0.3.8
  - @pie-players/pie-players-shared@0.3.8
  - @pie-players/pie-tool-annotation-toolbar@0.3.8
  - @pie-players/pie-toolbars@0.3.8

## 0.3.7

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.7
  - @pie-players/pie-context@0.3.7
  - @pie-players/pie-item-player@0.3.7
  - @pie-players/pie-players-shared@0.3.7
  - @pie-players/pie-tool-annotation-toolbar@0.3.7
  - @pie-players/pie-toolbars@0.3.7

## 0.3.6

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.6
  - @pie-players/pie-context@0.3.6
  - @pie-players/pie-item-player@0.3.6
  - @pie-players/pie-players-shared@0.3.6
  - @pie-players/pie-tool-annotation-toolbar@0.3.6
  - @pie-players/pie-toolbars@0.3.6

## 0.3.5

### Patch Changes

- Publish a patch release for all publishable pie-players packages.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.5
  - @pie-players/pie-context@0.3.5
  - @pie-players/pie-item-player@0.3.5
  - @pie-players/pie-players-shared@0.3.5
  - @pie-players/pie-toolbars@0.3.5
  - @pie-players/pie-tool-annotation-toolbar@0.3.5

## 0.3.4

### Patch Changes

- Patch release for the lockstep package train with toolkit architecture hardening, stricter runtime validation, and a section-player vertical layout regression fix covered by e2e.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.4
  - @pie-players/pie-tool-annotation-toolbar@0.3.4
  - @pie-players/pie-toolbars@0.3.4
  - @pie-players/pie-context@0.3.4
  - @pie-players/pie-item-player@0.3.4
  - @pie-players/pie-players-shared@0.3.4

## 0.3.3

### Patch Changes

- Prepare a patch release for the latest framework fixes, math-rendering hardening, and packaging safety improvements.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.3
  - @pie-players/pie-context@0.3.3
  - @pie-players/pie-item-player@0.3.3
  - @pie-players/pie-players-shared@0.3.3
  - @pie-players/pie-tool-annotation-toolbar@0.3.3
  - @pie-players/pie-toolbars@0.3.3

## 0.3.2

### Patch Changes

- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.2
  - @pie-players/pie-tool-annotation-toolbar@0.3.2
  - @pie-players/pie-toolbars@0.3.2
  - @pie-players/pie-context@0.3.2
  - @pie-players/pie-item-player@0.3.2
  - @pie-players/pie-players-shared@0.3.2

## 0.3.1

### Patch Changes

- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.1
  - @pie-players/pie-tool-annotation-toolbar@0.3.1
  - @pie-players/pie-toolbars@0.3.1
  - @pie-players/pie-context@0.3.1
  - @pie-players/pie-item-player@0.3.1
  - @pie-players/pie-players-shared@0.3.1

## 0.3.0

### Minor Changes

- Adopt monorepo-wide fixed versioning and establish the first lockstep release train at 0.3.0.

### Patch Changes

- 9385ce0: Release all publishable packages in the repository.

  This intentionally triggers a full patch release sweep across all non-private workspace packages.

- Updated dependencies
- Updated dependencies [9385ce0]
  - @pie-players/pie-assessment-toolkit@0.3.0
  - @pie-players/pie-context@0.3.0
  - @pie-players/pie-item-player@0.3.0
  - @pie-players/pie-players-shared@0.3.0
  - @pie-players/pie-toolbars@0.3.0
  - @pie-players/pie-tool-annotation-toolbar@0.3.0
  - @pie-players/pie-tool-answer-eliminator@0.3.0
  - @pie-players/pie-tool-calculator@0.3.0
  - @pie-players/pie-tool-theme@0.3.0
  - @pie-players/pie-tool-graph@0.3.0
  - @pie-players/pie-tool-line-reader@0.3.0
  - @pie-players/pie-tool-periodic-table@0.3.0
  - @pie-players/pie-tool-protractor@0.3.0
  - @pie-players/pie-tool-ruler@0.3.0
  - @pie-players/pie-tool-text-to-speech@0.3.0
  - @pie-players/tts-client-server@0.3.0

## 0.2.13

### Patch Changes

- beffcc0: Release all publishable packages.
- Updated dependencies [beffcc0]
  - @pie-players/pie-assessment-toolkit@0.2.10
  - @pie-players/pie-context@0.1.2
  - @pie-players/pie-item-player@0.1.1
  - @pie-players/pie-players-shared@0.2.6
  - @pie-players/pie-tool-answer-eliminator@0.2.10
  - @pie-players/pie-tool-calculator@0.1.10
  - @pie-players/pie-tool-graph@0.1.10
  - @pie-players/pie-tool-line-reader@0.1.10
  - @pie-players/pie-tool-periodic-table@0.1.10
  - @pie-players/pie-tool-protractor@0.1.10
  - @pie-players/pie-tool-ruler@0.1.10
  - @pie-players/pie-tool-text-to-speech@0.1.10
  - @pie-players/pie-tool-theme@0.1.10
  - @pie-players/pie-toolbars@0.1.1
  - @pie-players/tts-client-server@0.2.5

## 0.2.12

### Patch Changes

- 71a9581: Update publishing documentation and regenerate custom element inventory to reflect current custom element registration entrypoints and publishable package scope.
- Updated dependencies [71a9581]
  - @pie-players/pie-assessment-toolkit@0.2.9
  - @pie-players/pie-context@0.1.1
  - @pie-players/pie-esm-player@0.2.6
  - @pie-players/pie-iife-player@0.2.6
  - @pie-players/pie-players-shared@0.2.5
  - @pie-players/pie-section-tools-toolbar@0.2.10
  - @pie-players/pie-tool-answer-eliminator@0.2.9
  - @pie-players/pie-tool-calculator@0.1.9
  - @pie-players/pie-tool-calculator-inline@0.1.6
  - @pie-players/pie-tool-tts-inline@0.1.6
  - @pie-players/tts-client-server@0.2.4
