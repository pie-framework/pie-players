/**
 * Declaration-level filter for the `style` attribute on authored markup and
 * tool icons, and the same URL rule for the attributes of SVG elements.
 *
 * DOMPurify lists `style` among its URI-safe attributes, so it permits the
 * attribute and inspects nothing inside it. Two things in an inline style
 * therefore reach the page unchecked: a URL-fetching function, which makes the
 * browser request an arbitrary origin every time the item renders and reports
 * back which learner saw which item, and `position: fixed`, which leaves the
 * item's box and covers the host page — the item player renders in light DOM
 * (`shadow: "none"`), so nothing else confines it.
 *
 * What stays permitted is the point of filtering declarations rather than
 * dropping the attribute: authored items use inline styles for ordinary
 * per-element presentation, and `position: absolute` in particular is
 * load-bearing for accessibility — MathJax's `mjx-assistive-mml` carries
 * `position: absolute; width: 1px; height: 1px; overflow: hidden` to expose
 * MathML to a screen reader while hiding it visually.
 *
 * `position: absolute` and `position: sticky` are deliberately left alone.
 * Sticky cannot leave its containing block, so it is not an escape. Absolute
 * can, when no ancestor between the node and the viewport is positioned, and
 * closing that means making the player's own container a containing block
 * rather than filtering the declaration — a change that re-anchors every
 * absolutely positioned node a PIE element renders, so it is a separate
 * decision with its own visual review.
 *
 * Neither check trusts a declaration's spelling. The CSSOM keeps a custom
 * property's value verbatim, CSS escapes included, and `var()` carries it into
 * any property; a `var()` fallback is kept verbatim the same way, and a
 * shorthand written with `var()` reports its longhands as empty. So URL
 * functions are matched after escapes are decoded, in every declaration and in
 * the raw attribute, and `position` keeps only a keyword that cannot compute to
 * `fixed` — a value the filter cannot resolve, such as `var()` or `attr()`, is
 * dropped.
 *
 * SVG presentation attributes — `fill`, `stroke`, `mask`, `filter`,
 * `clip-path`, `marker-*`, `cursor` — are CSS values spelled as attributes, and
 * the browser fetches a `url()` in one as it does in a style. The URL rule
 * checks SVG attributes broadly, skipping inert `id`, `data-*` and `aria-*`
 * metadata rather than relying on a list of presentation attributes.
 * `url(#id)` stays in attributes and styles alike: gradients, patterns, clip
 * paths, masks, markers and filters are referenced that way, and a fragment-only
 * URL resolves against the document itself, never another origin.
 */

/**
 * CSS functions that make the browser fetch a URL. Matched against values whose
 * CSS escapes are already decoded, so `\75 rl(` is caught as `url(`.
 */
