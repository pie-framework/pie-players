# @pie-players/pie-theme

Shared PIE theming primitives and the `<pie-theme>` custom element. This README
is the API reference for host integrators and component authors.
[How theming works](../../docs/theming/how-theming-works.md) explains the model
behind it: why a host stylesheet cannot override a mounted element, what the
provider choice decides, and how a host carries an accommodation into its own
chrome.

`<pie-theme>` merges five layers, each overwriting the tokens the one before it
set: the base theme, provider adapter output, the host's `palette`, the resolved
color scheme and explicit `variables`
([resolution order](../../docs/theming/how-theming-works.md#resolution-order)).
While forced colors are active, a sixth layer above `variables` maps the state
tokens to system colors ([forced colors](#forced-colors)).

Base themes and built-in color schemes are authored once in TypeScript. The
runtime resolver and the checked-in CSS adapters use those same definitions, so
the managed custom-element path and the stylesheet-only path cannot carry
different palettes.

`--pie-surface` is a registered, public `canonical-semantic` token for raised
surfaces such as answer pools and inline TTS panels. Its scheme participation is
`required`: it has values in both base themes, every built-in scheme and the
DaisyUI adapter. It is distinct from the page role `--pie-background`, and text,
links (`--pie-tertiary`) and controls on it must keep their contrast. Hosts override it through
`variables`, or through the normal cascade in stylesheet-only delivery.

`--pie-scrim` is a registered, public `canonical-semantic` token for the backdrop
a modal dialog lays over the page, such as the TTS settings dialog's. Its scheme
participation is `required`: both base themes and every built-in scheme set it
to `rgba(0, 0, 0, 0.3)`. It stays a dark translucent veil on dark palettes too,
because a scrim that follows `--pie-text` or `--pie-black` lightens a dark page
instead of receding it. Hosts override it the same way as `--pie-surface`.

`--pie-shadow` is a registered, public `canonical-semantic` token for the colour
of elevation shadows: menus, dropdowns, dialogs, floating panels and the lift on
hover. Its scheme participation is `required`: both base themes and every
built-in scheme set it to `#000000`, for the same reason as `--pie-scrim`. A
component mixes it to its own strength, for example
`color-mix(in srgb, var(--pie-shadow, #000) 20%, transparent)`, so a host sets the
colour once for every shadow. Hosts override it the same way as `--pie-surface`.

`--pie-highlight` is a registered, public `canonical-semantic` token for the
fill behind marked text that keeps the page's own ink, such as select-text's
predefined tokens in authoring. Its scheme participation is `required`: both
base themes and every built-in scheme set it to
`var(--pie-annotation-yellow-highlight)`, so it follows the yellow annotation
fill, a host palette's own included. A host that sets it directly must keep
`--pie-text` at 4.5:1 against it. Hosts override it the same way as
`--pie-surface`.

Contents:

- Integration: [entrypoints and styles](#entrypoints-and-styles),
  [custom element interface](#custom-element-interface),
  [provider adapter API](#provider-adapter-api),
  [DaisyUI integration](#daisyui-integration),
  [runtime theme interface](#runtime-theme-interface),
  [registered custom schemes](#registered-custom-schemes),
  [font size scaling](#font-size-scaling), [token registry](#token-registry)
- Palettes: [SC scheme parity](#sc-scheme-parity),
  [fixed hues](#fixed-hues), [forced colors](#forced-colors)
- Component authors: [light DOM and shadow DOM](#light-dom-and-shadow-dom),
  [style ownership](#style-ownership), [generated CSS](#generated-css)

The [theme token inventory](../../docs/architecture/pie-727-theme-token-inventory.md)
classifies the token surface, the
[theming WCAG matrix](../../docs/architecture/pie-727-theming-wcag-matrix.md)
records per-surface accessibility coverage, and the
[broad theming contract](../../docs/prds/pie-727-broad-theming-contract.md) is the
design record.

## Entrypoints and styles

Importing the package root registers `<pie-theme>`:

```ts
import "@pie-players/pie-theme";
import "@pie-players/pie-theme/tokens.css";
import "@pie-players/pie-theme/color-schemes.css";
import "@pie-players/pie-theme/font-sizes.css";
```

The lower-level element entrypoint is intentionally side-effect-free:

```ts
import { definePieTheme } from "@pie-players/pie-theme/theme-element";

definePieTheme();
```

Both behaviors are part of the package contract: the root entrypoint registers
the element on import, and `theme-element` registers nothing until
`definePieTheme()` runs.

`theme-observer` is side-effect-free too, for a component that paints outside
the token cascade, such as a vendor embed configured through a script API:

```ts
import {
  observePieThemeChanges,
  readPieElementTheme,
} from "@pie-players/pie-theme/theme-observer";

const apply = () => {
  const theme = readPieElementTheme(container, ["--pie-border"]);
  // theme.colorScheme: "light" | "dark" | null, from --pie-background
  // theme.colors["--pie-border"]: "#rrggbb" when it computes to an opaque colour
};
apply();
const stop = observePieThemeChanges(apply);
```

`observePieThemeChanges` fires on an attribute change to the document element
or a `<pie-theme>` host and when a `<pie-theme>` mounts. `readPieElementTheme`
returns `null` where no canvas is available to resolve a colour.

The four stylesheet artifacts are available at both their package export and
literal `dist` paths:

- `tokens.css`
- `color-schemes.css`
- `font-sizes.css`
- `components.css`

They are unlayered, so in stylesheet-only delivery a host overrides public
tokens through normal source order, specificity or `!important`. The base-theme
adapter wraps its element-name selectors in `:where(...)`, below the specificity
of a later `[data-color-scheme]` rule, so in a stylesheet-only integration a
host scheme overrides the generated base theme through the normal cascade
without `!important`. Those selectors match a self-scoped `<pie-theme>` only: a
document-scoped one writes to the root element and passes the root's tokens,
scheme included, through to the content it wraps.

```html
<pie-theme theme="auto" scope="document">
  <pie-section-player-splitpane></pie-section-player-splitpane>
</pie-theme>
```

## Custom element interface

| Attribute | Values | Default |
| --- | --- | --- |
| `theme` | `light`, `dark` or `auto`; any other id resolves to the light base | `light` |
| `scope` | `self` or `document` | `self` |
| `provider` | a provider id, `auto` or `none` | `auto` |
| `scheme` | a requested color-scheme id | `default` |
| `palette` | JSON object of the host's own token values, which a color scheme replaces | none |
| `variables` | JSON object of CSS custom-property overrides, above a color scheme too | none |

Each attribute has a property of the same name; the `palette` and `variables`
properties take an object.

An element with no `theme` stamps `data-theme="light"` on its target. Inside a
DaisyUI page that switches a self-scoped subtree to DaisyUI's `light` theme, so
a `<pie-theme>` that should follow the host's palette sets `theme` to the
host's DaisyUI theme id.

`default` means no named color scheme; the base theme and provider still apply.

For any other `scheme` value, the requested and resolved scheme are separate
states. An id with no registered definition stays in both `scheme` and
`data-color-scheme`, the element renders the base and provider result plus any
explicit `variables`, and a matching custom scheme registered later takes effect
with no change to the markup.

A mounted `<pie-theme>` writes its resolved tokens inline, so a host selector
keyed on the retained `data-color-scheme` competes with them only through
`!important`. A scheme that needs managed precedence is registered instead
([registered custom schemes](#registered-custom-schemes)). In a stylesheet-only
integration, with no mounted `<pie-theme>`, such a selector follows the normal
cascade.

## Provider Adapter API

```ts
import {
  registerPieThemeProvider,
  type ThemeProviderAdapter,
} from "@pie-players/pie-theme";

const myProvider: ThemeProviderAdapter = {
  id: "district-theme",
  canRead: (target) => Boolean(getComputedStyle(target).getPropertyValue("--district-primary").trim()),
  read: (target) => ({
    "--pie-primary": getComputedStyle(target).getPropertyValue("--district-primary").trim(),
  }),
};

registerPieThemeProvider(myProvider);
```

Every copy of this package on a page shares one provider registry, held on
`window.PIE_THEME_PROVIDERS`. A host and a remote that bundle their own copies
register into it alike, and `<pie-theme>` sees each provider whichever copy
defined the element.

The custom color schemes `registerPieColorSchemes` installs live in a page-wide
registry the same way, held on `window.PIE_THEME_COLOR_SCHEMES`: a scheme
registered through any copy appears in every copy's `listPieColorSchemes()`, and
`observePieColorSchemes` listeners hear registrations made through any copy.

## DaisyUI Integration

- With `provider="auto"`, `pie-theme` uses the built-in `daisyui` provider adapter when DaisyUI tokens are present on the target scope.
- `provider="none"` (`PIE_THEME_PROVIDER_NONE`) resolves no provider at all, leaving this package's shipped defaults. It reproduces the palette a host had before adopting a provider, and is the first check when colors differ between two environments.
- Every DaisyUI theme id other than `dark` resolves to the light base, so the tokens the two Base Themes set as a light and dark pair — the annotation highlight fills and underline, the annotation toolbar border and `--pie-disabled-text` — come from the Base Theme matching the polarity the adapter measures on the page, held to their contrast minimum against it.
- `DAISYUI_PIE_TOKEN_MAP` is the adapter's sole source. [How theming works](../../docs/theming/how-theming-works.md#provider-adapters) gives the reason the integration is an adapter, and [Token namespaces](../../docs/theming/how-theming-works.md#token-namespaces) shows how a host on another token vocabulary aliases its names to `--pie-*`.

## Runtime theme interface

The package exposes four operations:

```ts
resolvePieTheme(input): ThemeResolution
listPieColorSchemes(): ColorSchemeSnapshot
observePieColorSchemes(listener): Unsubscribe
registerPieColorSchemes(entries): RegistrationReceipt
```

`resolvePieTheme()` accepts `baseTheme` (`light` or `dark`),
`requestedScheme`, `providerVariables`, and final `variables`. Its result
contains `baseTheme`, `requestedScheme`, `resolvedScheme` (the descriptor, or
`null`), `status` (`default`, `built-in`, `custom`, or `unavailable`), the final
immutable `variables`, `colorScheme` (the CSS `color-scheme` keyword the
resolution implies: the scheme's polarity, `dark` for the dark Base Theme, `null`
otherwise), and `diagnostics`.

`listPieColorSchemes()` returns an immutable snapshot whose `schemes` list keeps
the built-in order and starts with the `default` descriptor. Each descriptor's
`preview` is the scheme resolved over PIE's canonical light base and projected
to `--pie-background`, `--pie-text` and `--pie-primary`. Previews are derived
from the scheme, never separately authored, and do not mirror a host-specific
provider.

A preview keeps only colors it can render opaque and deterministically:

- Kept: named colors, three- or six-digit hex, non-alpha `rgb()`, `hsl()`,
  `hwb()`, `lab()`, `lch()`, `oklab()`, `oklch()`, and standard CSS Color 4
  `color()` spaces.
- Replaced by the canonical opaque preview swatch: transparent, explicit-alpha,
  relative, nested, context-dependent, malformed or unsupported forms, so a
  preview never inherits colors from the picker itself.

The fallback changes only the preview; the scheme's variable keeps its authored
value. Registration measures contrast, and a scheme's polarity is decided, in
the kept set plus the `rgba()` and `hsla()` aliases and any of these forms
stating an alpha of exactly 1 (`rgba(241, 241, 241, 1)`,
`rgb(255 255 255 / 100%)`, `#ffffffff`). Any other alpha leaves a colour
unmeasured.

`observePieColorSchemes()` calls the listener immediately with the current
snapshot, then once after each successful catalog-changing registration or
unregistration. Listener failures are isolated, and a reentrant mutation
produces a later coherent snapshot without interrupting the current
notification.

A scheme control outside `<pie-theme>` sets the element's `scheme` property or
attribute ([page-level color schemes](../../docs/theming/how-theming-works.md#page-level-color-schemes)).
Two helpers find the element for it:

- `resolvePieThemeHost(from?)` returns the nearest `<pie-theme>` ancestor of
  `from`, searching across shadow roots, else `<pie-theme scope="document">`,
  else the first `<pie-theme>` in the document, else `null`.
- `applyPieColorScheme(id, { from?, persistenceKey? })` sets `scheme` on that
  element, or `data-color-scheme` on the document element when there is none.
  It also writes the id to `localStorage` under `persistenceKey`, by default
  `pie-color-scheme`; nothing in this package reads it back, so a host that
  restores the choice itself passes `persistenceKey: null`.

## Registered custom schemes

Register consumer-defined schemes without modifying framework source:

```ts
import { registerPieColorSchemes } from "@pie-players/pie-theme";

const registration = registerPieColorSchemes([
  {
    id: "district-navy",
    name: "District Navy",
    description: "District palette on a white page",
    variables: {
      "--pie-background": "#ffffff",
      "--pie-text": "#111827",
      "--pie-primary": "#1d4ed8",
    },
  },
]);

// Removes only this registration. Safe to call more than once.
registration.unregister();
```

Then activate with `scheme="district-navy"` on `pie-theme`.

The overlay above registers without a diagnostic because its page is white,
where the light base chose every color it leaves unset. A page further from
white has to carry more of them: a black one needs the dark base's inks and
controls, as [SC scheme parity](#sc-scheme-parity) sets out.

Registered custom schemes are partial overlays. A token an overlay leaves unset
comes from the light Base Theme when its `--pie-background` is light, whatever
`theme` is selected, since that is the palette registration measures it over;
otherwise from the selected Base Theme. `--pie-annotation-underline-dark`
follows the overlay's `--pie-annotation-underline` unless it declares both,
because the toolkit picks between the two by `data-theme`, which names the
Base Theme. Provider output still applies beneath the overlay, so a light-page
scheme on a host with a dark DaisyUI theme also sets `provider="none"` or
declares the tokens that adapter maps. Each entry validates atomically
against the token registry's scheme-participation metadata; an invalid entry is
rejected without dropping valid sibling entries. Built-in ids, `default`,
unknown tokens, and excluded, private and legacy tokens cannot be registered.
The latest valid registration for a custom id wins, and an older receipt cannot
remove that newer definition.

Validation returns structured diagnostics and warns concisely by default; it
does not throw for ordinary invalid input. Contrast diagnostics inspect the
affected semantic relationships in the fully resolved custom palette and stay
non-blocking, because that palette is host-owned. The package exports those
relationships as `PIE_THEME_CONTRAST_RELATIONSHIPS`, each a `foreground` and a
`background` token, the WCAG `minimum` and the `role` the pair paints, so a
host's token inspector measures the pairs the theme checks. A pair marked
`skipWhenTransparent` is skipped when its foreground resolves to the keyword
`transparent`, which turns that cue off. A pair with `unsetAs` measures a
foreground the theme leaves unset as that value, the one components paint, and
a pair the theme sets neither half of is the component's and is not measured.

Use `palette` for the host's own colours, which a color scheme replaces as it
replaces a provider's; the final `variables` property for deliberate
per-instance overrides that hold under a scheme too; and a
CSS selector keyed by `data-color-scheme` only for a deliberate CSS-only scheme,
at the cascade cost the [custom element interface](#custom-element-interface)
sets out.

## SC scheme parity

SC offers 15 schemes. Four are built in here — Black on White, White on
Black, Black on Rose, Yellow on Blue — and the other eleven are host palettes a
program registers itself, from these values:

| SC token | Value |
| --- | --- |
| blue | `#0028a1` |
| red | `#bf0d00` |
| green | `#008272` |
| yellow | `#ffe072` |
| light gray | `#c0c3cf` |
| dark gray | `#9297a6` |
| rose | `#f8d1ce` |

All 15 clear 4.5:1 for ordinary text; Green on White is the tightest at 4.73:1.
The light base chose every semantic color against white, so what an overlay has
to carry beyond ordinary text scales with how far its background sits from
white:

| Background | Tokens | Why |
| --- | --- | --- |
| white | 3 | ink, page, and the select-text hover fill (`--pie-blue-grey-300`), which the light base chose for black ink |
| white, with a mid-tone ink | 11 | the ink misses the tinted recessed and raised surfaces and the annotation highlights |
| `#000000` | 20 | inverted page; borrow the dark base theme's inks and control family |
| mid-tone (blue, red, green, dark gray) | 27 in White on Blue | neither light nor dark inks hold throughout, so icons, boundaries and focus rings are re-chosen too |

```ts
registerPieColorSchemes([
  {
    id: "sc-blue-on-white",
    name: "Blue on White",
    variables: {
      "--pie-text": "#0028a1",
      "--pie-background": "#ffffff",
      "--pie-blue-grey-300": "#75a2ff",
    },
  },
]);
```

[`tests/schoolcity-scheme-registration.test.ts`](./tests/schoolcity-scheme-registration.test.ts) carries a validated
palette for one scheme of each cost class and is the place to copy from.

Read the receipt. Contrast diagnostics are warnings, not errors, because the
palette is host-owned: a two-token White on Blue registers successfully and
returns contrast warnings, and a host that filters on `severity === "error"`
ships cyan links on a mid-blue page. `registerPieColorSchemes` checks only the
relationships whose tokens the overlay touches, so covering a flagged token is
what clears its relationship.

These eleven stay host palettes. A built-in sets every token whose scheme
participation is `required`, since a two-color scheme is a promise the whole
surface has to keep, and which schemes a program wants is still open.

## Fixed hues

Some components paint a hue the palette does not own: a data encoding, like the
periodic table's category fills. `--pie-fixed-hue-collapse` is the share by
which such a hue folds into the palette — the component mixes its own value
toward the palette token in the same role by this share, such as
`--pie-background-dark`, `--pie-text` or a [choice token](#token-registry), so
`0%` renders the authored hue exactly and `100%` removes it. A stroke with no
palette counterpart mixes toward `transparent` and is dropped.

Base Themes set `0%`, because a full palette leaves a hue encoding readable.
Every color scheme sets `100%`: a two-color palette is a promise, and a hue
that survives it is a color the learner did not choose. A registered custom
scheme collapses without declaring anything, and keeps its encodings by setting
`--pie-fixed-hue-collapse: 0%` itself.

Both ends of the mix are exact, so this costs nothing under a Base Theme. What
it costs under a scheme is the encoding: a component collapsing hues has to
carry category, state or series somewhere else — a label, a filter, or the
accessible name.

## Forced colors

Forced colors (Windows contrast themes) replace author colors with the user's
system palette and drop box shadows, so a state drawn only by color is lost. A
system-color keyword survives, including one a component reads through a
`--pie-*` token. While `(forced-colors: active)` matches, the state tokens
resolve to system colors by role:

| Role | System color | Tokens |
| --- | --- | --- |
| Selection and focus outlines and borders | `Highlight` | `--pie-button-focus-outline`, `--pie-focus-keyboard-outline`, `--pie-focus-checked-border`, `--pie-choice-selected-outline` |
| Borders and marks | `CanvasText` | `--pie-choice-hover-outline`, `--pie-border`, `--pie-border-light`, `--pie-border-dark`, `--pie-border-gray`, `--pie-button-border`, `--pie-button-hover-border`, `--pie-focus-unchecked-border`, `--pie-tool-annotation-toolbar-border`, `--pie-annotation-underline`, `--pie-annotation-underline-dark` |
| Disabled | `GrayText` | `--pie-disabled`, `--pie-disabled-secondary` |

The map is authored once in `theme-definitions.ts`, and only a token a Base
Theme or every scheme sets can join it. `<pie-theme>` applies it above `variables`, because the
browser forces a host's literal colors anyway and only a system color keeps a
state visible; the element re-resolves when forced colors turn on or off, so
existing nodes update without a remount. `tokens.css` carries the same map in an
`@media (forced-colors: active)` block that outranks its Base Theme rules and the
`color-schemes.css` rules. A host declaration still competes with either path as
it does with any other token: `!important` beats the inline map, a declaration
on a descendant of `<pie-theme>` wins inside that subtree, and a host stylesheet
rule meets the `@media` block in the normal cascade. Outside forced
colors no token changes.

Fill tokens stay with the browser, `--pie-primary` among them because it paints
ink as well as fills. So does `--pie-disabled-text`: elements also read it for
muted text that is not disabled, which the browser already repaints as text. Chromium puts a `Canvas` backplate behind text on a
`Highlight` fill, so a component whose filled state carries meaning restates
that state under `forced-color-adjust: none`
([light DOM and shadow DOM](#light-dom-and-shadow-dom)).

## Font size scaling

`font-sizes.css` carries five presets on `--pie-font-scale` — `small` (0.75),
`normal` (1), `large` (1.25), `xlarge` (1.5), `xxlarge` (1.75). They are Learnosity's steps,
which K-12 accommodation profiles are already written against, so the numbers are
a contract: changing one changes what `large` means for every learner assigned it.

A host selects a preset with `data-font-size` on any ancestor of the player, or
on a player element itself:

```html
<html data-font-size="large">
<div data-font-size="xlarge"><pie-section-player-splitpane></pie-section-player-splitpane></div>
```

A host already driving `<pie-theme>` sets the token instead and needs nothing
from the stylesheet:

```html
<pie-theme variables='{"--pie-font-scale":"1.25"}'>
```

The content path scales completely:

- The rules set `font-size` on the content hosts — `pie-item-scope`,
  `pie-passage-shell`, `pie-item-player` and the externally loaded `pie-player`
  wrapper — and `font-size` inheritance crosses shadow boundaries, so text that
  inherits its size follows.
- Every font size in `components.css`, which styles item content, is relative
  (`em`, `%`, `larger`/`smaller`) and follows too.
- Learner-facing text that declares its own size reads `--pie-font-scale`
  directly: the item and passage card titles, the check status line, the
  tabbed layout's labels and the item player's build warning. A card wraps the
  shell that gets scaled, so it cannot inherit the scale.

Tool and debug chrome does not scale: an accommodation applies to what the
learner reads, and a calculator keypad growing with the passage is a layout
problem.

A rule elsewhere that sizes text in `rem` or `px` does not follow — `rem`
resolves against the document root and `px` against nothing, and no rule inside a
subtree can change what either means — so a host adding its own content chrome
either sizes it relatively or reads the token as these rules do. Browser zoom is
unaffected throughout, so WCAG 2.2 1.4.4 does not depend on this feature.

The scale is applied as `calc(1rem * var(--pie-font-scale))` because the content
hosts nest: an `em` factor would compound, turning a requested 1.25 into 1.56
wherever an item shell sits inside a themed region.

The package ships no student-facing control. The picker is host chrome; this
package owns the token, the presets, and the rules that consume them.

## Token registry

`@pie-players/pie-theme/token-registry.json` lists each registered `--pie-*`
token with its owner, scope, category, status, fallback policy, and scheme
participation (`required`, `optional`, or `excluded`).
`PieThemeTokenRegistryEntry` types it.

A token is registered when a host sets it, or when package documentation tells a
host to set it. The registry also records a few `package-private` entries whose
fallback chain or presence sentinel needs a record, such as
`--pie-content-styles`; a `package-private` entry is not a host hook. Every
other `--pie-*` name in PIE source is internal to its package.

Registered names and values are stable:

- A registered name is not renamed or dropped. Reclassifying an entry from
  `component-public` to `package-private` withdraws a promise a host may hold,
  so it is held to the same bar as a rename.
- A rendered value changes only to repair a diagnosed accessibility failure or a
  host-visible defect, and the changeset names the change and the relationship it
  repairs.

`--pie-focus-keyboard-outline` is the keyboard focus ring for a control drawn
on its own fill rather than the page, such as a keypad key, where
`--pie-button-focus-outline` can fall under 3:1. It is read ahead of
`--pie-focus-outline` and `--pie-button-focus-outline`, and every Base Theme and
scheme sets it to hold 3:1 against the page and that fill. A provider, a
registered custom scheme or `variables` that set `--pie-button-focus-outline`
without it get the same value for it, so a palette written before it existed
keeps its focus colour. Set both to give them different colours.
`components.css` draws it, through the same chain, as a 2px fallback ring
around a control in `[data-pie-content]` that sets no unlayered focus style of
its own; the ring is unlayered, so it beats a focus style set in a cascade layer.
A band of the page colour shows for 2px on each side of the ring, which gives the
ring its 3:1 edge on a backdrop of another colour, such as an image, wherever the
palette holds the ring at 3:1 against `--pie-background`. With no theme the band
is transparent, and forced colors drop it. Editable text, controls inside an SVG,
links, spans and other text-level elements such as `strong` get the ring without
the band: on an inline control that wraps, it would cover the control's own text.
One placed on an image sets
`box-shadow: 0 0 0 6px var(--pie-background, transparent)` on `:focus-visible`
itself. The band is a `box-shadow`, so while the ring shows it:

- covers what paints before the control within 6px, such as the descenders of the
  line above, and for a positioned control the text after it too;
- gives way to an unlayered `box-shadow` of the control's own, a resting one
  included, which leaves the ring without that edge. It replaces one set in a
  cascade layer, even where the band is transparent;
- also surrounds a control that draws its own outline. One that insets or removes
  the outline sets `box-shadow: none` on `:focus-visible`.

Interaction-role tokens style a kind of interaction whichever element draws it,
as the `--pie-button-*` family does for buttons. A role's states mean the same
in every element that reads it, so an interaction with other states, such as a
dragged tile, takes a role of its own.

The choice role styles an answer the learner selects, in any element that draws
its answers as selectable rows or tiles. Each state is a triple, so a host
restyles one state without touching the other:

| State | Fill | Text | Outline, 2px |
| --- | --- | --- | --- |
| under the pointer | `--pie-choice-hover-bg` | `--pie-choice-hover-color` | `--pie-choice-hover-outline`, dashed |
| selected | `--pie-choice-selected-bg` | `--pie-choice-selected-color` | `--pie-choice-selected-outline`, solid |

Neither Base Theme sets any of the six, so under either one a host's value
wins, then the colours an item authors for its states, then the element's own:
the recessed surface `--pie-background-dark` for the hover, `--pie-text` mixed
12% into the page for the selected answer, `--pie-text` for both texts and no
outline. The answer's own control carries the selection. Elements read a set
token ahead of an item's colours, so a Base Theme that set one would repaint
every authored state. A theme scope resets the six, so one nested in a scheme
or the other Base Theme starts unset too; the rule has no specificity and skips
`:root`, so a host's own declaration still wins. Every built-in scheme and a
registered scheme that sets none of the six invert instead, above the host's
palette and the item: the hovered answer keeps the page and gains an ink
outline, and the selected answer takes the ink as its fill and the page as its
text. These are
`var()` references, which resolve on the element that declares them, so the
states follow the palette set there; a host that sets `--pie-text`,
`--pie-background` or `--pie-background-dark` on a descendant, as
stylesheet-only delivery allows, sets the six on that descendant too, or they
keep the palette above it. A provider palette that sets none of the six takes
the inverted states over the Base Theme of the other polarity, whose recessed
surface would otherwise sit under the palette's ink, and leaves them unset over
its own. A registered scheme takes
the inverted states over a provider's and a palette's. The DaisyUI mapping sets
both fills from the button hover and active tints and both texts to
`baseContent`, so they beat an item's colours; the outlines are the ink on a
dark page and unset on a light one.

A host sets its default-scheme colours through `palette`, a provider, or the
normal cascade in stylesheet-only delivery, and those give way to every
alternative scheme:

```ts
pieTheme.palette = {
  "--pie-choice-hover-bg": "#f2f2f2",
  "--pie-choice-selected-bg": "#fcfcd3",
};
```

A state that must hold under a scheme too goes in `variables`. To invert the
hover everywhere:

```ts
pieTheme.variables = {
  "--pie-choice-hover-bg": "var(--pie-text)",
  "--pie-choice-hover-color": "var(--pie-background)",
  "--pie-choice-hover-outline": "transparent",
};
```

A host that wants no fill sets it to `var(--pie-background)`, which the contrast
checks can measure. The theme measures each state's text on its fill at 4.5:1,
and each outline on the page at 3:1 unless it is the keyword `transparent`,
which draws nothing. Neither fill is measured against the page: the answer's own
control carries the state, and an outline adds a cue apart from the fill where a
theme draws one. A token that takes from another through `var()` is measured
whenever a layer sets either, so a host that changes `--pie-text` sees the
states that read it.

An element keeps an answer's radio or checkbox and its feedback marks on a
page-coloured surface of their own, so they keep the contrast the theme measures
against the page on any fill. Inside a state the keyboard focus ring keeps a
band in the state's text colour inside it, which holds on the state's fill where
the ring alone may not. Content in a state takes the state's text colour and
fill as its ink and page, emphasis and the annotation underline included, while
images, tables and inline drawings keep the page's, and the element sets
`--pie-annotation-highlight-color` to the page's ink, so an annotation
highlight keeps the pair its fill is chosen for. It shows the hover only under
`(hover: hover)` and on an answer that can be picked, and restates both states
in system colors under [forced colors](#forced-colors), with the same line
styles. Without the tokens, elements fill the hover with `--pie-background-dark`
and the selected answer with `--pie-text` mixed 12% into `--pie-background`, a
step further off the page in either polarity, paint the texts in `--pie-text`
and draw no outline, so an element renders with a theme that predates them, and
an element is free not to read them at all. Colors an item authors for its own choices are [fixed
hues](#fixed-hues), and fold into these states under a scheme.

The registry is published so a host can show a person what a token is for and
who owns it. Read the registry rather than deriving grouping from token names or
keeping a local copy: both drift as soon as a token is added here, and
`check:theme-tokens` holds the registry against source on every commit.

## Light DOM and Shadow DOM

`--pie-*` tokens are the runtime contract for every PIE custom element, and they
inherit across shadow boundaries through the host. Light-DOM components read
them from the document or the scoped host as normal. For component authors:

- In a shadow-DOM component, style internals from `--pie-*` tokens, and expose
  host customization through documented `::part(...)` names or attributes only
  where needed. Global selectors do not reach shadow internals.
- In a light-DOM component, depend on no host utility classes, and read the same
  `--pie-*` tokens, so a move to `shadow: "open"` stays incremental.
- Style focus, active and hover states from the interaction tokens
  (`--pie-focus-*`, `--pie-button-*`, `--pie-choice-*`), not from hardcoded
  color literals.
- A theme switch, or a scheme or provider registration, updates existing nodes,
  light and shadow, without a remount.
- Leave forced-colors repainting to the browser; system color replacement is an
  accessibility feature. `forced-color-adjust: none` is allowed only on a rule
  whose every color is a system color, such as a pressed state restated as
  `HighlightText` on `Highlight` to avoid the text backplate.

## Style Ownership

Use `@pie-players/pie-theme/components.css` for shared visual styles that are intentionally reused across multiple PIE custom elements.

`@pie-players/pie-item-player` installs this stylesheet itself, so a host needs
no second copy. A host may still load the exported stylesheet itself, and that
published path is supported. Mounting `<pie-theme>` does not load it — the
element only writes `--pie-*` custom properties. The item player bundles the
stylesheet as text and installs it once per document at import time, unless the
host already loads a copy; see
[content styles](../item-player/README.md#content-styles) for host ownership.
Its rules apply inside a `[data-pie-content]` element only, the root each player
renders content into, except rules keyed on `kds-*` or MathJax (`mjx-*`) class
names or the legacy `.frac` fraction, which stay document-wide so authored markup an element portals
to `<body>` keeps them. The other legacy content classes (`.variable`, `.whole`,
`.noprint` and the rest) apply inside `[data-pie-content]` only.
Under `prefers-reduced-motion: reduce` the stylesheet also ends every transition
and animation inside `[data-pie-content]`, pseudo-elements included. Motion an
element plays through the Web Animations API or inside a shadow root is the
element's to gate.

Players adding this import the text with `?raw` and hand it to
`installContentStyles` from `@pie-players/pie-players-shared`. In these packages'
library builds a plain `import "…/components.css"` is extracted by Vite to an
unreferenced `dist/assets/*.css` that nothing loads.

`components.css` declares `--pie-content-styles` on `:root` as a presence
sentinel so players can recognize a copy the host loaded itself, scoped or not,
and install none of their own. It is not a themeable value; do not consume it for
styling.

- Theme-owned shared `pie-*` class families include `pie-answer-eliminator-*`
  and `pie-answer-masked-*`.
- Keep runtime behavior, DOM mutation logic, and element-specific layout mechanics in the owning package.
- Prefer stable `pie-*` / `data-pie-*` hooks in component markup; avoid introducing new generic class contracts.

## Generated CSS

`tokens.css` and `color-schemes.css` are checked-in output adapters. Generation
is explicit so builds and releases never rewrite tracked source:

```sh
bun --cwd packages/theme run generate:css
bun --cwd packages/theme run check:generated-css
```

The writer is `packages/theme/scripts/generate-theme-css.ts --write`; `--check`
performs the non-mutating comparison. `bun run check:theme-tokens` also rejects
stale generated CSS, and the theme package build runs the stale check before it
copies the existing files to `dist`.

The package-internal `renderPieThemeCss()` implementation lives in
`src/theme-css.ts`; it is not a public export. Generated `tokens.css` contains
the light and dark Base Theme rules, the reset each theme scope gives the
choice states, and the forced-colors block. Generated
`color-schemes.css` contains one unlayered `[data-color-scheme="..."]` rule per built-in scheme,
each opening with the scheme's `color-scheme` keyword, and no base-theme or
grouped exception rules.
