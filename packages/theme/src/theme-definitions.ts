import { parseOpaqueColor, type Rgb } from "./css-color.js";
import { PIE_THEME_SCHEME_PARTICIPATION } from "./scheme-participation.js";
import type { PieThemeSchemeParticipation } from "./token-registry-types.js";
import type {
	PieColorSchemeDescriptor,
	PieColorSchemePreview,
	PieThemeDiagnostic,
	ThemeTokenName,
	ThemeVariables,
} from "./theme-types.js";

type BuiltInColorSchemeDefinition = Readonly<{
	id: string;
	name: string;
	description?: string;
	variables: Readonly<ThemeVariables>;
}>;

/**
 * A pair of tokens the theme requires to meet a WCAG contrast minimum: 4.5 for
 * text, 3 for non-text boundaries and glyphs. `role` names what the pair paints.
 */
export type ThemeContrastRelationship = Readonly<{
	foreground: ThemeTokenName;
	background: ThemeTokenName;
	minimum: 3 | 4.5;
	role: string;
	/** The foreground may be the keyword `transparent`, which draws no cue and is not measured. */
	skipWhenTransparent?: true;
	/**
	 * What components paint for a foreground the theme leaves unset. A pair the
	 * theme sets neither half of is the component's, and is not measured.
	 */
	unsetAs?: string;
}>;

function deepFreeze<T>(value: T): T {
	if (value && typeof value === "object" && !Object.isFrozen(value)) {
		for (const child of Object.values(value as Record<string, unknown>)) {
			deepFreeze(child);
		}
		Object.freeze(value);
	}
	return value;
}

/**
 * The choice states of a high-contrast palette. A selected answer takes the ink
 * as its fill and the page colour as its text; a hovered answer keeps the page
 * and gains an ink outline, which elements draw dashed. A two-colour palette has
 * no fill that stands apart from both its page and its ink, so the states trade
 * the two colours instead. Every built-in scheme and a registered scheme take
 * them, and so does a palette over the Base Theme of the other polarity. The
 * Base Themes leave them unset, so under either one an item's authored state
 * colours render as authored.
 */
const INVERTED_CHOICE_STATES: Readonly<ThemeVariables> = deepFreeze({
	"--pie-choice-hover-bg": "var(--pie-background)",
	"--pie-choice-hover-color": "var(--pie-text)",
	"--pie-choice-hover-outline": "var(--pie-text)",
	"--pie-choice-selected-bg": "var(--pie-text)",
	"--pie-choice-selected-color": "var(--pie-background)",
	"--pie-choice-selected-outline": "var(--pie-text)",
});

/**
 * What a registered scheme takes before its own variables: the hue collapse and
 * choice states every built-in scheme sets. A scheme that wants a hue encoding
 * kept declares `--pie-fixed-hue-collapse: 0%` itself.
 */
const REGISTERED_SCHEME_DEFAULTS: Readonly<ThemeVariables> = deepFreeze({
	"--pie-fixed-hue-collapse": "100%",
	...INVERTED_CHOICE_STATES,
});

const LIGHT_BASE_THEME: ThemeVariables = {
	"--pie-text": "black",
	"--pie-disabled": "grey",
	"--pie-disabled-secondary": "#ababab",
	"--pie-disabled-text": "#666666",
	"--pie-highlight": "var(--pie-annotation-yellow-highlight)",
	"--pie-correct": "#208537",
	"--pie-correct-secondary": "#e8f5e9",
	"--pie-correct-tertiary": "#087d38",
	"--pie-correct-icon": "#087d38",
	"--pie-incorrect": "#a65f00",
	"--pie-content-emphasis": "#b00000",
	"--pie-incorrect-secondary": "#ffebee",
	"--pie-incorrect-icon": "#bf0d00",
	"--pie-missing": "#d32f2f",
	"--pie-missing-icon": "#6a78a1",
	"--pie-primary": "#3f51b5",
	"--pie-primary-light": "#9fa8da",
	"--pie-primary-dark": "#283593",
	"--pie-faded-primary": "#dcdafb",
	"--pie-secondary": "#f50057",
	"--pie-secondary-light": "#f48fb1",
	"--pie-secondary-dark": "#880e4f",
	"--pie-tertiary": "#146eb3",
	"--pie-tertiary-light": "#d0e2f0",
	"--pie-background": "#ffffff",
	"--pie-background-dark": "#ecedf1",
	"--pie-secondary-background": "rgba(241, 241, 241, 1)",
	"--pie-dropdown-background": "#e0e1e6",
	// The deeper dropdown tint leaves the blue focus ring at 2.82:1.
	"--pie-surface": "#ecedf1",
	"--pie-scrim": "rgba(0, 0, 0, 0.3)",
	"--pie-border": "#8f8f8f",
	"--pie-border-light": "#d1d1d1",
	"--pie-border-dark": "#646464",
	"--pie-border-gray": "#7e8494",
	"--pie-black": "#000000",
	"--pie-white": "#ffffff",
	"--pie-focus-checked": "#bbdefb",
	"--pie-focus-checked-border": "#1565c0",
	"--pie-focus-unchecked": "#e0e0e0",
	"--pie-focus-unchecked-border": "#757575",
	"--pie-blue-grey-100": "#f3f5f7",
	"--pie-blue-grey-300": "#81848f",
	"--pie-blue-grey-600": "#7e8494",
	"--pie-blue-grey-900": "#152452",
	"--pie-font-scale": "1",
	"--pie-button-bg": "#ffffff",
	"--pie-button-border": "#8f8f8f",
	"--pie-button-color": "#374151",
	"--pie-button-hover-bg": "#f9fafb",
	"--pie-button-hover-border": "#8b919c",
	"--pie-button-hover-color": "#111827",
	"--pie-button-active-bg": "#f3f4f6",
	"--pie-button-focus-outline": "#3b82f6",
	// The keyboard focus ring drawn on a control's own fill rather than the page,
	// such as a keypad key: #3b82f6 is 2.10:1 on the keypad key fill (#bcc2e5),
	// and this holds 3:1 there and 6.88:1 on the page.
	"--pie-focus-keyboard-outline": "#0952c8",
	// Share by which a component's own fixed hues collapse into the palette. A
	// Base Theme keeps them, because it is a full palette and a hue encoding
	// still reads against it; every scheme below sets 100%, because a
	// two-colour palette is a promise the whole surface has to keep.
	"--pie-fixed-hue-collapse": "0%",
};

// The three component-public accessibility tokens participate in built-in
// schemes, but are not canonical semantic defaults in the published registry.
const LIGHT_BASE_ACCESSIBILITY_VARS: ThemeVariables = {
	"--pie-annotation-underline": "#4221d5",
	"--pie-annotation-underline-dark": "#9c89ec",
	"--pie-annotation-yellow-highlight": "#fef4ca",
	"--pie-annotation-green-highlight": "#d3f0e2",
	"--pie-annotation-blue-highlight": "#d3f0fb",
	"--pie-annotation-pink-highlight": "#ffcfd7",
	"--pie-annotation-orange-highlight": "#ffd280",
	// The read-along accent. HighlightCoordinator picks its opacities against
	// each page and ink, so one amber serves both polarities.
	"--pie-tts-highlight-accent": "#ffa000",
	"--pie-tool-annotation-toolbar-border": "#5c5c5c",
};

const DARK_BASE_THEME: ThemeVariables = {
	"--pie-text": "#ffffff",
	"--pie-disabled": "#999999",
	"--pie-disabled-secondary": "#777777",
	"--pie-disabled-text": "#808080",
	"--pie-highlight": "var(--pie-annotation-yellow-highlight)",
	"--pie-correct": "#00ff00",
	"--pie-correct-secondary": "#003300",
	"--pie-correct-tertiary": "#00cc00",
	"--pie-correct-icon": "#00ff00",
	"--pie-incorrect": "#ff3333",
	"--pie-content-emphasis": "#ff6666",
	"--pie-incorrect-secondary": "#330000",
	"--pie-incorrect-icon": "#ff0000",
	"--pie-missing": "#ff6666",
	"--pie-missing-icon": "#6666ff",
	"--pie-primary": "#ffff00",
	"--pie-primary-light": "#ffff99",
	"--pie-primary-dark": "#cccc00",
	"--pie-faded-primary": "#666600",
	"--pie-secondary": "#ff00ff",
	"--pie-secondary-light": "#ff99ff",
	"--pie-secondary-dark": "#cc00cc",
	"--pie-tertiary": "#00ffff",
	"--pie-tertiary-light": "#99ffff",
	"--pie-background": "#000000",
	"--pie-background-dark": "#1a1a1a",
	"--pie-secondary-background": "#222222",
	"--pie-dropdown-background": "#2a2a2a",
	"--pie-surface": "#2a2a2a",
	"--pie-scrim": "rgba(0, 0, 0, 0.3)",
	"--pie-border": "#ffffff",
	"--pie-border-light": "#cccccc",
	"--pie-border-dark": "#ffffff",
	"--pie-border-gray": "#aaaaaa",
	"--pie-black": "#ffffff",
	"--pie-white": "#000000",
	"--pie-focus-checked": "#ffff00",
	"--pie-focus-checked-border": "#ffff00",
	"--pie-focus-unchecked": "#666666",
	"--pie-focus-unchecked-border": "#ffffff",
	"--pie-blue-grey-100": "#2a2a2a",
	"--pie-blue-grey-300": "#686868",
	"--pie-blue-grey-600": "#999999",
	"--pie-blue-grey-900": "#ffffff",
	"--pie-font-scale": "1",
	"--pie-button-bg": "#1f2937",
	"--pie-button-border": "#535e6d",
	"--pie-button-color": "#f9fafb",
	"--pie-button-hover-bg": "#374151",
	"--pie-button-hover-border": "#6b7280",
	"--pie-button-hover-color": "#ffffff",
	"--pie-button-active-bg": "#4b5563",
	"--pie-button-focus-outline": "#93c5fd",
	"--pie-focus-keyboard-outline": "#93c5fd",
	"--pie-fixed-hue-collapse": "0%",
};

