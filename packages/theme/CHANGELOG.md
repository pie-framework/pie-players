# @pie-players/pie-theme

## 1.0.0-beta.15

### Patch Changes

- 9736c13: The answer eliminator takes an opt-in masking mode for parity with Learnosity's Response Masking: `toolParameters.answerEliminator.interaction: "masking"` (`interaction="masking"` on the element) lays a toggle over each whole choice, or has an inline or `display: contents` choice pass its clicks to a visually hidden one, so clicking a choice eliminates or restores it, and blocks selecting any choice while the tool is on. Turning the tool off frees the other choices and keeps the eliminated ones blocked, restorable only with the tool on again. Its toolbar button is then named Answer Masking, with an eye-slash icon, and its toggles "Mask {choice}"; `always-on` keeps the toggle interaction. `strategy` gains `hatch`, a hatched box over the whole choice with its text greyed. The default stays `strikethrough` with a toggle beside each choice. A toggle whose element names the choice from its text, as select-text does, no longer ends its name with the choice's "(eliminated)" announcement after the item re-renders. A toggle on a choice holding math takes the speech the toolkit labels the math with, which arrives after the toggle is named, so legacy multiple choice no longer names it by the expression's digits run together ("Eliminate 12" for one half).
- 6d28609: The answer eliminator now shows and blocks the eliminations in its store when it mounts with the tool off, as on the learner's return to an item, where they used to stay hidden and selectable until the tool was turned on again. With the default toggle interaction, a struck choice stays struck on return, with the toggle that restores it. In the masking mode, a masked multiple-choice option can no longer be selected after the learner returns. Outside gather mode, where no choice can be eliminated, the masking mode is withheld: its toolbar button is disabled and a mode that is on ends, and masked choices show unmasked until the item is back in gather mode; the element reports this as `data-available` and `pie-answer-eliminator-availability-change`. The element contract gains two optional members: a choice's `setEliminatedText(text)`, which takes the "(masked)" or "(eliminated)" announcement for a choice named apart from its content, such as a drag tile, and an element's `pieSupportMode('answer-masking', active)`, told when the masking mode starts and ends. A focused Mask toggle keeps its focus ring under the pointer.
- 04f0a49: Register `--pie-shadow`, the canonical colour of elevation shadows, set to `#000000` in both base themes and every color scheme, so a host sets the colour of every shadow once. The shadows that were a fixed black now mix from it at their own strength: the item session debugger, the annotation toolbar and its swatch hover, the calculator's inline trigger, the color scheme dropdown, the inline TTS menu's default, the section player's debug panels and the TTS settings dialog. Under the built-in themes they render as before (PIE-1572).
- 72a8c7a: Under a light color scheme, an image inside an authored shade fill takes the white image backing, since the fill there is the scheme's dark ink, and black artwork on a transparent ground stays visible. The shade fill also swaps `--pie-background-dark` and `--pie-border-dark`, so a hover or pressed state inside it, such as a choice held over a drop target, sits a step off the fill's ink rather than on the page's light surface.
- ed774ef: `font-sizes.css` adds `data-font-size="small"`, a 75% scale, so the presets cover all five of Learnosity's font-size steps. The plain answer eliminator toggle keeps a 24px floor, which the scale would otherwise take below the minimum target size.

## 1.0.0-beta.14

### Patch Changes

- ce7fddc: The built-in `rose-on-green` color scheme is now labelled "Dark Rose on Green", where it was "Rose on Green". Its text color `#3d0022` is a rose hue at 12% lightness, which reads as near-black at text size, and the old label made it easy to expect the pale pink of "Black on Rose" (`#ffccdd`). Only the display `name` changes: the `rose-on-green` id, the `data-color-scheme` value and every color stay the same, so a host that stores or sets the id needs no change.
- 3e13cfc: The item player README documents how the player behaves inside a host's shadow root (PIE-1775): it adopts the content stylesheet into the root that holds it, leaves a root that already holds a copy alone, and leaves the styles elements inject at runtime (Emotion, MathJax, bundle CSS) in `document.head`. It also notes that `model-updated` can arrive before `load-complete` without an author edit. The `components.css` header no longer calls its confined selectors bare.
- 6a6197e: Register `--pie-highlight`, the canonical fill behind marked text, set to `var(--pie-annotation-yellow-highlight)` in both base themes and every color scheme, so it follows the yellow annotation fill, a host palette's own included (PIE-1569).
- 43397dd: Surfaces that mean "page" read `--pie-background` in place of `--pie-white`: the section split-divider grip, the spinner and content loading scrims, the legacy table cell borders and the calculator backing, so a host that sets only `--pie-background` gets its page colour on them. The section scroll-hint fade ends in `--pie-background-dark`, the pane it sits over, and its fallback button takes the `--pie-button-*` pair. The graph tool's toolbar sits on `--pie-surface` with its labels in `--pie-text`, and the pressed tool is `--pie-background` on `--pie-text`, which holds 4.5:1 in every theme. The DaisyUI mapping takes `--pie-black` from `base-content`, so shadows mixed from it darken on a light DaisyUI page (PIE-1570).
- ce54d76: The colour-scheme definitions check their contrast pairs with the theme's own WCAG contrast maths instead of a second copy. No computed colour or ratio changes: the copy linearised a channel below 0.04045 where the maths uses WCAG's 0.03928, and no 8-bit channel falls between the two.
- 3081d90: `--pie-tool-trigger-background` sets the resting fill of every tool button: the section, passage and item toolbars, the inline read-aloud, calculator and answer-eliminator triggers, and the NDS icon buttons the players render under `nds-icons`. It inherits, so one declaration on the player element reaches the section toolbar, which the player renders inside its own shadow root where no host selector reaches. Until now an NDS button's fill followed only `--pie-background-dark`, the token the section player also paints its backdrop from, so a host clearing that backdrop cleared the section toolbar's button fills with it. Unset, every button keeps the fill it has today.

## 1.0.0-beta.13

### Patch Changes

- effc992: Six registered tokens in the new `choice` category give each state of an answer the learner selects a fill, a text colour and an outline: `--pie-choice-hover-bg`, `-color` and `-outline`, and the same under `--pie-choice-selected-` (PIE-1664). `<pie-theme>` gains a `palette` attribute and property for the host's own token values, merged between the provider and the color scheme, so a scheme replaces them as it replaces a provider's while `variables` still holds under a scheme. Neither base theme sets any of the six, which leaves a page's states to the host, then the item's authored colours, then the element; a theme scope resets them, so one nested in a scheme or the other base theme does not inherit theirs. Every built-in scheme and a registered scheme that sets none of them show the selected answer as page on ink and outline the hovered one in the ink, over a provider's and a palette's states. A provider palette that sets none takes those inverted states over the base theme of the other polarity, and the DaisyUI mapping sets the fills and texts, and the outlines on a dark page. A registry entry's new `baseThemes` field names the base themes that set it, and an empty list neither. Under forced colors the selected outline maps to `Highlight` and the hover outline to `CanvasText`. A registered scheme now replaces a provider's annotation fills by its own polarity too, as a built-in does. The theme checks each state's text on its fill and each outline, unless `transparent`, on the page, and reports a pair whenever a layer sets a token either side takes from through `var()`. `ThemeContrastRelationship` gains a `skipWhenTransparent` flag for a cue whose foreground may be `transparent`, and `unsetAs`, the value components paint for a foreground the theme leaves unset. Emphasis and the annotation underline inside an authored shade fill take the fill's ink. Annotation highlight text takes the new `--pie-annotation-highlight-color` where a region swaps the ink, and an authored shade fill sets it to the page's ink, so a highlight there keeps the pair its fill is chosen for; elsewhere highlighted text keeps its own colour.
- b11ff0d: On a dark DaisyUI theme, `--pie-annotation-underline`, `--pie-tool-annotation-toolbar-border` and `--pie-disabled-text` take the dark Base Theme's value, held to 3:1, 3:1 and 4.5:1 against the page. They had kept the light Base Theme's white-page values, the underline at 1.63:1 on `dracula`. Host R sees this on its dark DaisyUI themes. `--pie-disabled-text` also moves on DaisyUI's `dark` and `retro`, only as far as 4.5:1.
- 00c8606: A registered custom scheme with a light page fills the tokens it leaves unset from the light Base Theme under `theme="dark"` too, the palette its registration receipt was measured over. Under the dark Base Theme it had taken that theme's dark controls and light inks. A page counts as light in any colour syntax a scheme preview keeps, and registration measures contrast in those syntaxes where it had reported `oklch()`, `hsl()` and most named colours unmeasurable.
- 7a1a629: The read-along highlights keep the text being read at 4.5:1 under every base theme and color scheme (WCAG 2.2 SC 1.4.3), where the word fell short under eleven of the twelve, down to 1.8:1 under Purple on light green (PIE-1695). Their accent is the new registered `--pie-tts-highlight-accent` in place of `--pie-missing`, the colour that marks a missing answer: both base themes and eight schemes set amber, and Black on rose and Black on violet a darker amber. The highlight coordinator measures what it paints, the sentence band over the page and the word over the band, and picks their opacities so the text keeps 4.5:1 against both and the band holds 1.25:1 against the page; a host theme that sets the accent gets the same search, and a colour set through `updateTTSHighlightStyle` keeps the same floors. The five `--pie-tts-*` tokens and their `!important` override are unchanged, so Host A keeps its own colours, and every other host that reads aloud sees amber where it saw red. The TTS settings panel previews the word in the colour the coordinator paints.

