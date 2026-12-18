# @pie-players/pie-tool-tts-inline

## 1.0.0-beta.15

### Patch Changes

- d7c5196: The highlighter gains keyboard annotation. Placing `annotationToolbar` on an item or passage toolbar now renders its Annotate button there, which starts a mode in that content: the arrow keys move a visible caret, the platform's word modifier moves it by word, Shift extends a selection and opens the annotation strip on it, Tab moves into the strip, and Escape or the button stops the mode with focus back on the button. Starting and stopping are announced, and the button reports its state through `aria-pressed`. Hosts R and S, which place `annotationToolbar` on item and passage toolbars, gain the button there. A host composing its own toolbars gets the contract from `@pie-players/pie-assessment-toolkit/tools/registration`: `KEYBOARD_SELECTION_REQUEST_EVENT`, `KEYBOARD_SELECTION_CHANGE_EVENT`, `KEYBOARD_SELECTION_ATTRIBUTE` and `KeyboardSelectionDetail`; a request no gateway claims is reported as a `tool-request-open` failure. The same entry now exports `flatTreeParentElement`, `walkFlatTree` and its `FlatTreeVisitResult`. Item toolbars call a `selection-gateway` registration's `renderToolbar`, and `filterToolIdsByActivation` accepts several activations.

  An item toolbar button takes focus when a pointer presses it, which WebKit does not give it, so in Safari closing a tool's window returns focus to its button. The section player's scroll hint no longer covers a control that keyboard focus scrolls to the bottom of the items pane. Escape in the strip no longer brings it straight back. On Hosts R and S, after an action in the strip, selecting the same text somewhere else, or growing the selection by a space, opens the strip again, where before it stayed down. In Safari, Shift+F10 no longer closes the strip as it takes focus, and Escape or an action in the strip returns focus to where it was, which it lost before. On Hosts A, C and R, which place `textToSpeech`, the reading panel that drops below its button when the space beside it is too narrow now opens above the button where below would leave the viewport, and pins to the viewport's bottom where neither holds it.
- 1a85804: Under `ndsIcons`, the calculator window's controls now follow a locale change. The window renamed a `<pie-nds-icon-button>` control only when it found the tag `nds-icon-button`, which the vendored button stopped registering when it became `pie-nds-icon-button`, so a screen reader kept the names of the locale the window opened in while the tooltips moved.

  `<pie-nds-icon-button>` now loads through one helper, `loadNdsIconButton` in `@pie-players/pie-players-shared/ui/fontawesome`, for the toolbar, the calculator window, the read-aloud trigger, the answer eliminator's toggles and the items pane's scroll hint. A bundle that fails to load is imported once and reported by one warning, like a FontAwesome stylesheet that fails; each control used to retry the import, and most warned on their own. Every one of those controls is then a plain button. The scroll hint and the window's controls used to stay undefined elements, which draw no button at all: the scroll hint now waits for the tag as the toolbar does, and the window rebuilds its controls as plain buttons once the load fails. The module also exports `NDS_ICON_BUTTON_TAG`, `isNdsIconButton`, `isNdsIconButtonDefined` and `installNdsIconButtonAssets`, the FontAwesome setup a mounted button needs.

  Host A, the one recorded host that sets `nds-icons`, passes no `locale`, so the label fix does not reach it. Its scroll hint is a plain button until the tag registers, then the NDS one, and a failed load now leaves it plain controls that work.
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
- Updated dependencies [ac27f13]
- Updated dependencies [79e127f]
- Updated dependencies [1f7af9f]
  - @pie-players/pie-players-shared@1.0.0-beta.15
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.15

## 1.0.0-beta.14

### Patch Changes

- 3081d90: `--pie-tool-trigger-background` sets the resting fill of every tool button: the section, passage and item toolbars, the inline read-aloud, calculator and answer-eliminator triggers, and the NDS icon buttons the players render under `nds-icons`. It inherits, so one declaration on the player element reaches the section toolbar, which the player renders inside its own shadow root where no host selector reaches. Until now an NDS button's fill followed only `--pie-background-dark`, the token the section player also paints its backdrop from, so a host clearing that backdrop cleared the section toolbar's button fills with it. Unset, every button keeps the fill it has today.
- ced9cff: `ToolbarContext.ui.position` gives a tool the side its toolbar sits on. In a `right` item or passage toolbar the packaged text-to-speech registration opens its panel as `left-aligned`, beside the trigger, where the row and floating modes had covered the tools below it. The `left-aligned` panel opens toward the inline start: of the toolbar's direction when other tools share the trigger's row, and of its overlay boundary's direction (the card's) otherwise. A top bar under a right-to-left interface, and the rail of a right-to-left card, now open it to the trigger's right, where it had covered tools or dropped below the trigger. When a layout change moves the panel to the trigger's other side, focus inside the tool returns to the trigger.
- Updated dependencies [268468c]
- Updated dependencies [1cc2fb1]
- Updated dependencies [44b7249]
- Updated dependencies [fcefc87]
- Updated dependencies [43397dd]
- Updated dependencies [801fb61]
- Updated dependencies [2700860]
- Updated dependencies [2f88a73]
- Updated dependencies [2c47ede]
- Updated dependencies [3081d90]
- Updated dependencies [ced9cff]
- Updated dependencies [4af3527]
- Updated dependencies [8d28c4a]
- Updated dependencies [0b452c8]
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.14
  - @pie-players/pie-players-shared@1.0.0-beta.14

## 1.0.0-beta.13

### Patch Changes

- Updated dependencies [effc992]
- Updated dependencies [2f7b7d2]
- Updated dependencies [c926cc3]
- Updated dependencies [7a1a629]
- Updated dependencies [54059e5]
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.13
  - @pie-players/pie-players-shared@1.0.0-beta.13

## 1.0.0-beta.12

### Patch Changes