const DARK_BASE_ACCESSIBILITY_VARS: ThemeVariables = {
	"--pie-annotation-underline": "#9c89ec",
	"--pie-annotation-underline-dark": "#9c89ec",
	"--pie-annotation-yellow-highlight": "#534600",
	"--pie-annotation-green-highlight": "#1b3726",
	"--pie-annotation-blue-highlight": "#003d66",
	"--pie-annotation-pink-highlight": "#531f2c",
	"--pie-annotation-orange-highlight": "#5c3b00",
	"--pie-tts-highlight-accent": "#ffa000",
	"--pie-tool-annotation-toolbar-border": "#949494",
};

const BASE_THEMES = deepFreeze({
	light: { ...LIGHT_BASE_THEME, ...LIGHT_BASE_ACCESSIBILITY_VARS },
	dark: { ...DARK_BASE_THEME, ...DARK_BASE_ACCESSIBILITY_VARS },
});

const unsetIn = (
	own: Readonly<ThemeVariables>,
	other: Readonly<ThemeVariables>,
): readonly ThemeTokenName[] =>
	Object.freeze(
		Object.keys(other)
			.filter((token) => !(token in own))
			.sort() as ThemeTokenName[],
	);

// What the other Base Theme or a scheme sets and this Base Theme does not.
const BASE_THEME_UNSET_TOKENS = Object.freeze({
	light: unsetIn(BASE_THEMES.light, {
		...BASE_THEMES.dark,
		...INVERTED_CHOICE_STATES,
	}),
	dark: unsetIn(BASE_THEMES.dark, {
		...BASE_THEMES.light,
		...INVERTED_CHOICE_STATES,
	}),
});

const ANNOTATION_HIGHLIGHT_FILL_TOKENS = [
	"--pie-annotation-yellow-highlight",
	"--pie-annotation-green-highlight",
	"--pie-annotation-blue-highlight",
	"--pie-annotation-pink-highlight",
	"--pie-annotation-orange-highlight",
] as const;

const pick = (
	variables: Readonly<ThemeVariables>,
	tokens: readonly string[],
): ThemeVariables =>
	Object.fromEntries(
		tokens.filter((token) => token in variables).map((token) => [token, variables[token]]),
	);

const ANNOTATION_HIGHLIGHT_FILLS = deepFreeze({
	light: pick(BASE_THEMES.light, ANNOTATION_HIGHLIGHT_FILL_TOKENS),
	dark: pick(BASE_THEMES.dark, ANNOTATION_HIGHLIGHT_FILL_TOKENS),
});

type ForcedColorsSystemColor = "Highlight" | "CanvasText" | "GrayText";

/**
 * Forced colours replace every author colour with a system colour and drop box
 * shadows, so a state drawn only by colour is lost; a system-colour keyword
 * survives, through `var()` too. While `(forced-colors: active)` matches, these
 * state tokens take one by role: `<pie-theme>` applies the map above
 * `variables`, and `tokens.css` carries it in an `@media` block.
 *
 * Fill tokens stay with the browser. Chromium puts a Canvas backplate behind
 * text on a `Highlight` fill, so a component restates a filled state itself,
 * under `forced-color-adjust: none` on a rule whose every colour is a system
 * colour.
 */
const FORCED_COLORS_THEME: Readonly<
	Record<ThemeTokenName, ForcedColorsSystemColor>
> = deepFreeze({
	// Selection and focus outlines and borders.
	"--pie-button-focus-outline": "Highlight",
	"--pie-focus-keyboard-outline": "Highlight",
	"--pie-focus-checked-border": "Highlight",
	"--pie-choice-selected-outline": "Highlight",
	// Borders and marks.
	"--pie-choice-hover-outline": "CanvasText",
	"--pie-border": "CanvasText",
	"--pie-border-light": "CanvasText",
	"--pie-border-dark": "CanvasText",
	"--pie-border-gray": "CanvasText",
	"--pie-button-border": "CanvasText",
	"--pie-button-hover-border": "CanvasText",
	"--pie-focus-unchecked-border": "CanvasText",
	"--pie-tool-annotation-toolbar-border": "CanvasText",
	"--pie-annotation-underline": "CanvasText",
	"--pie-annotation-underline-dark": "CanvasText",
	// Disabled.
	"--pie-disabled": "GrayText",
	"--pie-disabled-secondary": "GrayText",
});

