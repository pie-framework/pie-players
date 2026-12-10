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

const nameOf = (element: Element): string => element.localName.toLowerCase();

/** Whether `element` is a token holding one box. */
const isBox = (element: Element): boolean =>
	TOKEN_ELEMENTS.has(nameOf(element)) &&
	BOX_BLANK.test((element.textContent ?? "").trim());

/**
 * Whether `element` draws an answer blank: a token holding one box or a gap
 * drawn as in text, such as `\text{___}`; a `menclose` box around nothing, a
 * box or `?`; or a line under nothing, as `\underline{\qquad}` draws.
 */
const isBoxBlank = (element: Element): boolean => {
	const name = nameOf(element);
	const text = (element.textContent ?? "").trim();
	if (TOKEN_ELEMENTS.has(name)) return isBox(element) || isDrawnGap(text);
	if (name === "munder") {
		const [base, line] = Array.from(element.children);
		const mark = (line?.textContent ?? "").trim();
		return (
			!!base &&
			!base.textContent?.trim() &&
			(/^[\p{Pc}\p{Pd}]$/u.test(mark) || isDrawnGap(mark))
		);
	}
	if (name !== "menclose") return false;
	const notation = (element.getAttribute("notation") ?? "longdiv").split(/\s+/);
	return (
		notation.includes("box") &&
		(text === "" || text === "?" || BOX_BLANK.test(text))
	);
};

/** Elements that group terms, adding style or spacing to them, and say nothing. */
const WRAPPERS = new Set(["mrow", "mstyle", "mpadded"]);

/** Whether `element` is a blank, or groups one among its terms. */
const holdsTermBlank = (element: Element): boolean =>
	isBoxBlank(element) ||
	(WRAPPERS.has(nameOf(element)) &&
		Array.from(element.children).some(holdsTermBlank));

/**
 * The terms `parent` is read in, cut at its blanks: its children, with every
 * wrapper opened that holds all of them or a blank among its terms, as TeX's
 * `{\square}`, `\color{red}{\square}` and `\left(\square+2\right)` do, and the
 * presentation an annotated `semantics` gives first.
 */
const termsOf = (parent: Element): Element[] => {
	const children = Array.from(parent.children);
	const termsIn = (child: Element, only: boolean): Element[] => {
		if (nameOf(child) === "semantics") {
			const shown = child.firstElementChild;
			return shown ? termsIn(shown, true) : [];
		}
		return WRAPPERS.has(nameOf(child)) && (only || holdsTermBlank(child))
			? termsOf(child)
			: [child];
	};
	return children.flatMap((child) => termsIn(child, children.length === 1));
};

/** Elements whose children after the first are scripts on it. */
const SCRIPTED = new Set([
	"msup",
	"msub",
	"msubsup",
	"mover",
	"munder",
	"munderover",
	"mmultiscripts",
]);

/**
 * Whether `element` sits in a script, such as an exponent, where a speech
 * engine says nothing for an empty one: `10^□` would read "10".
 */
const inScriptOf = (element: Element, math: Element): boolean => {
	for (let child = element; child !== math && child.parentElement; ) {
		const parent = child.parentElement;
		if (SCRIPTED.has(nameOf(parent)) && parent.firstElementChild !== child) {
			return true;
		}
		child = parent;
	}
	return false;
};

/** One part of an equation split at its answer blanks. */
export type MathBlankPart = { mathml: string } | { blank: true };

const MAY_NEED_PREPARING = new RegExp(
	`[${BOXES}]|menclose|munder|<mtext[^>]*>\\s*</mtext>|>[^<]*[\\p{Pc}\\p{Pd}][^<]*[\\p{Pc}\\p{Pd}]|\\p{Ps}\\s+\\p{Pe}`,
	"u",
);

/**
 * `mathml` as read-aloud speaks it, cut at each blank among its terms, so
 * read-aloud pauses there as at a blank drawn in text; null when it needs no
 * change. A blank deeper in, such as a fraction's numerator, cannot be cut at:
 * it reads as the speech engine's "empty", unnamed, but in a script, such as an
 * exponent, as a box, named. Text that is only space,
 * such as TeX's `\ `, which a speech engine also reads as "empty", goes
 * unspoken.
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
	const blanks = termsOf(math).filter(isBoxBlank);
	const unspoken = Array.from(math.getElementsByTagName("*")).filter(
		(element) =>
			!blanks.some((blank) => blank.contains(element)) &&
			((isBoxBlank(element) && !(isBox(element) && inScriptOf(element, math))) ||
				(nameOf(element) === "mtext" && !element.textContent?.trim())),
	);
	if (unspoken.length === 0 && blanks.length === 0) return null;
	// A blank deeper in reads as the speech engine's own "empty", in its
	// language; nothing in its place reads "denominator equals 1". A speech
	// engine says nothing for an empty script, so a blank in one is a box, which
	// it names, whatever marks draw it.
	const placeholders: Element[] = [];
	for (const element of unspoken) {
		if (!element.isConnected) continue;
		if (nameOf(element) === "mtext" && !element.textContent?.trim()) {
			element.replaceWith(parsed.createElementNS(math.namespaceURI, "mrow"));
			continue;
		}
		if (inScriptOf(element, math)) {
			const box = parsed.createElementNS(math.namespaceURI, "mi");
			box.textContent = "□";
			element.replaceWith(box);
			continue;
		}
		const placeholder = parsed.createElementNS(math.namespaceURI, "mspace");
		placeholder.setAttribute("width", "1em");
		element.replaceWith(placeholder);
		placeholders.push(placeholder);
	}
	const serializer = new XMLSerializer();
	const open = serializer
		.serializeToString(math.cloneNode(false))
		.replace(/\/>$|><\/[^>]+>$/, ">");
	const parts: MathBlankPart[] = [];
	let terms: Element[] = [];
	// Terms that show no text, such as spacing, have nothing to say.
	const flush = () => {
		const speaks = (term: Element) =>
			!!term.textContent?.trim() ||
			placeholders.some((placeholder) => term.contains(placeholder));
		if (!terms.some(speaks)) {
			terms = [];
			return;
		}
		const body = terms.map((term) => serializer.serializeToString(term));
		const piece = canonicalizeMathML(`${open}${body.join("")}</math>`);
		if (piece) parts.push({ mathml: piece });
		terms = [];
	};
	for (const term of termsOf(math)) {
		if (blanks.includes(term)) {
			flush();
			parts.push({ blank: true });
		} else {
			terms.push(term);
		}
	}
	flush();
	return parts;
};
