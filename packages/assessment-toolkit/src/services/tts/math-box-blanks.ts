import { canonicalizeMathML } from "./mathml-sanitization.js";
import { BOXES, isDrawnGap } from "./text-processing.js";

const BOX_BLANK = new RegExp(`^[${BOXES}]$`, "u");

const TOKEN_ELEMENTS = new Set(["mi", "mn", "mo", "mtext"]);

const nameOf = (element: Element): string => element.localName.toLowerCase();

/** The text `element` shows: its text, less what an `mphantom` only spaces for. */
const shownTextOf = (element: Element): string =>
	nameOf(element) === "mphantom"
		? ""
		: element.children.length === 0
			? (element.textContent ?? "")
			: Array.from(element.childNodes, (node) =>
					node.nodeType === 1
						? shownTextOf(node as Element)
						: (node.textContent ?? ""),
				).join("");

/** Whether `element` is a token holding one box. */
const isBox = (element: Element): boolean =>
	TOKEN_ELEMENTS.has(nameOf(element)) &&
	BOX_BLANK.test((element.textContent ?? "").trim());

/**
 * Whether `text`, a token's, is only a gap's marks: a line, or brackets around
 * one or around space. `) ___` holds a bracket the gap does not draw.
 */
const isOnlyGap = (text: string): boolean =>
	isDrawnGap(text) &&
	/^(?:[\s\p{Pc}\p{Pd}]+|[^\P{Ps}{][\s\p{Pc}\p{Pd}]*[^\P{Pe}}])$/u.test(text);

/** Whether `element` is a token holding only underscores, as `<mi>_</mi>` does. */
const isUnderscores = (element: Element): boolean =>
	TOKEN_ELEMENTS.has(nameOf(element)) &&
	!element.hasAttribute("intent") &&
	/^\p{Pc}+$/u.test((element.textContent ?? "").trim());

/** A line drawn over or under, as `\underline` and `\overline` draw one. */
const isLine = (mark: string): boolean =>
	/^[\p{Pc}\p{Pd}¯‾]$/u.test(mark) || isDrawnGap(mark);

/**
 * What MathML `intent` says `element` is: a blank, as `intent="blank"` and the
 * `:blank` property say; something else, as any other concept or literal says;
 * or null when it says nothing of what the element is, as a property alone or a
 * reference to an argument does. Concept names match case-insensitively.
 */
const intentBlankOf = (element: Element): boolean | null => {
	const intent = element.getAttribute("intent")?.trim();
	if (!intent) return null;
	const [, head = "", properties = ""] =
		/^([^\s:()$]*)((?::[^\s:()]+)*)/.exec(intent) ?? [];
	if (/(?:^|:)blank$|:blank:/i.test(properties)) return true;
	if (!head || intent.startsWith("$")) return null;
	return head.toLowerCase() === "blank";
};

/**
 * Whether `element` draws an answer blank: one MathML `intent` names a blank,
 * whatever draws it; unless `intent` names it something else, a token holding
 * one box or a gap drawn as in text, such as `\text{___}`; a `menclose` box around nothing, a
 * box or `?`; a line over or under nothing, as `\underline{\qquad}` draws; or a
 * rule, as `\rule{2em}{0.4pt}` draws. What `\phantom` spaces for shows nothing.
 */
const isBoxBlank = (element: Element): boolean => {
	const intended = intentBlankOf(element);
	if (intended !== null) return intended;
	const name = nameOf(element);
	const text = shownTextOf(element).trim();
	if (TOKEN_ELEMENTS.has(name)) return isBox(element) || isOnlyGap(text);
	if (name === "munder" || name === "mover") {
		const [base, line] = Array.from(element.children);
		return (
			!!base &&
			!shownTextOf(base).trim() &&
			isLine((line?.textContent ?? "").trim())
		);
	}
	if (name === "mspace") return isRule(element);
	if (name !== "menclose") return false;
	const notation = (element.getAttribute("notation") ?? "longdiv").split(/\s+/);
	return (
		notation.includes("box") &&
		(text === "" || text === "?" || BOX_BLANK.test(text))
	);
};

/** Whether `element` is an `mspace` drawn in colour and wide, as a rule is. */
const isRule = (element: Element): boolean =>
	nameOf(element) === "mspace" &&
	(element.hasAttribute("mathbackground") ||
		/background/.test(element.getAttribute("style") ?? "")) &&
	!/^\s*0*(?:\.0*)?\s*[a-z%]*\s*$/i.test(element.getAttribute("width") ?? "0");

/**
 * Whether `element` shows nothing and says nothing: space, such as `\quad`,
 * `\ ` or `\phantom{00}`, or a group of it.
 */
const isSilent = (element: Element): boolean =>
	!isBoxBlank(element) &&
	!shownTextOf(element).trim() &&
	["mspace", "mtext", "mrow", "mpadded", "mstyle", "mphantom"].includes(
		nameOf(element),
	) &&
	Array.from(element.children).every(isSilent);