## 1.0.0-beta.12

### Patch Changes

- 52dcb0a: The five annotation highlight fills are registered theme tokens that both base themes and every color scheme set by polarity, so a dark scheme paints dark fills whatever the operating system prefers and every fill holds 4.5:1 under the scheme's text (PIE-1577). The toolbar swatches paint those same fills and are paler than before, the light fills are now opaque, and a system request for more contrast no longer saturates them; Hosts R and S see all three. A provider palette or registered scheme that leaves the fills unset gets the set matching its page, so a dark DaisyUI theme over the light Base Theme paints the dark fills.
- 0363533: The Desmos, GeoGebra and Cortex calculators follow the active PIE scheme and re-apply it on a scheme switch without a reload (PIE-1576). Desmos inverts its colours on a dark `--pie-background` and takes the calculator series tokens as its graphing palette on a light one. GeoGebra's graphing view takes its background, grid and axis colours from the theme and its border from `--pie-border` at load; its algebra view and keyboard stay light. Cortex's input field takes its caret, selection and highlight colours from the theme, and its card and screen resolve through `--pie-background`. A host's own `invertedColors`, `colors` or `borderColor` setting keeps precedence. The observer and reader the three share are exported from `@pie-players/pie-theme/theme-observer`.

  Host A and Host R see their Desmos calculator inverted wherever the `--pie-background` it renders on is dark, and Host S's calculator does too if it is Desmos. No listed host selects Cortex, and none is recorded selecting GeoGebra.
- 75750a7: `components.css` gives a control in `[data-pie-content]` that sets no focus style of its own a 2px keyboard focus ring from `--pie-focus-keyboard-outline`, falling back through the chain the elements read, in place of the browser's ring, which ignores the colour scheme (PIE-1564). Hosts V and M, which ship their own copy of `components.css`, get the ring when they refresh that copy.
- c4b131c: Under `prefers-reduced-motion: reduce`, `components.css` ends every transition and animation inside `[data-pie-content]`, pseudo-elements included, so item content honours the setting (PIE-1563). Hosts V and M, which ship their own copy of `components.css`, get the backstop when they refresh that copy.
- d85a119: Images in item content get a white backing when the page's `color-scheme` is dark, so black artwork on a transparent background stays visible (PIE-1554); the answer eliminator's image casing turns dark over it. `<pie-theme>` and the generated `tokens.css` now state `color-scheme: dark` for the dark Base Theme, and `color-schemes.css` states each built-in's polarity, so native controls follow those pages too. Host A gets the backing and dark native controls when its dark theme is selected. Hosts R and S get the backing under the dark schemes, and Host R also under its DaisyUI dark themes, which declare `color-scheme: dark` themselves.
- e739ce0: `--pie-disabled-text` leaves the forced-colors map and stays with the browser, because elements also read it for muted text that is not disabled (PIE-1565).
- 40fb8eb: Under forced colors, `<pie-theme>` and the generated `tokens.css` map the focus-outline, border and disabled tokens to `Highlight`, `CanvasText` and `GrayText` (PIE-1565), so every host draws focus and selection in `Highlight` and disabled controls in `GrayText`; outside forced colors no token changes. Host A's border declarations on the section player's splitpane keep its own values, and Host R's contrast inspector reads system-color keywords for the mapped tokens.
- e653c33: The assessment Back and Next buttons, the graph tool's grid slider, the ruler and protractor graphics and the tool window's resize grip now follow the color scheme, where they kept the browser's defaults, black marks on a white plate or a black alpha that vanished on dark schemes (PIE-1578); under the default theme the navigation buttons' border turns from `#d1d1d1` to `#8f8f8f` and their text to `#374151`, the slider from the browser's blue to `#3f51b5`, and the grip from 35% black to `#646464`. `--pie-scrim` is a new public token for a modal backdrop, which every scheme sets to the TTS settings backdrop's existing `rgba(0, 0, 0, 0.3)`.
- e538ab6: A `.pie-table-scroll` wrapper with nothing to scroll no longer clips what a PIE element opens inside the table. Previously the keypad of a math-inline or math-templated answer field in a table was cut off at the table's bottom edge; in a table that fits its column it now opens in full. The theme makes the wrapper a scroll container only while it is a region. The live item player keeps it a region only while the table is wider than its column. Markup sanitized outside the player keeps the region, and the scroll, on every wrapper. The wrapper is `display: flow-root` instead of `block`, so the table lays out the same either way.

  To decide whether a wrapper scrolls, the player now measures the wrapped table or image by its own width and inline-start margin, not by the wrapper's scroll width. An open keypad that reaches past the column therefore no longer reads as overflow and turns the wrapper back into a scroll container. Transformed content is still measured by the scroll width, which counts the transform. An image wrapper still scrolls as before. It no longer becomes a tab stop when the only thing past the edge is the image's empty end margin, or an overflow of 1px. A keypad in a table that does scroll is still clipped by it: escaping a scroll container is the element's to do, by positioning its popup `fixed`.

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
- 66477a7: Toolbar buttons follow one appearance contract (PIE-986).
  - Under `ndsIcons`, every packaged tool's toolbar button now renders as `<pie-nds-icon-button>`, not only the calculator's: `pie-default-tool-loaders` gives each built-in icon name a FontAwesome glyph, so the toolbar is no longer a mix of circular NDS buttons and square framework buttons. The protractor takes `compass-drafting`, since FontAwesome draws no protractor.
  - An open tool's NDS toolbar button is now visibly on. The `tertiary` variant painted on and off alike, so the open state reached assistive tech only (WCAG 1.4.1, 1.4.11); it now takes the fill and glyph the plain button's on state paints.
  - The toolbar's on state, plain and NDS, honours `--pie-tool-trigger-active-background`, `-color` and `-border-color`, the hooks the inline TTS and calculator triggers already honour, so a host styles every open tool with one set. Unset, it paints what it painted before. Hovering an open plain button no longer swaps its glyph to the off-state hover colour.
  - The inline calculator trigger's border and ink read `--pie-button-border` and `--pie-button-color` ahead of `--pie-border` and `--pie-text`, like the toolbar's buttons, and its hover glyph follows `--pie-button-hover-color` through the theme instead of a fixed `#667eea`. A host that sets the button tokens now restyles this trigger with the toolbar; one that set only `--pie-border` or `--pie-text` sees it follow the button tokens instead. Of the recorded hosts, one sets `--pie-button-border`, `--pie-button-color`, `--pie-border` and `--pie-text`, so its trigger border and ink move to its button values, matching its toolbar; the other sets both pairs to `inherit` under a colour scheme, so it is unaffected. The trigger fill keeps reading `--pie-button-background-color` ahead of `--pie-button-bg`, the order a recorded host's `initial` override relies on.
  - The vendored NDS icon button is refreshed to NDS `v5.6.0` by a new `bun run sync:nds-icon-button` script, which builds it from an NDS checkout with this repository's toolchain and applies PIE's patches. The button now forwards `button-aria-pressed`, `expanded` and `controls` to its inner `<button>` itself, so the toolbar and the inline TTS trigger stop mirroring them by hand.