- f07994a: Read-aloud reads what a screen reader reads, and offers itself only for content it can read (PIE-1555).
  - Text hidden from sight only, by `sr-only`, `pie-sr-only`, `visually-hidden` or the clipped one-pixel box they draw, is read when it sits beside text hidden with `aria-hidden`: it is that text's spoken form. `<span aria-hidden="true">fed</span><span class="sr-only">f e d</span>` reads "f e d", as a screen reader does. Read-aloud skipped both halves, so a decoding item that spells each choice rather than say it read nothing. The alternate reads where its counterpart is shown, with no cut or pause around it, and its words highlight the counterpart. Other text hidden from sight, such as an element's instructions for screen-reader users or an icon's label, stays unread.
  - The read-aloud button shows only when the content holds text read-aloud would speak, or a catalog idref. The check counted every string in the item's config, ids, settings and URLs included, so every item passed it, those that are only pictures too. It now leaves those out, and text hidden from assistive technology, and reads every string a model holds, however deep: an EBSR's prompts and choices sit in its parts, a rubric's traits in its scales. One word still counts where a model holds shown text, such as a choice's `label`. A student whose profile grants read-aloud keeps the button whatever the content, as before, since the check never withdraws a granted accommodation.
  - A read that finds nothing says "Nothing to read aloud here" in the panel, on screen, until the button is pressed again or four seconds pass. The panel closed without a word on screen, so a press of Play seemed to do nothing.

  Hosts A, R and C, which place read-aloud, see all three. The consumer pad records no host styling or querying the inline tool's panel, whose notice replaces its controls.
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
- 66477a7: Toolbar buttons follow one appearance contract (PIE-986).
  - Under `ndsIcons`, every packaged tool's toolbar button now renders as `<pie-nds-icon-button>`, not only the calculator's: `pie-default-tool-loaders` gives each built-in icon name a FontAwesome glyph, so the toolbar is no longer a mix of circular NDS buttons and square framework buttons. The protractor takes `compass-drafting`, since FontAwesome draws no protractor.
  - An open tool's NDS toolbar button is now visibly on. The `tertiary` variant painted on and off alike, so the open state reached assistive tech only (WCAG 1.4.1, 1.4.11); it now takes the fill and glyph the plain button's on state paints.
  - The toolbar's on state, plain and NDS, honours `--pie-tool-trigger-active-background`, `-color` and `-border-color`, the hooks the inline TTS and calculator triggers already honour, so a host styles every open tool with one set. Unset, it paints what it painted before. Hovering an open plain button no longer swaps its glyph to the off-state hover colour.
  - The inline calculator trigger's border and ink read `--pie-button-border` and `--pie-button-color` ahead of `--pie-border` and `--pie-text`, like the toolbar's buttons, and its hover glyph follows `--pie-button-hover-color` through the theme instead of a fixed `#667eea`. A host that sets the button tokens now restyles this trigger with the toolbar; one that set only `--pie-border` or `--pie-text` sees it follow the button tokens instead. Of the recorded hosts, one sets `--pie-button-border`, `--pie-button-color`, `--pie-border` and `--pie-text`, so its trigger border and ink move to its button values, matching its toolbar; the other sets both pairs to `inherit` under a colour scheme, so it is unaffected. The trigger fill keeps reading `--pie-button-background-color` ahead of `--pie-button-bg`, the order a recorded host's `initial` override relies on.
  - The vendored NDS icon button is refreshed to NDS `v5.6.0` by a new `bun run sync:nds-icon-button` script, which builds it from an NDS checkout with this repository's toolchain and applies PIE's patches. The button now forwards `button-aria-pressed`, `expanded` and `controls` to its inner `<button>` itself, so the toolbar and the inline TTS trigger stop mirroring them by hand.
- 641a3f3: The inline TTS trigger, speed, rewind, fast-forward and stop buttons show their accessible name as a hover tooltip (PIE-1546). The NDS trigger gets it on its inner button, which `<pie-nds-icon-button>` does not forward `title` to.
- Updated dependencies [3b47fd3]
- Updated dependencies [677f1e3]
- Updated dependencies [66477a7]
- Updated dependencies [a6f323c]
  - @pie-players/pie-players-shared@1.0.0-beta.11
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.11

## 1.0.0-beta.10

### Patch Changes

- b8ba5f4: The vendored NDS icon button now registers as `<pie-nds-icon-button>`. On a page that also loads NDS, the shared `nds-icon-button` name left whichever copy defined second skipped or throwing, so PIE's toolbar, read-aloud and scroll-hint buttons could render with the host's version. The `./nds-icon-button` export path, the `nds-icons` opt-in and the `nds-icon-button__*` BEM classes are unchanged; a host stylesheet that selects the old element name must select `pie-nds-icon-button`.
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
- Updated dependencies [388d44c]
- Updated dependencies [cdedeb8]
- Updated dependencies [cdedeb8]
- Updated dependencies [af92439]
- Updated dependencies [da266bd]
- Updated dependencies [ed88428]
- Updated dependencies [c100692]
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.10
  - @pie-players/pie-players-shared@1.0.0-beta.10

## 1.0.0-beta.9

### Patch Changes

- Updated dependencies [5eb7c60]
- Updated dependencies [5eb7c60]
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.9
  - @pie-players/pie-players-shared@1.0.0-beta.9

## 1.0.0-beta.8

### Patch Changes

- a9695b7: Toolbar glyphs no longer render blank (R-03, R-13, R-14, R-24). The FontAwesome that `<nds-icon-button>` needs comes from one place, `@pie-players/pie-players-shared/ui/fontawesome`, now used by the item toolbar, the inline TTS control and the section player's scroll hint, which under `ndsIcons` previously had no FontAwesome in its shadow root. The highlighter and strikethrough icon names gain built-in glyphs, and the answer eliminator's button draws its registration's icon. The annotation toolbar's screen-reader announcements follow the interface locale.
- Updated dependencies [bfd0d5f]
- Updated dependencies [551ffeb]
- Updated dependencies [ff8ab38]
- Updated dependencies [525c81c]
- Updated dependencies [da39465]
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
  - @pie-players/pie-players-shared@1.0.0-beta.8

## 1.0.0-beta.7

### Patch Changes

