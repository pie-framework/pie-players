import {
	flatQuerySelector,
	flatTreeParentElement,
	flatTreeTextNodes,
	rangeHoldsTextPosition,
	rangeIntersectsComposedNode,
	walkFlatTree,
} from "./flat-tree.js";

export type NormalizedTextMap = Map<number, { node: Text; offset: number }>;
export type BoundarySpacingMode = "segmenterPreferred" | "alnum" | "none";

export interface TextProcessingOptions {
	locale?: string;
	boundarySpacingMode?: BoundarySpacingMode;
}

export const normalizeTextForSpeech = (text: string): string =>
	text.trim().replace(/\s+/g, " ");

// Single source of truth for aligning spoken text to visible / math text.
// Letters are matched with `\p{L}` so the tokenizer is Unicode-aware — accented
// Latin ("café") and non-Latin scripts stay one token instead of being split
// or dropped, which is what previously limited word-level highlight alignment
// to ASCII. Numbers cover integers and decimals; the trailing class lists the
// math glyphs a TTS engine may surface as a single visible token. A fresh
// RegExp is returned each call because the global flag carries mutable
// `lastIndex` state that must not be shared across call sites.
export const createSpeechAlignmentTokenPattern = (): RegExp =>
	/[\p{L}]+|\d+(?:\.\d+)?|[±√=+\-*/()²³^×÷≤≥≠≈<>|%°'′\u2062]/gu;

/**
 * How an element is hidden, if it is. `removed` content is hidden from sight and
 * from assistive technology alike. `visually-hidden` content is hidden from sight
 * only, the way `sr-only` hides it: clipped to a pixel or made transparent, it
 * stays in the accessibility tree, and a screen reader reads it.
 */
type TTSVisibility = "shown" | "visually-hidden" | "removed";

const ttsVisibilityOf = (element: Element): TTSVisibility => {
	if (element.hasAttribute("inert")) return "removed";
	if (
		element.getAttribute("aria-hidden") === "true" &&
		!isShownInPlaceOfLabel(element)
	) {
		return "removed";
	}
	return sightVisibilityOf(element);
};

/** How `element` is hidden from sight, leaving assistive technology aside. */
const sightVisibilityOf = (element: Element): TTSVisibility => {
	if ((element as HTMLElement).hidden) return "removed";
	if (element.tagName?.toLowerCase() === "mjx-assistive-mml") return "removed";
	const style =
		typeof window !== "undefined" ? window.getComputedStyle(element) : null;
	if (style && (style.display === "none" || style.visibility === "hidden")) {
		return "removed";
	}
	const classList = (element as HTMLElement).classList;
	if (
		classList?.contains("sr-only") ||
		classList?.contains("pie-sr-only") ||
		classList?.contains("visually-hidden")
	) {
		return "visually-hidden";
	}
	if (style) {
		const width = Number.parseFloat(style.width || "0");
		const height = Number.parseFloat(style.height || "0");
		const isTiny =
			Number.isFinite(width) &&
			Number.isFinite(height) &&
			width <= 1 &&
			height <= 1;
		const isOffscreenClip =
			style.clipPath.includes("inset(50%") ||
			style.clipPath.includes("inset(100%") ||
			style.clip.includes("rect(0px, 0px, 0px, 0px)") ||
			style.clip.includes("rect(0 0 0 0)");
		if (
			(style.position === "absolute" || style.position === "fixed") &&
			isTiny &&
			(style.overflow === "hidden" || isOffscreenClip)
		) {
			return "visually-hidden";
		}
		if (style.opacity === "0" && isTiny) {
			return "visually-hidden";
		}
	}
	return "shown";
};

/** Whether `element` is hidden from sight, whether or not a screen reader reads it. */
export const isElementHiddenForTTS = (element: Element): boolean =>
	ttsVisibilityOf(element) !== "shown";

export const isNodeHiddenForTTS = (
	node: Node,
	root?: Element | null,
): boolean => {
	// Up the flat tree, so a node in a shadow root inherits its host's
	// visibility and a slotted node the visibility of the slot rendering it.
	let current =
		node.nodeType === 1 ? (node as Element) : flatTreeParentElement(node);
	while (current) {
		if (isElementHiddenForTTS(current)) return true;
		if (root && current === root) break;
		current = flatTreeParentElement(current);
	}
	return false;
};

/**
 * The text beside `element` that it can be read in place of: an adjacent
 * sibling hidden from assistive technology, showing text. Read from the markup
 * alone, so it also serves content that is not rendered.
 *
 * A screen-reader alternate is an element hidden from sight only, beside such a
 * counterpart. The pair is one piece of content, shown one way and read
 * another: `<span aria-hidden="true">fed</span><span class="sr-only">f e d</span>`
 * shows "fed", and a screen reader says "f e d", because on an item that asks
 * which word is "fed", saying the word would hand over the answer.
 *
 * The counterpart must show text, so an icon's `sr-only` label (beside an
 * `aria-hidden` icon) is no alternate, and neither is the rest of what content
 * hides from sight for screen-reader users, such as an element's instructions.
 * A drawn gap shows no text either: `____` beside `(blank)` is an answer blank,
 * which read-aloud pauses at.
 */
export const hiddenTextCounterpartOf = (element: Element): Element | null =>
	[element.previousElementSibling, element.nextElementSibling].find(
		(sibling): sibling is Element =>
			sibling?.getAttribute?.("aria-hidden") === "true" &&
			showsContent(sibling),
	) ?? null;

/** Whether `element` shows text other than a drawn gap, or math. */
const showsContent = (element: Element): boolean => {
	const shown = shownTextOf(element);
	return (
		(!!shown.trim() && !isDrawnGap(shown)) ||
		!!flatQuerySelector(element, MATH_ELEMENTS)
	);
};

/**
 * Whether read-aloud reads `element`, shown but hidden from assistive
 * technology, because an `aria-label` speaks for it: the label of an empty
 * element beside it, or of the element holding it and nothing else a screen
 * reader reads. Item banks write an equation this way:
 * `<span aria-label="14 minus 7 equals blank"></span><span aria-hidden="true">\(14-7=\) ___</span>`.
 * ARIA gives a label on such text no meaning, so screen readers differ on
 * saying it, and read-aloud reads what is shown: the math as math, a drawn gap
 * as a pause.
 *
 * Only content holding math or a drawn gap is read: over plain text a label may
 * keep a word from being said, as a screen-reader alternate does. A label
 * counts only on text, a role-less `span`, `div` or `p` or `role="text"`: a
 * control's label names it, and speaks for its icon. Beside a screen-reader
 * alternate, the alternate is read instead. An `aria-hidden` inside such
 * content is read with it, as `aria-hidden` within `aria-hidden` changes
 * nothing for a screen reader. Read from markup `beforeTypesetting`, math
 * authored as TeX counts as math.
 */
export const isShownInPlaceOfLabel = (
	element: Element,
	{ beforeTypesetting = false }: { beforeTypesetting?: boolean } = {},
): boolean => {
	// MathJax hides its own drawing inside the math it renders.
	if (element.parentElement?.closest?.(MATH_ELEMENTS)) return false;
	let outermost = element;
	for (
		let ancestor = element.parentElement;
		ancestor;
		ancestor = ancestor.parentElement
	) {
		if (ancestor.getAttribute("aria-hidden") === "true") outermost = ancestor;
	}
	if (outermost !== element) {
		return isShownInPlaceOfLabel(outermost, { beforeTypesetting });
	}
	const labelsText = (labelled: Element | null): labelled is Element => {
		if (!labelled?.getAttribute?.("aria-label")?.trim()) return false;
		const role = labelled.getAttribute("role");
		return role
			? role === "text"
			: ["span", "div", "p"].includes(labelled.localName);
	};
	const siblings = [element.previousElementSibling, element.nextElementSibling];
	const parent = element.parentElement;
	const labelled =
		siblings.some(
			(sibling) => labelsText(sibling) && !sibling.textContent?.trim(),
		) ||
		(labelsText(parent) && !textOutsideAriaHiddenOf(parent).trim());
	return (
		labelled &&
		!siblings.some(
			(sibling) =>
				sibling &&
				sibling.getAttribute("aria-hidden") !== "true" &&
				isScreenReaderAlternate(sibling),
		) &&
		(!!element.matches?.(MATH_ELEMENTS) ||
			!!flatQuerySelector(element, MATH_ELEMENTS) ||
			(beforeTypesetting && holdsTeX(element)) ||
			drawnGapRunsOf(shownTextOf(element)).length > 0)
	);
};

/** Math as a page renders it, natively or typeset by MathJax. */
const MATH_ELEMENTS = "math, [data-mathml], .MathJax, mjx-container";

/** Whether `element` holds math authored as TeX, which typesetting renders. */
const holdsTeX = (element: Element): boolean =>
	!!element.matches?.("[data-latex]") ||
	!!flatQuerySelector(element, "[data-latex]") ||
	/\\\(|\\\[|\$\$/.test(element.textContent ?? "");

/** The text in `element` that assistive technology is not hidden from. */
const textOutsideAriaHiddenOf = (element: Element): string => {
	let text = "";
	walkFlatTree(element, (node) => {
		if (node.nodeType === 3) {
			text += node.textContent ?? "";
			return undefined;
		}
		return node.nodeType === 1 &&
			(node as Element).getAttribute("aria-hidden") === "true"
			? "skip"
			: undefined;
	});
	return text;
};

/**
 * The text `element` shows: its text, less what its descendants hide from
 * sight, such as an `sr-only` label nested in it.
 */
const shownTextOf = (element: Element): string => {
	let text = "";
	walkFlatTree(element, (node) => {
		if (node.nodeType === 3) {
			text += node.textContent ?? "";
			return undefined;
		}
		return node !== element &&
			node.nodeType === 1 &&
			sightVisibilityOf(node as Element) !== "shown"
			? "skip"
			: undefined;
	});
	return text;
};

/**
 * Boxes an answer blank is drawn with: `\square` and `\Box` (◻), MathML's `□`,
 * the rectangle `▭`, `⬜`, `☐`, `▢`, `◽` and the dotted `⬚`. Unicode classes
 * these as symbols like any other, so they are listed.
 */
export const BOXES = "□▭▢◻◽☐⬚⬜";

/**
 * A gap drawn in text: a run of underscores or dashes, spaced single marks
 * allowed (`_____`, `---`, `_ _ _`), or brackets holding only such a run or
 * space (`( )`, `（　）`, `( ___ )`); braces around space are the empty set.
 * Unicode classes, so every script's marks count: connector punctuation such as `＿`, dash punctuation such as `－`,
 * opening and closing punctuation. In a sentence a run takes three marks, or
 * two when one is a connector: two dashes are punctuation, as in `5 - -3`,
 * `It was--` or Chinese `——`, and brackets around one, as in `(-)`, name a
 * key. Boxes are a gap in an equation written as text, beside a digit or a
 * math sign (`□ + 3 = 5`), as math draws one; beside words, as in "count the
 * □", a box is a shape. {@link drawnGapRunsOf} narrows each candidate.
 */
const DRAWN_GAP_CANDIDATE = new RegExp(
	[
		"[\\p{Pc}\\p{Pd}](?:\\s*[\\p{Pc}\\p{Pd}])+",
		"[^\\P{Ps}{][\\s\\p{Pc}\\p{Pd}]+[^\\P{Pe}}]",
		`(?<=[\\p{Sm}\\p{Nd}\\-][\\s\\p{Ps}]*)[${BOXES}](?:\\s*[${BOXES}])*`,
		`[${BOXES}](?:\\s*[${BOXES}])*(?=[\\s\\p{Pe}]*[\\p{Sm}\\p{Nd}\\-])`,
	].join("|"),
	"gu",
);

const drawsGap = (run: string): boolean => {
	const marks = run.match(/[\p{Pc}\p{Pd}]/gu)?.length ?? 0;
	return marks === 0 || marks >= 3 || (marks === 2 && /\p{Pc}/u.test(run));
};

/**
 * Whether dashes from `start` to `end` of `text` are a sign rather than a gap:
 * the shaft of an arrow, as in `--->`, or a dash typed between two words with no
 * space, as in `dress---jus'`.
 */
const dashesAreSign = (text: string, start: number, end: number): boolean => {
	const run = text.slice(start, end);
	if (!/^\p{Pd}+$/u.test(run)) return false;
	const before = text[start - 1] ?? "";
	const after = text[end] ?? "";
	return (
		before === "<" ||
		after === ">" ||
		(/[\p{L}\p{N}]/u.test(before) && /[\p{L}\p{N}]/u.test(after))
	);
};

/** The first character of `text` from `index` on, going by `step`, that is not space, or "". */
const shownBeyond = (text: string, index: number, step: 1 | -1): string => {
	for (let at = index; at >= 0 && at < text.length; at += step) {
		if (!/\s/u.test(text[at])) return text[at];
	}
	return "";
};

/**
 * Whether the dash next to `index` of `text`, going by `step` from it, is a
 * sign: a letter, digit or math sign touches it, or a digit or math sign stands
 * past space, as a minus does. A letter past space, as in "____- a push", leaves
 * the dash drawn with the line.
 */
const signsBeyond = (text: string, index: number, step: 1 | -1): boolean => {
	const touching = text[index] ?? "";
	return (
		/[\p{L}\p{N}\p{Sm}]/u.test(touching) ||
		(/\s/u.test(touching) && /[\p{N}\p{Sm}]/u.test(shownBeyond(text, index, step)))
	);
};

/**
 * The lines a run of marks from `start` to `end` of `text` draws: space between
 * two marks of several, as in `____ ____`, parts two blanks, as print sets one
 * write-on line beside another, and so does a single dash between two lines of
 * underscores, a sign, as in `___-___`; spaced single marks, as in `_ _ _`, are
 * one, and a single underscore beside a line, as in `____ _`, is part of it. A
 * dash at the edge of a line of underscores that is a sign, as `signsBeyond`
 * tells, is read: `12 -____ = 7` is a minus, `pre-____` a hyphen.
 */
const linesOfRun = (
	text: string,
	start: number,
	end: number,
): Array<[number, number]> => {
	const lines: Array<[number, number]> = [];
	const lone = (marks: string) => marks.length === 1;
	let previous = "";
	for (const group of text.slice(start, end).matchAll(/[\p{Pc}\p{Pd}]+/gu)) {
		const groupStart = start + group.index;
		const cuts = Array.from(
			group[0].matchAll(/(?<=\p{Pc}{2})\p{Pd}(?=\p{Pc}{2})/gu),
			(dash) => dash.index,
		);
		[-1, ...cuts].forEach((cut, index) => {
			const from = groupStart + cut + 1;
			const marks = group[0].slice(cut + 1, cuts[index] ?? group[0].length);
			const last = lines[lines.length - 1];
			if (
				index === 0 &&
				last &&
				((lone(previous) && lone(marks)) ||
					(lone(marks) && /\p{Pc}/u.test(marks)) ||
					(lone(previous) && /\p{Pc}/u.test(previous)))
			) {
				last[1] = from + marks.length;
			} else {
				lines.push([from, from + marks.length]);
			}
			previous = marks;
		});
	}
	return lines.map(([from, to]) => {
		if (!/\p{Pc}/u.test(text.slice(from, to))) return [from, to];
		while (
			to - from > 1 &&
			/\p{Pd}/u.test(text[from]) &&
			signsBeyond(text, from - 1, -1)
		) {
			from++;
			while (/\s/u.test(text[from])) from++;
		}
		while (
			to - from > 1 &&
			/\p{Pd}/u.test(text[to - 1]) &&
			signsBeyond(text, to, 1)
		) {
			to--;
			while (/\s/u.test(text[to - 1])) to--;
		}
		return [from, to];
	});
};

/**
 * Whether ASCII brackets from `start` to `end` of `text`, around space alone,
 * draw a gap: beside a number or a math sign, as in `3 + ( ) = 5`. Code and
 * prose write them too, as in `turnLeft( );`, `int[ ]` and "the parentheses
 * ( )". Other brackets, such as the full-width `（　）`, and brackets around a
 * line, as in `( ___ )`, draw one wherever they stand.
 */
const bracketsDrawGap = (text: string, start: number, end: number): boolean => {
	if (!/^[([]$/.test(text[start]) || /[\p{Pc}\p{Pd}]/u.test(text.slice(start, end))) {
		return true;
	}
	if (/[\p{L}\p{N}]/u.test(text[start - 1] ?? "")) return false;
	return [shownBeyond(text, start - 1, -1), shownBeyond(text, end, 1)].some(
		(beside) => /[\p{Nd}\p{Sm}\-]/u.test(beside),
	);
};

/** The `[start, end)` of each drawn gap in visible `text`. */
export const drawnGapRunsOf = (text: string): Array<[number, number]> =>
	Array.from(text.matchAll(DRAWN_GAP_CANDIDATE)).flatMap(
		(match): Array<[number, number]> => {
			const start = match.index;
			const end = start + match[0].length;
			if (/^\p{Ps}/u.test(match[0])) {
				return drawsGap(match[0]) && bracketsDrawGap(text, start, end)
					? [[start, end]]
					: [];
			}
			if (!/^[\p{Pc}\p{Pd}]/u.test(match[0])) return [[start, end]];
			return linesOfRun(text, start, end).filter(
				([from, to]) =>
					drawsGap(text.slice(from, to)) && !dashesAreSign(text, from, to),
			);
		},
	);

/**
 * Whether the gap from `start` to `end` of `text` is three dashes set between
 * words with space, as a typed em dash is: "Fashion --- Foster". Read-aloud
 * pauses there and names no blank, since three dashes between words are as
 * often punctuation as a gap; four or more are a blank.
 */
const dashesBetweenWords = (text: string, start: number, end: number): boolean =>
	/^[\p{Pd}\s]+$/u.test(text.slice(start, end)) &&
	(text.slice(start, end).match(/\p{Pd}/gu)?.length ?? 0) <= 3 &&
	/[\p{L}\p{N}]/u.test(shownBeyond(text, start - 1, -1)) &&
	/[\p{L}\p{N}]/u.test(shownBeyond(text, end, 1));

/**
 * Whether the gap starting at `start` of `text` closes a numbered blank, as in
 * `__1__` or `__(1)__`: one blank, read "blank 1".
 */
const closesNumberedBlank = (text: string, start: number): boolean =>
	/\p{Pc}(?:\d{1,2}|\(\d{1,2}\))$/u.test(text.slice(0, start));

/** `text` with each drawn gap as spaces, as read-aloud reads it. */
export const withoutDrawnGaps = (text: string): string => {
	let out = text;
	for (const [start, end] of drawnGapRunsOf(text)) {
		out = out.slice(0, start) + " ".repeat(end - start) + out.slice(end);
	}
	return out;
};

/**
 * Whether `shown`, in an element of its own, is only a drawn gap: two or more
 * underscores or dashes, or brackets other than braces around space, and the punctuation drawn
 * with them, as in `_____.` or `——`. Alone in an element, two marks are no
 * dash in a sentence; one alone, such as a hyphen-minus with an `sr-only`
 * "minus" beside it, is a sign.
 */
export const isDrawnGap = (shown: string): boolean =>
	/^[\s\p{P}]+$/u.test(shown) &&
	((shown.match(/[\p{Pc}\p{Pd}]/gu)?.length ?? 0) >= 2 ||
		/[^\P{Ps}{]\s+[^\P{Pe}}]/u.test(shown));

const HOLDS_BOX = new RegExp(`[${BOXES}]`, "u");

const MAY_DRAW_GAP = new RegExp(`[\\p{Pc}\\p{Pd}\\p{Ps}\\p{Pe}${BOXES}]`, "u");

/** What a gap is drawn with, and the space between. */
const GAP_CHARACTER = new RegExp(`[\\s\\p{Pc}\\p{Pd}\\p{Ps}\\p{Pe}${BOXES}]`, "u");

/** Stands for what shows no text in a line, such as an image or an equation. */
const OBJECT = "￼";

/** Content that shows no text, such as an image or a control. */
const SHOWS_NO_TEXT_OBJECTS =
	"img, svg, canvas, video, audio, iframe, object, embed, input, select, textarea, button";

/** Content in a line that shows no text, and ends any gap drawn beside it. */
const SHOWS_NO_TEXT = `${SHOWS_NO_TEXT_OBJECTS}, br`;

/** How `element` lays out; inline where nothing says, as an element is by default. */
const displayOf = (element: Element): string =>
	(typeof window !== "undefined" &&
		window.getComputedStyle(element).display) ||
	"inline";

/** Whether `element` lays out on a line of its own, out of the text around it. */
const isOwnLine = (element: Element): boolean => {
	if (typeof window === "undefined") return true;
	const display = displayOf(element);
	return display !== "inline" && display !== "contents";
};

type LinePieces = {
	pieces: Array<string | Text>;
	indexOf: Map<Text, number>;
};

// A read asks after every text node of a line in one task, so a line's pieces
// are walked once per task.
let linePiecesThisTask: Map<Element, LinePieces> | null = null;

/**
 * What `line` shows, in order: its text nodes, and `OBJECT` for each thing in
 * it that shows no text.
 */
const piecesOfLine = (line: Element): LinePieces => {
	if (!linePiecesThisTask) {
		linePiecesThisTask = new Map();
		queueMicrotask(() => {
			linePiecesThisTask = null;
		});
	}
	const known = linePiecesThisTask.get(line);
	if (known) return known;
	const pieces: Array<string | Text> = [];
	const indexOf = new Map<Text, number>();
	walkFlatTree(line, (node) => {
		if (node.nodeType === 3) {
			indexOf.set(node as Text, pieces.length);
			pieces.push(node as Text);
			return undefined;
		}
		if (node === line || node.nodeType !== 1) return undefined;
		const element = node as Element;
		if (sightVisibilityOf(element) !== "shown") return "skip";
		if (
			element.matches?.(SHOWS_NO_TEXT) ||
			element.matches?.(MATH_ELEMENTS) ||
			explicitBreakMsOf(element) !== null ||
			isOwnLine(element)
		) {
			pieces.push(OBJECT);
			return "skip";
		}
		return undefined;
	});
	const walked = { pieces, indexOf };
	linePiecesThisTask.set(line, walked);
	return walked;
};

/**
 * The text shown in `textNode`'s line on each side of it, as far as a gap drawn
 * across both reaches, and the first character past it. Markup within a line,
 * such as `__<b>_</b>`, splits a gap into text nodes; what shows no text, such
 * as an image, an equation or an answer blank, ends it.
 */
const shownTextAround = (textNode: Text): { before: string; after: string } => {
	let line: Element | null = flatTreeParentElement(textNode);
	while (line && !isOwnLine(line)) {
		const parent = flatTreeParentElement(line);
		if (!parent) break;
		line = parent;
	}
	if (!line) return { before: "", after: "" };
	const { pieces, indexOf } = piecesOfLine(line);
	const at = indexOf.get(textNode);
	if (at === undefined) return { before: "", after: "" };
	const textOf = (piece: string | Text) =>
		typeof piece === "string" ? piece : piece.data;
	let before = "";
	for (let index = at - 1; index >= 0; index--) {
		const text = textOf(pieces[index]);
		let start = text.length;
		while (start > 0 && GAP_CHARACTER.test(text[start - 1])) start--;
		before = text.slice(Math.max(0, start - 1)) + before;
		if (start > 0) break;
	}
	let after = "";
	for (let index = at + 1; index < pieces.length; index++) {
		const text = textOf(pieces[index]);
		let end = 0;
		while (end < text.length && GAP_CHARACTER.test(text[end])) end++;
		after += text.slice(0, end + 1);
		if (end < text.length) break;
	}
	return { before, after };
};

/** Whether `element` lays out as a block, on lines of its own. */
const isBlockLevel = (element: Element): boolean => {
	if (typeof window === "undefined") return true;
	const display = displayOf(element);
	return (
		display !== "inline" && display !== "contents" && !display.startsWith("inline-")
	);
};

/** A block that holds one answer, as a table cell or a list item does. */
const isAnswerCell = (element: Element): boolean =>
	!!element.matches?.("td, th, li") ||
	["table-cell", "list-item"].includes(displayOf(element));

/**
 * Whether the table cell or list item closest around `node` shows nothing but
 * drawn gaps, as `<td><p>___</p></td>` does.
 */
const isAnswerCellOfGapsAround = (node: Node): boolean => {
	let cell = flatTreeParentElement(node);
	while (cell && !isAnswerCell(cell)) cell = flatTreeParentElement(cell);
	return (
		!!cell &&
		!flatQuerySelector(cell, `${SHOWS_NO_TEXT_OBJECTS}, ${MATH_ELEMENTS}`) &&
		!withoutDrawnGaps(shownTextOf(cell)).trim()
	);
};

type BlockLines = {
	/** Each line's text, `OBJECT` for what in it shows no text. */
	lines: string[];
	lineOf: Map<Node, number>;
	objects: Set<Element>;
};

let blockLinesThisTask: Map<Element, BlockLines> | null = null;

/**
 * The lines `block` shows, split where a `<br>` or a block inside it ends one,
 * and the line each of its text nodes and objects is on.
 */
const linesOfBlock = (block: Element): BlockLines => {
	if (!blockLinesThisTask) {
		blockLinesThisTask = new Map();
		queueMicrotask(() => {
			blockLinesThisTask = null;
		});
	}
	const known = blockLinesThisTask.get(block);
	if (known) return known;
	const lines: string[] = [""];
	const lineOf = new Map<Node, number>();
	const objects = new Set<Element>();
	const endLine = () => {
		if (lines[lines.length - 1] !== "") lines.push("");
	};
	walkFlatTree(block, (node) => {
		if (node.nodeType === 3) {
			lineOf.set(node, lines.length - 1);
			lines[lines.length - 1] += (node as Text).data;
			return undefined;
		}
		if (node.nodeType !== 1) return undefined;
		const element = node as Element;
		if (sightVisibilityOf(element) !== "shown") return "skip";
		if (element.localName === "br") {
			endLine();
			return "skip";
		}
		// A block inside ends the line before it, and its own lines are its own.
		if (isBlockLevel(element)) {
			endLine();
			return "skip";
		}
		if (
			element.matches?.(SHOWS_NO_TEXT) ||
			element.matches?.(MATH_ELEMENTS) ||
			explicitBreakMsOf(element) !== null ||
			isOwnLine(element)
		) {
			lineOf.set(element, lines.length - 1);
			objects.add(element);
			lines[lines.length - 1] += OBJECT;
			return "skip";
		}
		lineOf.set(element, lines.length - 1);
		return undefined;
	});
	const walked = { lines, lineOf, objects };
	blockLinesThisTask.set(block, walked);
	return walked;
};

/**
 * Whether `node` is on a line that shows nothing but drawn gaps, as a
 * separator rule or a write-on answer line is: a line no sentence holds, so
 * read-aloud pauses there and names no blank, as braille transcription omits a
 * write-on line before or after a question (BANA Braille Formats 2016 §10.5). A line ends at a `<br>` and
 * where a block inside its own ends it, and a block drawing the gap is a line
 * of its own. A table cell or a list item that shows nothing but gaps, in
 * whatever blocks it wraps them, holds an answer, so its gap is a blank.
 */
export const fillsLineAlone = (node: Text | Element): boolean => {
	if (isAnswerCellOfGapsAround(node)) return false;
	if (node.nodeType === 1 && isBlockLevel(node as Element)) return true;
	let block: Element | null = flatTreeParentElement(node);
	while (block && !isBlockLevel(block)) {
		const parent = flatTreeParentElement(block);
		if (!parent) break;
		block = parent;
	}
	if (!block) return false;
	const { lines, lineOf, objects } = linesOfBlock(block);
	const at = lineOf.get(node);
	if (at === undefined) return false;
	const shown = lines[at];
	// An element drawing the gap itself stands in its line as one object.
	const own = objects.has(node as Element) ? 1 : 0;
	return (
		shown.split(OBJECT).length - 1 <= own &&
		!withoutDrawnGaps(shown).replaceAll(OBJECT, "").trim()
	);
};

/**
 * Whether a gap drawn in `text` may reach past its start or end: it starts with
 * a mark or a closing bracket, or ends with a mark or an opening one, or holds
 * a box, which the sign beside it may be past either edge.
 */
const mayReachPastEdge = (text: string): boolean => {
	const trimmed = text.trim();
	if (!trimmed) return false;
	if (HOLDS_BOX.test(trimmed)) return true;
	return (
		/^[\p{Pc}\p{Pd}\p{Pe}]/u.test(trimmed) ||
		/[\p{Pc}\p{Pd}\p{Ps}]$/u.test(trimmed)
	);
};

/**
 * The part of each drawn gap in `textNode`, as `[start, end)` offsets into it,
 * whether the gap ends there, and whether it is a blank to name: a gap split
 * across text nodes, as by markup within a line, is one gap, and neither dashes
 * between words nor the line closing a numbered blank are named.
 */
export const drawnGapsIn = (
	textNode: Text,
): Array<{ start: number; end: number; endsHere: boolean; named: boolean }> => {
	const raw = textNode.textContent || "";
	if (!MAY_DRAW_GAP.test(raw)) return [];
	const { before, after } = mayReachPastEdge(raw)
		? shownTextAround(textNode)
		: { before: "", after: "" };
	const from = before.length;
	const to = from + raw.length;
	const shown = before + raw + after;
	return drawnGapRunsOf(shown)
		.filter(([start, end]) => end > from && start < to)
		.map(([start, end]) => ({
			start: Math.max(start, from) - from,
			end: Math.min(end, to) - from,
			endsHere: end <= to,
			named:
				!dashesBetweenWords(shown, start, end) &&
				!closesNumberedBlank(shown, start),
		}));
};

/**
 * `textNode`'s text as read-aloud reads it: each drawn gap's marks as spaces,
 * so a voice never names them ("underscore") and every offset still indexes
 * the node. Read-aloud pauses at the gap instead.
 */
export const speakableTextOf = (textNode: Text): string => {
	const raw = textNode.textContent || "";
	let out = raw;
	for (const { start, end } of drawnGapsIn(textNode)) {
		out = out.slice(0, start) + " ".repeat(end - start) + out.slice(end);
	}
	return out;
};

/**
 * The pause read-aloud takes at an answer blank it sees drawn, before and
 * after the word it says for it: as long as an empty answer blank's
 * `data-tts-break-ms`. A screen reader says the blank's label, such as
 * `(blank)`; read-aloud says neither the label nor the marks.
 */
export const DRAWN_BLANK_BREAK_MS = 600;

/**
 * The word read-aloud says for an answer blank when no interface catalog serves
 * the content's language: "blank", as the New Meridian and Pennsylvania
 * read-aloud guidelines read one, and the word Spanish content's screen-reader
 * labels use, since the Spanish catalog is an optional tier. The
 * catalogs' `tools.textToSpeech.spoken.answerBlank` wins over this table. A
 * language neither lists pauses without a word.
 */
const ANSWER_BLANK_WORDS: Readonly<Record<string, string>> = {
	en: "blank",
	es: "espacio en blanco",
};

/** The word read-aloud says for an answer blank in `locale`, or null for none. */
export const answerBlankWordOf = (locale: string): string | null =>
	ANSWER_BLANK_WORDS[locale.trim().toLowerCase().split(/[-_]/)[0] ?? ""] ??
	null;

/**
 * Whether `element` is a drawn gap hidden from assistive technology:
 * `<span aria-hidden="true">____</span>`, beside whatever label a screen reader
 * reads instead, or none. Math draws with marks of its own and is read as math.
 */
const isHiddenDrawnGap = (element: Element): boolean =>
	element.getAttribute?.("aria-hidden") === "true" &&
	!element.closest?.(MATH_ELEMENTS) &&
	!flatQuerySelector(element, MATH_ELEMENTS) &&
	sightVisibilityOf(element) === "shown" &&
	isDrawnGap(shownTextOf(element));

/** Whether `element` draws a line under its text. */
const isUnderlined = (element: Element): boolean => {
	if (element.localName === "u") return true;
	if (typeof window === "undefined") return false;
	const style = window.getComputedStyle(element);
	return /underline/.test(style.textDecorationLine || style.textDecoration || "");
};

/** The sibling beside `element`, past empty text, or null. */
const siblingBeside = (element: Element, after: boolean): Node | null => {
	let sibling = after ? element.nextSibling : element.previousSibling;
	while (sibling && sibling.nodeType !== 1 && !sibling.textContent) {
		sibling = after ? sibling.nextSibling : sibling.previousSibling;
	}
	return sibling;
};

/** Whether markup around `element` in its line draws a line under it. */
const isUnderlinedAround = (element: Element): boolean => {
	for (
		let around = element.parentElement;
		around && !isOwnLine(around);
		around = around.parentElement
	) {
		if (isUnderlined(around)) return true;
	}
	return false;
};

/**
 * Whether an underline under `element`'s space runs on an underline around or
 * beside it, as an editor leaves one past an underlined word:
 * `<u>unable</u><u> </u>`.
 */
const continuesUnderline = (element: Element): boolean =>
	isUnderlinedAround(element) ||
	[true, false].some((after) => {
		const sibling = siblingBeside(element, after);
		return (
			sibling?.nodeType === 1 &&
			!!sibling.textContent?.trim() &&
			isUnderlined(sibling as Element)
		);
	});

/**
 * Whether `element` is an answer blank drawn as a line under space, within a
 * line of text: `<u>&nbsp;&nbsp;&nbsp;</u>`, two spaces or more, which no
 * underline around or beside it runs on to; or an inline box with a bottom
 * border and only space in it. Markup in the space lays out within the line,
 * as in `<u><b>&nbsp;&nbsp;</b></u>`. One underlined space is what an editor
 * leaves between words.
 */
const isLineUnderSpace = (element: Element): boolean => {
	if (typeof window === "undefined" || element.textContent?.trim()) return false;
	if (
		element.matches?.(SHOWS_NO_TEXT) ||
		element.closest?.(MATH_ELEMENTS) ||
		Array.from(element.querySelectorAll("*")).some(
			(inside) => inside.matches(`${SHOWS_NO_TEXT}, ${MATH_ELEMENTS}`) || isOwnLine(inside),
		)
	) {
		return false;
	}
	const style = window.getComputedStyle(element);
	const display = displayOf(element);
	if (!display.startsWith("inline")) return false;
	const bordered =
		!["", "none", "hidden"].includes(style.borderBottomStyle) &&
		Number.parseFloat(style.borderBottomWidth || "0") > 0;
	// A box has a width of its own; an inline line draws under the space in it.
	if (bordered && display !== "inline") return true;
	if (!bordered && !isUnderlined(element)) return false;
	return (element.textContent?.length ?? 0) >= 2 && !continuesUnderline(element);
};

/** The counterpart of `element` when it is a screen-reader alternate. */
const screenReaderAlternateCounterpart = (element: Element): Element | null => {
	// Inside `aria-hidden`, no screen reader says it.
	if (element.parentElement?.closest?.('[aria-hidden="true"]')) return null;
	if (ttsVisibilityOf(element) !== "visually-hidden") return null;
	return hiddenTextCounterpartOf(element);
};

/**
 * Whether `element` is a screen-reader alternate, which read-aloud speaks in
 * place of its counterpart: read-aloud says what a screen reader says.
 */
export const isScreenReaderAlternate = (element: Element): boolean =>
	screenReaderAlternateCounterpart(element) !== null;

const isInScreenReaderAlternate = (node: Node): boolean => {
	let current = flatTreeParentElement(node);
	while (current) {
		if (isScreenReaderAlternate(current)) return true;
		current = flatTreeParentElement(current);
	}
	return false;
};

/** Where the character at `index` of a spoken text was read from, if known. */
export type TextSource = (
	index: number,
) => { node: Text; offset: number } | undefined;

/**
 * Whether `text` from `start` to `end` was read from screen-reader alternates
 * alone, each character from where `sourceAt` places it.
 */
export const readsScreenReaderAlternate = (
	text: string,
	sourceAt: TextSource,
): ((start: number, end: number) => boolean) => {
	const inAlternate = new Map<Text, boolean>();
	return (start, end) => {
		for (let index = start; index < end; index++) {
			if (/\s/.test(text[index])) continue;
			const source = sourceAt(index);
			if (!source || source.node.data[source.offset] !== text[index]) {
				return false;
			}
			let alternate = inAlternate.get(source.node);
			if (alternate === undefined) {
				alternate = isInScreenReaderAlternate(source.node);
				inAlternate.set(source.node, alternate);
			}
			if (!alternate) return false;
		}
		return true;
	};
};

/**
 * `parts`, each prefixed with a space, as `normalizeTextForSpeech` normalizes
 * them, with where each kept character came from.
 */
export const normalizeTextPartsWithMap = (
	parts: ReadonlyArray<{ node: Text; start: number; text: string }>,
): { text: string; map: NormalizedTextMap } => {
	let text = "";
	const map: NormalizedTextMap = new Map();
	let pendingSpace = false;
	for (const part of parts) {
		pendingSpace = true;
		for (let index = 0; index < part.text.length; index++) {
			const character = part.text[index];
			if (/\s/.test(character)) {
				pendingSpace = true;
				continue;
			}
			if (
				pendingSpace &&
				text &&
				!closesPrecedingWord(character, part.text[index + 1])
			) {
				text += " ";
			}
			pendingSpace = false;
			map.set(text.length, { node: part.node, offset: part.start + index });
			text += character;
		}
	}
	return { text, map };
};

/**
 * Whether read-aloud skips `node` for being hidden: it is in content hidden from
 * sight, unless only a screen-reader alternate hides it from sight.
 */
const isNodeHiddenFromSpeech = (node: Node, root?: Element | null): boolean => {
	let current =
		node.nodeType === 1 ? (node as Element) : flatTreeParentElement(node);
	while (current) {
		const visibility = ttsVisibilityOf(current);
		if (visibility === "removed") return true;
		if (
			visibility === "visually-hidden" &&
			!screenReaderAlternateCounterpart(current)
		) {
			return true;
		}
		if (root && current === root) break;
		current = flatTreeParentElement(current);
	}
	return false;
};

/**
 * `range` widened over the visible counterpart of any screen-reader alternate it
 * starts or ends in, so a highlight of the alternate's words, which are clipped
 * out of sight, paints the text they are read in place of. Any other range is
 * returned as it is, and so is this one when it cannot be widened: a highlight
 * that fails must not stop the reading.
 */
export const rangeShowingScreenReaderAlternates = (range: Range): Range => {
	const pairAround = (node: Node | null): [Element, Element] | null => {
		let current = !node
			? null
			: node.nodeType === 1
				? (node as Element)
				: flatTreeParentElement(node);
		while (current) {
			const counterpart = screenReaderAlternateCounterpart(current);
			if (counterpart) {
				return counterpart === current.previousElementSibling
					? [counterpart, current]
					: [current, counterpart];
			}
			current = flatTreeParentElement(current);
		}
		return null;
	};
	try {
		const startPair = pairAround(range.startContainer);
		const endPair = pairAround(range.endContainer);
		if (!startPair && !endPair) return range;
		const widened = range.cloneRange();
		if (startPair) widened.setStartBefore(startPair[0]);
		if (endPair) widened.setEndAfter(endPair[1]);
		return widened;
	} catch {
		return range;
	}
};

/**
 * Marks content that must be shown but never spoken — items where reading *is*
 * the construct, such as decoding and spelling, where speaking the node hands
 * over the answer.
 *
 * Not a PNP field: `prohibitedSupports` is the learner declining a support, while
 * this is the item saying "not here, for anyone", so it overrides an entitlement
 * rather than yielding to it.
 *
 * Shape follows QTI 3's `data-qti-suppress-tts` — an attribute on the content
 * element, single-valued, vocabulary below. Element placement is what makes it
 * work on undocked nodes and enforceable in the selection read-aloud path, which
 * consults no catalog. The name follows PIE's `data-tts-*` family, and PIE reads
 * only this spelling; importers map QTI's.
 */
export const TTS_SUPPRESS_ATTRIBUTE = "data-tts-suppress";

const SUPPRESSES_COMPUTER_READ_ALOUD = new Set(["computer-read-aloud", "all"]);
// `screen-reader` is in the vocabulary but is not ours: it asks the delivery
// engine to hide the node from assistive technology, which is the host's job
// (and is what `aria-hidden` above already covers on the way in). A node marked
// only `screen-reader` is still legitimately machine-read aloud.
const SUPPRESS_VALUES = new Set([
	...SUPPRESSES_COMPUTER_READ_ALOUD,
	"screen-reader",
]);
const warnedSuppressValues = new Set<string>();

/**
 * Whether this element forbids machine read-aloud of itself and its subtree.
 *
 * Unrecognized and empty values suppress rather than pass through, and say so once
 * per distinct value: a typo that fell through would speak a word the item was
 * measuring, invalidating the score with no visible symptom, whereas
 * over-suppressing only withholds speech an author had already marked as withheld.
 */
export const isElementSuppressedForTTS = (element: Element): boolean => {
	const raw = element.getAttribute?.(TTS_SUPPRESS_ATTRIBUTE);
	if (raw === null || raw === undefined) return false;
	const value = raw.trim().toLowerCase();
	if (SUPPRESSES_COMPUTER_READ_ALOUD.has(value)) return true;
	if (SUPPRESS_VALUES.has(value)) return false;
	if (!warnedSuppressValues.has(value)) {
		warnedSuppressValues.add(value);
		console.warn(
			`[tts] ${TTS_SUPPRESS_ATTRIBUTE}="${raw}" is not one of ${Array.from(
				SUPPRESS_VALUES,
			).join(
				", ",
			)}; suppressing read-aloud for this content anyway, because a suppression attribute that fails open would leak the answer to items where reading is the construct. Correct the value to silence this.`,
		);
	}
	return true;
};

export const isNodeSuppressedForTTS = (
	node: Node,
	root?: Element | null,
): boolean => {
	// Through shadow hosts as well: suppression on a host covers its shadow tree.
	let current =
		node.nodeType === 1 ? (node as Element) : flatTreeParentElement(node);
	while (current) {
		if (isElementSuppressedForTTS(current)) return true;
		if (root && current === root) break;
		current = flatTreeParentElement(current);
	}
	return false;
};

/**
 * The predicate every speech-producing path filters on: hidden *or* suppressed,
 * where a screen-reader alternate, hidden from sight only to be read, is not
 * hidden.
 *
 * Kept distinct from `isNodeHiddenForTTS`, which stays a question about
 * visibility — suppressed content is visible on purpose, an alternate is out of
 * sight on purpose, and the highlight geometry resolvers that ask "can the
 * candidate see this" must keep getting the visibility answer rather than this
 * one.
 */
export const isNodeExcludedFromSpeech = (
	node: Node,
	root?: Element | null,
): boolean =>
	isNodeHiddenFromSpeech(node, root) || isNodeSuppressedForTTS(node);

/**
 * Text of a range with the parts that must not be spoken removed.
 *
 * `Range.toString()` is not usable for speech: it is pure character extraction
 * and honours no DOM filter at all, so it happily returns suppressed — and
 * hidden — text. The selection read-aloud path is a text-in path rather than a
 * DOM walk, which makes this the only place its content can be filtered.
 *
 * `filtered` reports whether anything was dropped, so a caller can tell "the
 * candidate selected nothing speakable" apart from "the candidate selected
 * nothing".
 */
export const collectRangeTextForSpeech = (
	range: Range,
	root: Element,
): { text: string; filtered: boolean } => {
	if (
		typeof (range as { intersectsNode?: unknown }).intersectsNode !== "function"
	) {
		// Degraded, and deliberately not silent about the difference: callers still
		// enforce whole-selection suppression from the range's common ancestor, so
		// the construct guard holds even here. What is lost is per-node filtering
		// of a selection that only partly overlaps suppressed content.
		return { text: range.toString(), filtered: false };
	}
	const parts: string[] = [];
	let filtered = false;
	for (const textNode of flatTreeTextNodes(root)) {
		if (rangeIntersectsComposedNode(range, textNode)) {
			if (isNodeExcludedFromSpeech(textNode, root)) {
				filtered = true;
			} else {
				parts.push(textInRange(textNode, range));
			}
		}
	}
	return { text: parts.join(""), filtered };
};

/** The part of `textNode`'s text that `range` holds, for a node it intersects. */
export const textInRange = (textNode: Text, range: Range): string => {
	const raw = speakableTextOf(textNode);
	const start = textNode === range.startContainer ? range.startOffset : 0;
	const end = textNode === range.endContainer ? range.endOffset : raw.length;
	return raw.slice(start, end);
};

/**
 * Whether `range` holds all of `element`'s speakable text: its first and last
 * speakable characters, which a contiguous range holding both holds everything
 * between. An element with no speakable text, an image for one, is held when the
 * range touches it, since no part of it can be selected alone.
 */
export const rangeHoldsSpeakableElement = (
	range: Range,
	element: Element,
	root?: Element | null,
): boolean => {
	let first: { node: Text; offset: number } | null = null;
	let last: { node: Text; offset: number } | null = null;
	for (const textNode of flatTreeTextNodes(element)) {
		if (isNodeExcludedFromSpeech(textNode, root)) continue;
		const raw = speakableTextOf(textNode);
		const firstOffset = raw.search(/\S/);
		if (firstOffset === -1) continue;
		first ??= { node: textNode, offset: firstOffset };
		last = { node: textNode, offset: raw.trimEnd().length - 1 };
	}
	if (!first || !last) return rangeIntersectsComposedNode(range, element);
	return (
		rangeHoldsTextPosition(range, first.node, first.offset) &&
		rangeHoldsTextPosition(range, last.node, last.offset)
	);
};

export const shouldInsertWordBoundarySpace = (
	previousChar: string | null,
	nextChar: string | null,
	options?: TextProcessingOptions,
): boolean => {
	if (!previousChar || !nextChar) return false;
	if (/\s/.test(previousChar) || /\s/.test(nextChar)) return false;
	const mode = options?.boundarySpacingMode ?? "segmenterPreferred";
	if (mode === "none") return false;
	if (mode === "segmenterPreferred") {
		try {
			const Segmenter = globalThis.Intl?.Segmenter;
			if (typeof Segmenter === "function") {
				const segmenter = new Segmenter(options?.locale, {
					granularity: "word",
				});
				const segments = Array.from(
					segmenter.segment(`${previousChar}${nextChar}`),
				);
				const wordLikeCount = segments.filter(
					(segment) =>
						(segment as { isWordLike?: boolean }).isWordLike !== false &&
						segment.segment.trim().length > 0,
				).length;
				if (wordLikeCount >= 2) return true;
			}
		} catch {
			// Fall back to alnum heuristics below.
		}
	}
	const prevIsAlnum = /[A-Za-z0-9]/.test(previousChar);
	const nextIsAlnum = /[A-Za-z0-9]/.test(nextChar);
	return prevIsAlnum && nextIsAlnum;
};

/** Whether `node` is a `<br>`. */
export const isLineBreakElement = (node: Node): boolean =>
	node.nodeType === 1 && (node as Element).localName?.toLowerCase() === "br";

/** An element's authored `data-tts-break-ms` pause, when it is a positive number. */
export const explicitBreakMsOf = (element: Element): number | null => {
	const ms = Number(element.getAttribute?.("data-tts-break-ms"));
	return Number.isFinite(ms) && ms > 0 ? ms : null;
};

/**
 * The pause `element` stands for when it holds no spoken text, and how many
 * answer blanks it draws: its `data-tts-break-ms`, an authored pause, which
 * `data-tts-blank` marks an answer blank, as an interaction's empty response
 * slot is; or the pause of an answer blank drawn as a line under space or
 * hidden from assistive technology. Null when it is no such pause, or is
 * hidden or suppressed.
 */
export const silentBreakOf = (
	element: Element,
	root: Element,
): { ms: number; blanks: number } | null => {
	const explicit = explicitBreakMsOf(element);
	const marked = element.hasAttribute?.("data-tts-blank") ?? false;
	// A response slot hidden from assistive technology, beside the label a
	// screen reader reads, is read aloud as a blank while it shows no answer.
	if (marked && element.getAttribute("aria-hidden") === "true") {
		return isHiddenFromReadAloudAbove(element, root) ||
			withoutDrawnGaps(shownTextOf(element)).trim()
			? null
			: { ms: explicit ?? DRAWN_BLANK_BREAK_MS, blanks: 1 };
	}
	if (explicit !== null || marked) {
		return isNodeExcludedFromSpeech(element, root) ||
			holdsSpokenText(element, root)
			? null
			: { ms: explicit ?? DRAWN_BLANK_BREAK_MS, blanks: marked ? 1 : 0 };
	}
	if (isLineUnderSpace(element)) {
		if (isNodeExcludedFromSpeech(element, root)) return null;
		return {
			ms: DRAWN_BLANK_BREAK_MS,
			blanks: fillsLineAlone(element) ? 0 : 1,
		};
	}
	if (!isHiddenDrawnGap(element) || isHiddenFromReadAloudAbove(element, root)) {
		return null;
	}
	// One hidden element may draw several blanks, as `___, ___` does.
	return {
		ms: DRAWN_BLANK_BREAK_MS,
		blanks: fillsLineAlone(element)
			? 0
			: Math.max(1, drawnGapRunsOf(shownTextOf(element)).length),
	};
};

/**
 * Whether what hides `element`, hidden from assistive technology on purpose, from
 * read-aloud is above it, or it is hidden from sight or suppressed.
 */
const isHiddenFromReadAloudAbove = (element: Element, root: Element): boolean => {
	const parent = flatTreeParentElement(element);
	return (
		!parent ||
		sightVisibilityOf(element) !== "shown" ||
		isNodeExcludedFromSpeech(parent, root) ||
		isNodeSuppressedForTTS(element, root)
	);
};

/** The pause {@link silentBreakOf} finds, in milliseconds, or null. */
export const silentBreakMsOf = (element: Element, root: Element): number | null =>
	silentBreakOf(element, root)?.ms ?? null;

/** Whether `element` holds text read-aloud speaks. */
export const holdsSpokenText = (element: Element, root: Element): boolean => {
	let holds = false;
	walkFlatTree(element, (node) => {
		if (
			node.nodeType === 3 &&
			!!speakableTextOf(node as Text).trim() &&
			!isNodeExcludedFromSpeech(node, root)
		) {
			holds = true;
			return "stop";
		}
		return undefined;
	});
	return holds;
};

/**
 * The punctuation that closes what comes before it, which a pause before it
 * would leave to be spoken on its own: `going to [blank].` reads the period with
 * "going to", then pauses. A space may come first, but then not a straight
 * quote, which could open what follows. An apostrophe before a letter (`'s`)
 * and a point before a digit (`.5`) belong to what follows.
 */
export const CLOSING_PUNCTUATION_RUN =
	/^(?:(?:[\p{Pe}".,!?;:…。，、！？；：]|[\p{Pf}'](?!\p{L}))+|\s+(?:[\p{Pe}.,!?;:…。，、！？；：]|\p{Pf}(?!\p{L}))+)(?!\p{Nd})/u;

const SENTENCE_OR_CLAUSE_MARK = /^[.,!?;:…。，、！？；：]$/u;

/**
 * Whether the space before `character` goes unspoken. Sentence and clause
 * punctuation closes the word before it, as in `wild [blank] .`, which a voice
 * given ` .` reads as "dot" (PIE-1821). A point before a digit (`.5`) belongs to
 * the number after it.
 */
const closesPrecedingWord = (
	character: string,
	next: string | undefined,
): boolean =>
	SENTENCE_OR_CLAUSE_MARK.test(character) &&
	!(next !== undefined && /\p{Nd}/u.test(next));

export type FlatTreeBreakEntry<TNode extends Node> = {
	node: TNode;
	afterLineBreak: boolean;
	breakMsBefore: number;
	/** How many answer blanks the content draws stand before the node. */
	blanksBefore: number;
};

/** The entries, and the answer blanks drawn after the last of them. */
export type FlatTreeBreakEntries<TNode extends Node> = Array<
	FlatTreeBreakEntry<TNode>
> & { blanksAfter: number };

/**
 * `root`'s text nodes in rendering order, each with what stands between it and
 * the text node before it: whether a spoken `<br>` (one neither hidden nor
 * suppressed) does, and the longest `data-tts-break-ms` pause of a spoken
 * element that holds no spoken text, such as an empty answer blank.
 *
 * Neither has text, so a walk of text nodes alone joins what they separate:
 * `food.<br>What` reads `food.What`, which a voice speaks as "food dot what",
 * and `going to <span data-tts-break-ms="600"></span> the car` reads straight
 * through the blank. An element with a pause that does hold spoken text pauses
 * where that text begins, as a block does. Callers that skip a text node carry
 * what stood before it on to the next one.
 *
 * An element in `atoms`, such as an equation spoken as one chunk, stands in
 * the order in place of its text nodes: MathJax output may hold no text node
 * that is spoken.
 */
export function flatTreeTextNodesWithBreaks(
	root: Element,
): FlatTreeBreakEntries<Text>;
export function flatTreeTextNodesWithBreaks(
	root: Element,
	atoms: ReadonlySet<Element>,
): FlatTreeBreakEntries<Text | Element>;
export function flatTreeTextNodesWithBreaks(
	root: Element,
	atoms?: ReadonlySet<Element>,
): FlatTreeBreakEntries<Text | Element> {
	const entries: Array<FlatTreeBreakEntry<Text | Element>> = [];
	let afterLineBreak = false;
	let breakMsBefore = 0;
	let blanksBefore = 0;
	walkFlatTree(root, (node) => {
		if (node.nodeType === 3 || atoms?.has(node as Element)) {
			entries.push({
				node: node as Text | Element,
				afterLineBreak,
				breakMsBefore,
				blanksBefore,
			});
			afterLineBreak = false;
			breakMsBefore = 0;
			blanksBefore = 0;
			return node.nodeType === 3 ? undefined : "skip";
		}
		if (node.nodeType !== 1) return undefined;
		if (isLineBreakElement(node)) {
			if (!isNodeExcludedFromSpeech(node, root)) afterLineBreak = true;
			return undefined;
		}
		const silent = silentBreakOf(node as Element, root);
		if (silent !== null) {
			breakMsBefore = Math.max(breakMsBefore, silent.ms);
			blanksBefore += silent.blanks;
			return "skip";
		}
		return undefined;
	});
	return Object.assign(entries, { blanksAfter: blanksBefore });
}

export const collectVisibleTextAndMap = (
	element: Element,
	options?: TextProcessingOptions,
): { text: string; map: NormalizedTextMap } => {
	const map: NormalizedTextMap = new Map();
	if (typeof document === "undefined") {
		return { text: "", map };
	}
	const outChars: string[] = [];
	let outPos = 0;
	let inLeadingWhitespace = true;
	let lastCharWasWhitespace = false;
	let lastMapped: { node: Text; offset: number } | null = null;
	let previousVisibleChar: string | null = null;
	// A `<br>` or an empty pause before this text, which reads as a space
	// between the words it separates; punctuation after a pause joins the word
	// before it.
	let pendingLineBreak = false;
	let pendingPause = false;

	for (const {
		node: textNode,
		afterLineBreak,
		breakMsBefore,
	} of flatTreeTextNodesWithBreaks(element)) {
		pendingLineBreak ||= afterLineBreak;
		pendingPause ||= breakMsBefore > 0;
		const parent = flatTreeParentElement(textNode);
		if (parent && !isNodeExcludedFromSpeech(textNode, element)) {
			const raw = speakableTextOf(textNode);
			const firstVisibleMatch = raw.match(/\S/);
			const firstVisibleChar = firstVisibleMatch ? firstVisibleMatch[0] : null;
			const breaksLine =
				firstVisibleChar !== null &&
				(pendingLineBreak ||
					(pendingPause && !CLOSING_PUNCTUATION_RUN.test(raw)));
			pendingLineBreak = false;
			pendingPause = false;

			if (
				!inLeadingWhitespace &&
				!lastCharWasWhitespace &&
				(breaksLine ||
					shouldInsertWordBoundarySpace(
						previousVisibleChar,
						firstVisibleChar,
						options,
					))
			) {
				outChars.push(" ");
				if (lastMapped) {
					map.set(outPos, lastMapped);
				}
				outPos++;
				lastCharWasWhitespace = true;
			}

			for (let i = 0; i < raw.length; i++) {
				const ch = raw[i];
				const isWhitespace = /\s/.test(ch);

				if (inLeadingWhitespace) {
					if (!isWhitespace) {
						inLeadingWhitespace = false;
						outChars.push(ch);
						map.set(outPos, { node: textNode, offset: i });
						lastMapped = { node: textNode, offset: i };
						outPos++;
						lastCharWasWhitespace = false;
						previousVisibleChar = ch;
					}
				} else if (isWhitespace) {
					if (!lastCharWasWhitespace) {
						outChars.push(" ");
						map.set(outPos, { node: textNode, offset: i });
						lastMapped = { node: textNode, offset: i };
						outPos++;
					}
					lastCharWasWhitespace = true;
				} else {
					if (
						lastCharWasWhitespace &&
						outChars[outChars.length - 1] === " " &&
						closesPrecedingWord(ch, raw[i + 1])
					) {
						outChars.pop();
						outPos--;
						map.delete(outPos);
					}
					outChars.push(ch);
					map.set(outPos, { node: textNode, offset: i });
					lastMapped = { node: textNode, offset: i };
					outPos++;
					lastCharWasWhitespace = false;
					previousVisibleChar = ch;
				}
			}
		}
	}

	const text = outChars.join("").trimEnd();
	while (map.has(text.length)) {
		map.delete(text.length);
	}
	return { text, map };
};