const URL_FUNCTION_REGEX =
	/(?:^|[^\w-])(?:url|image-set|-webkit-image-set|src)\s*\(/i;

/**
 * A `url()` naming a same-document fragment, quoted or not. Removed before the
 * URL check. The boundary is checked without consuming it so adjacent
 * fragment functions are each matched. Whitespace is CSS whitespace only: any
 * other space character belongs to the URL, as in `url(\u00a0#a)`, which names a
 * path.
 */
const FRAGMENT_URL_REGEX =
	/(?<![\w-])url\([ \t\n\r\f]*(?:"#[^"\\]*"|'#[^'\\]*'|#[^ \t\n\r\f"'()\\]*)[ \t\n\r\f]*\)/gi;

/**
 * CSS reads CR LF, CR and FF as LF before it tokenizes, so a CR LF after an
 * escape is the one whitespace that ends it.
 */
const CSS_NEWLINE_REGEX = /\r\n?|\f/g;

/** A CSS escape: up to six hex digits and one optional whitespace, or any other character. */
const CSS_ESCAPE_REGEX = /\\(?:([0-9a-f]{1,6})[ \t\n]?|([^\n]))/gi;

/**
 * Characters that delimit tokens when written plainly and lose that role when
 * escaped: `url(\27#a\27)` names the path `'`, not the fragment `#a`.
 */
const CSS_DELIMITER_REGEX = /["'()\s]/;

/** What an escaped delimiter decodes to: a name character, as CSS reads it. */
const ESCAPED_DELIMITER = "_";

/**
 * Cheap gate on the raw attribute so the common case costs one regex and no
 * CSSOM parse. `position` and `all` are included because those checks need the
 * parser, and a backslash because it introduces a CSS escape, which is exactly
 * how a forbidden token hides from a raw-string match.
 */
const NEEDS_INSPECTION_REGEX =
	/url\s*\(|image-set\s*\(|src\s*\(|position|\ball\s*:|\\/i;

/**
 * The `position` values that cannot compute to `fixed`. `fixed` is dropped, and
 * so is every value whose computed result the filter cannot see: `var()`,
 * `attr()`, `inherit` and the other CSS-wide keywords. `-webkit-sticky` is the
 * spelling WebKit still parses.
 */
const CONTAINED_POSITIONS = new Set([
	"static",
	"relative",
	"absolute",
	"sticky",
	"-webkit-sticky",
]);

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

/**
 * Decode CSS escapes so a URL function cannot hide behind one. An escaped
 * delimiter decodes to a name character, so an escaped quote, parenthesis or
 * space can never read as the one that opens or closes a URL.
 */
function decodeCssEscapes(value: string): string {
	if (!value.includes("\\")) return value;
	const normalized = value.replace(CSS_NEWLINE_REGEX, "\n");
	return normalized.replace(
		CSS_ESCAPE_REGEX,
		(_escape, hex: string | undefined, character: string | undefined) => {
			let decoded: string;
			if (hex === undefined) {
				decoded = character ?? "";
			} else {
				const codePoint = Number.parseInt(hex, 16);
				const isScalarValue =
					codePoint > 0 &&
					codePoint <= 0x10ffff &&
					(codePoint < 0xd800 || codePoint > 0xdfff);
				decoded = isScalarValue ? String.fromCodePoint(codePoint) : "\ufffd";
			}
			return CSS_DELIMITER_REGEX.test(decoded) ? ESCAPED_DELIMITER : decoded;
		},
	);
}

/**
 * Whether a CSS value makes the browser fetch from outside the document: a
 * URL-fetching function, escaped or not, other than `url(#fragment)`.
 */
function carriesExternalUrl(value: string): boolean {
	const decoded = decodeCssEscapes(value);
	if (!URL_FUNCTION_REGEX.test(decoded)) return false;
	return URL_FUNCTION_REGEX.test(decoded.replace(FRAGMENT_URL_REGEX, " "));
}

function isForbiddenDeclaration(property: string, value: string): boolean {
	const name = property.toLowerCase();
	// `all` sets `position` too, and takes only CSS-wide keywords, so it never
	// passes. `position` is a shorthand for nothing, so the CSSOM reports it
	// verbatim.
	if (name === "position" || name === "all") {
		return !CONTAINED_POSITIONS.has(value.trim().toLowerCase());
	}
	return carriesExternalUrl(value);
}

/**
 * Rebuild the attribute from the parsed declarations, dropping the forbidden
 * ones. Anything the engine failed to parse is dropped with them: an unparsed
 * declaration cannot be inspected, and this path only runs on input that
 * already tripped the gate. A shorthand written with `var()` goes too, because
 * its longhands read as empty and it cannot be reassembled from them.
 */
function rebuildFromCssom(declarations: CSSStyleDeclaration): string {
	const kept: string[] = [];
	for (let index = 0; index < declarations.length; index += 1) {
		const property = declarations.item(index);
		if (!property) continue;
		const propertyValue = declarations.getPropertyValue(property);
		if (!propertyValue) continue;
		if (isForbiddenDeclaration(property, propertyValue)) continue;
		const priority = declarations.getPropertyPriority(property);
		kept.push(
			`${property}: ${propertyValue}${priority ? ` !${priority}` : ""}`,
		);
	}
	return kept.join("; ");
}

/**
 * Filter one `style` attribute value.
 *
 * Returns the input unchanged when nothing needs removing, so authored markup
 * keeps its own spelling — shorthands stay shorthands — in every case but the
 * one that carries something forbidden.
 */
export function sanitizeStyleAttribute(
	value: unknown,
	doc: Document | null | undefined,
): string {
	if (typeof value !== "string" || value.length === 0) return "";
	if (!doc) return value;
	if (!NEEDS_INSPECTION_REGEX.test(value)) return value;

	const probe = doc.createElement("span");
	probe.setAttribute("style", value);
	const declarations = probe.style;
	let hasForbidden = false;
	for (let index = 0; index < declarations.length; index += 1) {
		const property = declarations.item(index);
		if (!property) continue;
		if (
			isForbiddenDeclaration(property, declarations.getPropertyValue(property))
		) {
			hasForbidden = true;
			break;
		}
	}
	// A URL function no parsed declaration shows still goes through the
	// rebuild, which drops it: one in a declaration the engine did not parse,
	// or in a shorthand written with `var()`, whose longhands read as empty.
	if (!hasForbidden && !carriesExternalUrl(value)) return value;

	return rebuildFromCssom(declarations);
}

/**
 * Remove SVG attributes whose CSS values fetch from outside the document.
 * The hook handles `style` separately, declaration by declaration.
 */
function filterSvgAttributes(element: Element): void {
	if (element.namespaceURI !== SVG_NAMESPACE) return;
	for (const { name, value } of Array.from(element.attributes)) {
		if (
			name === "style" ||
			name === "id" ||
			name.startsWith("data-") ||
			name.startsWith("aria-")
		) {
			continue;
		}
		if (carriesExternalUrl(value)) element.removeAttribute(name);
	}
}

/** The subset of a DOMPurify instance this hook needs. */
export interface StyleAttributeHookTarget {
	addHook?: (
		entryPoint: string,
		hook: (node: unknown, data?: unknown) => void,
	) => void;
}

/**
 * Install the filter on a DOMPurify instance.
 *
 * `afterSanitizeAttributes` rather than a post-pass over the output string:
 * DOMPurify has already parsed the markup at that point, so the declarations
 * are filtered on the node it is about to serialize instead of costing another
 * DOM round-trip.
 */
export function installStyleAttributeHook(
	purifier: StyleAttributeHookTarget,
): void {
	if (typeof purifier.addHook !== "function") return;
	purifier.addHook("afterSanitizeAttributes", (node: unknown) => {
		const element = node as Element | null;
		if (!element || typeof element.getAttribute !== "function") return;
		filterSvgAttributes(element);
		const raw = element.getAttribute("style");
		if (!raw) return;
		const filtered = sanitizeStyleAttribute(raw, element.ownerDocument);
		if (filtered === raw) return;
		if (filtered) element.setAttribute("style", filtered);
		else element.removeAttribute("style");
	});
}
