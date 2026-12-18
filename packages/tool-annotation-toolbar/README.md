# @pie-players/pie-tool-annotation-toolbar

A text selection toolbar for highlighting and annotating text in PIE assessment players. Uses modern CSS Custom Highlight API for zero DOM mutation and optimal performance.

## Features

- **4-Color Highlighting**: Yellow, pink, blue, and green highlight swatches
- **Underline Annotation**: Underline selected text
- **Persistent Annotations**: Kept per section and attempt in the toolkit's tool-state store
- **Clear Annotations**: Remove annotations from selected text or clear all
- **Text-to-Speech (Read Aloud)**: Read selected text aloud through the toolkit's TTS service while a toolbar in scope hosts `textToSpeech`; the service highlights by sentence on browser voices and by word on server voices that return speech marks ([TTS deep dive](../../docs/accessibility/tts-deep-dive.md))
- **Selection Actions**: Host-supplied actions on the current selection; see below
- **Viewport-Aware Placement**: Sits above the selection where it fits, flips below when it does not, and clamps so no control leaves the viewport. `data-pie-placement` on the strip reads `above` or `below`.
- **Modern CSS Custom Highlight API**:
  - Zero DOM mutation (no `<span>` wrappers)
  - Framework-compatible (works with React, Vue, Svelte)
- **Accessibility**:
  - Full ARIA labels and screen reader support
  - Keyboard annotation: a caret moved with the arrow keys, so a keyboard-only learner can select text; see below
  - Keyboard navigation (Shift+F10 to open, Escape to close)
  - Focus-visible outlines
- **Theme-aware**: the outline follows the declared `color-scheme` through `light-dark()`, and the `data-color-scheme` palettes set every token it reads (see Theming)

## Usage

```svelte
<script>
  // Imports and registers <pie-tool-annotation-toolbar>.
  import '@pie-players/pie-tool-annotation-toolbar';
</script>

<!-- Toolbar appears automatically when text is selected -->
<pie-tool-annotation-toolbar />
```

## Props

The strip shows itself when text is selected and hides when the selection is cleared or Escape is pressed. It records annotations through the toolkit runtime context's `highlightCoordinator` and offers read-aloud when that context carries a `ttsService` and a toolbar in scope hosts `textToSpeech` (the coordinator's `canRequestTool('textToSpeech')` answers `true`), so a deployment that blocks or does not place read-aloud gets no Read button; without a highlight coordinator the highlight controls no-op.

| Name               | Attribute | Type                    | Notes                                                        |
| ------------------ | --------- | ----------------------- | ------------------------------------------------------------ |
| `enabled`          | `enabled` | boolean                 | Defaults to `true`; `false` stops it reacting to selections. |
| `selectionActions` | —         | `ToolSelectionAction[]` | Host-supplied actions on the current selection. See below.   |

Under `<pie-assessment-toolkit>` both are supplied by the capability's registration, so a host mounting the strip through the toolkit passes nothing.

### Selection actions

An action is `{ id, label, iconSvg?, tooltip?, isAvailable?, run }`. The strip renders each as an ordinary button, so the roving tabindex and arrow-key model cover them with no special case, and hands `run` the selected text and its range. `isAvailable` is asked per selection: an action whose target is not currently available is absent rather than present and inert.

This strip does not know what an action does. Pairing an action to a capability belongs to whoever composes them — `@pie-players/pie-default-tool-loaders` does it for the packaged dictionaries, using the coordinator's `requestTool`. That split is what keeps a highlighter from naming a dictionary, and what lets a host offer an action for a capability PIE does not ship.

Activating an action dismisses the strip and latches it down for that selection: the selection survives on purpose, and opening a panel moves focus, which fires `selectionchange` — the strip would otherwise reappear over the panel the action just opened. Escape from inside the strip latches as well, because returning focus to the text fires `selectionchange`. Focus leaving elsewhere and an outside click do not latch. Shift+F10 clears a latch.

An action is a shortcut and never a capability's only route: the dictionaries it opens keep their own term field, so a learner reaches them without selecting anything.

### Keyboard annotation

Browsers extend a selection with Shift+Arrow in non-editable content only with caret browsing on, a browser or OS toggle that is absent on mobile, and draw no caret there. Keyboard annotation is how a keyboard-only learner selects text here: the capability's toolbar button, on every item and passage toolbar where `annotationToolbar` is placed, starts it in that card's content region, and the strip paints a caret and drives the selection with `Selection.modify`.

| Key | Effect |
| --- | --- |
| Arrow Left / Right | Move by character |
| Option+Arrow on Apple keyboards, Control+Arrow elsewhere | Move by word |
| Arrow Up / Down | Move by line |
| Home / End, and Command+Arrow Left / Right on Apple keyboards | Move to the line's start or end |
| Shift with any of the above | Extend the selection |
| Command+A / Control+A | Select the region's text |
| Tab, with text selected | Move into the strip, which opens on the selection |
| Escape | Stop, and return focus to the button |