- cf50df9: Expose native element types and tag-name inference for ruler, protractor, inline TTS, section layouts and the assessment player. Tool and layout inputs share their implementation's property types; section host methods come from a declared interface, which keeps the published declarations compatible with TypeScript 5.4, and assessment members derive from their implementation. Section snapshots remain nullable before the kernel binds. Existing host assignments, registration, package entrypoints and runtime exports are unchanged; hosts configuring these elements can replace local casts with the exported types.
- 54c2841: Keep native tool property types optional until the Svelte component mounts and supplies its defaults. Hosts can assign properties immediately after construction; reads must account for an unset value before mount. Runtime behavior and existing host assignments are unchanged.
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

## 1.0.0-beta.6

### Patch Changes

- @pie-players/pie-assessment-toolkit@1.0.0-beta.6
  - @pie-players/pie-players-shared@1.0.0-beta.6

## 1.0.0-beta.5

### Patch Changes

- Updated dependencies [e0797ec]
- Updated dependencies [db7d543]
- Updated dependencies [2dee856]
- Updated dependencies [f5e11b1]
  - @pie-players/pie-players-shared@1.0.0-beta.5
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.5

## 1.0.0-beta.4

### Patch Changes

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
- Updated dependencies [67112f8]
- Updated dependencies [b1f5a06]
- Updated dependencies [9d1bab9]
  - @pie-players/pie-players-shared@1.0.0-beta.4
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.4

## 1.0.0-beta.3

### Patch Changes

- Updated dependencies [a9fb597]
- Updated dependencies [66cb4d4]
- Updated dependencies [36a21f8]
- Updated dependencies [ec6fd81]
  - @pie-players/pie-players-shared@1.0.0-beta.3
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.3

## 1.0.0-beta.2

### Patch Changes

- Updated dependencies [8ca86da]
- Updated dependencies [660d0e6]
  - @pie-players/pie-players-shared@1.0.0-beta.2
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.2

## 1.0.0-beta.1

### Patch Changes

- 4825d4b: `createPersonalNeedsProfileFromAfa` builds a profile from an AfA PNP 3.0 record, and the PNP configuration guide gives each AfA feature's disposition. A profile's `activateAtInit` grants a tool and turns it on the first time a toolbar renders its button in a scope, under the new `pnp-activate-at-init` rule; `ToolPolicyEntry` carries the flag. A profile's `toolParameters` sit under the assessment's and item's, and the three layers now merge key by key where an item entry used to replace the assessment's whole. Read-aloud takes `rate`, `pitch` and `volume` from its `textToSpeech` parameters: `pie-tool-tts-inline` gains `base-rate`, `pitch` and `volume`, `TTSConfig` gains `volume`, and the server backend sends `pitch` on the `pie` transport.
- 055a2d7: Rewind and fast-forward keep keyboard focus after they are pressed, so either can be pressed repeatedly. Focus no longer jumps to Stop while the read restarts from the new position.
- Updated dependencies [4825d4b]
- Updated dependencies [21563ca]
  - @pie-players/pie-players-shared@1.0.0-beta.1
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.1

## 1.0.0-beta.0

### Major Changes

- 956f4be: Open the 1.0 line. 1.0.0 ships first as `1.0.0-beta.N` prereleases under the `beta` dist-tag, while `latest` stays on 0.3.75. Releases stay patch-only after 1.0, breaking changes included, so pin exact versions.

### Patch Changes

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
- 83eab07: With `ndsIcons` on a page that links no Font Awesome Pro, the toolbar's calculator button and the calculator window's controls render in Font Awesome Free Solid; they rendered blank or as boxes before. The toolbar and the read-aloud button no longer request `/_fa-pro/` stylesheets, which only the section demos serve.
- caea2bb: The toolbar and the inline read-aloud tool no longer link Roboto from Google Fonts. NDS icon buttons take Roboto from the stylesheet the NDS button links from `ui.renaissance.com`, which was already in place first on every page that renders one, unless the page links a stylesheet whose URL contains `Roboto`. That CDN serves its font files to Renaissance origins only, so a page elsewhere links its own Roboto.
- 90d40c6: A server read whose response carries no speech marks highlights each sentence as it plays: the provider's `onPlaybackStart` passes a `TTSPlaybackStart` saying whether the audio carries word boundaries, and the reader paints the part's sentences when it does not. `<pie-tool-tts-inline>` lost its `language` property and speaks the runtime context's content language, as the annotation toolbar's read-aloud does, and it reports a read with nothing to read only under `PIE_TTS_DEBUG`. Neither tool logs a start failure to the console any more; the toolkit reports it. Read-aloud word highlighting re-adapts its colours when a `<pie-theme>` mounts after the reader or changes its theme, and stops observing on dispose. `PollyServerProvider` and `GoogleCloudTTSProvider` create their SDK client through a protected `createClient`, which a subclass can override.
- 7a27a68: Internal readability pass: comments describe the current behavior, magic
  numbers are named constants, and repeated logic is folded into local helpers.