/**
 * Whether `element` is a fence of one bracket, opening or closing, other than a
 * brace: braces around space are the empty set.
 */
const isFence = (element: Element | undefined, opening: boolean): boolean =>
	!!element &&
	nameOf(element) === "mo" &&
	(opening ? /^[^\P{Ps}{]$/u : /^[^\P{Pe}}]$/u).test(
		(element.textContent ?? "").trim(),
	);

/**
 * The answer blanks `siblings` draw, each as the run of siblings drawing it:
 * one blank element; underscores in tokens of their own that draw a line
 * together, as `<mi>_</mi><mi>_</mi><mi>_</mi>` does; or brackets around space,
 * as `(\quad)` draws, as text draws `( )`.
 */
const blankRunsOf = (siblings: Element[]): Element[][] => {
	const runs: Element[][] = [];
	for (let index = 0; index < siblings.length; index++) {
		let marks = index;
		while (marks < siblings.length && isUnderscores(siblings[marks])) marks++;
		if (
			marks > index + 1 &&
			isDrawnGap(
				siblings
					.slice(index, marks)
					.map((element) => element.textContent?.trim())
					.join(""),
			)
		) {
			runs.push(siblings.slice(index, marks));
			index = marks - 1;
			continue;
		}
		if (isBoxBlank(siblings[index])) {
			runs.push([siblings[index]]);
			continue;
		}
		if (!isFence(siblings[index], true)) continue;
		let close = index + 1;
		while (close < siblings.length && isSilent(siblings[close])) close++;
		if (close > index + 1 && isFence(siblings[close], false)) {
			runs.push(siblings.slice(index, close + 1));
			index = close;
		}
	}
	return runs;
};

/** Elements that group terms, adding style or spacing to them, and say nothing. */
const WRAPPERS = new Set(["mrow", "mstyle", "mpadded"]);

/** Whether `element` is a blank, or groups one among its terms. */
const holdsTermBlank = (element: Element): boolean =>
	isBoxBlank(element) ||
	(WRAPPERS.has(nameOf(element)) &&
		(blankRunsOf(Array.from(element.children)).length > 0 ||
			Array.from(element.children).some(holdsTermBlank)));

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

/**
 * One part of an equation split at its answer blanks. A part holding a blank
 * it cannot be cut at, such as a numerator, reads it as space, which a speech
 * engine reads as its "empty"; `named` reads it as a box instead, for an
 * engine with no word for empty, which reads the part as `unnamed`, the blank
 * left out.
 */
export type MathBlankPart =
	| { mathml: string; named?: string; unnamed?: string }
	| { blank: true };

const MAY_NEED_PREPARING = new RegExp(
	`[${BOXES}]|intent=["'][^"']*\\b[Bb][Ll][Aa][Nn][Kk]|menclose|munder|mover|mathbackground|>[^<]*[\\p{Pc}\\p{Pd}][^<]*[\\p{Pc}\\p{Pd}]|>\\s*\\p{Pc}+\\s*</m(?:i|n|o|text)>\\s*<m(?:i|n|o|text)\\b[^>]*>\\s*\\p{Pc}|\\p{Ps}\\s+\\p{Pe}|>\\s*\\p{Ps}\\s*</mo>\\s*<(?:mspace|mtext|mrow|mpadded|mstyle|mphantom)`,
	"u",
);

/** Whether `element` is a sign a speech engine reads as one when it starts an equation. */
const isSignOperator = (element: Element | undefined): boolean =>
	!!element &&
	nameOf(element) === "mo" &&
	/^[+\-−﹣－]$/u.test((element.textContent ?? "").trim());

/**
 * Whether `element` is a division sign, which a speech engine reads as the noun
 * ("division") when it starts or ends an equation.
 */
const isDivisionOperator = (element: Element | undefined): boolean =>
	!!element &&
	nameOf(element) === "mo" &&
	/^[÷/∕]$/u.test((element.textContent ?? "").trim());

/**
 * `mathml` as read-aloud speaks it; null when it needs no change. Where
 * read-aloud says a word for an answer blank, `word`, the equation is read
 * whole with the word in each blank's place, wherever it is: "3 plus blank
 * equals 5", "10 raised to the blank power". Otherwise it is cut at each blank
 * among its terms, so read-aloud pauses there as at a blank drawn in text,
 * unless a sign follows the blank, which an engine would read as one starting
 * the part after the cut ("negative 7"), or a division sign stands beside it,
 * which an engine would read as a noun ("42 division"). A blank it is not cut at, such as a
 * fraction's numerator, reads as the speech engine's "empty", unnamed, or as a
 * box where the engine has no word for empty, and in a script, such as an
 * exponent, as a box, named.
 */
