import { canonicalizeMathML } from "./mathml-sanitization.js";
import { isDrawnGap } from "./text-processing.js";

/**
 * Boxes math draws an answer blank with: `\square` and `\Box` (◻), MathML's
 * `□`, the rectangle `▭`, `⬜`, `☐`, `▢`, `◽` and the dotted `⬚`. Unicode
 * classes these as symbols like any other, so they are listed.
 */
const BOXES = "□▭▢◻◽☐⬚⬜";
const BOX_BLANK = new RegExp(`^[${BOXES}]$`, "u");

const TOKEN_ELEMENTS = new Set(["mi", "mn", "mo", "mtext"]);

/**
 * Whether `element` draws an answer blank: a token holding one box or a gap
 * drawn as in text, such as `\text{___}`, or a `menclose` box around nothing,
 * a box or `?`.
 */
const isBoxBlank = (element: Element): boolean => {
	const name = element.localName.toLowerCase();
	const text = (element.textContent ?? "").trim();
	if (TOKEN_ELEMENTS.has(name)) return BOX_BLANK.test(text) || isDrawnGap(text);
	if (name !== "menclose") return false;
	const notation = (element.getAttribute("notation") ?? "longdiv").split(/\s+/);
	return (
		notation.includes("box") &&
		(text === "" || text === "?" || BOX_BLANK.test(text))
	);
};

/** Elements that hold an equation whole, adding style or spacing to it. */
const WRAPPERS = new Set(["mrow", "mstyle", "mpadded"]);

/**
 * The row an equation's terms sit in: its root, inside wrappers holding all of
 * it and the presentation an annotated `semantics` gives first.
 */
const topRowOf = (math: Element): Element => {
	let row = math;
	for (;;) {
		const only = row.children.length === 1 ? row.children[0] : null;
		const name = only?.localName.toLowerCase();
		if (only && name && WRAPPERS.has(name)) row = only;
		else if (name === "semantics" && only?.firstElementChild) {
			row = only.firstElementChild;
		} else return row;
	}
};

/** One part of an equation split at its answer blanks. */
export type MathBlankPart = { mathml: string } | { blank: true };

const MAY_NEED_PREPARING = new RegExp(
	`[${BOXES}]|menclose|<mtext[^>]*>\\s*</mtext>|>[^<]*[\\p{Pc}\\p{Pd}][^<]*[\\p{Pc}\\p{Pd}]|\\p{Ps}\\s+\\p{Pe}`,
	"u",
);

/**
 * `mathml` as read-aloud speaks it, cut at each box it draws an answer blank
 * with in its top row, so read-aloud pauses there as at a blank drawn in text;
 * null when it needs no change. A blank deeper in, such as a fraction's
 * numerator, cannot be cut at and goes unspoken, without a pause. So does text
 * that is only space, such as TeX's `\ `, which a speech engine reads as
 * "empty".
 */
export const speakableMathPartsOf = (
	mathml: string,
): MathBlankPart[] | null => {
	if (
		typeof DOMParser === "undefined" ||
		typeof XMLSerializer === "undefined" ||
		!MAY_NEED_PREPARING.test(mathml)
	) {
		return null;
	}
	const parsed = new DOMParser().parseFromString(mathml, "application/xml");
	if (parsed.getElementsByTagName("parsererror").length > 0) return null;
	const math = parsed.documentElement;
	const row = topRowOf(math);
	const unspoken = Array.from(math.getElementsByTagName("*")).filter(
		(element) =>
			(isBoxBlank(element) && element.parentElement !== row) ||
			(element.localName.toLowerCase() === "mtext" &&
				!element.textContent?.trim()),
	);
	const blanks = Array.from(row.children).filter(isBoxBlank);
	if (unspoken.length === 0 && blanks.length === 0) return null;
	for (const element of unspoken) {
		if (element.isConnected) {
			element.replaceWith(parsed.createElementNS(math.namespaceURI, "mrow"));
		}
	}
	const serializer = new XMLSerializer();
	const open = serializer
		.serializeToString(math.cloneNode(false))
		.replace(/\/>$|><\/[^>]+>$/, ">");
	const parts: MathBlankPart[] = [];
	let terms: Element[] = [];
	// Terms that show no text, such as spacing, have nothing to say.
	const flush = () => {
		if (!terms.some((term) => term.textContent?.trim())) {
			terms = [];
			return;
		}
		const body = terms.map((term) => serializer.serializeToString(term));
		const piece = canonicalizeMathML(`${open}${body.join("")}</math>`);
		if (piece) parts.push({ mathml: piece });
		terms = [];
	};
	for (const term of Array.from(row.children)) {
		if (isBoxBlank(term)) {
			flush();
			parts.push({ blank: true });
		} else {
			terms.push(term);
		}
	}
	flush();
	return parts;
};