- ded130d: Tool failures that only reached the console now reach `framework-error`, recoverable and once per tool and phase: a toolbar that throws opening or hosting a requested tool (`tool-request`), a registration's relevance or applicability check that throws (`tool-registration`), annotation highlights that fail to save or restore (`tool-state-save`, `tool-state-load`), and speech that fails after it started (`tool-playback`). `reportToolModuleFailure(toolId, error)` is replaced by `reportToolFailure(toolId, phase, error)`.
- d83c044: `TTSService.stop()` now also closes an open `<pie-tool-tts-inline>` panel, and `requestControlHandoff` and its handoff event are removed; a read that ends on its own keeps the panel open. Providers drop `isPlaying`, `isPaused`, `providerName` and `version`, and `TTSProviderCapabilities` keeps `supportsWordBoundary`, `defaultHighlightMode`, `supportsSSML` and `maxTextLength`. `ToolProviderApi.getCapabilities` and `ToolProviderCapabilities` are removed. `StandardTTSConfig` and `TTSConfigExtensions` fold into `TTSConfig`, and `mathTokenHighlighting` moves to the toolkit's TTS config. `TtsServiceApi` loses `isPlaying`, `isPaused`, `getCurrentText`, `getCapabilities`, `initialize`, `setHighlightCoordinator` and `setCatalogResolver`, `TTSService` loses `getLastError`, and `HighlightCoordinatorApi` replaces `highlightRange`, `clearHighlights`, `isSupported` and `updateTTSHighlightStyle` with `clearTTSWord`. `ensureTTSReady()` takes no argument, and `TTSService.ts` no longer re-exports the `@pie-players/pie-tts` types.
- 1b0c09d: tts-inline follows the TTS service's run owner instead of a window-global slot: `speak` takes an `ownerId` and the rate the read starts at, and `getRunOwner()` names the run's owner, so a read another tool starts closes the inline panel. Content holding only a `data-catalog-idref` card is read, and the tool shows for it (`hasSpokenContent`). A read with nothing to speak says so, and a readiness failure reports `tools.textToSpeech.initFailed`, which replaces `tools.textToSpeech.inline.initFailed`. `setHighlightTargetResolverProvider` is required on `TtsServiceApi`.
- 743b8e4: `validateEndpoint` is gone from the TTS settings and the server provider's config: `endpointValidationMode` alone picks the probe `initialize()` runs, `none` when unset on the provider and `voices` on a toolkit `server` backend, as before. `resolveTTSRuntimeSettings` resolves `layoutMode`, an unknown value to `left-aligned`, so `resolveTTSLayoutMode` and `normalizeTTSLayoutMode` are removed and `TTSHostToolbarLayout` drops its constant `mount`. `speedRate` is typed by the new `SpeedRateBucket` from `@pie-players/pie-tts`, the custom transport's `providerOptions` keys (`speedRate`, `lang_id`, `cache`) are typed, and the server provider replaces a `speedRate` outside the three buckets with the one `rate` gives. `TOOL_ACTIVE_CHANGE_EVENT`, on `tools/registration`, names the event a tool element announces its open state with.
- Updated dependencies [7bc0b83]
- Updated dependencies [403a673]
- Updated dependencies [ef49bbe]
- Updated dependencies [ef49bbe]
- Updated dependencies [32edbc8]
- Updated dependencies [50710b1]
- Updated dependencies [87a9657]
- Updated dependencies [daddf91]
- Updated dependencies [aa71a77]
- Updated dependencies [6d0cc20]
- Updated dependencies [83eab07]
- Updated dependencies [caea2bb]
- Updated dependencies [956f4be]
- Updated dependencies [90cf6cd]
- Updated dependencies [e78ec86]
- Updated dependencies [6d91970]
- Updated dependencies [8252909]
- Updated dependencies [90d40c6]
- Updated dependencies [7a27a68]
- Updated dependencies [d221bd5]
- Updated dependencies [c15eb92]
- Updated dependencies [1549c19]
- Updated dependencies [ded130d]
- Updated dependencies [db71789]
- Updated dependencies [e6bf982]
- Updated dependencies [d83c044]
- Updated dependencies [8235283]
- Updated dependencies [1b0c09d]
- Updated dependencies [743b8e4]
- Updated dependencies [97a00b8]
- Updated dependencies [e31114a]
  - @pie-players/pie-assessment-toolkit@1.0.0-beta.0
  - @pie-players/pie-players-shared@1.0.0-beta.0

## 0.3.75

### Patch Changes

- d58f703: The annotation toolbar's read-aloud reads spoken cards. A `data-catalog-idref` node the selection holds whole reads its card, from the cards the selection's shell registered and then the assessment's, as tts-inline reads it; a selection holding part of a node reads the selected text. `speakRange` takes a `catalogContext`, and `catalogContextHolding` gives a tool serving several shells the context of the shell holding a node. The read button stays focused while it reads; it used to disable itself, which dismissed the strip and stopped the read a frame after it started.
- c6b509c: Each section-player input has one tier: `nds-icons`, `locale` and `tool-config-strictness` are layout attributes only, and `assessmentId`, `onFrameworkError`, `onStageChange`, `onLoadingComplete` and tool config are `runtime` keys only, so a host that sets `assessment-id` or a callback property on a layout element moves it into `runtime`. The toolkit's `pnp-enforcement` attribute is gone; set `tools.pnpEnforcement`. Layout elements drop `selectComposition`, `selectNavigation`, `selectReadiness` and the readiness-phase types; read `getSnapshot()` and listen for `pie-stage-change`. The section player's entries are the root, `./browser`, the splitpane component subpath, `./contracts/runtime-host-contract`, `./contracts/host-hooks`, `./policies` and `./item-section`; a host importing another component subpath imports the root. The layout-contract constants, `SECTION_PLAYER_PUBLIC_EVENTS`, `isPreloadEnabled` and `isTelemetryEnabled` are removed; read `resolveSectionPlayerPolicies(policies)`. The toolkit's `./runtime/engine` no longer exports `createReadinessDetail`, `resolveOnFrameworkError`, `DEFAULT_ASSESSMENT_ID` or `EffectiveRuntime`.

  `ToolkitCoordinatorApi` drops `getServiceBundle`, `getInitStatus`, `isToolEnabled`, `registerToolContextResolver` and `setToolContextResolvers`, and the toolkit element drops `getServiceBundle()`; read the coordinator's service properties, `isReady()` and `getToolConfig()`, and pass resolvers as `runtime.toolContextResolvers`. A host-supplied coordinator must implement `onReadyChange`. `ToolkitInitStatus` and `ToolkitServiceBundle` are removed. `createEmptyPersonalNeedsProfile` moves to `@pie-players/pie-default-tool-loaders`, which drops `registerPackagedTools`, `registerDefaultToolModuleLoaders`, `PACKAGED_TOOL_ORDER`, `PACKAGED_TOOL_PLACEMENT`, `UNIVERSAL_SUPPORTS_PRESET` and the re-exported `ToolModuleLoader`. The policy source-tag types, `ToolPolicyEntry.sources` and `ToolPolicyDiagnostic.source` are removed; a decision's `rule` and a diagnostic's `details` carry attribution, and `"tts"` is no longer special-cased as a tool id. A profile's `prohibitedSupports` now outranks item and district requirements, so PNP precedence is one order: district block, `false` override, item restriction, prohibition, `true` override, item requirement, district requirement, profile support. `stimulusRefs` is removed from the shared types, and `toolConfigs` and `toolParameters` are object-valued records. `@pie-players/pie-tool-calculator-shared` drops its root entry; import `/calculator-element`. The PNP debugger and TTS settings panels dispatch `close` from the host element, without bubbling.

  Text-to-speech names a server provider one way: `backend: "server"` with `serverProvider: "polly" | "google" | "custom"`, so a host setting `backend: "polly"` or `"google"` moves the name to `serverProvider`, and a string `provider` is rejected. Keys nested under `settings` are no longer read; move them, `mathSpeech` included, to the top level. `TextToSpeechToolProviderConfig` is closed and exported in place of `ToolConfig` and `TTSToolConfig`. `TTSFeature` and `ITTSProvider.supportsFeature` are removed; a custom provider deletes the method. `DEFAULT_TTS_SPEED_OPTIONS`, `normalizeTTSSpeedOptions`, `resolveRuntimeProvider`, `resolveTTSBackend`, `resolveTransportMode` and `BrowserVoiceTraits` leave `./tools/registration`. `TtsServiceApi.onStateChange(callback)` returns its unsubscribe function and `offStateChange` is removed, and `bindTtsAudioHandoff` drops `listenerId`. A custom highlight coordinator implements `highlightTTSWordElement` and `highlightTTSSentenceElements`; `clearAll` leaves the interface. `TTSService.initialize` rejects when its provider fails to start, and the coordinator owns the browser fallback, reported as `pie-tool-init-fallback`. `<pie-tool-tts-inline>` defaults `layoutMode` to `left-aligned`, and reads `--pie-button-border` and `--pie-button-hover-bg` in place of `--pie-button-border-color` and `--pie-button-hover-background-color`. The annotation toolbar offers read-aloud only when a toolbar hosts `textToSpeech`. `--pie-background-light` leaves the theme token registry, the assessment player's navigation reads `--pie-background` in its place, and the dictionary and picture-dictionary panels read `--pie-secondary-background`. `PieThemeTokenScope` drops `"unsupported"` and `PieThemeTokenStatus` drops `"intentional-gap"`, which no entry uses.