const BUILT_IN_COLOR_SCHEMES: readonly BuiltInColorSchemeDefinition[] =
	deepFreeze([
		{
			id: "black-on-white",
			name: "Black on White",
			description: "High contrast for readability",
			variables: {
				"--pie-text": "#000000",
				"--pie-disabled": "#666666",
				"--pie-disabled-secondary": "#888888",
				"--pie-disabled-text": "#666666",
				"--pie-correct": "#006600",
				"--pie-correct-secondary": "#ccffcc",
				"--pie-correct-tertiary": "#008800",
				"--pie-correct-icon": "#004400",
				"--pie-incorrect": "#cc0000",
				"--pie-content-emphasis": "#cc0000",
				"--pie-incorrect-secondary": "#ffcccc",
				"--pie-incorrect-icon": "#990000",
				"--pie-missing": "#cc0000",
				"--pie-missing-icon": "#000099",
				"--pie-primary": "#0000cc",
				"--pie-primary-light": "#6666ff",
				"--pie-primary-dark": "#000088",
				"--pie-faded-primary": "#ccccff",
				"--pie-secondary": "#cc0066",
				"--pie-secondary-light": "#ff99cc",
				"--pie-secondary-dark": "#990044",
				"--pie-tertiary": "#006699",
				"--pie-tertiary-light": "#99ccff",
				"--pie-background": "#ffffff",
				"--pie-background-dark": "#f5f5f5",
				"--pie-secondary-background": "#eeeeee",
				"--pie-dropdown-background": "#e0e0e0",
				"--pie-surface": "#e0e0e0",
				"--pie-scrim": "rgba(0, 0, 0, 0.3)",
				"--pie-border": "#000000",
				"--pie-border-light": "#666666",
				"--pie-border-dark": "#000000",
				"--pie-border-gray": "#555555",
				"--pie-black": "#000000",
				"--pie-white": "#ffffff",
				"--pie-focus-checked": "#0066ff",
				"--pie-focus-checked-border": "#0000cc",
				"--pie-focus-unchecked": "#cccccc",
				"--pie-focus-unchecked-border": "#000000",
				"--pie-blue-grey-100": "#f5f5f5",
				"--pie-blue-grey-300": "#848484",
				"--pie-blue-grey-600": "#666666",
				"--pie-blue-grey-900": "#000000",
				"--pie-tool-annotation-toolbar-border": "var(--pie-border)",
				"--pie-annotation-underline": "#4221d5",
				"--pie-annotation-underline-dark": "#4221d5",
				"--pie-annotation-yellow-highlight": "#fef4ca",
				"--pie-highlight": "var(--pie-annotation-yellow-highlight)",
				"--pie-annotation-green-highlight": "#d3f0e2",
				"--pie-annotation-blue-highlight": "#d3f0fb",
				"--pie-annotation-pink-highlight": "#ffcfd7",
				"--pie-annotation-orange-highlight": "#ffd280",
				"--pie-tts-highlight-accent": "#ffa000",
				"--pie-button-bg": "#ffffff",
				"--pie-button-border": "#666666",
				"--pie-button-color": "#000000",
				"--pie-button-hover-bg": "#f5f5f5",
				"--pie-button-hover-border": "#000000",
				"--pie-button-hover-color": "#000000",
				...INVERTED_CHOICE_STATES,
				"--pie-button-active-bg": "#eeeeee",
				"--pie-button-focus-outline": "#0000cc",
				"--pie-focus-keyboard-outline": "#0000cc",
				"--pie-fixed-hue-collapse": "100%",
			},
		},
		{
			id: "white-on-black",
			name: "White on Black",
			description: "Inverse high contrast",
			variables: {
				"--pie-text": "#ffffff",
				"--pie-disabled": "#999999",
				"--pie-disabled-secondary": "#777777",
				"--pie-disabled-text": "#808080",
				"--pie-correct": "#00ff00",
				"--pie-correct-secondary": "#003300",
				"--pie-correct-tertiary": "#00cc00",
				"--pie-correct-icon": "#00ff00",
				"--pie-incorrect": "#ff3333",
				"--pie-content-emphasis": "#ff3333",
				"--pie-incorrect-secondary": "#330000",
				"--pie-incorrect-icon": "#ff0000",
				"--pie-missing": "#ff6666",
				"--pie-missing-icon": "#6666ff",
				"--pie-primary": "#ffff00",
				"--pie-primary-light": "#ffff99",
				"--pie-primary-dark": "#cccc00",
				"--pie-faded-primary": "#666600",
				"--pie-secondary": "#ff00ff",
				"--pie-secondary-light": "#ff99ff",
				"--pie-secondary-dark": "#cc00cc",
				"--pie-tertiary": "#00ffff",
				"--pie-tertiary-light": "#99ffff",
				"--pie-background": "#000000",
				"--pie-background-dark": "#1a1a1a",
				"--pie-secondary-background": "#222222",
				"--pie-dropdown-background": "#2a2a2a",
				"--pie-surface": "#2a2a2a",
				"--pie-scrim": "rgba(0, 0, 0, 0.3)",
				"--pie-border": "#ffffff",
				"--pie-border-light": "#cccccc",
				"--pie-border-dark": "#ffffff",
				"--pie-border-gray": "#aaaaaa",
				"--pie-black": "#ffffff",
				"--pie-white": "#000000",
				"--pie-focus-checked": "#ffff00",
				"--pie-focus-checked-border": "#ffff00",
				"--pie-focus-unchecked": "#666666",
				"--pie-focus-unchecked-border": "#ffffff",
				"--pie-blue-grey-100": "#2a2a2a",
				"--pie-blue-grey-300": "#686868",
				"--pie-blue-grey-600": "#999999",
				"--pie-blue-grey-900": "#ffffff",
				"--pie-tool-annotation-toolbar-border": "var(--pie-border)",
				"--pie-annotation-underline": "#9c89ec",
				"--pie-annotation-underline-dark": "#9c89ec",
				"--pie-annotation-yellow-highlight": "#534600",
				"--pie-highlight": "var(--pie-annotation-yellow-highlight)",
				"--pie-annotation-green-highlight": "#1b3726",
				"--pie-annotation-blue-highlight": "#003d66",
				"--pie-annotation-pink-highlight": "#531f2c",
				"--pie-annotation-orange-highlight": "#5c3b00",
				"--pie-tts-highlight-accent": "#ffa000",
				"--pie-button-bg": "#000000",
				"--pie-button-border": "#cccccc",
				"--pie-button-color": "#ffffff",
				"--pie-button-hover-bg": "#1a1a1a",
				"--pie-button-hover-border": "#ffffff",
				"--pie-button-hover-color": "#ffffff",
				...INVERTED_CHOICE_STATES,
				"--pie-button-active-bg": "#222222",
				"--pie-button-focus-outline": "#ffff00",
				"--pie-focus-keyboard-outline": "#ffff00",
				"--pie-fixed-hue-collapse": "100%",
			},
		},
		{
			id: "rose-on-green",
			name: "Dark Rose on Green",
			description: "Color blind friendly (protanopia/deuteranopia)",
			variables: {
				"--pie-text": "#3d0022",
				"--pie-disabled": "#996677",
				"--pie-disabled-secondary": "#bb8899",
				"--pie-disabled-text": "#6f595e",
				"--pie-correct": "#004400",
				"--pie-correct-secondary": "#aaffaa",
				"--pie-correct-tertiary": "#006600",
				"--pie-correct-icon": "#003300",
				"--pie-incorrect": "#aa0044",
				"--pie-content-emphasis": "#aa0044",
				"--pie-incorrect-secondary": "#ffccdd",
				"--pie-incorrect-icon": "#880033",
				"--pie-missing": "#aa0044",
				"--pie-missing-icon": "#440044",
				"--pie-primary": "#660044",
				"--pie-primary-light": "#cc6699",
				"--pie-primary-dark": "#440033",
				"--pie-faded-primary": "#ddbbcc",
				"--pie-secondary": "#880055",
				"--pie-secondary-light": "#dd99bb",
				"--pie-secondary-dark": "#550033",
				"--pie-tertiary": "#770044",
				"--pie-tertiary-light": "#dd99bb",
				"--pie-background": "#ccffcc",
				"--pie-background-dark": "#aaeedd",
				"--pie-secondary-background": "#99ddbb",
				"--pie-dropdown-background": "#88cc99",
				"--pie-surface": "#88cc99",
				"--pie-scrim": "rgba(0, 0, 0, 0.3)",
				"--pie-border": "#3d0022",
				"--pie-border-light": "#663344",
				"--pie-border-dark": "#220011",
				"--pie-border-gray": "#664455",
				"--pie-black": "#3d0022",
				"--pie-white": "#ccffcc",
				"--pie-focus-checked": "#880055",
				"--pie-focus-checked-border": "#660044",
				"--pie-focus-unchecked": "#aaddbb",
				"--pie-focus-unchecked-border": "#3d0022",
				"--pie-blue-grey-100": "#ccffdd",
				"--pie-blue-grey-300": "#529475",
				"--pie-blue-grey-600": "#668877",
				"--pie-blue-grey-900": "#3d0022",
				"--pie-tool-annotation-toolbar-border": "var(--pie-border)",
				"--pie-annotation-underline": "#4221d5",
				"--pie-annotation-underline-dark": "#4221d5",
				"--pie-annotation-yellow-highlight": "#fef4ca",
				"--pie-highlight": "var(--pie-annotation-yellow-highlight)",
				"--pie-annotation-green-highlight": "#d3f0e2",
				"--pie-annotation-blue-highlight": "#d3f0fb",
				"--pie-annotation-pink-highlight": "#ffcfd7",
				"--pie-annotation-orange-highlight": "#ffd280",
				"--pie-tts-highlight-accent": "#ffa000",
				"--pie-button-bg": "#ccffcc",
				"--pie-button-border": "#663344",
				"--pie-button-color": "#3d0022",
				"--pie-button-hover-bg": "#aaeedd",
				"--pie-button-hover-border": "#3d0022",
				"--pie-button-hover-color": "#3d0022",
				...INVERTED_CHOICE_STATES,
				"--pie-button-active-bg": "#99ddbb",
				"--pie-button-focus-outline": "#660044",
				"--pie-focus-keyboard-outline": "#660044",
				"--pie-fixed-hue-collapse": "100%",
			},
		},
		{
			id: "yellow-on-blue",
			name: "Yellow on Blue",
			description: "Strong contrast scheme",
			variables: {
				"--pie-text": "#ffff00",
				"--pie-disabled": "#9999aa",
				"--pie-disabled-secondary": "#aaaacc",
				"--pie-disabled-text": "#999929",
				"--pie-correct": "#00ff00",
				"--pie-correct-secondary": "#003333",
				"--pie-correct-tertiary": "#00cc00",
				"--pie-correct-icon": "#00ff00",
				"--pie-incorrect": "#ff6666",
				"--pie-content-emphasis": "#ff6666",
				"--pie-incorrect-secondary": "#331111",
				"--pie-incorrect-icon": "#ff3333",
				"--pie-missing": "#ff6666",
				"--pie-missing-icon": "#99ff99",
				"--pie-primary": "#ffff66",
				"--pie-primary-light": "#ffffaa",
				"--pie-primary-dark": "#cccc00",
				"--pie-faded-primary": "#666633",
				"--pie-secondary": "#ffaa00",
				"--pie-secondary-light": "#ffcc66",
				"--pie-secondary-dark": "#cc8800",
				"--pie-tertiary": "#ffee00",
				"--pie-tertiary-light": "#ffff99",
				"--pie-background": "#000066",
				"--pie-background-dark": "#000055",
				"--pie-secondary-background": "#000044",
				"--pie-dropdown-background": "#000033",
				"--pie-surface": "#000033",
				"--pie-scrim": "rgba(0, 0, 0, 0.3)",
				"--pie-border": "#ffff00",
				"--pie-border-light": "#aaaa66",
				"--pie-border-dark": "#cccc00",
				"--pie-border-gray": "#8888aa",
				"--pie-black": "#ffff00",
				"--pie-white": "#000066",
				"--pie-focus-checked": "#ffff00",
				"--pie-focus-checked-border": "#cccc00",
				"--pie-focus-unchecked": "#333366",
				"--pie-focus-unchecked-border": "#ffff00",
				"--pie-blue-grey-100": "#000055",
				"--pie-blue-grey-300": "#6064ad",
				"--pie-blue-grey-600": "#6666aa",
				"--pie-blue-grey-900": "#ffff00",
				"--pie-tool-annotation-toolbar-border": "var(--pie-border)",
				"--pie-annotation-underline": "#9c89ec",
				"--pie-annotation-underline-dark": "#9c89ec",
				"--pie-annotation-yellow-highlight": "#534600",
				"--pie-highlight": "var(--pie-annotation-yellow-highlight)",
				"--pie-annotation-green-highlight": "#1b3726",
				"--pie-annotation-blue-highlight": "#003d66",
				"--pie-annotation-pink-highlight": "#531f2c",
				"--pie-annotation-orange-highlight": "#5c3b00",
				"--pie-tts-highlight-accent": "#ffa000",
				"--pie-button-bg": "#000066",
				"--pie-button-border": "#aaaa66",
				"--pie-button-color": "#ffff00",
				"--pie-button-hover-bg": "#000055",
				"--pie-button-hover-border": "#ffff00",
				"--pie-button-hover-color": "#ffff00",
				...INVERTED_CHOICE_STATES,
				"--pie-button-active-bg": "#000044",
				"--pie-button-focus-outline": "#ffff66",
				"--pie-focus-keyboard-outline": "#ffff66",
				"--pie-fixed-hue-collapse": "100%",
			},
		},
		{
			id: "black-on-rose",
			name: "Black on Rose",
			description: "Warm tinted background",
			variables: {
				"--pie-text": "#000000",
				"--pie-disabled": "#666666",
				"--pie-disabled-secondary": "#888888",
				"--pie-disabled-text": "#665258",
				"--pie-correct": "#006600",
				"--pie-correct-secondary": "#ccffcc",
				"--pie-correct-tertiary": "#007000",
				"--pie-correct-icon": "#004400",
				"--pie-incorrect": "#990000",
				"--pie-content-emphasis": "#990000",
				"--pie-incorrect-secondary": "#ffdddd",
				"--pie-incorrect-icon": "#770000",
				"--pie-missing": "#990000",
				"--pie-missing-icon": "#000099",
				"--pie-primary": "#880044",
				"--pie-primary-light": "#dd6699",
				"--pie-primary-dark": "#550033",
				"--pie-faded-primary": "#ffccdd",
				"--pie-secondary": "#aa0055",
				"--pie-secondary-light": "#ff99cc",
				"--pie-secondary-dark": "#770033",
				// #990044 darkened to hold link text on the raised surface (#ff88aa).
				"--pie-tertiary": "#82003a",
				"--pie-tertiary-light": "#ffaacc",
				"--pie-background": "#ffccdd",
				"--pie-background-dark": "#ffb3cc",
				"--pie-secondary-background": "#ff99bb",
				"--pie-dropdown-background": "#ff88aa",
				"--pie-surface": "#ff88aa",
				"--pie-scrim": "rgba(0, 0, 0, 0.3)",
				"--pie-border": "#000000",
				"--pie-border-light": "#555555",
				"--pie-border-dark": "#000000",
				"--pie-border-gray": "#444444",
				"--pie-black": "#000000",
				"--pie-white": "#ffccdd",
				"--pie-focus-checked": "#880044",
				"--pie-focus-checked-border": "#550033",
				"--pie-focus-unchecked": "#ffddee",
				"--pie-focus-unchecked-border": "#000000",
				"--pie-blue-grey-100": "#ffeef5",
				"--pie-blue-grey-300": "#a8637b",
				"--pie-blue-grey-600": "#cc6688",
				"--pie-blue-grey-900": "#000000",
				"--pie-tool-annotation-toolbar-border": "var(--pie-border)",
				"--pie-annotation-underline": "#4221d5",
				"--pie-annotation-underline-dark": "#4221d5",
				"--pie-annotation-yellow-highlight": "#fef4ca",
				"--pie-highlight": "var(--pie-annotation-yellow-highlight)",
				"--pie-annotation-green-highlight": "#d3f0e2",
				"--pie-annotation-blue-highlight": "#d3f0fb",
				"--pie-annotation-pink-highlight": "#ffcfd7",
				"--pie-annotation-orange-highlight": "#ffd280",
				// Amber barely shows on this page, so the accent darkens it.
				"--pie-tts-highlight-accent": "#a35f00",
				"--pie-button-bg": "#ffccdd",
				"--pie-button-border": "#555555",
				"--pie-button-color": "#000000",
				"--pie-button-hover-bg": "#ffb3cc",
				"--pie-button-hover-border": "#000000",
				"--pie-button-hover-color": "#000000",
				...INVERTED_CHOICE_STATES,
				"--pie-button-active-bg": "#ff99bb",
				"--pie-button-focus-outline": "#880044",
				"--pie-focus-keyboard-outline": "#880044",
				"--pie-fixed-hue-collapse": "100%",
			},
		},
		{
			id: "light-gray-on-dark-gray",
			name: "Light Gray on Dark Gray",
			description: "Reduced brightness for light sensitivity",
			variables: {
				"--pie-text": "#e0e0e0",
				"--pie-disabled": "#999999",
				"--pie-disabled-secondary": "#888888",
				"--pie-disabled-text": "#a3a3a3",
				"--pie-correct": "#00cc00",
				"--pie-correct-secondary": "#003300",
				"--pie-correct-tertiary": "#00bb00",
				"--pie-correct-icon": "#00ff00",
				"--pie-incorrect": "#ff6a6a",
				"--pie-content-emphasis": "#ff6a6a",
				"--pie-incorrect-secondary": "#331111",
				"--pie-incorrect-icon": "#ff0000",
				"--pie-missing": "#ff6a6a",
				"--pie-missing-icon": "#6868ff",
				"--pie-primary": "#aaaaaa",
				"--pie-primary-light": "#cccccc",
				"--pie-primary-dark": "#888888",
				"--pie-faded-primary": "#555555",
				"--pie-secondary": "#bbbbbb",
				"--pie-secondary-light": "#dddddd",
				"--pie-secondary-dark": "#999999",
				"--pie-tertiary": "#cccccc",
				"--pie-tertiary-light": "#eeeeee",
				"--pie-background": "#333333",
				"--pie-background-dark": "#2a2a2a",
				"--pie-secondary-background": "#222222",
				"--pie-dropdown-background": "#1a1a1a",
				"--pie-surface": "#1a1a1a",
				"--pie-scrim": "rgba(0, 0, 0, 0.3)",
				"--pie-border": "#e0e0e0",
				"--pie-border-light": "#cccccc",
				"--pie-border-dark": "#ffffff",
				"--pie-border-gray": "#aaaaaa",
				"--pie-black": "#e0e0e0",
				"--pie-white": "#333333",
				"--pie-focus-checked": "#cccccc",
				"--pie-focus-checked-border": "#aaaaaa",
				"--pie-focus-unchecked": "#555555",
				"--pie-focus-unchecked-border": "#e0e0e0",
				"--pie-blue-grey-100": "#2a2a2a",
				"--pie-blue-grey-300": "#626262",
				"--pie-blue-grey-600": "#999999",
				"--pie-blue-grey-900": "#e0e0e0",
				"--pie-tool-annotation-toolbar-border": "var(--pie-border)",
				"--pie-annotation-underline": "#9c89ec",
				"--pie-annotation-underline-dark": "#9c89ec",
				"--pie-annotation-yellow-highlight": "#534600",
				"--pie-highlight": "var(--pie-annotation-yellow-highlight)",
				"--pie-annotation-green-highlight": "#1b3726",
				"--pie-annotation-blue-highlight": "#003d66",
				"--pie-annotation-pink-highlight": "#531f2c",
				"--pie-annotation-orange-highlight": "#5c3b00",
				"--pie-tts-highlight-accent": "#ffa000",
				"--pie-button-bg": "#333333",
				"--pie-button-border": "#cccccc",
				"--pie-button-color": "#e0e0e0",
				"--pie-button-hover-bg": "#2a2a2a",
				"--pie-button-hover-border": "#ffffff",
				"--pie-button-hover-color": "#e0e0e0",
				...INVERTED_CHOICE_STATES,
				"--pie-button-active-bg": "#222222",
				"--pie-button-focus-outline": "#aaaaaa",
				"--pie-focus-keyboard-outline": "#ffffff",
				"--pie-fixed-hue-collapse": "100%",
			},
		},
		{
			id: "grey-on-light-grey",
			name: "Grey on Light Grey",
			description: "Low-glare neutral palette",
			variables: {
				"--pie-text": "#4a4a4a",
				"--pie-disabled": "#757575",
				"--pie-disabled-secondary": "#8f8f8f",
				"--pie-disabled-text": "#626262",
				"--pie-correct": "#145c1e",
				"--pie-correct-secondary": "#dde9de",
				"--pie-correct-tertiary": "#1a7526",
				"--pie-correct-icon": "#0e3f15",
				"--pie-incorrect": "#8c1c1c",
				"--pie-content-emphasis": "#8c1c1c",
				"--pie-incorrect-secondary": "#eddcdc",
				"--pie-incorrect-icon": "#6f1616",
				"--pie-missing": "#8c1c1c",
				"--pie-missing-icon": "#33406b",
				"--pie-primary": "#3d3d3d",
				"--pie-primary-light": "#6f6f6f",
				"--pie-primary-dark": "#2b2b2b",
				"--pie-faded-primary": "#dcdcdc",
				"--pie-secondary": "#4a4a4a",
				"--pie-secondary-light": "#8f8f8f",
				"--pie-secondary-dark": "#2b2b2b",
				"--pie-tertiary": "#3d3d3d",
				"--pie-tertiary-light": "#c4c4c4",
				"--pie-background": "#ebebeb",
				"--pie-background-dark": "#dcdcdc",
				"--pie-secondary-background": "#d0d0d0",
				"--pie-dropdown-background": "#c4c4c4",
				"--pie-surface": "#c4c4c4",
				"--pie-scrim": "rgba(0, 0, 0, 0.3)",
				"--pie-border": "#4a4a4a",
				"--pie-border-light": "#7a7a7a",
				"--pie-border-dark": "#2b2b2b",
				"--pie-border-gray": "#6f6f6f",
				"--pie-black": "#4a4a4a",
				"--pie-white": "#ebebeb",
				"--pie-focus-checked": "#6f6f6f",
				"--pie-focus-checked-border": "#3d3d3d",
				"--pie-focus-unchecked": "#e0e0e0",
				"--pie-focus-unchecked-border": "#4a4a4a",
				"--pie-blue-grey-100": "#f0f0f0",
				"--pie-blue-grey-300": "#bbbbbb",
				"--pie-blue-grey-600": "#6f6f6f",
				"--pie-blue-grey-900": "#2b2b2b",
				"--pie-tool-annotation-toolbar-border": "var(--pie-border)",
				"--pie-annotation-underline": "#4221d5",
				"--pie-annotation-underline-dark": "#4221d5",
				"--pie-annotation-yellow-highlight": "#fef4ca",
				"--pie-highlight": "var(--pie-annotation-yellow-highlight)",
				"--pie-annotation-green-highlight": "#d3f0e2",
				"--pie-annotation-blue-highlight": "#d3f0fb",
				"--pie-annotation-pink-highlight": "#ffcfd7",
				"--pie-annotation-orange-highlight": "#ffd280",
				"--pie-tts-highlight-accent": "#ffa000",
				"--pie-button-bg": "#ebebeb",
				"--pie-button-border": "#7a7a7a",
				"--pie-button-color": "#4a4a4a",
				"--pie-button-hover-bg": "#dcdcdc",
				"--pie-button-hover-border": "#4a4a4a",
				"--pie-button-hover-color": "#4a4a4a",
				...INVERTED_CHOICE_STATES,
				"--pie-button-active-bg": "#d0d0d0",
				"--pie-button-focus-outline": "#3d3d3d",
				"--pie-focus-keyboard-outline": "#3d3d3d",
				"--pie-fixed-hue-collapse": "100%",
			},
		},
		{
			id: "purple-on-light-green",
			name: "Purple on Light Green",
			description: "Color blind friendly, low-glare background",
			variables: {
				"--pie-text": "#8e2464",
				"--pie-disabled": "#5f7266",
				"--pie-disabled-secondary": "#7c8f83",
				"--pie-disabled-text": "#94386f",
				"--pie-correct": "#14591f",
				"--pie-correct-secondary": "#d8ecdc",
				"--pie-correct-tertiary": "#1a7328",
				"--pie-correct-icon": "#0e3d16",
				"--pie-incorrect": "#8c1c1c",
				"--pie-content-emphasis": "#8c1c1c",
				"--pie-incorrect-secondary": "#f0dcdc",
				"--pie-incorrect-icon": "#6f1616",
				"--pie-missing": "#8c1c1c",
				"--pie-missing-icon": "#33406b",
				"--pie-primary": "#6d1a4c",
				"--pie-primary-light": "#b3608e",
				"--pie-primary-dark": "#4f1237",
				"--pie-faded-primary": "#b8dcc3",
				"--pie-secondary": "#a02b72",
				"--pie-secondary-light": "#c76d9d",
				"--pie-secondary-dark": "#6d1a4c",
				"--pie-tertiary": "#8e2464",
				"--pie-tertiary-light": "#e2c6d5",
				"--pie-background": "#cce8d4",
				"--pie-background-dark": "#b8dcc3",
				"--pie-secondary-background": "#a6d0b2",
				"--pie-dropdown-background": "#94c4a1",
				// Match the existing selected tint: purple text is 4.13:1 on the dropdown.
				"--pie-surface": "#a6d0b2",
				"--pie-scrim": "rgba(0, 0, 0, 0.3)",
				"--pie-border": "#8e2464",
				"--pie-border-light": "#a85a86",
				"--pie-border-dark": "#4f1237",
				"--pie-border-gray": "#5f7266",
				"--pie-black": "#8e2464",
				"--pie-white": "#cce8d4",
				"--pie-focus-checked": "#8e2464",
				"--pie-focus-checked-border": "#6d1a4c",
				"--pie-focus-unchecked": "#dcefe2",
				"--pie-focus-unchecked-border": "#8e2464",
				"--pie-blue-grey-100": "#e2f2e7",
				"--pie-blue-grey-300": "#a3cdaf",
				"--pie-blue-grey-600": "#5f7266",
				"--pie-blue-grey-900": "#4f1237",
				"--pie-tool-annotation-toolbar-border": "var(--pie-border)",
				"--pie-annotation-underline": "#4221d5",
				"--pie-annotation-underline-dark": "#4221d5",
				"--pie-annotation-yellow-highlight": "#fef4ca",
				"--pie-highlight": "var(--pie-annotation-yellow-highlight)",
				"--pie-annotation-green-highlight": "#d3f0e2",
				"--pie-annotation-blue-highlight": "#d3f0fb",
				"--pie-annotation-pink-highlight": "#ffcfd7",
				"--pie-annotation-orange-highlight": "#ffd280",
				"--pie-tts-highlight-accent": "#ffa000",
				"--pie-button-bg": "#cce8d4",
				"--pie-button-border": "#a85a86",
				"--pie-button-color": "#8e2464",
				"--pie-button-hover-bg": "#b8dcc3",
				"--pie-button-hover-border": "#8e2464",
				"--pie-button-hover-color": "#8e2464",
				...INVERTED_CHOICE_STATES,
				"--pie-button-active-bg": "#a6d0b2",
				"--pie-button-focus-outline": "#6d1a4c",
				"--pie-focus-keyboard-outline": "#6d1a4c",
				"--pie-fixed-hue-collapse": "100%",
			},
		},
		{
			id: "black-on-violet",
			name: "Black on Violet",
			description: "Cool tinted background",
			variables: {
				"--pie-text": "#000000",
				"--pie-disabled": "#5c5c5c",
				"--pie-disabled-secondary": "#7a7a7a",
				"--pie-disabled-text": "#4a3b4e",
				"--pie-correct": "#0d4f16",
				"--pie-correct-secondary": "#e0cfe6",
				"--pie-correct-tertiary": "#0f4d17",
				"--pie-correct-icon": "#093a0f",
				"--pie-incorrect": "#7d1414",
				"--pie-content-emphasis": "#7d1414",
				"--pie-incorrect-secondary": "#eccfd0",
				"--pie-incorrect-icon": "#5c0f0f",
				"--pie-missing": "#7d1414",
				"--pie-missing-icon": "#2b2b6b",
				"--pie-primary": "#4a1259",
				"--pie-primary-light": "#8e4fa1",
				"--pie-primary-dark": "#330d3f",
				"--pie-faded-primary": "#c795d3",
				"--pie-secondary": "#6d1a7d",
				"--pie-secondary-light": "#a95cb8",
				"--pie-secondary-dark": "#4a1259",
				// The scheme's primary-dark: #4a1259 was 3.82:1 on the mid-tone raised surface.
				"--pie-tertiary": "#330d3f",
				"--pie-tertiary-light": "#e2cbe8",
				"--pie-background": "#d4a9de",
				"--pie-background-dark": "#c795d3",
				"--pie-secondary-background": "#b982c8",
				"--pie-dropdown-background": "#ac70bd",
				"--pie-surface": "#ac70bd",
				"--pie-scrim": "rgba(0, 0, 0, 0.3)",
				"--pie-border": "#000000",
				"--pie-border-light": "#4a4a4a",
				"--pie-border-dark": "#000000",
				"--pie-border-gray": "#4a4a4a",
				"--pie-black": "#000000",
				"--pie-white": "#d4a9de",
				"--pie-focus-checked": "#4a1259",
				"--pie-focus-checked-border": "#330d3f",
				"--pie-focus-unchecked": "#e2cbe8",
				"--pie-focus-unchecked-border": "#000000",
				"--pie-blue-grey-100": "#ece0f0",
				"--pie-blue-grey-300": "#94649f",
				"--pie-blue-grey-600": "#6d5c73",
				"--pie-blue-grey-900": "#000000",
				"--pie-tool-annotation-toolbar-border": "var(--pie-border)",
				"--pie-annotation-underline": "#4221d5",
				"--pie-annotation-underline-dark": "#4221d5",
				"--pie-annotation-yellow-highlight": "#fef4ca",
				"--pie-highlight": "var(--pie-annotation-yellow-highlight)",
				"--pie-annotation-green-highlight": "#d3f0e2",
				"--pie-annotation-blue-highlight": "#d3f0fb",
				"--pie-annotation-pink-highlight": "#ffcfd7",
				"--pie-annotation-orange-highlight": "#ffd280",
				// Amber barely shows on this page, so the accent darkens it.
				"--pie-tts-highlight-accent": "#a35f00",
				"--pie-button-bg": "#d4a9de",
				"--pie-button-border": "#4a4a4a",
				"--pie-button-color": "#000000",
				"--pie-button-hover-bg": "#c795d3",
				"--pie-button-hover-border": "#000000",
				"--pie-button-hover-color": "#000000",
				...INVERTED_CHOICE_STATES,
				"--pie-button-active-bg": "#b982c8",
				"--pie-button-focus-outline": "#4a1259",
				"--pie-focus-keyboard-outline": "#4a1259",
				"--pie-fixed-hue-collapse": "100%",
			},
		},
		{
			id: "yellow-on-navy",
			name: "Yellow on Navy",
			description: "Strong contrast on a softened dark blue",
			variables: {
				"--pie-text": "#ffff55",
				"--pie-disabled": "#9aa4bd",
				"--pie-disabled-secondary": "#7d88a3",
				"--pie-disabled-text": "#d6dc60",
				"--pie-correct": "#7fe08a",
				"--pie-correct-secondary": "#1d3a24",
				"--pie-correct-tertiary": "#a0dda9",
				"--pie-correct-icon": "#a8f0b0",
				"--pie-incorrect": "#ffbebe",
				"--pie-content-emphasis": "#ffbebe",
				"--pie-incorrect-secondary": "#3d1d1d",
				"--pie-incorrect-icon": "#ffb3b3",
				"--pie-missing": "#ffbebe",
				"--pie-missing-icon": "#b3c2ff",
				"--pie-primary": "#ffff99",
				"--pie-primary-light": "#ffffc2",
				"--pie-primary-dark": "#e0e04a",
				"--pie-faded-primary": "#2b4576",
				"--pie-secondary": "#ffd95c",
				"--pie-secondary-light": "#ffeaa0",
				"--pie-secondary-dark": "#e0bb3d",
				"--pie-tertiary": "#ffff99",
				"--pie-tertiary-light": "#ffffcc",
				"--pie-background": "#33508a",
				"--pie-background-dark": "#2b4576",
				"--pie-secondary-background": "#243a63",
				"--pie-dropdown-background": "#1d2f50",
				"--pie-surface": "#1d2f50",
				"--pie-scrim": "rgba(0, 0, 0, 0.3)",
				"--pie-border": "#ffff55",
				"--pie-border-light": "#c2c266",
				"--pie-border-dark": "#e0e04a",
				"--pie-border-gray": "#9aa4bd",
				"--pie-black": "#ffff55",
				"--pie-white": "#33508a",
				"--pie-focus-checked": "#ffff55",
				"--pie-focus-checked-border": "#e0e04a",
				"--pie-focus-unchecked": "#243a63",
				"--pie-focus-unchecked-border": "#ffff55",
				"--pie-blue-grey-100": "#2b4576",
				"--pie-blue-grey-300": "#5070af",
				"--pie-blue-grey-600": "#9aa4bd",
				"--pie-blue-grey-900": "#ffff55",
				"--pie-tool-annotation-toolbar-border": "var(--pie-border)",
				"--pie-annotation-underline": "var(--pie-primary)",
				"--pie-annotation-underline-dark": "var(--pie-primary)",
				"--pie-annotation-yellow-highlight": "#534600",
				"--pie-highlight": "var(--pie-annotation-yellow-highlight)",
				"--pie-annotation-green-highlight": "#1b3726",
				"--pie-annotation-blue-highlight": "#003d66",
				"--pie-annotation-pink-highlight": "#531f2c",
				"--pie-annotation-orange-highlight": "#5c3b00",
				"--pie-tts-highlight-accent": "#ffa000",
				"--pie-button-bg": "#33508a",
				"--pie-button-border": "#c2c266",
				"--pie-button-color": "#ffff55",
				"--pie-button-hover-bg": "#2b4576",
				"--pie-button-hover-border": "#ffff55",
				"--pie-button-hover-color": "#ffff55",
				...INVERTED_CHOICE_STATES,
				"--pie-button-active-bg": "#243a63",
				"--pie-button-focus-outline": "#ffff99",
				"--pie-focus-keyboard-outline": "#ffff99",
				"--pie-fixed-hue-collapse": "100%",
			},
		},
	]);

