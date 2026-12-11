import {
	escapeMarkupAttribute,
	escapeMarkupText,
} from "@pie-players/pie-players-shared";

const MATHML_NAMESPACE = "http://www.w3.org/1998/Math/MathML";
const XHTML_NAMESPACE = "http://www.w3.org/1999/xhtml";

const ALLOWED_MATHML_ELEMENTS = new Set([
	"math",
	"maction",
	"menclose",
	"merror",
	"mfenced",
	"mfrac",
	"mi",
	"mmultiscripts",
	"mn",
	"mo",
	"mover",
	"mpadded",
	"mphantom",
	"mprescripts",
	"mroot",
	"mrow",
	"ms",
	"mspace",
	"msqrt",
	"mstyle",
	"msub",
	"msubsup",
	"msup",
	"mtable",
	"mtd",
	"mtext",
	"mtr",
	"munder",
	"munderover",
	"none",
	"semantics",
	"annotation",
	"annotation-xml",
]);

const ALLOWED_ATTRIBUTES = new Set([
	"accent",
	"accentunder",
	"align",
	"arg",
	"bevelled",
	"class",
	"close",
	"columnalign",
	"columnlines",
	"columnspacing",
	"columnspan",
	"denomalign",
	"depth",
	"dir",
	"display",
	"encoding",
	"fence",
	"height",
	"href",
	"id",
	"intent",
	"largeop",
	"length",
	"linethickness",
	"lspace",
	"mathbackground",
	"mathcolor",
	"mathsize",
	"mathvariant",
	"maxsize",
	"minsize",
	"movablelimits",
	"notation",
	"numalign",
	"open",
	"rowalign",
	"rowlines",
	"rowspacing",
	"rowspan",
	"rspace",
	"scriptlevel",
	"scriptminsize",
	"scriptsizemultiplier",
	"selection",
	"separator",
	"separators",
	"stretchy",
	"subscriptshift",
	"supscriptshift",
	"symmetric",
	"width",
	"xmlns",
	"xml:lang",
]);

/** Elements whose text a speech engine reads, as "empty" where it is only space. */
const TOKEN_ELEMENTS = new Set(["mi", "mn", "mo", "mtext"]);

const isUnsafeAttribute = (name: string, value: string): boolean => {
	const lowerName = name.toLowerCase();
	const lowerValue = value.trim().toLowerCase();
	if (lowerName.startsWith("on")) return true;
	if (!ALLOWED_ATTRIBUTES.has(lowerName)) return true;
	if (lowerValue.includes("javascript:")) return true;
	if (lowerValue.includes("data:text/html")) return true;
	return false;
};

const isAllowedMathElement = (element: Element): boolean => {
	const localName = element.localName.toLowerCase();
	if (!ALLOWED_MATHML_ELEMENTS.has(localName)) return false;
	const namespace = element.namespaceURI;
	return (
		!namespace ||
		namespace === MATHML_NAMESPACE ||
		namespace === XHTML_NAMESPACE
	);
};

const serializeMathNode = (node: Node): string | null => {
	if (node.nodeType === Node.TEXT_NODE) {
		return escapeMarkupText(node.textContent || "");
	}
	if (node.nodeType === Node.COMMENT_NODE) {
		return "";
	}
	if (node.nodeType !== Node.ELEMENT_NODE) {
		return null;
	}
	const element = node as Element;
	if (!isAllowedMathElement(element)) return null;
	const tagName = element.localName.toLowerCase();
	if (
		TOKEN_ELEMENTS.has(tagName) &&
		!element.hasAttribute("intent") &&
		!element.textContent?.trim()
	) {
		return "<mrow></mrow>";
	}
	const attrs: string[] = [];
	for (const attr of Array.from(element.attributes)) {
		const name = attr.name.toLowerCase();
		if (isUnsafeAttribute(name, attr.value)) continue;
		if (name === "xmlns" && attr.value !== MATHML_NAMESPACE) return null;
		attrs.push(`${name}="${escapeMarkupAttribute(attr.value)}"`);
	}
	if (tagName === "math" && !attrs.some((attr) => attr.startsWith("xmlns="))) {
		attrs.unshift(`xmlns="${MATHML_NAMESPACE}"`);
	}
	const children: string[] = [];
	for (const child of Array.from(element.childNodes)) {
		const serialized = serializeMathNode(child);
		if (serialized === null) return null;
		children.push(serialized);
	}
	const attrText = attrs.length > 0 ? ` ${attrs.join(" ")}` : "";
	return `<${tagName}${attrText}>${children.join("")}</${tagName}>`;
};

const parseMathML = (input: string): Document | null => {
	if (typeof DOMParser !== "undefined") {
		return new DOMParser().parseFromString(input, "application/xml");
	}
	return null;
};

/**
 * MathML re-serialized from an allow-list, with a MathML xmlns on the root, and
 * each token that shows only space and has no `intent`, such as MathJax's
 * `<mtext>&nbsp;</mtext>` for TeX's `\ `, an empty `mrow`, which a speech
 * engine reads as nothing. Null for empty or unparseable input, no DOMParser, a non-<math> root, a
 * disallowed element or a node other than element/text/comment, or an xmlns
 * other than MathML's. Comments, attributes off the allow-list and values
 * containing javascript: or data:text/html are dropped.
 */
export const canonicalizeMathML = (input: string): string | null => {
	const trimmed = String(input || "").trim();
	if (!trimmed) return null;
	const parsed = parseMathML(trimmed);
	if (!parsed) return null;
	if (parsed.getElementsByTagName("parsererror").length > 0) return null;
	return canonicalizeMathMLElement(parsed.documentElement);
};

/**
 * `math`, a `<math>` element, as `canonicalizeMathML` re-serializes MathML.
 * Read from the element itself, so math on an HTML page keeps characters its
 * markup would write as HTML references XML does not define: MathJax's MathML
 * for TeX's `\ ` is `<mtext>&nbsp;</mtext>`.
 */
export const canonicalizeMathMLElement = (
	math: Element | null,
): string | null =>
	math && math.localName.toLowerCase() === "math"
		? serializeMathNode(math)
		: null;