- d7c46ac: The toolkit drops surface that nothing constructs or calls: `ThemeProvider` with `ThemeConfig`, `FontSize` and `ThemeProviderApi`; `I18nService` and its `./services/I18nService` subpath; the Svelte context keys `TOOL_POLICY_ENGINE_KEY` and `SECTION_RUNTIME_ENGINE_KEY` with their context types; `normalizeToolAlias`; `ToolkitCoordinator.updateToolPlacement`; and the runtime context's `reportSessionChanged`. `AssessmentSettings.themeConfig` leaves the shared types. On the runtime engine, `SectionRuntimeEngine` loses `getEffectiveRuntime`, `setInstrumentationHook` and the `coordinator` and `instrumentationHook` attach options, and `runtime/internal` loses the coordinator and instrumentation bridges.

  In their place: `createPieI18n` from `@pie-players/pie-players-shared/i18n` for `I18nService`, `updateToolsPlacement({ [level]: ids })` for `updateToolPlacement`, and `engine.subscribe(...)` for an instrumentation hook. The i18n types stay exported from the toolkit root.
- d2de576: Warn when a tool with no module loader still has no element definition 10 s after it is requested, and export `SpeakOptions` from the toolkit root.
- cf199c9: Read-aloud has one entry: `ttsService.speak(target, options)` reads a DOM range or element, with spoken cards, math speech and `data-tts-suppress` applied the same way on every path. `speak(text)` and `speakRange` are removed; a caller passes the element or range it read. `TTSService.dispose()` is added, and the coordinator's dispose calls it.

  A new speak stops a recorded clip still playing, a pause between two parts of a read holds the next part, and a superseded server read no longer logs an error. The server provider sends the language a read names, except that a host's `lang_id` wins on the custom transport, and text over a provider's `maxTextLength` is read in pieces. A toolbar read names a language only when the toolbar's `language` or the host's `content-language` does, and `ToolbarContext.language` is otherwise absent. Two toolkits on one page share the page's highlights, and a theme change keeps the read-aloud colors adapted to the content.
- f80f159: Read-aloud, its highlighting and the annotation toolbar reach content rendered into open shadow roots, in rendering order, with highlight styles adopted into each shadow root and annotations that round-trip through them. Read-aloud reads a shell's `data-region="content"` region, and the annotation toolbar opens only for a selection inside one, so a card's header, lead surfaces and media no longer offer it. Content language is the nearest `lang` between the read content and its shell, else the new `content-language` attribute on `pie-assessment-toolkit` (`runtime.contentLanguage` on the section-player layouts), else `en-US`; it picks catalog cards, and the browser voice's language when markup or the host names it, the voice otherwise following the browser's language as before. `resolveContentRegion` is exported from `@pie-players/pie-assessment-toolkit/tools/registration`.
- 8d94ae3: The toolkit's `./runtime/internal` and `./policy/internal` entries are removed, and `./tools/internal` is renamed `./tools/registration`, a stable entry for writing and rendering a `ToolRegistration`; `./runtime/engine` now carries the engine's input vocabulary, and the root carries the shell event bridge. The provider registry's `ToolProviderConfig` is renamed `ToolProviderRegistration`.
- d9f56e8: The toolkit root exports 185 names instead of 326: the names only tool packages use moved to `./tools/registration`, and the names nothing imports are removed, among them the backend activity-session adapters, the item loader and the session-storage helpers. The TypeScript examples in the READMEs match the current API.
- fbd4570: `TTSService.speak` resolves a read's language once for every entry point, a pinned `lang_id` stands in as the content language where markup and the tool name none, and a read without a language restores the host's locales. The Polly and Google servers pick a voice for the request's `language` when none is named, and the toolkit no longer names a default voice for them. A seek while paused moves the cursor and stays paused. The TTS settings panel's applies replace the previous backend's fields, and its browser preview reads through a `TTSService` of its own, so the panel now depends on `speech-rule-engine`. A browser fallback no longer destroys a registry-owned provider, server audio reports start on `playing`, and a superseded audio element's error is ignored.
- Updated dependencies [d58f703]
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
- Updated dependencies [cdc3dd7]
- Updated dependencies [dcc7375]
- Updated dependencies [7c162ea]
- Updated dependencies [78491f2]
- Updated dependencies [0e00095]
- Updated dependencies [7aeddb9]
- Updated dependencies [d36dbae]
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
  - @pie-players/pie-players-shared@0.3.75

