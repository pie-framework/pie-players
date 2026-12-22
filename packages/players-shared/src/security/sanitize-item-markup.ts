/**
 * Default sanitizer for PIE item / passage markup.
 *
 * Used by `PieItemPlayer.svelte` to strip scripts, event-handler attributes,
 * and unknown tags before injecting authored markup via `{@html}`. Hosts can
 * opt out with the `trust-markup` attribute on the `<pie-*-player>` element,
 * or supply their own sanitizer function if they need a stricter / looser
 * allow-list.
 */

import { markAuthoredColors } from "@pie-element/shared-utils";
import DOMPurify from "dompurify";

import {
	SANITIZER_FORBIDDEN_ATTRS,
	SANITIZER_FORBIDDEN_TAGS,
} from "./sanitize-forbidden-lists.js";
import { installStyleAttributeHook } from "./sanitize-style-attribute.js";
import { wrapOverwideImages } from "./wrap-overwide-images.js";
import { wrapOverwideTables } from "./wrap-overwide-tables.js";

export type ItemMarkupSanitizer = (markup: string) => string;

export interface SanitizeItemMarkupOptions {
	/**
	 * Extra custom-element tag names that should survive sanitization in
	 * addition to the default `pie-*` allow-list. Useful for authoring-mode
	 * tags that rewrite to `pie-*-config` or host-registered extensions.
	 */
	allowedCustomElements?: string[];
	/**
	 * Whether to apply the overwide image / table scroll wrappers after
	 * sanitizing. Defaults to `true` for screen rendering.
	 *
	 * Print rendering must pass `false`: the wrappers are `overflow-x: auto`
	 * reflow affordances (WCAG 1.4.10 at 400% zoom), and `@pie-players/pie-theme`
	 * carries no `@media print` override for them. In print media `overflow`
	 * clips instead of scrolling, so a wide image or table would be silently
	 * cut off at the column edge with no way to reach the rest.
	 */
	wrapOverwideContent?: boolean;
}

// Attributes every PIE element / wrapper is allowed to carry.
export const BASE_ALLOWED_ATTRS = [
	"slot",
	"role",
	"tabindex",
	"id",
	"class",
	"style",
	"href",
	"src",
	"alt",
	"title",
	"hidden",
	"disabled",
	"lang",
	"dir",
];

// MathML authored content uses that DOMPurify drops: elementary math, which
// `@pie-element/shared-math-rendering-mathjax` rewrites as a table before
// MathJax reads it, and `semantics`, `annotation` and `none`.
// `annotation-xml` stays out because it is an HTML integration point.
export const MATHML_TAGS = new Set([
	"mstack",
	"mlongdiv",
	"msgroup",
	"msrow",
	"msline",
	"mscarries",
	"mscarry",
	"semantics",
	"annotation",
	"none",
]);

export const MATHML_ATTRS = [
	"stackalign",
	"charalign",
	"charspacing",
	"longdivstyle",
	"position",
	"shift",
	"location",
	"crossout",
	"leftoverhang",
	"rightoverhang",
	"mslinethickness",
	"linebreak",
];

// Prefixed MathML such as `<m:math>`, which the HTML parser reads as unknown
// HTML elements and the math adapter re-creates as MathML.
export const PREFIXED_TAG = /^[a-z_][\w.-]*:[a-z][\w.-]*$/;

export const BASE_URI_SAFE_ATTRS = ["pie-id"];

const FORBIDDEN_TAGS = SANITIZER_FORBIDDEN_TAGS;