- cb15467: `--pie-tertiary` link text now holds 4.5:1 on the raised surface (`--pie-surface`)
  as well as on the page, as a named contrast relationship ("raised surface link
  text") that every built-in scheme and registered palette is checked against.
  Black on Rose's link colour moves from `#990044` to `#82003a`, and Black on
  Violet's from `#4a1259` to its own primary-dark `#330d3f`; both were under 3.9:1
  on their raised surface.

## 1.0.0-beta.10

### Patch Changes

- cdedeb8: Every package now ships a `LICENSE` file, the published bundles keep the `@license` notices of the libraries they inline (DOMPurify, lit, MathJax, speech-rule-engine, MathLive, Compute Engine, JSXGraph), and every package that inlines third-party code ships a `THIRD-PARTY-LICENSES.txt` beside its bundles with each inlined package's version and full licence text; builds used to strip the notices. `@pie-players/pie-calculator-cortex`'s licence file is now the MIT text plus the third-party notices.
- cdedeb8: Every `exports` entry of every published package now lists a `default` condition straight after `import`, with the same target. `require.resolve` and any resolver that matches neither `import` nor `types` used to fail with `ERR_PACKAGE_PATH_NOT_EXPORTED` and now land on the ESM file. The packages stay ESM-only; none ships CommonJS, and `docs/install/packages.md` says so.
- da266bd: The content stylesheet no longer restyles a host page's own elements: the legacy content classes that are common words (`.abs`, `.variable`, `.whole`, `.noprint`, `.passage-title` and the rest) now match only inside `[data-pie-content]`, and only `kds-*`, `mjx-*`, `TEX-*` and `.frac` stay page-wide. Authored markup a host portals outside a `[data-pie-content]` subtree loses the confined rules.

  The item player and the print player adopt the content stylesheet into the ShadowRoot they sit in, through the new `adoptContentStylesInto` in `@pie-players/pie-players-shared/ui/content-styles`, so content mounted in a host's shadow tree is styled. The NDS icon button loads when `ndsIcons` is on instead of at import. The toolkit's CSS highlight names are now `pie-tts-word`, `pie-tts-sentence` and `pie-annotation-<colour>`, and the colour-scheme registry is shared across module copies on a page like the provider registry. `check:event-names` fails on a new event outside the `pie-` namespace.
- ed88428: Published bundles are fully minified, whitespace included, about a fifth smaller across the suite; licence and `/*!` comments stay, and `/* @__PURE__ */` annotations go. The Cortex calculator ships one copy of Compute Engine, shared by the main bundle and its evaluation worker, which cuts the package from about 14 MB to 8.4 MB, and the worker keeps its blob wrapper for cross-origin pages. Packages publish only the declaration files a type entry reaches. `check:bundle-safety` fails any Vite bundle that is not minified, and `check:declaration-reachability` fails a package that ships an unreachable declaration.
- c100692: The `@pie-players/pie-players-shared` root now lists its exports by name. The object helpers, attribute coercion and content styles are exported only from their subpaths (`/object`, `/ui/attribute-coercion`, `/ui/content-styles`), and the root no longer carries internal UI helpers that no published package or host imports from it: `createPointerRotateController`, `normalizeDegrees`, the safe-storage helpers, `isTabbable`, `scopeSelector`, the overlay geometry functions and placement step constants, and the pointer and overlay helper types. The test-only `resetContentStylesWarningForTesting` is gone from every entry.

  Every package exports `./package.json`, so a tool can read the installed version through the `exports` map.

  Only the four CDN entry points keep `unpkg` and `jsdelivr`. The section player's and the item list's now name their `dist/browser/` build, which is the file a CDN page loads; every other package drops both fields.

## 1.0.0-beta.9

### Patch Changes

- ef8d45b: A document-scoped `<pie-theme>` with a `theme` attribute no longer redeclares the Base Theme for its subtree when `tokens.css` is loaded. The stylesheet matched the element itself, so content inside it kept Base Theme values under an active color scheme, `--pie-fixed-hue-collapse` among them. Host A, which loads `tokens.css` beside a document-scoped element, can drop its `inherit` resets for this case.

## 1.0.0-beta.8

### Patch Changes

- e578fc8: Adds `--pie-focus-keyboard-outline`, the keyboard focus ring for a control drawn on its own fill rather than the page, defined by both Base Themes and every scheme. It repairs the ring on the PIE elements' keypad keys (WCAG 1.4.11), where `--pie-button-focus-outline` fell under 3:1 against the key fill in two palettes: the light Base Theme sets `#0952c8` (3.93:1, against `#3b82f6` at 2.10:1) and `light-gray-on-dark-gray` sets `#ffffff` (6.50:1, against `#aaaaaa` at 2.80:1). Every other palette takes its button focus outline. No existing token or rendered value changes. A provider, registered custom scheme or `variables` that set `--pie-button-focus-outline` alone give the new ring the same value, so existing palettes keep their focus colour.

## 1.0.0-beta.7

No changes in this release.

## 1.0.0-beta.6

No changes in this release.

## 1.0.0-beta.5

### Patch Changes

- 2dee856: Adds `<pie-item-list>`: `<pie-item-summary>` rows with a details column, host actions, the item's summary clipped below the first line of each of its `passages`, the entry's search `highlights` below it and a sticky expand button that mounts the item's players. An entry may leave `config` out and carry a `summary`, for a host that fetches the item on `expanded-changed`. A match snippet renders only its text and `<mark>` elements. `details`, `actions` and `highlights` take a custom element tag name, which receives the entry as `entry`, or a render function that may return an `{ update, destroy }` handle or a promise of one; a failing extension fires `extension-error`. `expandedIds` expands rows by id over `expanded`, and the list re-dispatches its rows' `load-complete` and `player-error` with the entry `id` and `part`. One i18n provider serves the list, its rows and their players. `<pie-item-summary>` and the list gain `loaderConfig`, passed to the player. The interface catalogs gain `player.list.expandA11y`, `player.list.collapse`, `player.list.playerError` and `player.list.highlights`, and the theme registers `--pie-item-list-clip-height` and `--pie-item-list-sticky-top`.

## 1.0.0-beta.4

No changes in this release.

## 1.0.0-beta.3

### Patch Changes

- 36a21f8: Item and passage cards collapse their header, divider included, while `hooks.cardTitleFormatter` hides the title and the card's toolbar has no tool or host button to show; the heading stays in the document as the card's accessible name. `<pie-item-toolbar>` reflects that state as `data-pie-toolbar-empty`. The card frame's border color reads the new `--pie-section-player-card-border`, falling back to `--pie-border-light`, so `transparent` removes the frame without restyling borders inside item content.

## 1.0.0-beta.2

No changes in this release.

## 1.0.0-beta.1

No changes in this release.

## 1.0.0-beta.0

### Major Changes

- 956f4be: Open the 1.0 line. 1.0.0 ships first as `1.0.0-beta.N` prereleases under the `beta` dist-tag, while `latest` stays on 0.3.75. Releases stay patch-only after 1.0, breaking changes included, so pin exact versions.

### Patch Changes

- ef49bbe: Corrects package READMEs and doc comments against the current code: stale
  APIs, endpoints and figures, broken links, and the answer eliminator's
  persistence example, which replaced the coordinator's own tool-state save.
  The line reader frame token's registry entry now gives contrast figures for all
  ten built-in schemes.
- 50710b1: Every package that registers a custom element publishes a `custom-elements.json` manifest, named by its `customElements` field, listing each element's tag, attributes, properties, methods, events, slots and CSS custom properties. A light-DOM element lists its `pie-*` classes under `x-pie.classes`.
- 7a27a68: Internal readability pass: comments describe the current behavior, magic
  numbers are named constants, and repeated logic is folded into local helpers.

## 0.3.75

### Patch Changes

- faf16b9: `components.css` no longer styles layout tables: a `.table` marked `.table-no-border` or `role="presentation"` gets no grid, full width or cell padding, so migrated items Host P renders lay out as they did under the legacy player, without a rule above the first row or tiles pushed apart. Bordered data tables keep the grid.
- aa9e608: A `.table.lrn_width_auto` in `components.css` sizes to its content again (PD-194). Migrated content Host P renders carries the class.
- 7400511: The `.pie-image-scroll` wrapper is inline-block, so images keep their place in a line of text or a row of images instead of each taking a line of its own. An image an element lays out as a block keeps a block wrapper, so no gap opens below it. An image wider than its column still scrolls.
- c6b509c: Each section-player input has one tier: `nds-icons`, `locale` and `tool-config-strictness` are layout attributes only, and `assessmentId`, `onFrameworkError`, `onStageChange`, `onLoadingComplete` and tool config are `runtime` keys only, so a host that sets `assessment-id` or a callback property on a layout element moves it into `runtime`. The toolkit's `pnp-enforcement` attribute is gone; set `tools.pnpEnforcement`. Layout elements drop `selectComposition`, `selectNavigation`, `selectReadiness` and the readiness-phase types; read `getSnapshot()` and listen for `pie-stage-change`. The section player's entries are the root, `./browser`, the splitpane component subpath, `./contracts/runtime-host-contract`, `./contracts/host-hooks`, `./policies` and `./item-section`; a host importing another component subpath imports the root. The layout-contract constants, `SECTION_PLAYER_PUBLIC_EVENTS`, `isPreloadEnabled` and `isTelemetryEnabled` are removed; read `resolveSectionPlayerPolicies(policies)`. The toolkit's `./runtime/engine` no longer exports `createReadinessDetail`, `resolveOnFrameworkError`, `DEFAULT_ASSESSMENT_ID` or `EffectiveRuntime`.

  `ToolkitCoordinatorApi` drops `getServiceBundle`, `getInitStatus`, `isToolEnabled`, `registerToolContextResolver` and `setToolContextResolvers`, and the toolkit element drops `getServiceBundle()`; read the coordinator's service properties, `isReady()` and `getToolConfig()`, and pass resolvers as `runtime.toolContextResolvers`. A host-supplied coordinator must implement `onReadyChange`. `ToolkitInitStatus` and `ToolkitServiceBundle` are removed. `createEmptyPersonalNeedsProfile` moves to `@pie-players/pie-default-tool-loaders`, which drops `registerPackagedTools`, `registerDefaultToolModuleLoaders`, `PACKAGED_TOOL_ORDER`, `PACKAGED_TOOL_PLACEMENT`, `UNIVERSAL_SUPPORTS_PRESET` and the re-exported `ToolModuleLoader`. The policy source-tag types, `ToolPolicyEntry.sources` and `ToolPolicyDiagnostic.source` are removed; a decision's `rule` and a diagnostic's `details` carry attribution, and `"tts"` is no longer special-cased as a tool id. A profile's `prohibitedSupports` now outranks item and district requirements, so PNP precedence is one order: district block, `false` override, item restriction, prohibition, `true` override, item requirement, district requirement, profile support. `stimulusRefs` is removed from the shared types, and `toolConfigs` and `toolParameters` are object-valued records. `@pie-players/pie-tool-calculator-shared` drops its root entry; import `/calculator-element`. The PNP debugger and TTS settings panels dispatch `close` from the host element, without bubbling.

  Text-to-speech names a server provider one way: `backend: "server"` with `serverProvider: "polly" | "google" | "custom"`, so a host setting `backend: "polly"` or `"google"` moves the name to `serverProvider`, and a string `provider` is rejected. Keys nested under `settings` are no longer read; move them, `mathSpeech` included, to the top level. `TextToSpeechToolProviderConfig` is closed and exported in place of `ToolConfig` and `TTSToolConfig`. `TTSFeature` and `ITTSProvider.supportsFeature` are removed; a custom provider deletes the method. `DEFAULT_TTS_SPEED_OPTIONS`, `normalizeTTSSpeedOptions`, `resolveRuntimeProvider`, `resolveTTSBackend`, `resolveTransportMode` and `BrowserVoiceTraits` leave `./tools/registration`. `TtsServiceApi.onStateChange(callback)` returns its unsubscribe function and `offStateChange` is removed, and `bindTtsAudioHandoff` drops `listenerId`. A custom highlight coordinator implements `highlightTTSWordElement` and `highlightTTSSentenceElements`; `clearAll` leaves the interface. `TTSService.initialize` rejects when its provider fails to start, and the coordinator owns the browser fallback, reported as `pie-tool-init-fallback`. `<pie-tool-tts-inline>` defaults `layoutMode` to `left-aligned`, and reads `--pie-button-border` and `--pie-button-hover-bg` in place of `--pie-button-border-color` and `--pie-button-hover-background-color`. The annotation toolbar offers read-aloud only when a toolbar hosts `textToSpeech`. `--pie-background-light` leaves the theme token registry, the assessment player's navigation reads `--pie-background` in its place, and the dictionary and picture-dictionary panels read `--pie-secondary-background`. `PieThemeTokenScope` drops `"unsupported"` and `PieThemeTokenStatus` drops `"intentional-gap"`, which no entry uses.
- 240f300: `<pie-item-shell>` is removed. Section-player item cards render `<pie-item-scope>`, the toolkit's item element, which now takes `region-policy`; `data-pie-shell-root="item"` and the card's classes are unchanged, so a host selecting the tag selects `pie-item-scope` instead. The theme's font-size rules scale `pie-item-scope`, around a host's own item player too.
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

## 0.3.74

### Patch Changes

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
- 549de08: `pie-item-player`, `pie-item-player-session-debugger` and `pie-theme` are in
  `HTMLElementTagNameMap`, so `document.createElement` returns them typed.
- 36203fd: Separate the select-text hover fill (`--pie-blue-grey-300`) from the page. It
  sat at 1.19:1 to 2.82:1 against `--pie-background` across the base themes and
  built-in schemes, and at 1.03:1 (`night`) to 1.37:1 (`aqua`) under the DaisyUI
  provider, so a hovered token was indistinguishable from its neighbours.

  The fill keeps the page's own ink, so it has to clear 3:1 against the page and
  leave 4.5:1 for the text on it, which together need 13.5:1 of text on the page.
  Both base themes and Black on White, White on Black, Rose on Green, Yellow on
  Blue and Black on Rose now clear 3:1. Light Gray on Dark Gray, Grey on Light
  Grey, Purple on Light Green, Black on Violet and Yellow on Navy are under 13.5:1,
  so their fill moves as far from the page as 4.5:1 text allows. The DaisyUI
  provider corrects `base-200` the same way, measured per theme.

  The contract adds a `selectable hover text` relationship (`--pie-text` on
  `--pie-blue-grey-300`, 4.5:1). A registered palette that changes `--pie-text`
  without also supplying `--pie-blue-grey-300` now gets a contrast warning for it,
  because the base fill is chosen for the base ink.
- 549de08: Every copy of `@pie-players/pie-theme` on a page shares one provider registry,
  on `window.PIE_THEME_PROVIDERS`, so `<pie-theme>` sees providers registered
  through a copy other than the one that defined it. Copies before this release
  keep a registry of their own.

## 0.3.73

No changes in this release.

## 0.3.72

### Patch Changes

- 249af7f: Publish `--pie-disabled-text`: a canonical token for text that is disabled but still has to be read

  `--pie-disabled` is a state fill, correctly held to the 3:1 non-text minimum. Text that
  is disabled but still has to be read - a non-editable label rather than a control - has
  had no token to take, so it borrows that fill and lands under the 4.5:1 text minimum:
  measured against `--pie-background`, `--pie-disabled` is below 4.5:1 in seven of the
  twelve palettes, the default light theme among them at 3.95:1.

  Registered like `--pie-dropdown-background` - canonical, required of every scheme, with a
  value in both base themes and all ten built-in schemes. Each value is derived from that
  palette's own text and background: the largest step toward the background that still
  clears 5:1, so the dimming stays visible where the palette has room for it and gives up
  dimming rather than contrast where it does not. A palette that omits the token falls back
  through canonical `--pie-text`.

## 0.3.71

### Patch Changes

- 10b34c8: Publish `--pie-surface` as a canonical, required Scheme Participant.

  The raised-surface colour that `@pie-lib/drag`'s answer pools read through
  `color.surface()` was never declared by this package, so every consumer fell
  through to the hardcoded `#E0E1E6` in `pie-lib` — a light grey that stayed light
  grey on the dark, high-contrast, and coloured schemes. It now resolves from the
  theme, giving answer pools and inline TTS panels a surface that follows the
  active palette.

  Declared in the light and dark Base Themes and all ten built-in schemes, mapped
  from a blend of DaisyUI `base-300` and `base-100`, and recorded in `token-registry.json` as
  `canonical-semantic` / `surface`. A host that was already setting
  `--pie-surface` keeps its override; a host that was not now inherits a
  scheme-correct value where it previously got `pie-lib`'s constant.

  The initial dropdown tints failed text contrast in Purple on Light Green
  (4.13:1) and DaisyUI Valentine (4.17:1), and weakened the light base's focus ring
  to 2.82:1. Reuse existing accessible tints for those surfaces and also correct
  DaisyUI focus rings against the raised panel; Cupcake measured 2.93:1 there.
  Built-in contrast diagnostics and the real TTS browser test now cover these
  relationships. Custom-scheme examples carry the raised surface and its control
  colours where an overlay changes the page's polarity.

  Consumer impact: the recorded Host V and Host A token overrides remain valid;
  neither recorded set includes `--pie-surface`, so their fallback surfaces change
  on upgrade. Host R's stylesheet/managed-theme integration receives the new
  registry entry and scheme values. Explicit managed `variables` overrides and
  stylesheet-only overrides retain their precedence. These statements use the
  existing consumer inventory; unavailable downstream checkouts have not been
  reverified.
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

## 0.3.70

## 0.3.69

### Patch Changes

- 01eb0f9: Add `--pie-section-player-card-header-background-dark`, a card header fill applied under dark themes. A host whose brand tint is legible on a light card gets a near-white title on that same tint once a dark theme is active; this is the hook for giving the dark theme its own fill. It falls back to `--pie-section-player-card-header-background` when unset, so a host that sets only the light hook is unaffected. The passage card bridges the dark value to `--pie-passage-header-background` as well, so a hosted passage-player follows. Dark is detected with the same selectors the theme package writes its dark tokens under: `[data-theme="dark"]` on an ancestor, or `pie-theme[theme="dark"]`.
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
- 3deb7a2: Stop driving the split-pane pane backdrop from `--pie-passage-header-background` and read the canonical `--pie-background-dark` directly. The pane rule is a grouped selector covering the items pane as well, so a host that set the passage header hook to color a hosted passage-player's header also repainted both pane backdrops — including a pane that holds no passage header. `--pie-background-dark` is what the panes already resolved to whenever the hook was unset, so appearance is unchanged. The backdrop deliberately gets no pane-specific hook: it stays with the theme. `--pie-passage-header-background` keeps its documented job, the passage card bridging it to `--pie-section-player-card-header-background`.
- 3017425: Publish the light Base Theme's `--pie-background` as opaque `#ffffff`.

  It shipped as `rgba(255, 255, 255, 0)` from the first commit so PIE content revealed whatever surface the host painted behind it. The cost outgrew the capability: components across `pie-players`, `pie-lib` and `pie-elements` read the token as an opaque surface fill, which produced see-through dropdown menus and bleeding passage headings (PIE-940, PIE-853), and the token registry itself describes it as a page _or component surface_ background that component hooks may fall back through. Two declared contrast relationships, the annotation underline and the annotation toolbar boundary, were permanently `contrast-unmeasurable` because their effective contrast depended on a backdrop the theme could not see; both are certified now, and `parseOpaqueColor` no longer special-cases the value.

  `--pie-background` remains the page token. A host that wants its own surface to show through PIE content sets the token itself, which is the same override any other palette change uses. Hosts already setting it opaque, or painting an opaque surface behind PIE content, see no change — the value they resolve is unchanged in the dark base theme and in all ten colour schemes, which set it explicitly.

  The change reaches the element repos with no edit there. `pie-lib` resolves `color.background()` to `var(--pie-background, …)` and every use of its own transparent default is that fallback rather than a literal, so roughly 150 call sites across `pie-lib` and `pie-elements` follow the theme, the inline-dropdown menu among them. `pie-lib`'s default still applies wherever PIE elements render with no `<pie-theme>` mounted.

  Surfaces should still resolve through a surface role — `--pie-white`, `--pie-background-dark`, `--pie-dropdown-background`, `--pie-secondary-background` — rather than through the page token, since a host may point `--pie-background` anywhere. Component comments and docs that justified avoiding it by its transparency now state that role reason instead.

## 0.3.68

### Patch Changes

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
- 89688fc: Make the font size presets scale the players that actually render items.

  `font-sizes.css` shipped, was exported, and scaled nothing this repo renders. Its
  rules targeted only `pie-player`, the externally loaded item wrapper some hosts
  render items through — so the section player's own content hosts
  (`pie-item-shell`, `pie-passage-shell`) and the standalone `pie-item-player` were
  never matched. The miss was invisible from the outside: `--pie-font-scale`
  resolved correctly at every preset, and no rule consumed it.

  Selecting a preset was worse than not selecting one. The stylesheet forced
  `font-size: inherit !important` onto `*`, which collapses every heading, `<small>`
  and superscript in an item to body size — at 100% scale, before any accommodation
  takes effect. That blanket rule is gone; text now inherits from the content host,
  so elements keep their own relative sizing.

  No consumer was hit by that. Every rule in the file is scoped under a
  `data-font-size` attribute and no recorded host sets it, so all three take only its
  `:root { --pie-font-scale: 1 }` default today — which is also why changing these
  rules is safe while renaming the file would not be. The consumer pad now records
  that asymmetry.

  The rules are scoped under `[data-font-size]` so the declarations exist only once
  a host opts in, and no rule uses `!important` — a host has to be able to win
  through the normal cascade, which is why `pie-theme`'s base-theme adapter already
  keeps its own specificity low.

  The four presets are unchanged (1 / 1.25 / 1.5 / 1.75, Learnosity's steps), and
  so is the `data-font-size` contract. A host driving `<pie-theme>` can set
  `--pie-font-scale` through `variables` instead and needs nothing from the
  stylesheet.

  What scales is inherited text, because `font-size` inheritance crosses shadow
  boundaries. What does not is text whose own rule names `rem` or `px`: `rem`
  resolves against the document root, `px` against nothing, and no rule inside a
  subtree can change what either means. A host that needs those to follow scales
  the root font size itself. That is documented rather than worked around, and
  browser zoom is unaffected either way, so WCAG 2.2 1.4.4 does not rest on this.

  The scale is applied as `calc(1rem * var(--pie-font-scale))` rather than an `em`
  factor because the content hosts nest — an `em` factor compounds, and a requested
  1.25 renders as 1.56 wherever an item shell sits inside a themed region.

  No student-facing control ships here. Per PIE-478's own discussion the picker is
  host chrome; this package owns the token, the presets, and the rules that consume
  them. Nothing claims the `fontEnlargement` or `resizeText` PNP support ids yet
  either — a support id is claimed by a capability registration, and there is no
  capability to hang it on until the ownership question that story raises is
  settled.
- c9e3404: Resolve provider variables from the theme being applied, so a theme change
  reaches `--pie-*` on the first pass.

  `<pie-theme>` read its provider before the new theme reached the target.
  Provider adapters resolve by reading custom properties off that target —
  daisyUI's `--color-*`, selected by `data-theme` — so a read taken while the
  target still carried the outgoing theme returned the outgoing palette, and those
  values were written as the new PIE token set. Every `--pie-*` landed one
  selection behind.

  Nothing corrected it afterwards. A host that writes only the attributes that
  changed triggers one `attributeChangedCallback`, so the stale set stood until an
  unrelated attribute moved, and switching again showed the theme before that one
  rather than catching up. The visible result is an app whose own chrome repaints
  instantly — daisyUI reads `data-theme` directly — while PIE content keeps the
  palette of the theme the user just left.

  The same read ran on first connect, where the target may carry no `data-theme`
  at all and the provider resolves from whatever the page happens to inherit. A
  host that stamps its stored theme before hydration escaped that; one that leaves
  the first stamp to the element did not.

  The incoming `data-theme` and `data-color-scheme` are now stamped on the target
  before the read and restored immediately after. Restoring rather than leaving
  them keeps two contracts intact: under `scope="document"` the ownership
  arbitration decides whether this element may stamp at all, and the document
  baseline needs the host's pre-existing value to have something to restore on
  disconnect. Stamp and restore happen in one synchronous pass, so the transient
  state is never painted.

  `scope="self"` gains the behaviour it should always have had: a self-scoped host
  resolves its own theme's palette rather than the ambient one, because the probe
  stamps `data-theme` on the element the provider's rules match. A host with no
  provider is unaffected — under `provider="none"`, or on a page with no daisyUI
  palette, nothing resolves either way.
- 9d3c500: Remove `@pie-players/pie-theme-daisyui`. The DaisyUI integration is the provider
  adapter in this package, and was already the only part of it that worked.

  The package shipped `bridge.css` — the same slot mapping as static CSS on
  `:root, [data-theme]`, for a host wanting DaisyUI tokens without `<pie-theme>` —
  plus three JS mappers over the same table. `<pie-theme scope="document">` writes
  `--pie-*` as inline styles on the target, and `bridge.css` declared them in a
  stylesheet with no `!important`, so inline won: every host that imported it also
  mounted the element, which made the import inert. The JS mappers had no consumer
  in this repo or in any host we read.

  Nothing is lost that a host was using. The adapter resolves the same
  `DAISYUI_PIE_TOKEN_MAP`, and it is the side that can correct a slot which lands
  illegible, because it reads resolved colours through a canvas measure — the
  correction static CSS could never make. The parity test that held the two copies
  together goes with the copy; the assertions that were about the table rather than
  the CSS already live in `packages/theme/tests/daisyui-mapping.test.ts`.

  A host wanting the zero-`<pie-theme>` path aliases DaisyUI's variables to
  `--pie-*` in its own stylesheet — the same twenty lines any non-DaisyUI design
  system needs, and the only shape that also reaches host chrome under
  `[data-color-scheme]`.

  Published versions stay on npm, so a range pointing at the package still
  resolves; it stops receiving releases. One host still declares the dependency
  without importing it and should drop it.
- 5a13755: Stamp `color-scheme` from a resolved colour scheme, so native controls follow the
  accommodation instead of the host's theme.

  A scheme replaces every colour it participates in, but nothing in CSS infers
  polarity from custom properties. UA-styled controls — `input` and `select` text,
  scrollbars, native form widgets — paint from `color-scheme`, which stays whatever
  the host's theme declared, because a scheme changes `data-color-scheme` and never
  `data-theme`. A dark accommodation on a light host therefore renders those
  controls in the light-mode system colour: measured at roughly 1.1:1 for two
  version pickers on a `yellow-on-blue` page, black text on `#000066`. An
  accommodation that leaves a control unreadable has not been delivered.

  `resolvePieTheme` now reports the keyword the palette implies as
  `ThemeResolution.colorScheme`, and `<pie-theme>` writes it to the target. Chosen
  by whether black or white contrasts better against the resolved
  `--pie-background`, which is the same test that picks a legible foreground
  elsewhere in this package.

  Only a resolved scheme decides it. Without one — including a requested scheme
  that turned out unavailable — the value is `null` and the host keeps ownership,
  because a host's stylesheet already declared the polarity of its own themes and
  restating that from PIE's base palette would take the decision away from every
  host that never asked for an accommodation. `null` restores rather than removes,
  so clearing a scheme returns the host's own declaration instead of deleting it,
  tracked through the same document baseline that already carries `data-theme`.

  A background the resolver cannot read as an opaque colour also yields `null`: a
  translucent value, a `var()` reference out to a host property, or the transparent
  light base leave polarity dependent on the host's backdrop, which makes it the
  host's call rather than a guess.
- e0f1134: Document and prove SchoolCity colour-scheme parity as host registration.

  The SchoolCity parity report records "15 schemes against PIE's 10" as the
  remaining delta on PIE-472, which reads as eleven missing palettes. It is not one
  change of that size, and measuring it settled the shape: four of SchoolCity's 15
  are already built in (Black on White, White on Black, Black on Rose, Yellow on
  Blue), and the other eleven are registrable by a host today with no change here.

  Adds a validated worked example, one scheme per cost class, and a README section
  carrying SchoolCity's own palette values. The cost is the finding: it scales with
  how far the background sits from white, because every semantic colour in the light
  base was chosen against white. A white-background scheme needs 2 tokens. Green on
  White needs 4 — its ink is the tightest of the set at 4.73:1 and misses the tinted
  recessed surfaces. Pure black needs 10, borrowed from the dark base theme, which
  authored its inks against `#000000` already. A mid-tone background — blue, red,
  green, dark gray — needs about 18, because neither the light inks nor the dark
  ones hold against it and the icons, control boundaries and focus rings all have to
  be re-chosen.

  All 15 clear 4.5:1 for ordinary text, so the text pair is never what blocks a
  scheme; the other 24 enforced relationships are.

  The example also pins the trap. Contrast diagnostics are warnings rather than
  errors, deliberately, because a registered palette is host-owned — so a two-token
  White on Blue registers successfully and returns fourteen warnings, and a host
  filtering on `severity === "error"` ships cyan links on a mid-blue page. A test
  holds that behavior so it cannot quietly become an error and break a host, or
  quietly disappear.

  No new built-in schemes. A built-in is a full 48-token palette because a
  two-colour scheme is a promise the whole surface keeps, and which schemes a
  programme wants is unsettled on PIE-472 — the story was deferred out of the SB v1
  scope with its requirements still open, so eleven authored palettes would be
  speculation with a published surface attached.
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

## 0.3.67

### Patch Changes

- 73d2be4: Dim an eliminated choice on both strike paths, not only the fallback one.

  The dim was declared twice, and neither copy reached the path most learners are
  on. `components.css` carried it on `.pie-answer-eliminator-eliminated-fallback`, a
  class the strategy adds only when `CSS.highlights` is missing. The strategy's own
  injected rule carried it inside `::highlight(...)`, where a highlight pseudo
  honours only colour, background, text-decoration and text-shadow — so the
  declaration parsed and painted nothing. Every browser with the CSS Custom
  Highlight API shipped the strike as the sole cue for elimination.

  The dim now hangs off `[data-pie-answer-eliminated="true"]`, which both paths set
  on the choice container, and the inert declaration is gone from the injected rule.
  Redundant coding is the point: elimination has to survive a strike colour a
  learner cannot distinguish from the text.

- 73d2be4: Correct the answer-eliminator toggle's size, which the move to `em` overshot.

  The toggle is specified at 28px with an 18px glyph on a 16px base, and going to
  `em` was meant to keep those numbers while letting PNP font scaling carry them.
  It did not: `width: 1.75em` sits on the same rule as `font-size: 1.125em`, and
  `em` in a length resolves against the element's own font-size rather than the
  parent's, so the box measured 31.5px — 12.5% over spec, with the comment above it
  asserting otherwise.

  The box now divides by the glyph factor, `calc(1.75em / 1.125)`: 28px at a 16px
  base, still past SC 2.5.8's 24px minimum at the smallest base PNP offers, and
  still scaling linearly with the surrounding text. The test pins the resolved size
  rather than the unit, since the unit was never the thing at risk.

## 0.3.66

### Patch Changes

- e8a6f0e: Add `--pie-content-emphasis` and take `.content-emphasis` from it.

  The previous fix mixed 65% red toward `--pie-text`, on the strength of two
  measurements. Sweeping all 35 shipped themes showed that was not enough: the mix
  falls under SC 1.4.3's 4.5:1 on seven of them, and lands at 2.91:1 on `aqua`.
  Lowering the red share does clear every theme, but only at 25%, where the colour
  is no longer recognisably the red the content author chose.

  The token is mapped from the DaisyUI error slot through the same `legible`
  correction `--pie-incorrect` uses, which is the one construction that clears
  4.5:1 against the page on all 35 — measured, not assumed. Its base-theme values
  are a red chosen for the same bar (7.4:1 on the light page, 7.3:1 on the dark
  one), and each built-in colour scheme mirrors the red it already declares for
  `--pie-incorrect`.

  A canonical entry rather than a package-private hook: authored content is host
  content, so which red emphasis takes is a host decision, and the value has to
  participate in colour schemes.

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

- 6bbfae1: Resolve DaisyUI's palette to PIE tokens a learner can see, from one table instead
  of four copies.

  The same 47-row slot-to-token table was written out four times: the provider
  adapter in `@pie-players/pie-theme`, `mapDaisyThemeToPieVariables` and
  `mapResolvedDaisyThemeToPieVariables` in `@pie-players/pie-theme-daisyui`, and that
  package's `bridge.css`. Two defects lived in the drift between them, and the parity
  test meant to catch drift compared only which token names each copy declared, never
  which slot a token derived from.

  `DAISYUI_PIE_TOKEN_MAP` in `pie-theme` is now the single table, and one renderer
  serves all three JS mappers. `bridge.css` cannot import it, so the parity test now
  holds it to the table expression by expression. Three copies of the table are gone.

  ## An unanswered question was painted as a wrong one

  `--pie-missing` and `--pie-incorrect` both resolved to `--color-error`, so under
  every DaisyUI theme an unanswered question and a wrong one were the same colour.
  `--pie-missing` now takes `--color-warning`, the mapping the rest of PIE already
  declares: pie-elements-ng keys it to `warning`, and the assessment toolkit's
  `.pie-warning` rule paints it.

  ## Feedback marks and control boundaries were unreadable

  DaisyUI's semantic slots are background colours — `--color-success` is chosen to
  sit behind `--color-success-content` — while PIE paints `--pie-correct`,
  `--pie-incorrect` and `--pie-missing` as `color:`. Taken verbatim, the correct mark
  measured 1.26:1 against the page under `acid` and 1.96:1 under `light`, against SC
  1.4.3's 4.5:1.

  `--pie-border` and `--pie-button-border` have the same shape of problem against SC
  1.4.11's 3:1. They map to `--color-base-300`, a surface tint, so a boundary painted
  with it sits between 1.09:1 and 1.53:1 across the shipped themes. What makes that a
  defect rather than a subtle divider is that `--pie-button-bg` resolves to
  `--color-base-100`, the page's own colour: for a toolbar button, an answer-eliminator
  toggle, or the inline TTS control, that border is the only thing separating the
  control from the page behind it. `--pie-border-dark` is corrected too, since
  `--color-neutral` collapses to 1.09:1–1.85:1 against the page in dark themes, taking
  the graph tool's grid lines with it.

  The repo already had one component routing around this: the annotation toolbar was
  given its own contrast-checked border token because, as the note in
  `color-schemes.css` puts it, `--pie-border` "carries a surface tint that leaves the
  outline at ~1.1:1". Correcting the token means the next component does not need its
  own escape hatch.

  The selected button surface had the related inverse problem. DaisyUI chooses
  `--color-base-content` against `--color-base-100`, but PIE also paints it on
  `--pie-button-active-bg`. Under `valentine`, the direct `--color-base-300` mapping
  left selected picker text at 4.17:1. The active background now keeps 70% of that
  deeper tint and mixes toward `--color-base-100`, the nearest 5% step that clears
  4.5:1 across the shipped DaisyUI themes. The public PIE token and cascade stay the
  same; only the inaccessible provider-derived value is corrected.

  The feedback and boundary corrections go through `legibleColorAgainst`: they
  leave a slot untouched when it already clears its minimum against
  `--color-base-100`; otherwise they use the largest 5% share that passes, mixed
  toward `--color-base-content`. Mixing toward the theme's own text colour borrows
  the theme's guarantee — base-content is what that theme chose to be readable on
  that surface — so one code path lightens a mark in a dark theme and darkens it in
  a light one. Stepping down from the top keeps as much hue as the threshold allows:
  36 of the 84 theme/slot feedback combinations need no correction and keep their
  exact colour.

  `--pie-border-light` is deliberately left alone. It is the token the players use for
  card edges and pane dividers, which 1.4.11 exempts, and a 3:1 outline around every
  item card would be a visual regression rather than a fix. The `-secondary` tints are
  untouched for the same reason: they are fills, and what has to contrast with them is
  the text on top.

  ## Measuring

  Contrast is measured by painting one pixel on a canvas and reading it back. DaisyUI
  5 resolves its palette in `oklch()`, and an oklch-to-sRGB implementation in this
  package would be a second opinion about colours the browser has already decided.

  Where the values are not measurable colours — `mapDaisyThemeToPieVariables` emits
  `var()` references, `bridge.css` is static CSS, and a server render has no canvas —
  the correction falls back to a fixed hue share: 30% for the 4.5:1 targets and 35%
  for the 3:1 ones, each the largest 5% step that clears its threshold for every
  affected slot in all 28 shipped themes. Deliberately pessimistic: a slot that needed
  no correction still gets pulled most of the way to the text colour.

- 1e0c10f: Collapse fixed component hues into the palette under a colour scheme.

  A component sometimes paints a hue the palette does not own: the periodic
  table's element cells encode category as a fixed pastel. Pinning their ink made
  them legible under a dark theme, but a colour scheme is a two-colour promise,
  and a pastel field ignores it — a learner on yellow-on-blue got a pastel grid.

  `--pie-fixed-hue-collapse` is the share by which such a hue folds into the
  palette. A component mixes its own value towards `--pie-background-dark` and
  `--pie-text` by this share, so `0%` renders the authored hue exactly and `100%`
  removes it. Base Themes set `0%`; every built-in colour scheme sets `100%`, and
  a registered custom scheme collapses without declaring anything, because it is a
  palette a host chose for a learner. A scheme that wants a hue encoding kept sets
  `0%` itself.

  Both ends of the mix are exact, so a Base Theme renders the periodic table byte
  for byte as before. Under a scheme its cells take the scheme's recessed surface
  and ink — measured across all ten built-ins, 5.44:1 at worst and 19.26:1 at best
  — and the cell edge takes `--pie-border`, which the palette corrects to 3:1,
  because collapsed fills sit on the panel at about 1.1:1 and can no longer
  separate themselves. Category then lives where it does not depend on hue: the
  badge row filters by it, the selected-element panel names it, and each cell's
  accessible name carries it.

  Sweeping those ten also cost the cell's secondary text its opacity. Fading the
  atomic number, name and mass spent contrast the palette cannot always afford: at
  0.8 the atomic mass measured 4.12:1 under grey-on-light-grey and 4.00:1 under
  purple-on-light-green, whose ink and recessed surface hold only 6.46:1 and 5.44:1
  before anything is faded. Size and weight carry the hierarchy instead, which also
  lifts the worst pairing under a Base Theme from 6.01:1 to 8.99:1.

  `--pie-text` against `--pie-background-dark` is now a certified contrast
  relationship, since that pair is where a collapsed hue lands. Every built-in
  palette already clears it; a custom scheme that does not now warns.

- e8a6f0e: Prune the shipped content stylesheet: remove what could not be made accessible,
  tweak what could.

  Removed. A `#stimulus` / `#item` pair of 50%-wide left floats hard-coded a
  two-column layout keyed to two global ids: it cannot reflow at a
  320px-equivalent width (SC 1.4.10), and being id-based it applied to any element
  in the host document carrying either id. A `.lrn_feature h3` margin override and
  `.lrn_width_auto.table` styled a third-party product's markup that PIE does not
  render. None of the three had a correct form here.

  Tweaked. The heading reset dropped `font-weight: 500`, which flattened every
  authored heading to lighter-than-bold and weakened the visual hierarchy that
  mirrors the heading level. The answer-eliminator toggle moves from a fixed 28px
  box with an 18px glyph to `1.75em` / `1.125em`: PNP font scaling raises the
  surrounding text without touching px boxes, so the control used to stay put while
  its context grew — the em values are the same size at the default 16px base and
  stay past SC 2.5.8's 24px minimum for any base at or above 14px. The centred
  `.block-quote`, `.text-block` and `.equation-block` keep their 20% gutters on a
  wide viewport but drop them below 30rem, where they otherwise left a ~190px
  column.

  Kept deliberately: the MathJax `font-family` overrides, `.text-center`'s
  `!important`, and the bare `table` / `th` normalisation that authored tables
  depend on.

- a4beb70: Two additions a host needs to explain a resolved theme to a person: the token registry becomes a package export, and `provider="none"` becomes a supported mode.

  ## `@pie-players/pie-theme/token-registry.json`

  The registry already answers "what is this token for, and who owns it" for all 84 `--pie-*` names — owner, scope, category, status, fallback policy — and `check:theme-tokens` holds it against source on every commit. It was internal, so a host wanting to show that answer had to derive grouping from token names or keep its own list, and both drift the moment a token is added here.

  Exported as the JSON itself rather than a wrapper, matching how the stylesheets are exported, with `PieThemeTokenRegistryEntry` from the root entry point to type the import. `tsc` does not emit files it did not compile, so the build copies the JSON into `dist` alongside the CSS; a test pins the export entry, the copy step and `files`, because an export pointing at a file the build forgot resolves to a 404 for every consumer and nothing else would catch it.

  ## `provider="none"`

  `auto` lets any registered adapter that can read the target win, which on a DaisyUI page means PIE tokens follow `--color-*`. `none` resolves nothing and leaves the shipped defaults, which is how a host reproduces the palette it had before adopting a provider — the first thing to check when colours differ between two environments.

  Naming an unregistered provider already landed in the same place, by accident and undocumented. The mode short-circuits ahead of both the registry lookup and the document-element retry, since that retry exists so a subtree host inherits a themed page and would otherwise put the provider's values straight back. `unregisterPieThemeProvider` cannot take it away, because it is not in the registry at all.

  `PIE_THEME_PROVIDER_NONE` is exported for hosts that would otherwise hardcode the string.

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

- c16c77c: Mark eliminated answer choices that are not made of text: an X over images, and a
  line-through over rendered math, both in the same strike colour as the text.

  The strikethrough strategy paints with the CSS Custom Highlight API, which — like
  `text-decoration` — only draws on text. An answer choice whose content is a
  picture therefore looked completely untouched after being eliminated: the student
  got a pressed toggle button and nothing else.

  Images are replaced elements, so they cannot carry a pseudo-element either. Each
  `img` in an eliminated choice is now wrapped in a positioned
  `span.pie-answer-eliminator-image-strike` that hosts an absolutely-positioned SVG
  overlay drawing two diagonals corner to corner — upper-left to lower-right and
  lower-left to upper-right — for a big X over the whole image. Wrapping (rather
  than measuring and re-positioning an overlay) keeps the X glued to the image
  through later reflow: responsive resizing, a late image `load`, zoom.

  The wrapper preserves the image's own box: a fluid image that already spans its
  parent gets a block wrapper, a block-level image gets a `fit-content` block
  wrapper so it stays on its own line at its own width, and the wrapper's line box
  is collapsed so no descender gap lets the X overhang the artwork. Restoring the
  choice unwraps the image and returns the DOM to its original shape.

  The overlay is `aria-hidden` and `pointer-events: none` — the eliminated state is
  already announced on the label — and each diagonal is painted over a wider light
  casing line (`--pie-answer-eliminator-image-strike-casing-color`) so the X clears
  3:1 (SC 1.4.11) over dark artwork.

  ## Rendered math

  Math had the same problem for a different reason. MathJax's CHTML output draws
  every visible glyph as an `mjx-c` element with empty `textContent` — the character
  comes from `::before` generated content, which belongs to no Range — and its SVG
  output has no text at all. The highlight was painting only MathJax's
  `mjx-assistive-mml` copy of the source MathML, which is clipped to 1px, so a
  math-only choice looked identical to an un-eliminated one.

  For each `mjx-container` in an eliminated choice, the inner `mjx-math` box is now
  marked with `pie-answer-eliminator-math-strike` and painted by the theme. The
  rendered math box is an ordinary element, so this needs only a class and a
  pseudo-element — no wrapper, and MathJax's own layout is untouched.

  Which mark depends on the shape of the expression. A single row of symbols takes
  the centred line-through the prose takes. An expression that draws horizontal
  rules of its own — a fraction bar, a table rule — takes the diagonals an
  eliminated image takes, because a centred line lands on the math axis, exactly
  where the fraction bar already sits, and reads as a recoloured bar rather than an
  elimination. The split is structural (`mjx-mfrac`, `mjx-mtable`) rather than
  height-based: an inline `a/b` is only 1.16x its font size, indistinguishable in
  height from a radical (1.17x) or a parenthesised row (1.10x), yet it is precisely
  the colliding case. Radicals and stacked limits keep the line — their bars sit at
  the top, or the strike simply crosses the base.

  The paint target is the inner `mjx-math`, not the container: for inline math
  `mjx-container` is `display: inline`, so its rect is the surrounding line box — a
  constant ~1.16x font size whatever it holds — while the expression overflows it,
  a fraction by 3px above and 8px below. Painting the container both mismeasured
  the expression and drew the line in the wrong place.

  Only MathJax containers are marked. Natively rendered MathML keeps real text in
  `mi`/`mn`/`mo`, so the highlight already strikes every token there, and marking it
  too would double the line over one expression.

  ## One strike colour

  Text, images, and math all read `--pie-answer-eliminator-strike-color` (defaulting
  to `--pie-incorrect`), so a choice mixing prose, pictures, and math reads as a
  single treatment rather than three, and a host can restyle every part of an
  elimination from one property.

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

## 0.3.64

### Patch Changes

- dc44392: Make the frame's masking a host setting rather than a student one. How much surrounding context a test taker can still see trades against reading focus, which is a decision a programme makes for its whole population, so `--pie-tool-line-reader-frame-opacity` is now the only way to change it: the keyboard-only `[`/`]` adjustment — undiscoverable to anyone not reading the tool's aria-label, and with no pointer equivalent — is gone, and the component no longer writes the opacity inline, so a host declaration wins without `!important`.

  Promote the frame's masking properties to registered host contract. `--pie-tool-line-reader-frame-opacity`, `--pie-tool-line-reader-frame-color`, and `--pie-tool-line-reader-control-color` are now `component-public` entries in `packages/theme/src/token-registry.json` instead of package-private internals, since a deployment is expected to configure them and needs the compatibility guarantee that carries. The control colour is registered as the fill's companion: the glyphs sit on the frame and default to white for a dark scrim, so a light fill has to set it too and keep 3:1 against the fill. `--pie-tool-line-reader-outline-color` stays package-private.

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

## 0.3.63

## 0.3.62

### Patch Changes

- c73c995: Give the annotation toolbar outline and the annotation underline their own contrast-checked tokens, so neither depends on a token that cannot satisfy WCAG 2.2 SC 1.4.11.

  ## Toolbar outline

  The floating toolbar's stroke is the only boundary between it and the content
  behind it, so it has to clear 3:1 against both. It was derived from
  `--pie-border`, which cannot carry that: the DaisyUI bridge maps that token to
  `--color-base-300`, a surface tint rather than a boundary colour — `#eeeeee` at
  1.16:1 on the light base, `#15191e` at 1.12:1 on the dark one.

  The outline now reads a new `--pie-tool-annotation-toolbar-border`, defaulting to
  a measured `light-dark(#5c5c5c, #949494)` pair — dark grey on light surfaces,
  light grey on dark ones.

  Both arms are measured against the surfaces the toolbar is actually drawn on
  rather than against pure white and pure black. Real theme bases are off-white and
  off-black, and a grey chosen at the edge of passing against an extreme drops under
  threshold on everything else: across DaisyUI's 21 light and 14 dark themes, every
  light surface needs a grey no lighter than `#828282` and every dark surface one no
  darker than `#878787`. Those ranges are disjoint, so one value cannot serve both
  and `light-dark()` is the mechanism. `#5c5c5c` holds 5.22:1 as its worst case on
  the light surfaces and `#949494` holds 3.56:1 on the dark ones.

  `@pie-players/pie-theme` then hands the last word back to palettes that do choose
  a boundary colour deliberately:
  - `[data-theme="dark"]` and `pie-theme[theme="dark"]` pin the dark arm,
    `#949494`. `light-dark()` keys off the declared `color-scheme`, which pie-theme
    does not set, so without this a pie-theme dark page would take the light arm.
  - All ten `data-color-scheme` accessibility palettes map the outline to their own
    `--pie-border`, which each picks for maximum contrast against its own
    background. This rule sits after the dark rule deliberately — the two have
    equal specificity and a scheme can be active on a dark page. The schemes are
    named rather than matched with a bare `[data-color-scheme]`, so an unknown id
    cannot pull in the `:root` values (`--pie-border` is `#9a9a9a`, which misses 3:1
    on white).

  - Each palette also fixes which underline value applies. The underline default is
    selected by `[data-theme]`, which reports what the _page_ declares rather than
    which scheme is active — so a host declaring itself light while running a dark
    scheme pinned the light value over a dark background.

    The colours themselves were never the problem, so they are unchanged: `#4221d5`
    and `#9c89ec` clear 3:1 between them on nine of the ten backgrounds, and each
    scheme is simply given the arm that suits its own. Both states get that one
    value, because within a scheme the background is fixed regardless of what
    `data-theme` reports. Worst case is 4.33:1 (`light-gray-on-dark-gray`).

    `yellow-on-navy` is the sole exception: its `#33508a` background is mid-tone and
    neither arm reaches 3:1 (1.10 light, 2.71 dark), so there alone the underline
    defers to the palette's own `--pie-primary` (`#ffff99`, 7.54:1) — the same
    deference the outline makes to `--pie-border`.

    All three tokens are declared in both delivery routes: per scheme in
    `color-schemes.ts`, so `<pie-theme scheme="…">` applies them as inline styles
    with no CSS import, and in `color-schemes.css` for hosts that set
    `data-color-scheme` themselves.

  `--pie-tool-annotation-toolbar-border` is registered as a `component-public`
  token. Hosts overriding it must keep 3:1 against both the toolbar surface and the
  content behind it.

  ## Annotation underline

  `::highlight(annotation-underline)` took its colour from `--pie-primary`, a theme
  accent chosen against one background and therefore illegible on the other. It now
  reads `--pie-annotation-underline` (default `#4221d5`) and
  `--pie-annotation-underline-dark` (default `#9c89ec`). One value cannot serve
  both: `#4221d5` is 2.41:1 on black and `#9c89ec` is 2.85:1 on white. Each state
  gets its own token so overriding one never silently moves the other, and so
  either can beat a host-set `--pie-primary` — a `var()` fallback can never
  override a value the host actually set.

  The `prefers-color-scheme` media query only reports the OS preference, which is a
  guess at what the page is showing. Three mutually exclusive `[data-theme]` rules
  now override it: explicit `light` and `dark` take the matching default, and any
  other value — including DaisyUI theme ids — follows that theme's accent, falling
  back to the light default. All three carry attribute selectors, so they outrank
  the bare rules including the one inside the media query, whatever the source
  order.

  ## Upgrade note

  Two host overrides stop having their old effect, which is the point of the change
  rather than a side effect of it:
  - Setting `--pie-border` no longer recolours the annotation toolbar outline; set
    `--pie-tool-annotation-toolbar-border`.
  - Setting `--pie-primary` no longer recolours the annotation underline; set
    `--pie-annotation-underline` and `--pie-annotation-underline-dark`. A host that
    declares `data-theme` with neither token set still follows its accent.

- c73c995: Add four built-in accessibility color schemes: Grey on Light Grey, Purple on Light Green, Black on Violet, and Yellow on Navy.

  Each scheme ships in both places a scheme has to exist to be usable:
  - a `[data-color-scheme="<id>"]` block in `color-schemes.css`, setting the full
    token set (text, primary/secondary/tertiary, backgrounds, borders, focus, and
    correct/incorrect/missing states) so a host can activate it with the attribute
    alone.
  - a `BUILTIN_PIE_COLOR_SCHEMES` entry in `color-schemes.ts`, carrying the
    variables a scheme applies programmatically plus the `preview` swatch trio
    (`bg`, `text`, `primary`) that scheme pickers render.

  Purely additive: the six pre-existing schemes are untouched, and a host that
  sets no `data-color-scheme` is unaffected.

- 14666b3: Install the shared PIE content stylesheet from the player instead of requiring hosts to import it.

  `@pie-players/pie-theme/components.css` holds classes that authored content depends on but no component owns: passage markup (`.numbered-paragraph`, `.p-number`, `div.passage-title`), the legacy `kds-*` families, and the `pie-answer-eliminator-*` styles. `PieItemPlayer.svelte` already imported that stylesheet, but in this package's Vite library build a plain CSS import is extracted to `dist/assets/pie-item-player.css` — a file nothing loads at runtime and no `exports` entry exposes. The import was a silent no-op, so hosts rendered authored passages unstyled unless they happened to import the stylesheet themselves, which was documented nowhere.

  `@pie-players/pie-item-player` now inlines the stylesheet as text (`?raw`) and installs it once per document at import time, alongside custom-element registration, so it is in place before any instance renders. The separately importable session-debugger entry installs it too. The orphaned `dist/assets/pie-item-player.css` is no longer emitted. `@pie-players/pie-section-player` and `@pie-players/pie-assessment-player` are covered transitively, since they render items through the item player.

  The stylesheet is prepended to `<head>` and deliberately left unlayered, so host CSS that loads later still wins at equal specificity — the placement hosts were previously told to arrange by hand. A cascade layer would have been wrong here: unlayered author declarations beat all layered ones regardless of specificity, so a host reset as broad as `p { margin: 0 }` would have silently outranked `.numbered-paragraph { margin-left: 36px }`.

  Hosts that want to own the stylesheet can set `<html data-pie-content-styles="host">` before the player script runs; the player then installs nothing and warns once if no content stylesheet turns out to be present. `components.css` declares `--pie-content-styles` on `:root` as the presence sentinel behind that check.

  Upgrading hosts do not have to remove an existing `import "@pie-players/pie-theme/components.css"` for this release to be correct: installation is idempotent, and two matching copies render identically. But a host copy loads later than the installed one and therefore wins ties at equal specificity, so a host copy pinned to an older `@pie-players/pie-theme` would silently override newer player rules. Rather than leave that to be discovered, the players now log a one-time warning naming the redundant import when they detect a second copy in the document.

  `@pie-players/pie-print-player` installs it the same way, from its `src/index.ts` entry. This player never told hosts to import the stylesheet at all, so it had no working route to these styles. The gap is worse than a cosmetic one here: `components.css` owns `@media print { .noprint, .kds-noprint { display: none } }`, so a missing copy did not just render authored passage markup unstyled — it printed content the author had marked as non-printing. Nothing in the package strips authored classes on the way through; `processMarkup` swaps only the interactive element tags and returns the surrounding markup verbatim, and `pie-print` renders into light DOM (`createRenderRoot()` returns `this`), so a document-level stylesheet is the only thing that can reach that content.

  New in `@pie-players/pie-players-shared`: `installContentStyles`, `contentStylesPresent`, `contentStylesOptedOut`, `auditContentStyles`, plus a narrow `@pie-players/pie-players-shared/ui/content-styles` export. Print player imports through that subpath rather than the package root, because players-shared declares `sideEffects: true` and print player externalizes nothing — the root barrel would have bundled all of players-shared into `print-player.js`.

  Hosts that already import `@pie-players/pie-theme/components.css` need no change — installation is idempotent and a duplicate host copy simply wins on document order.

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

- c810459: Make the documented active/open trigger hooks work again in the inline TTS tool.

  `README.md` documents `--pie-tool-trigger-active-background`, `-color` and
  `-border-color` as the supported way to style the trigger while its panel is
  open, instead of overriding broad tokens such as `--pie-primary`. The component
  referenced none of them, so a host following the documentation got no effect.
  PIE-727 added these hooks for exactly this control; they were lost in a later
  refactor, and the stale registry metadata pointing at this package is what
  surfaced it.

  All three now apply while `aria-expanded="true"`, which the markup already
  maintains.

  Each hook falls back to the value the control already resolves to, so setting
  none of them leaves the trigger looking identical open and closed. That is
  deliberate: unlike the calculator's equivalent hooks, this trigger has never had
  a filled active look — the panel opening is itself the state indication — and
  introducing one would restyle a shipped control for every host. The README
  previously claimed the unset default derived from `--pie-primary`, which had
  never shipped here; it now describes the actual fallbacks.

  Verified in Chromium by comparing the three properties as sRGB bytes rather than
  as computed-style strings, since routing an identical value through one more
  `var()` layer changes the colour space Chromium serialises to. With the hooks
  unset, open matches closed exactly. With them set, all three take effect, and
  they stop applying once `aria-expanded` goes false.

  The token registry regains this package in `definedIn` for the three hooks.

## 0.3.61

## 0.3.60

## 0.3.59

## 0.3.58

## 0.3.57

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.56

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.55

## 0.3.54

## 0.3.53

### Patch Changes

- ee6c081: Add the initial PIE theme token registry contract, source-usage gate, theme parity checks, compatibility fallback chains, and broad theming accessibility planning artifacts for safer host theme overrides.

## 0.3.52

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

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.39

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.38

### Patch Changes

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

- Temporary release changeset: patch all publishable packages to keep lockstep versions.

## 0.3.30

### Patch Changes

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

## 0.3.1

## 0.3.0

### Minor Changes

- Adopt monorepo-wide fixed versioning and establish the first lockstep release train at 0.3.0.

### Patch Changes

- 9385ce0: Release all publishable packages in the repository.

  This intentionally triggers a full patch release sweep across all non-private workspace packages.

## 0.1.2

### Patch Changes

- beffcc0: Release all publishable packages.

## 0.1.1

### Patch Changes

- 71a9581: Update publishing documentation and regenerate custom element inventory to reflect current custom element registration entrypoints and publishable package scope.