## 0.3.74

### Patch Changes

- 8b24361: Boolean attributes on the custom elements read `"false"`, `"0"`, `"off"` and
  `"no"` as false instead of treating any present value as true, so
  `trust-markup="false"` no longer skips sanitization.
- a3e721c: The item toolbar and the read-aloud button add Roboto and the `/_fa-pro/`
  FontAwesome Pro stylesheets only when they render NDS icon buttons
  (`ndsIcons: true`), and request each once per page: a stylesheet that fails to
  load is no longer copied into every shadow root. Without `ndsIcons`, on a page
  that links no FontAwesome, the toolbar adds no stylesheet and the read-aloud
  button adds FA Free alone.
- 25fd8d8: Loading a second copy of a player or tool into a page that already registered
  its custom elements no longer throws. The copy that registered a tag first keeps
  rendering it, the rule `pie-item-player` and the toolkit's elements already
  follow.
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
- Updated dependencies [7361295]
- Updated dependencies [040299f]
- Updated dependencies [30a037f]
- Updated dependencies [8b24361]
- Updated dependencies [498f937]
- Updated dependencies [2825bf5]
- Updated dependencies [8b24361]
- Updated dependencies [377146f]
- Updated dependencies [3e88cac]
- Updated dependencies [17afe85]
- Updated dependencies [5fb7902]
- Updated dependencies [3cb91c5]
- Updated dependencies [3ccab31]
- Updated dependencies [b072a44]
- Updated dependencies [0e8e8df]
- Updated dependencies [223f00a]
- Updated dependencies [a3e721c]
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
- Updated dependencies [435bb29]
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
  - @pie-players/pie-assessment-toolkit@0.3.74
  - @pie-players/pie-players-shared@0.3.74

## 0.3.73

### Patch Changes

- Updated dependencies [e2fd6b8]
- Updated dependencies [83d30e3]
  - @pie-players/pie-players-shared@0.3.73
  - @pie-players/pie-assessment-toolkit@0.3.73
  - @pie-players/pie-context@0.3.73

## 0.3.72

### Patch Changes

- @pie-players/pie-assessment-toolkit@0.3.72
  - @pie-players/pie-context@0.3.72
  - @pie-players/pie-players-shared@0.3.72

## 0.3.71

### Patch Changes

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
  - @pie-players/pie-players-shared@0.3.71
  - @pie-players/pie-context@0.3.71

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
  - @pie-players/pie-context@0.3.70

## 0.3.69

### Patch Changes

- b0223d6: Stop publishing `dist/vite.config.d.ts`. Nine packages emitted a declaration for their own Vite config because the dts pass ran over an unbounded TypeScript glob, and every one of them ships `dist`, so the file reached the tarball. No `exports` entry ever pointed at it, so nothing could import it — this is tarball contents, not API. `check:pack-integrity` now rejects a packed build-config declaration, so a new package cannot reintroduce one.
- Updated dependencies [ced07e0]
- Updated dependencies [004d38e]
- Updated dependencies [cb99eae]
- Updated dependencies [8bb668b]
- Updated dependencies [787ad8f]
- Updated dependencies [3544e9d]
- Updated dependencies [6e2d488]
- Updated dependencies [cb99eae]
  - @pie-players/pie-assessment-toolkit@0.3.69
  - @pie-players/pie-context@0.3.69
  - @pie-players/pie-players-shared@0.3.69

## 0.3.68

### Patch Changes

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
- Updated dependencies [fc71c91]
- Updated dependencies [e94b097]
- Updated dependencies [00b8a71]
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
  - @pie-players/pie-players-shared@0.3.68
  - @pie-players/pie-assessment-toolkit@0.3.68
  - @pie-players/pie-context@0.3.68

## 0.3.67

### Patch Changes

- Updated dependencies [b264ab2]
- Updated dependencies [fe9b4f0]
- Updated dependencies [61d6aa0]
  - @pie-players/pie-players-shared@0.3.67
  - @pie-players/pie-assessment-toolkit@0.3.67
  - @pie-players/pie-context@0.3.67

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

- 2a741c6: Paint the inline TTS overlay panel from the active theme instead of the Figma
  literals.

  The floating and left-aligned panels hardcoded their palette: `#146eb3` media
  glyphs and selected-speed text, a `#fff` card, a `#f3f5f7` chip with a `#d9dada`
  border, `#5b6b73` unselected labels. Only host-scoped hooks nobody sets stood in
  front of those values, so the panel ignored the theme entirely — a DaisyUI
  `valentine` page rendered a pink player with a blue TTS panel floating over it,
  and every dark theme got the same white card. Each surface now resolves its hook
  first, then a canonical token, then the literal as the no-theme last resort. The
  NDS trigger glyph, which remapped `--color-interactive-blue` to the same accent,
  follows the same chain.

  Foregrounds default through `--pie-button-color` rather than an accent token.
  `--pie-primary` and `--pie-tertiary` are `direct` mappings of DaisyUI slots
  chosen to pair with their own `-content` colour, so a glyph taken from either
  measures 1.37:1 against the card under `pastel`, and 11 of the 35 shipped themes
  fall under SC 1.4.11's 3:1 — 17 under 1.4.3's 4.5:1 for the selected label.
  Tinting an accent toward the text colour does not rescue it either: even a 20%
  share leaves `valentine` at 4.13:1 on the chip. `base-content` is the one family
  whose contrast against the card DaisyUI guarantees, and the selected-chip fill
  takes `--pie-button-active-bg`, which the mapping already tunes to hold
  `base-content` at 4.5:1. Selection is signalled by the chip and the bolder
  weight rather than by hue; a host that wants a branded accent sets
  `--pie-tts-button-color` and owns the contrast.

  Two consequences of theming the card. Its background resolves through
  `--pie-white`, the theme's opaque page surface, not `--pie-background`, which the
  base light theme sets to `rgba(255,255,255,0)` so page content shows through — a
  floating card cannot be transparent. And the Figma card is shadow-only with a
  black shadow, which leaves no visible edge once the surface goes dark, so the
  card now carries a hairline mixed from `--pie-text` that reads on either, with
  `--pie-tts-card-border` as the opt-out (`transparent` restores the shadow-only
  card). It is not derived from `--pie-border`, since a host that sets that to
  transparent for borderless controls is exactly the host whose only card edge is
  the shadow.