// Top-layer entry points. A popover or a modal dialog renders in the top layer,
// above the host page and any host modal, and these open one without script: a
// click on a `popovertarget` or `commandfor` button, or interest in an
// `interestfor` element. DOMPurify keeps the popover pair and the
// invoker-command pair, and dropping `popover` too renders an authored popover
// in place rather than leaving it hidden. `<dialog>` stays: with no invoker it
// opens only non-modally, absolutely positioned like any other authored box.
// Item markup only: the page's Trusted Types policy keeps them, as it keeps
// `style` and `form`, because the host's own markup passes through it.
const TOP_LAYER_ATTRS = [
	"popover",
	"popovertarget",
	"popovertargetaction",
	"command",
	"commandfor",
	"interestfor",
];

const FORBIDDEN_ATTRS = [...SANITIZER_FORBIDDEN_ATTRS, ...TOP_LAYER_ATTRS];

// Any tag that looks like a custom element (contains a hyphen) is permitted
// provided it starts with `pie-` or is explicitly named in
// `allowedCustomElements`. This intentionally keeps third-party unknown
// custom elements out unless the host opts in.
const PIE_CUSTOM_ELEMENT_REGEX = /^pie-[a-z0-9-]+$/i;

// Attribute names that custom elements are allowed to declare. We stay
// permissive for the PIE element contract (`model-*`, `session-*`, ...) and
// the standard `data-*` / `aria-*` families.
const CUSTOM_ELEMENT_ATTR_REGEX =
	/^(id|class|style|slot|role|tabindex|hidden|disabled|lang|dir|data-[\w-]+|aria-[\w-]+|pie-[\w-]+|model-[\w-]+|session-[\w-]+|config-[\w-]+|context-[\w-]+)$/i;

interface DOMPurifyInstance {
	sanitize: (
		source: string,
		config?: Record<string, unknown>,
	) => string | Node | DocumentFragment;
	addHook?: (
		entryPoint: string,
		hook: (node: unknown, data?: unknown) => void,
	) => void;
}

let purifierInstance: DOMPurifyInstance | null = null;

function resolvePurifier(): DOMPurifyInstance | null {
	if (purifierInstance) return purifierInstance;
	if (typeof window === "undefined" || !window.document) return null;
	// DOMPurify's default export is both the instance and the factory.
	// Calling it with a window binds the instance to that document.
	const factory = DOMPurify as unknown as (
		win: Window & typeof globalThis,
	) => DOMPurifyInstance;
	purifierInstance =
		typeof factory === "function"
			? factory(window as Window & typeof globalThis)
			: (DOMPurify as unknown as DOMPurifyInstance);
	// `style` is URI-safe to DOMPurify, so nothing inside it is inspected
	// without this. See sanitize-style-attribute.ts.
	installStyleAttributeHook(purifierInstance);
	// After the style filter, so only declarations that survive it are marked.
	// The markers are the contract a color scheme's CSS overrides authored
	// colors through, shared with element model HTML. (PIE-1119)
	purifierInstance.addHook?.("afterSanitizeAttributes", (node) =>
		markAuthoredColors(node as Element),
	);
	return purifierInstance;
}

/**
 * Sanitize raw item/passage markup before it is injected into the DOM.
 *
 * - Strips `<script>`, event-handler attributes, unknown protocols and
 *   the other tags in `SANITIZER_FORBIDDEN_TAGS` (`iframe`, `object`, `embed`,
 *   `base`, `form`, `meta`, `link`, `style`, `foreignObject`).
 * - Preserves PIE custom elements (`pie-*`) and any extra tags listed in
 *   `allowedCustomElements`.
 * - Marks elements that carry an authored color, as `markAuthoredColors`
 *   in `@pie-element/shared-utils` describes, so a color scheme can override
 *   it. A host that opts out with `trust-markup` or supplies its own
 *   sanitizer gets no markers.
 * - During SSR (no `window`) returns an empty string so untrusted markup
 *   never reaches the prerender output; the live renderer will re-run the
 *   sanitizer on hydrate.
 */