The region takes focus with a temporary `tabindex="-1"`, its own `tabindex` put back on stop, and the caret cannot leave it. Starting and stopping are announced in the strip's live region, and the button's `aria-pressed` reflects the mode. The mode stops when focus moves anywhere but the region or the strip, a control inside the region included; while a pointer is held, once its click has landed, so a press on the button stops the mode however long it lasts. After an action in the strip, focus returns to the region and the selection collapses to its end. Pointer and touch selection behave as without the mode.

The button and the strip meet at the region, through the contract `@pie-players/pie-assessment-toolkit/tools/registration` exports. The button dispatches `KEYBOARD_SELECTION_REQUEST_EVENT` (`pie-keyboard-selection-request`) on the region, bubbling, composed and cancelable, with `{ active }`. The strip whose scope holds the region claims it with `preventDefault()` and stops it, marks the region with `KEYBOARD_SELECTION_ATTRIBUTE` (`data-pie-keyboard-selection`) while the mode is on, and dispatches `KEYBOARD_SELECTION_CHANGE_EVENT` (`pie-keyboard-selection-change`) on it when the mode starts or stops. The section player mounts the strip. A host composing toolbars without it mounts `<pie-tool-annotation-toolbar>` itself, or the button's request goes unclaimed and the toolkit reports a `tool-request-open` failure.

## Events

Text-to-Speech (Read Aloud) button does not emit an event - it directly uses the TTS service to read the selected text.

## Theming

The toolbar takes its surface and text from the canonical `--pie-background` and `--pie-text` tokens. The marks it draws, and its own outline, read dedicated tokens instead:

| Token                                  | Default                        | Purpose                                            |
| -------------------------------------- | ------------------------------ | -------------------------------------------------- |
| `--pie-tool-annotation-toolbar-border` | `light-dark(#5c5c5c, #949494)` | Outline separating the toolbar from content        |
| `--pie-annotation-underline`           | `#4221d5`                      | Underline mark on a light page                     |
| `--pie-annotation-underline-dark`      | `#9c89ec`                      | Underline mark on a dark page                      |
| `--pie-annotation-yellow-highlight`    | `#fef4ca`                      | Yellow highlight fill and its swatch               |
| `--pie-annotation-pink-highlight`      | `#ffcfd7`                      | Pink highlight fill and its swatch                 |
| `--pie-annotation-blue-highlight`      | `#d3f0fb`                      | Blue highlight fill and its swatch                 |
| `--pie-annotation-green-highlight`     | `#d3f0e2`                      | Green highlight fill and its swatch                |
| `--pie-annotation-orange-highlight`    | `#ffd280`                      | Orange highlight fill, which no swatch offers      |
| `--pie-annotation-highlight-color`     | unset                          | Highlighted text where a region swaps the ink      |

All nine are registered `component-public` tokens.

The underline tokens are applied by `HighlightCoordinator` in `@pie-players/pie-assessment-toolkit`, which owns the `::highlight()` rules. They exist as a pair because one value cannot serve both surfaces — `#4221d5` is 2.41:1 on black and `#9c89ec` is 2.85:1 on white — and as two separate tokens so overriding one never silently moves the other. Under `data-theme="light"` and `data-theme="dark"` the underline reads only its own token, because a theme accent is chosen against one background and is illegible on the other. Under any other `data-theme` value, such as a host or DaisyUI palette, it reads `--pie-annotation-underline` and falls back to that palette's `--pie-primary`.

Which of the pair applies is decided by `[data-theme]`, which reports what the **page** declares — not which color scheme is active. A host that declares itself light while running a dark scheme would otherwise pin the light value over a dark background, so the accessibility palettes hand both states their own accent (below).

The outline does **not** read `--pie-border`. Under the DaisyUI bridge that token resolves to `--color-base-300`, a surface tint rather than a boundary color, which renders the outline at 1.16:1 on the light base and 1.12:1 on the dark one — well short of the 3:1 that WCAG 2.2 SC 1.4.11 requires of a component boundary.

The defaults above are measured instead. A boundary on a light surface has to be dark and one on a dark surface has to be light, so the arms are the dark gray first and the light gray second. Both are measured against the surfaces the toolbar is actually drawn on rather than against pure white and pure black — real theme bases are off-white and off-black, and a gray chosen at the edge of passing against an extreme drops under threshold on everything else. Across DaisyUI's 21 light and 14 dark themes plus the PIE light and dark palettes, every light surface needs a gray no lighter than `#828282` and every dark surface one no darker than `#878787`; the ranges are disjoint, so one value cannot serve both. `#5c5c5c` holds 5.22:1 as its worst case on the light surfaces and `#949494` holds 3.56:1 on the dark ones. `light-dark()` follows the declared `color-scheme`, so every dark DaisyUI theme picks the dark value rather than only the theme literally named `dark`.