- Updated dependencies [556c422]
- Updated dependencies [2a741c6]
- Updated dependencies [5e6fcde]
- Updated dependencies [2bcd9fa]
- Updated dependencies [2bcd9fa]
- Updated dependencies [2bcd9fa]
- Updated dependencies [1f29de7]
- Updated dependencies [5e6fcde]
- Updated dependencies [5f133be]
- Updated dependencies [9a183cf]
  - @pie-players/pie-assessment-toolkit@0.3.66
  - @pie-players/pie-players-shared@0.3.66
  - @pie-players/pie-context@0.3.66

## 0.3.65

### Patch Changes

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
  - @pie-players/pie-players-shared@0.3.65
  - @pie-players/pie-context@0.3.65

## 0.3.64

### Patch Changes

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
  - @pie-players/pie-context@0.3.64

## 0.3.63

### Patch Changes

- @pie-players/pie-assessment-toolkit@0.3.63
- @pie-players/pie-context@0.3.63
- @pie-players/pie-players-shared@0.3.63

## 0.3.62

### Patch Changes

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

- Fix inline TTS keyboard navigation so the reading controls sit in the page tab order in visual order.
  - The controls panel now precedes the play/pause trigger in the DOM for the overlay layouts (`floating-overlay` and the default `left-aligned`), where it opens to the left of the trigger. Shift+Tab from Play/Pause now walks backwards through stop → fast-forward → rewind → speed controls. The row layouts, which drop the panel below the trigger, keep trigger-then-panel order.
  - Rewind, fast-forward and stop are each their own Tab stop instead of sharing one roving toolbar stop, so every control is reachable with Tab alone.
  - The speed radios remain a single Tab stop, now placed on the _checked_ option per the ARIA radiogroup pattern (previously it was always the first option, e.g. "slow", even when "normal" was selected).
  - Arrowing onto a speed option now selects it immediately, like a native radio group or an answer-choice group — no Spacebar/Enter needed. Arrow keys stay within their cluster, so they never cross the radiogroup boundary, and they skip disabled controls instead of stranding focus.
  - The play/pause trigger keeps keyboard focus when activated. It no longer sets `disabled` while the play action is in flight — a disabled element cannot hold focus, so pressing Play dropped focus to the document body. Re-entrancy is still guarded in the handler and the pending state is exposed via `aria-busy`.
  - Stopping playback hands focus back to the play/pause trigger. Stop unmounts the panel containing the button that was just activated, which previously left focus on `<body>`.
  - The play/pause trigger now paints a focus ring whenever it holds focus, not only when the browser decides `:focus-visible` applies. Because activating it deliberately keeps focus on the trigger while the panel opens beside it, a pointer activation (or the programmatic hand-back from Stop) previously left focus on the trigger with nothing drawn. The rule is scoped to `:focus:not(:focus-visible)`, so genuine keyboard focus keeps the shared control ring — and the `nds-icon-button` variant keeps the NDS ring — unchanged.
  - Stop stays active after reading finishes on its own. Previously it was disabled together with rewind and fast-forward once playback ended, which also meant it lost any keyboard focus it held; it now stays enabled for as long as the panel is open, since it can still halt playback and dismiss the controls.
  - If rewind or fast-forward holds keyboard focus when reading finishes, focus moves to Stop instead of being dropped to the document body when those controls go inactive.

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
  - @pie-players/pie-context@0.3.62

## 0.3.61

### Patch Changes

- @pie-players/pie-assessment-toolkit@0.3.61
- @pie-players/pie-context@0.3.61
- @pie-players/pie-players-shared@0.3.61

## 0.3.60

### Patch Changes

- @pie-players/pie-assessment-toolkit@0.3.60
- @pie-players/pie-context@0.3.60
- @pie-players/pie-players-shared@0.3.60

## 0.3.59

### Patch Changes

- Add an opt-in `nds-icons` flag so hosts can render the vendored `<nds-icon-button>` per environment. Enable it with the `nds-icons` attribute on a section-player element (`<pie-section-player-splitpane nds-icons={true}>`, and likewise on `-vertical`, `-tabbed`, and `-base`) or via `runtime.ndsIcons: true`. When on, the toolbar tool buttons, the calculator shell controls, the inline-TTS play/pause trigger, and the section scroll-hint render as NDS icon buttons; the flag flows through the toolkit runtime context. It defaults to off, so unless a host explicitly opts in these controls render as plain `<button>`s.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.59
  - @pie-players/pie-context@0.3.59
  - @pie-players/pie-players-shared@0.3.59

## 0.3.58

### Patch Changes

- Updated dependencies [8df52bf]
- Updated dependencies [d5cc905]
  - @pie-players/pie-players-shared@0.3.58
  - @pie-players/pie-assessment-toolkit@0.3.58
  - @pie-players/pie-context@0.3.58

## 0.3.57

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.57
  - @pie-players/pie-context@0.3.57

## 0.3.56

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.56
  - @pie-players/pie-context@0.3.56

## 0.3.55

### Patch Changes

- @pie-players/pie-assessment-toolkit@0.3.55
- @pie-players/pie-context@0.3.55

## 0.3.54

### Patch Changes

- bead424: Make inline TTS speed controls a single-select radio-style group with visible Normal selected by default, while preserving host ordering and numeric helper compatibility.
- Updated dependencies [bead424]
  - @pie-players/pie-assessment-toolkit@0.3.54
  - @pie-players/pie-context@0.3.54

## 0.3.53

### Patch Changes