const BUILT_IN_SCHEMES_BY_ID = new Map(
	BUILT_IN_COLOR_SCHEMES.map((scheme) => [scheme.id, scheme]),
);

const DEFAULT_SCHEME_DESCRIPTOR: PieColorSchemeDescriptor = deepFreeze({
	id: "default",
	name: "Default",
	description: "Standard PIE colors",
	kind: "default",
	preview: createPieColorSchemePreview(LIGHT_BASE_THEME),
});

const REQUIRED_SCHEME_TOKENS = Object.freeze(
	Object.entries(PIE_THEME_SCHEME_PARTICIPATION)
		.filter(([, participation]) => participation === "required")
		.map(([token]) => token as ThemeTokenName)
		.sort(),
);

/**
 * Named semantic relationships are the accessibility contract. Token names
 * alone do not say whether a color is text, a fill, or a boundary. Every
 * built-in scheme meets each one, and `diagnoseThemeContrast` checks a palette
 * against them; a host's token inspector reads the same list.
 */
export const PIE_THEME_CONTRAST_RELATIONSHIPS: readonly ThemeContrastRelationship[] =
	deepFreeze([
		{
			foreground: "--pie-text",
			background: "--pie-background",
			minimum: 4.5,
			role: "ordinary text",
		},
		{
			// Where a fixed hue collapses to: a component folding its own encoding
			// into the palette lands on this surface with this ink, so the pair has
			// to hold on its own and not only against the page.
			foreground: "--pie-text",
			background: "--pie-background-dark",
			minimum: 4.5,
			role: "recessed surface text",
		},
		{
			// Each choice state paints its text in its own colour. Inside an
			// answer, the focus ring carries a band in that colour and the answer's
			// control and marks sit on a page-coloured surface of their own, so
			// these pairs hold them too on any fill.
			foreground: "--pie-choice-hover-color",
			background: "--pie-choice-hover-bg",
			minimum: 4.5,
			role: "hovered choice text",
			unsetAs: "var(--pie-text)",
		},
		{
			foreground: "--pie-choice-selected-color",
			background: "--pie-choice-selected-bg",
			minimum: 4.5,
			role: "selected choice text",
			unsetAs: "var(--pie-text)",
		},
		{
			// A cue apart from the fill, for a fill that cannot stand far enough
			// from the page. Transparent turns it off.
			foreground: "--pie-choice-hover-outline",
			background: "--pie-background",
			minimum: 3,
			role: "hovered choice outline",
			skipWhenTransparent: true,
			unsetAs: "transparent",
		},
		{
			foreground: "--pie-choice-selected-outline",
			background: "--pie-background",
			minimum: 3,
			role: "selected choice outline",
			skipWhenTransparent: true,
			unsetAs: "transparent",
		},
		{
			foreground: "--pie-text",
			background: "--pie-surface",
			minimum: 4.5,
			role: "raised surface text",
		},
		{
			foreground: "--pie-button-color",
			background: "--pie-surface",
			minimum: 4.5,
			role: "raised surface control text",
		},
		{
			// Links and disclosure toggles inside a raised panel, such as an element's
			// evaluate tooltip, keep the link colour rather than falling back to ink.
			foreground: "--pie-tertiary",
			background: "--pie-surface",
			minimum: 4.5,
			role: "raised surface link text",
		},
		{
			foreground: "--pie-button-focus-outline",
			background: "--pie-surface",
			minimum: 3,
			role: "raised surface control focus indicator",
		},
		{
			foreground: "--pie-focus-keyboard-outline",
			background: "--pie-surface",
			minimum: 3,
			role: "raised surface keyboard focus indicator",
		},
		{
			foreground: "--pie-tertiary",
			background: "--pie-background",
			minimum: 4.5,
			role: "link text",
		},
		{
			foreground: "--pie-correct",
			background: "--pie-background",
			minimum: 4.5,
			role: "correct feedback text",
		},
		{
			foreground: "--pie-correct-tertiary",
			background: "--pie-background",
			minimum: 4.5,
			role: "correct feedback text",
		},
		{
			foreground: "--pie-incorrect",
			background: "--pie-background",
			minimum: 4.5,
			role: "incorrect feedback text",
		},
		{
			foreground: "--pie-missing",
			background: "--pie-background",
			minimum: 4.5,
			role: "missing-response text",
		},
		{
			foreground: "--pie-correct-icon",
			background: "--pie-background",
			minimum: 3,
			role: "correct feedback icon",
		},
		{
			foreground: "--pie-incorrect-icon",
			background: "--pie-background",
			minimum: 3,
			role: "incorrect feedback icon",
		},
		{
			// The error-surface pair. `--pie-incorrect-secondary` is a tint of the
			// page, about 1.1:1 against it in most schemes, so a banner painted with
			// it reads as a banner only by its `--pie-incorrect` edge -- and the ink
			// on it is the page's own, not the error hue: `--pie-incorrect` against
			// this tint falls to 4.14:1 under Black on White.
			foreground: "--pie-text",
			background: "--pie-incorrect-secondary",
			minimum: 4.5,
			role: "incorrect feedback surface text",
		},
		{
			foreground: "--pie-missing-icon",
			background: "--pie-background",
			minimum: 3,
			role: "missing-response icon",
		},
		{
			// The hover fill behind a selectable text token, which keeps the page's
			// own ink. The fill is also meant to clear 3:1 against the page, but
			// that is only reachable where text on the page clears 4.5 x 3 = 13.5:1;
			// below it the two pairs trade off, so the table certifies the text and
			// the contract test pins the fill as far toward the page as it allows.
			foreground: "--pie-text",
			background: "--pie-blue-grey-300",
			minimum: 4.5,
			role: "selectable hover text",
		},
		{
			foreground: "--pie-border",
			background: "--pie-background",
			minimum: 3,
			role: "control boundary",
		},
		{
			foreground: "--pie-focus-checked-border",
			background: "--pie-background",
			minimum: 3,
			role: "checked-control focus boundary",
		},
		{
			foreground: "--pie-focus-unchecked-border",
			background: "--pie-background",
			minimum: 3,
			role: "unchecked-control focus boundary",
		},
		{
			foreground: "--pie-button-color",
			background: "--pie-button-bg",
			minimum: 4.5,
			role: "button text",
		},
		{
			foreground: "--pie-button-color",
			background: "--pie-button-active-bg",
			minimum: 4.5,
			role: "active button text",
		},
		{
			// A pressed tool trigger's glyph, as on the answer eliminator's toggle,
			// where the host sets no trigger tokens of its own.
			foreground: "--pie-white",
			background: "--pie-primary",
			minimum: 3,
			role: "pressed tool trigger glyph",
		},
		{
			foreground: "--pie-white",
			background: "--pie-primary-dark",
			minimum: 3,
			role: "hovered pressed tool trigger glyph",
		},
		{
			foreground: "--pie-button-border",
			background: "--pie-background",
			minimum: 3,
			role: "button boundary",
		},
		{
			foreground: "--pie-button-hover-color",
			background: "--pie-button-hover-bg",
			minimum: 4.5,
			role: "hovered button text",
		},
		{
			foreground: "--pie-button-hover-border",
			background: "--pie-background",
			minimum: 3,
			role: "hovered button boundary",
		},
		{
			foreground: "--pie-button-focus-outline",
			background: "--pie-background",
			minimum: 3,
			role: "button focus indicator",
		},
		{
			// Also the fallback ring components.css draws around a control in item
			// content, whose chain leads with this token.
			foreground: "--pie-focus-keyboard-outline",
			background: "--pie-background",
			minimum: 3,
			role: "keyboard focus indicator",
		},
		{
			foreground: "--pie-button-focus-outline",
			background: "--pie-button-bg",
			minimum: 3,
			role: "button focus indicator against its control",
		},
		{
			foreground: "--pie-button-focus-outline",
			background: "--pie-button-hover-bg",
			minimum: 3,
			role: "hovered button focus indicator",
		},
		{
			foreground: "--pie-button-focus-outline",
			background: "--pie-button-active-bg",
			minimum: 3,
			role: "active button focus indicator",
		},
		{
			foreground: "--pie-annotation-underline",
			background: "--pie-background",
			minimum: 3,
			role: "annotation underline",
		},
		{
			// A highlighted run keeps the page's own ink, so the fill carries the
			// contrast.
			foreground: "--pie-text",
			background: "--pie-annotation-yellow-highlight",
			minimum: 4.5,
			role: "yellow annotation highlight text",
		},
		{
			// Marked text keeps the page's own ink, so the fill carries the contrast.
			foreground: "--pie-text",
			background: "--pie-highlight",
			minimum: 4.5,
			role: "highlighted text",
		},
		{
			foreground: "--pie-text",
			background: "--pie-annotation-green-highlight",
			minimum: 4.5,
			role: "green annotation highlight text",
		},
		{
			foreground: "--pie-text",
			background: "--pie-annotation-blue-highlight",
			minimum: 4.5,
			role: "blue annotation highlight text",
		},
		{
			foreground: "--pie-text",
			background: "--pie-annotation-pink-highlight",
			minimum: 4.5,
			role: "pink annotation highlight text",
		},
		{
			foreground: "--pie-text",
			background: "--pie-annotation-orange-highlight",
			minimum: 4.5,
			role: "orange annotation highlight text",
		},
		{
			foreground: "--pie-tool-annotation-toolbar-border",
			background: "--pie-background",
			minimum: 3,
			role: "annotation toolbar boundary",
		},
	]);