Palettes that choose their own colors deliberately set the outline and underline tokens in `@pie-players/pie-theme`: the ten `data-color-scheme` accessibility schemes point the outline at their own `--pie-border` and both underline states at their own `--pie-primary`, and the PIE dark theme pins the outline to `#949494`. Several of those palettes use mid-tone backgrounds that no single gray clears 3:1 on, which is why they override rather than inherit.

Those per-scheme values arrive by either delivery route: `<pie-theme scheme="…">` applies them as inline styles with no CSS import needed, and importing `@pie-players/pie-theme/color-schemes.css` plus setting `data-color-scheme` yourself produces the same result. Prefer the element — a host that hand-maintains its own copy of the scheme blocks stops receiving tokens added later.

Hosts may override the outline and underline tokens, but must keep 3:1 against both the toolbar surface and the content behind it.

The highlight tokens are applied by `HighlightCoordinator` too, and each swatch paints the same token as the fill it applies. A highlighted run keeps its own text colour, so the fill carries the contrast against the page's ink: every fill is opaque, and every Base Theme and `data-color-scheme` palette sets the five by its polarity. The defaults above are the light set, which the light Base Theme and light schemes use; the dark Base Theme and the dark schemes use `#534600`, `#1b3726`, `#003d66`, `#531f2c` and `#5c3b00`. The fill therefore follows the active scheme whatever the operating system prefers. A host overriding one keeps 4.5:1 between its `--pie-text` and the fill. A provider palette or registered color scheme that leaves a fill unset gets it from the set matching its own page, the scheme's over any a provider sets, and a registration receipt reports any fill that misses 4.5:1. A region that swaps the ink, such as a selected answer that inverts it or an authored shade under a color scheme, sets `--pie-annotation-highlight-color` to the page's ink, and highlighted text there takes it; a host's own inverted region does the same.

## Architecture

The annotation toolbar integrates with PIE's shared highlight infrastructure:

- **HighlightCoordinator**: One per `ToolkitCoordinator`, shared by TTS and annotation highlights
- **RangeSerializer**: Serializes/deserializes DOM ranges for persistence
- **CSS Custom Highlight API**: Modern browser API for non-invasive highlighting

### Browser Support

Requires CSS Custom Highlight API support:

- Chrome/Edge 105+
- Safari 17.2+
- Firefox 140+

For unsupported browsers, the component gracefully degrades (no highlights shown).

## Annotation Persistence

Annotations are recorded in the toolkit's `elementToolStateStore` after each change, under tool id `annotationToolbar` and a key naming the assessment, section and attempt (`attempt-id` on the toolkit), plus the item when the toolbar sits in an item's shell. Two seconds after the toolbar mounts, and whenever that key changes, the shown annotations are replaced by the key's record, so a new attempt starts without the previous one's. They last as long as the toolkit coordinator; a host keeps them across reloads with the coordinator's `loadToolState` and `saveToolState` hooks.

Recorded format, an array with one record per annotation:

```typescript
[
  {
    id: "annotation-0",
    color: "yellow",
    timestamp: 1234567890,
    startContainer: "div:nth-of-type(2) > p",
    startOffset: 10,
    endContainer: "div:nth-of-type(2) > p",
    endOffset: 20,
    text: "highlighted text"
  }
]
```

`startContainer` and `endContainer` are selector paths relative to the scope root, with ` >>> ` marking a step into a shadow root.

"Clear all" records an empty list under the key.

## Text-to-Speech Integration

The annotation toolbar includes a "Read" button that uses the TTS service to read selected text aloud with word-level highlighting. It shows the button only while a toolbar in scope hosts `textToSpeech` ([Props](#props)).

### How It Works

1. **User selects text** in the assessment content
2. **Annotation toolbar appears** with highlight buttons, and a read button while a toolbar hosts `textToSpeech`
3. **User clicks "Read"** button (speaker icon)
4. **TTS service speaks the selected text** using the toolkit's configured TTS backend
5. **Words are highlighted** in sync with speech using CSS Custom Highlight API

### Technical Implementation

The toolbar passes the selected range to `ttsService.speak()`, which highlights
from the selection's offset within its content root:

```typescript
ttsSpeaking = true;
try {
  // contentRoot: the item or passage scope element, else the document element.
  // language: the toolkit's `content-language`; `speak` lets a `lang` in
  // the content win over it.
  // catalogContext: from the shell holding the selection.
  await ttsService.speak(selectedRange, { contentRoot, language, catalogContext });
} finally {
  ttsSpeaking = false;
}
```

`speak` resolves when reading ends and rejects on a playback error. A
`data-catalog-idref` node the selection holds whole reads its spoken card, as
under tts-inline; part of one reads as the selected text.

### UX Details

- **Read button is disabled** while TTS is speaking
- **Active state** shown with visual feedback
- **TTS stops automatically** when toolbar is hidden (user clicks away)
- **No conflicts** with annotation highlights (different highlight layers)

### TTS Browser Support

- **Graceful degradation**: TTS works without highlighting in older browsers