export function sanitizeItemMarkup(
	markup: string,
	options: SanitizeItemMarkupOptions = {},
): string {
	if (!markup) return "";
	const purifier = resolvePurifier();
	if (!purifier) return "";

	const allowedCustomElements = (options.allowedCustomElements ?? []).map(
		(name) => name.toLowerCase(),
	);
	const explicitCustomElementSet = new Set(allowedCustomElements);

	const result = purifier.sanitize(markup, {
		// DOMPurify still removes a tag in FORBID_TAGS that this accepts.
		ADD_TAGS: (tagName: string) =>
			explicitCustomElementSet.has(tagName) ||
			MATHML_TAGS.has(tagName) ||
			PREFIXED_TAG.test(tagName),
		ADD_ATTR: [...BASE_ALLOWED_ATTRS, ...MATHML_ATTRS],
		ADD_URI_SAFE_ATTR: BASE_URI_SAFE_ATTRS,
		FORBID_TAGS: FORBIDDEN_TAGS,
		FORBID_ATTR: FORBIDDEN_ATTRS,
		ALLOW_UNKNOWN_PROTOCOLS: false,
		SANITIZE_DOM: true,
		// pie-item contract compatibility: PIE models are matched to DOM
		// elements via strict `id` equality (see `updateSinglePieElement`
		// in players-shared/src/pie/updates.ts). `SANITIZE_NAMED_PROPS`
		// would prefix every `id`/`name` with `user-content-`, which silently
		// breaks model lookup for every item. `SANITIZE_DOM: true` above
		// still provides the core DOM-clobbering defenses we rely on.
		SANITIZE_NAMED_PROPS: false,
		WHOLE_DOCUMENT: false,
		ALLOW_DATA_ATTR: true,
		ALLOW_ARIA_ATTR: true,
		CUSTOM_ELEMENT_HANDLING: {
			tagNameCheck: (tagName: string) => {
				const lower = tagName.toLowerCase();
				return (
					PIE_CUSTOM_ELEMENT_REGEX.test(lower) ||
					explicitCustomElementSet.has(lower)
				);
			},
			attributeNameCheck: (attrName: string) =>
				CUSTOM_ELEMENT_ATTR_REGEX.test(attrName),
			allowCustomizedBuiltInElements: false,
		},
		RETURN_TRUSTED_TYPE: false,
	});

	const sanitized = typeof result === "string" ? result : String(result ?? "");
	// Print rendering opts out: `overflow` clips rather than scrolls on paper.
	if (options.wrapOverwideContent === false) return sanitized;
	// PIE-94: wrap overwide authored images in a horizontal-scroll container
	// so they don't get clipped by ancestor `overflow-x: hidden` regions in
	// the section player (and match WCAG 1.4.10 Reflow at 400% zoom).
	// Tables get the same treatment so wide data grids reflow into a
	// scrollable region instead of forcing the page itself to scroll.
	return wrapOverwideTables(wrapOverwideImages(sanitized));
}

/**
 * Build the default `ItemMarkupSanitizer` used by the players. The returned
 * function captures the options once; each call returns a new function, so a
 * caller that compares sanitizers by identity keeps the one it built.
 */
export function createDefaultItemMarkupSanitizer(
	options: SanitizeItemMarkupOptions = {},
): ItemMarkupSanitizer {
	const { allowedCustomElements, wrapOverwideContent } = options;
	return (markup: string) =>
		sanitizeItemMarkup(markup, { allowedCustomElements, wrapOverwideContent });
}

/**
 * Derive the authoring-mode allow-list (`pie-*-config`) from a set of PIE
 * element tag names. Used by `transformMarkupForAuthoring` so the sanitizer
 * keeps the rewritten `-config` tags instead of stripping them.
 */
export function buildAuthoringAllowList(
	elementTagNames: Iterable<string>,
): string[] {
	const out = new Set<string>();
	for (const tag of elementTagNames) {
		if (!tag) continue;
		const lower = tag.toLowerCase();
		out.add(lower);
		out.add(`${lower}-config`);
	}
	return [...out];
}