function channelLuminance(channel: number): number {
	const value = channel / 255;
	return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function luminance(color: Rgb): number {
	return (
		0.2126 * channelLuminance(color.r) +
		0.7152 * channelLuminance(color.g) +
		0.0722 * channelLuminance(color.b)
	);
}

function contrastRatio(foreground: Rgb, background: Rgb): number {
	const a = luminance(foreground);
	const b = luminance(background);
	return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

const TOKEN_REFERENCE = /^var\(\s*(--pie-[a-z0-9-]+)\s*\)$/i;

/** Whether `token` is one of `tokens` or takes its value from one by `var()`. */
function takesFrom(
	variables: Readonly<ThemeVariables>,
	token: ThemeTokenName,
	tokens: ReadonlySet<string>,
	seen = new Set<string>(),
): boolean {
	if (tokens.has(token)) return true;
	if (seen.has(token)) return false;
	seen.add(token);
	const reference = TOKEN_REFERENCE.exec(variables[token]?.trim() ?? "");
	return reference
		? takesFrom(variables, reference[1] as ThemeTokenName, tokens, seen)
		: false;
}

function resolveColor(
	variables: Readonly<ThemeVariables>,
	token: ThemeTokenName,
	seen = new Set<string>(),
): string | undefined {
	if (seen.has(token)) return undefined;
	seen.add(token);
	const value = variables[token]?.trim();
	if (!value) return undefined;
	const reference = TOKEN_REFERENCE.exec(value);
	return reference
		? resolveColor(variables, reference[1] as ThemeTokenName, seen)
		: value;
}

/**
 * The CSS `color-scheme` keyword a palette implies, or `null` when the token
 * values cannot decide it.
 *
 * A scheme replaces every colour, but nothing in CSS infers polarity from custom
 * properties, so UA-styled controls -- `input`, `select`, scrollbars, native form
 * widgets -- keep whatever polarity the host's theme declared. A dark
 * accommodation on a light host therefore renders their text in the light-mode
 * system colour: measured at roughly 1.1:1 against `yellow-on-blue`.
 *
 * Decided by whether black or white contrasts better against the resolved
 * background, which is the same test that picks a legible foreground. `null` for
 * a background `parseOpaqueColor` rejects -- a translucent value or a `var()`
 * reference out to a host property -- because polarity then depends on the
 * host's backdrop and is the host's to declare.
 */
export function resolvePaletteColorScheme(
	variables: Readonly<ThemeVariables>,
): "light" | "dark" | null {
	const value = resolveColor(variables, "--pie-background");
	const background = value ? parseOpaqueColor(value) : null;
	if (!background) return null;
	const againstWhite = contrastRatio({ r: 255, g: 255, b: 255 }, background);
	const againstBlack = contrastRatio({ r: 0, g: 0, b: 0 }, background);
	return againstWhite > againstBlack ? "dark" : "light";
}

export function diagnoseThemeContrast(
	variables: Readonly<ThemeVariables>,
	schemeId?: string,
	relevantTokens?: ReadonlySet<string>,
): readonly PieThemeDiagnostic[] {
	const diagnostics: PieThemeDiagnostic[] = [];
	for (const relationship of PIE_THEME_CONTRAST_RELATIONSHIPS) {
		// A token that takes its value from a changed one by reference changes
		// with it, so the choice states follow a new ink or page.
		if (
			relevantTokens &&
			!takesFrom(variables, relationship.foreground, relevantTokens) &&
			!takesFrom(variables, relationship.background, relevantTokens)
		) {
			continue;
		}
		const foregroundSet = relationship.foreground in variables;
		if (!foregroundSet && !(relationship.background in variables)) {
			continue;
		}
		const foregroundValue = resolveColor(
			foregroundSet || relationship.unsetAs === undefined
				? variables
				: { ...variables, [relationship.foreground]: relationship.unsetAs },
			relationship.foreground,
		);
		const backgroundValue = resolveColor(variables, relationship.background);
		if (
			relationship.skipWhenTransparent &&
			foregroundValue?.toLowerCase() === "transparent"
		) {
			continue;
		}
		const foreground = foregroundValue
			? parseOpaqueColor(foregroundValue)
			: null;
		const background = backgroundValue
			? parseOpaqueColor(backgroundValue)
			: null;
		if (!foreground || !background) {
			diagnostics.push({
				code: "contrast-unmeasurable",
				severity: "warning",
				message: `Could not measure ${relationship.role} contrast for ${relationship.foreground} against ${relationship.background}.`,
				schemeId,
				token: relationship.foreground,
			});
			continue;
		}
		const ratio = contrastRatio(foreground, background);
		if (ratio < relationship.minimum) {
			diagnostics.push({
				code: "contrast-too-low",
				severity: "warning",
				message: `${relationship.role} contrast is ${ratio.toFixed(2)}:1; ${relationship.minimum}:1 is required.`,
				schemeId,
				token: relationship.foreground,
			});
		}
	}
	return Object.freeze(diagnostics);
}

export function getBaseThemeVariables(
	baseTheme: "light" | "dark",
): Readonly<ThemeVariables> {
	return BASE_THEMES[baseTheme];
}

/**
 * The tokens another Base Theme or a scheme sets and this one leaves unset, the
 * choice states among them. A scope on this Base Theme resets them, so an
 * enclosing theme or scheme cannot leak its values into it.
 */
export function getBaseThemeUnsetTokens(
	baseTheme: "light" | "dark",
): readonly ThemeTokenName[] {
	return BASE_THEME_UNSET_TOKENS[baseTheme];
}

/** The choice states every scheme takes, which trade the page and the ink. */
export function getInvertedChoiceStates(): Readonly<ThemeVariables> {
	return INVERTED_CHOICE_STATES;
}

/** The hue collapse and choice states a registered scheme takes before its own variables. */
export function getRegisteredSchemeDefaults(): Readonly<ThemeVariables> {
	return REGISTERED_SCHEME_DEFAULTS;
}

/** The Base Theme's five annotation highlight fills for one palette polarity. */
export function getAnnotationHighlightFills(
	polarity: "light" | "dark",
): Readonly<ThemeVariables> {
	return ANNOTATION_HIGHLIGHT_FILLS[polarity];
}

/**
 * The annotation highlight fills and choice states `variables` takes from its
 * own polarity: each token no layer in `declared` set. The fills come from the
 * Base Theme matching the resolved page: a dark palette over the light Base
 * Theme would otherwise paint its light ink on the light fills. The inverted
 * choice states come only where the page's polarity is not `baseTheme`'s, whose
 * recessed surface, which elements fill a hover with, would otherwise sit under
 * the palette's ink; on its own polarity a palette leaves them to the host, the
 * item and the element. Empty when the page's polarity cannot be decided.
 */
export function palettePolarityFills(
	variables: Readonly<ThemeVariables>,
	declared: ReadonlySet<string>,
	baseTheme: "light" | "dark",
): ThemeVariables {
	const polarity = resolvePaletteColorScheme(variables);
	if (!polarity) return {};
	return Object.fromEntries(
		Object.entries({
			...ANNOTATION_HIGHLIGHT_FILLS[polarity],
			...(polarity === baseTheme ? {} : INVERTED_CHOICE_STATES),
		}).filter(([token]) => !declared.has(token)),
	);
}

/** The state tokens' system colours while `(forced-colors: active)` matches. */
export function getForcedColorsVariables(): Readonly<ThemeVariables> {
	return FORCED_COLORS_THEME;
}

export function listBuiltInColorSchemeDefinitions(): readonly BuiltInColorSchemeDefinition[] {
	return BUILT_IN_COLOR_SCHEMES;
}

export function getBuiltInColorSchemeDefinition(
	id: string,
): BuiltInColorSchemeDefinition | undefined {
	return BUILT_IN_SCHEMES_BY_ID.get(id);
}

export function getDefaultColorSchemeDescriptor(): PieColorSchemeDescriptor {
	return DEFAULT_SCHEME_DESCRIPTOR;
}

export function createPieColorSchemePreview(
	variables: Readonly<ThemeVariables>,
): PieColorSchemePreview {
	return deepFreeze({
		bg:
			variables["--pie-background"] ??
			variables["--pie-secondary-background"] ??
			"#ffffff",
		text: variables["--pie-text"] ?? "#000000",
		primary: variables["--pie-primary"] ?? "#3f51b5",
	});
}

export function getSchemeParticipation(
	token: string,
): PieThemeSchemeParticipation | undefined {
	return PIE_THEME_SCHEME_PARTICIPATION[
		token as keyof typeof PIE_THEME_SCHEME_PARTICIPATION
	];
}

export function getRequiredSchemeTokens(): readonly ThemeTokenName[] {
	return REQUIRED_SCHEME_TOKENS;
}

export function createBuiltInColorSchemeDescriptor(
	definition: BuiltInColorSchemeDefinition,
): PieColorSchemeDescriptor {
	return deepFreeze({
		id: definition.id,
		name: definition.name,
		description: definition.description,
		kind: "built-in",
		preview: createPieColorSchemePreview(definition.variables),
	});
}

function validateBuiltInDefinitions(): string[] {
	const required = new Set(REQUIRED_SCHEME_TOKENS);
	const ids = new Set<string>();
	const failures: string[] = [];
	for (const scheme of BUILT_IN_COLOR_SCHEMES) {
		if (ids.has(scheme.id)) {
			failures.push(`duplicate built-in id ${scheme.id}`);
		}
		ids.add(scheme.id);
		const actual = new Set(Object.keys(scheme.variables));
		const missing = [...required].filter((token) => !actual.has(token));
		const extra = [...actual].filter(
			(token) => !required.has(token as ThemeTokenName),
		);
		if (missing.length > 0) {
			failures.push(`${scheme.id} missing: ${missing.join(", ")}`);
		}
		if (extra.length > 0) {
			failures.push(
				`${scheme.id} has non-required tokens: ${extra.join(", ")}`,
			);
		}
		for (const diagnostic of diagnoseThemeContrast(
			scheme.variables,
			scheme.id,
		)) {
			failures.push(`${scheme.id}: ${diagnostic.message}`);
		}
	}
	return failures;
}

function validateBaseThemes(): string[] {
	const failures: string[] = [];
	for (const baseTheme of ["light", "dark"] as const) {
		for (const diagnostic of diagnoseThemeContrast(
			BASE_THEMES[baseTheme],
			`${baseTheme}-base`,
		)) {
			failures.push(`${baseTheme}: ${diagnostic.message}`);
		}
	}
	return failures;
}

// The map replaces values a Base Theme or every scheme sets; a token none sets
// would appear only under forced colours.
function validateForcedColorsTheme(): string[] {
	return Object.keys(FORCED_COLORS_THEME)
		.filter(
			(token) =>
				!(
					token in BASE_THEMES.light ||
					token in BASE_THEMES.dark ||
					token in INVERTED_CHOICE_STATES
				),
		)
		.map((token) => `forced colours: ${token} is not a Base Theme token`);
}

/** Build-time invariant check; browser entries only read the frozen definitions. */
export function assertCanonicalThemeDefinitions(): void {
	const failures = [
		...validateBaseThemes(),
		...validateBuiltInDefinitions(),
		...validateForcedColorsTheme(),
	];
	if (failures.length > 0) {
		throw new Error(
			`Invalid canonical PIE theme definitions:\n- ${failures.join("\n- ")}`,
		);
	}
}