- ee6c081: Add the initial PIE theme token registry contract, source-usage gate, theme parity checks, compatibility fallback chains, and broad theming accessibility planning artifacts for safer host theme overrides.
- 20fc985: Add component-scoped active/open inline tool trigger theme hooks so hosts can style TTS and calculator trigger states without overriding broad semantic tokens.
  - @pie-players/pie-assessment-toolkit@0.3.53
  - @pie-players/pie-context@0.3.53

## 0.3.52

### Patch Changes

- 905080d: Add a runtime TTS highlight target resolver so hosts can remap spoken ranges to visible highlight targets while PIE Players keeps default identity highlighting, painting, and cleanup.
- Updated dependencies [905080d]
  - @pie-players/pie-assessment-toolkit@0.3.52
  - @pie-players/pie-context@0.3.52

## 0.3.51

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.51
  - @pie-players/pie-context@0.3.51

## 0.3.50

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.50
  - @pie-players/pie-context@0.3.50

## 0.3.49

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.49
  - @pie-players/pie-context@0.3.49

## 0.3.48

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.48
  - @pie-players/pie-context@0.3.48

## 0.3.47

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.47
  - @pie-players/pie-context@0.3.47

## 0.3.46

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.46
  - @pie-players/pie-context@0.3.46

## 0.3.45

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
- Updated dependencies [fd140a3]
  - @pie-players/pie-assessment-toolkit@0.3.45
  - @pie-players/pie-context@0.3.45

## 0.3.44

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.44
  - @pie-players/pie-context@0.3.44

## 0.3.42

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [6496dda]
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.42
  - @pie-players/pie-context@0.3.42

## 0.3.41

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.41
  - @pie-players/pie-context@0.3.41

## 0.3.40

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.40
  - @pie-players/pie-context@0.3.40

## 0.3.39

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [0072fad]
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.39
  - @pie-players/pie-context@0.3.39

## 0.3.38

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [ef29724]
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.38
  - @pie-players/pie-context@0.3.38

## 0.3.37

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [2818f93]
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.37
  - @pie-players/pie-context@0.3.37

## 0.3.36

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [9ef211c]
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.36
  - @pie-players/pie-context@0.3.36

## 0.3.35

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [286418e]
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.35
  - @pie-players/pie-context@0.3.35

## 0.3.34

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [af850c0]
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.34
  - @pie-players/pie-context@0.3.34

## 0.3.33

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [70612af]
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.33
  - @pie-players/pie-context@0.3.33

## 0.3.32

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [0355143]
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.32
  - @pie-players/pie-context@0.3.32

## 0.3.31

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies [26dbea3]
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.31
  - @pie-players/pie-context@0.3.31

## 0.3.30

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.30
  - @pie-players/pie-context@0.3.30

## 0.3.29

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.29
  - @pie-players/pie-context@0.3.29

## 0.3.28

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.28
  - @pie-players/pie-context@0.3.28

## 0.3.27

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.27
  - @pie-players/pie-context@0.3.27

## 0.3.26

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.26
  - @pie-players/pie-context@0.3.26

## 0.3.25

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.25
  - @pie-players/pie-context@0.3.25

## 0.3.25

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.25
  - @pie-players/pie-context@0.3.25

## 0.3.24

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.24
  - @pie-players/pie-context@0.3.24

## 0.3.23

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.23
  - @pie-players/pie-context@0.3.23

## 0.3.22

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.22
  - @pie-players/pie-context@0.3.22

## 0.3.21

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.21
  - @pie-players/pie-context@0.3.21

## 0.3.20

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.20
  - @pie-players/pie-context@0.3.20

## 0.3.19

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.19
  - @pie-players/pie-context@0.3.19

## 0.3.18

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.18
  - @pie-players/pie-context@0.3.18

## 0.3.17

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.17
  - @pie-players/pie-context@0.3.17

## 0.3.16

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.16
  - @pie-players/pie-context@0.3.16

## 0.3.15

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.15
  - @pie-players/pie-context@0.3.15

## 0.3.14

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.14
  - @pie-players/pie-context@0.3.14

## 0.3.13

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.13
  - @pie-players/pie-context@0.3.13

## 0.3.12

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.12
  - @pie-players/pie-context@0.3.12

## 0.3.11

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.11
  - @pie-players/pie-context@0.3.11

## 0.3.10

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.10
  - @pie-players/pie-context@0.3.10

## 0.3.9

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.9
  - @pie-players/pie-context@0.3.9

## 0.3.10

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.10
  - @pie-players/pie-context@0.3.10

## 0.3.9

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.9
  - @pie-players/pie-context@0.3.9

## 0.3.8

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.8
  - @pie-players/pie-context@0.3.8

## 0.3.7

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.7
  - @pie-players/pie-context@0.3.7

## 0.3.6

### Patch Changes

- Temporary release changeset: patch all publishable packages to keep lockstep versions.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.6
  - @pie-players/pie-context@0.3.6

## 0.3.5

### Patch Changes

- Publish a patch release for all publishable pie-players packages.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.5
  - @pie-players/pie-context@0.3.5

## 0.3.4

### Patch Changes

- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.4
  - @pie-players/pie-context@0.3.4

## 0.3.3

### Patch Changes

- Prepare a patch release for the latest framework fixes, math-rendering hardening, and packaging safety improvements.
- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.3
  - @pie-players/pie-context@0.3.3

## 0.3.2

### Patch Changes

- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.2
  - @pie-players/pie-context@0.3.2

## 0.3.1

### Patch Changes

- Updated dependencies
  - @pie-players/pie-assessment-toolkit@0.3.1
  - @pie-players/pie-context@0.3.1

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

## 0.1.7

### Patch Changes

- beffcc0: Release all publishable packages.
- Updated dependencies [beffcc0]
  - @pie-players/pie-assessment-toolkit@0.2.10
  - @pie-players/pie-context@0.1.2

## 0.1.6

### Patch Changes

- 71a9581: Update publishing documentation and regenerate custom element inventory to reflect current custom element registration entrypoints and publishable package scope.
- Updated dependencies [71a9581]
  - @pie-players/pie-assessment-toolkit@0.2.9
  - @pie-players/pie-context@0.1.1