export const speakableMathPartsOf = (
	mathml: string,
	word: string | null = null,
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
	const create = (name: string, text?: string) => {
		const element = parsed.createElementNS(math.namespaceURI, name);
		if (text) element.textContent = text;
		return element;
	};
	const serializer = new XMLSerializer();
	if (word) return withWordAtBlanks(math, word, create, serializer);
	const allTerms = termsOf(math);
	const blanks = blankRunsOf(allTerms).filter((run) => {
		const before = allTerms[allTerms.indexOf(run[0]) - 1];
		const after = allTerms[allTerms.indexOf(run[run.length - 1]) + 1];
		return (
			!isSignOperator(after) &&
			!isDivisionOperator(before) &&
			!isDivisionOperator(after)
		);
	});
	const inBlank = (element: Element) =>
		blanks.some((run) => run.some((blank) => blank.contains(element)));
	// Blanks deeper in, among the children of whatever holds them.
	const nested = [math, ...Array.from(math.getElementsByTagName("*"))]
		.filter((parent) => !inBlank(parent))
		.flatMap((parent) => blankRunsOf(Array.from(parent.children)))
		.filter(
			(run) =>
				!inBlank(run[0]) && !(run.length === 1 && isBox(run[0]) && inScriptOf(run[0], math)),
		);
	if (nested.length === 0 && blanks.length === 0) return null;
	// A blank deeper in reads as the speech engine's own "empty", in its
	// language; nothing in its place reads "denominator equals 1". A speech
	// engine says nothing for an empty script, so a blank in one is a box, which
	// it names, whatever draws it.
	const placeholders: Element[] = [];
	for (const [first, ...rest] of nested) {
		if (!first.isConnected) continue;
		for (const element of rest) element.remove();
		if (inScriptOf(first, math)) {
			first.replaceWith(create("mi", "□"));
			continue;
		}
		const placeholder = create("mspace");
		placeholder.setAttribute("width", "1em");
		first.replaceWith(placeholder);
		placeholders.push(placeholder);
	}
	const open = serializer
		.serializeToString(math.cloneNode(false))
		.replace(/\/>$|><\/[^>]+>$/, ">");
	/** `terms` as one equation, its placeholders as `swap` makes them. */
	const serialize = (
		terms: Element[],
		swap?: () => Element,
	): string | null => {
		const swapped = new Map(
			swap
				? placeholders
						.filter((placeholder) => terms.some((term) => term.contains(placeholder)))
						.map((placeholder) => {
							const replacement = swap();
							placeholder.replaceWith(replacement);
							return [placeholder as Element, replacement] as const;
						})
				: [],
		);
		// A placeholder that is a term itself is out of the tree, its replacement in.
		const body = terms.map((term) =>
			serializer.serializeToString(swapped.get(term) ?? term),
		);
		for (const [placeholder, replacement] of swapped) {
			replacement.replaceWith(placeholder);
		}
		return canonicalizeMathML(`${open}${body.join("")}</math>`) || null;
	};
	const parts: MathBlankPart[] = [];
	let pending: Element[] = [];
	// Terms that show no text, such as spacing, have nothing to say.
	const flush = () => {
		const held = pending;
		pending = [];
		const holdsPlaceholder = placeholders.some((placeholder) =>
			held.some((term) => term.contains(placeholder)),
		);
		if (!holdsPlaceholder && !held.some((term) => term.textContent?.trim())) {
			return;
		}
		const piece = serialize(held);
		if (!piece) return;
		if (!holdsPlaceholder) {
			parts.push({ mathml: piece });
			return;
		}
		const named = serialize(held, () => create("mi", "□"));
		const unnamed = serialize(held, () => create("mrow"));
		parts.push({
			mathml: piece,
			...(named ? { named } : {}),
			...(unnamed ? { unnamed } : {}),
		});
	};
	const terms = termsOf(math);
	for (let index = 0; index < terms.length; index++) {
		const run = blanks.find((blank) => blank[0] === terms[index]);
		if (run) {
			flush();
			parts.push({ blank: true });
			index += run.length - 1;
		} else {
			pending.push(terms[index]);
		}
	}
	flush();
	return parts;
};

/**
 * `math` read whole with `word` in each answer blank's place, as a string
 * literal, which a speech engine reads as written and as a term, keeping the
 * operator before it ("4 times blank"); null when it holds no blank.
 */
const withWordAtBlanks = (
	math: Element,
	word: string,
	create: (name: string, text?: string) => Element,
	serializer: XMLSerializer,
): MathBlankPart[] | null => {
	// Outermost first: a blank inside another, such as a box in `menclose`, goes
	// with it.
	const runs = [math, ...Array.from(math.getElementsByTagName("*"))].flatMap(
		(parent) => blankRunsOf(Array.from(parent.children)),
	);
	if (runs.length === 0) return null;
	for (const [first, ...rest] of runs) {
		if (!first.isConnected) continue;
		for (const element of rest) element.remove();
		first.replaceWith(create("ms", word));
	}
	const mathml = canonicalizeMathML(serializer.serializeToString(math));
	return mathml ? [{ mathml }] : null;
};
