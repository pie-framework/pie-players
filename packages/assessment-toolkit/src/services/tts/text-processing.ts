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
 * A gap drawn in text: a run of underscores or dashes, spaces between them
 * allowed (`_____`, `---`, `_ _ _`), or brackets holding only such a run or
 * space (`( )`, `（　）`, `( ___ )`). Unicode classes, so every script's marks
 * count: connector punctuation such as `＿`, dash punctuation such as `－`,
 * opening and closing punctuation. In a sentence a run takes three marks, or
 * two when one is a connector: two dashes are punctuation, as in `5 - -3`,
 * `It was--` or Chinese `——`, and brackets around one, as in `(-)`, name a
 * key.
 */
const DRAWN_GAP_CANDIDATE =
	/[\p{Pc}\p{Pd}](?:\s*[\p{Pc}\p{Pd}])+|\p{Ps}[\s\p{Pc}\p{Pd}]+\p{Pe}/gu;

const drawsGap = (run: string): boolean => {
	const marks = run.match(/[\p{Pc}\p{Pd}]/gu)?.length ?? 0;
	return marks === 0 || marks >= 3 || (marks === 2 && /\p{Pc}/u.test(run));
};

/** The `[start, end)` of each drawn gap in visible `text`. */
export const drawnGapRunsOf = (text: string): Array<[number, number]> =>
	Array.from(text.matchAll(DRAWN_GAP_CANDIDATE))
		.filter((match) => drawsGap(match[0]))
		.map((match) => [match.index, match.index + match[0].length]);

/**
 * Whether `shown`, in an element of its own, is only a drawn gap: two or more
 * underscores or dashes, or brackets around space, and the punctuation drawn
 * with them, as in `_____.` or `——`. Alone in an element, two marks are no
 * dash in a sentence; one alone, such as a hyphen-minus with an `sr-only`
 * "minus" beside it, is a sign.
 */
export const isDrawnGap = (shown: string): boolean =>
	/^[\s\p{P}]+$/u.test(shown) &&
	((shown.match(/[\p{Pc}\p{Pd}]/gu)?.length ?? 0) >= 2 ||
		/\p{Ps}\s+\p{Pe}/u.test(shown));

/**
 * `textNode`'s text as read-aloud reads it: each drawn gap's marks as spaces,
 * so a voice never names them ("underscore") and every offset still indexes
 * the node. Read-aloud pauses at the gap instead.
 */
export const speakableTextOf = (textNode: Text): string => {
	const raw = textNode.textContent || "";
	if (!/[\p{Pc}\p{Pd}\p{Ps}]/u.test(raw)) return raw;
	return raw.replace(DRAWN_GAP_CANDIDATE, (run) =>
		drawsGap(run) ? " ".repeat(run.length) : run,
	);
};

/**
 * The pause read-aloud takes at an answer blank it sees drawn: as long as an
 * empty answer blank's `data-tts-break-ms`. A screen reader says the blank's
 * label, such as `(blank)`; read-aloud says neither the label nor the marks.
 */
export const DRAWN_BLANK_BREAK_MS = 600;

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
			if (pendingSpace && text) text += " ";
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
 * The pause `element` stands for when it holds no spoken text: its
 * `data-tts-break-ms`, such as an empty answer blank's, or the pause of an
 * answer blank drawn hidden from assistive technology. Null when it is no such
 * pause, or is hidden or suppressed.
 */
export const silentBreakMsOf = (
	element: Element,
	root: Element,
): number | null => {
	const explicit = explicitBreakMsOf(element);
	if (explicit !== null) {
		return isNodeExcludedFromSpeech(element, root) ||
			holdsSpokenText(element, root)
			? null
			: explicit;
	}
	if (!isHiddenDrawnGap(element)) return null;
	// The gap is hidden from assistive technology on purpose; what hides it from
	// read-aloud is above it.
	const parent = flatTreeParentElement(element);
	return parent &&
		!isNodeExcludedFromSpeech(parent, root) &&
		!isNodeSuppressedForTTS(element, root)
		? DRAWN_BLANK_BREAK_MS
		: null;
};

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

export type FlatTreeBreakEntry<TNode extends Node> = {
	node: TNode;
	afterLineBreak: boolean;
	breakMsBefore: number;
};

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
): Array<FlatTreeBreakEntry<Text>>;
export function flatTreeTextNodesWithBreaks(
	root: Element,
	atoms: ReadonlySet<Element>,
): Array<FlatTreeBreakEntry<Text | Element>>;
export function flatTreeTextNodesWithBreaks(
	root: Element,
	atoms?: ReadonlySet<Element>,
): Array<FlatTreeBreakEntry<Text | Element>> {
	const entries: Array<FlatTreeBreakEntry<Text | Element>> = [];
	let afterLineBreak = false;
	let breakMsBefore = 0;
	walkFlatTree(root, (node) => {
		if (node.nodeType === 3 || atoms?.has(node as Element)) {
			entries.push({
				node: node as Text | Element,
				afterLineBreak,
				breakMsBefore,
			});
			afterLineBreak = false;
			breakMsBefore = 0;
			return node.nodeType === 3 ? undefined : "skip";
		}
		if (node.nodeType !== 1) return undefined;
		if (isLineBreakElement(node)) {
			if (!isNodeExcludedFromSpeech(node, root)) afterLineBreak = true;
			return undefined;
		}
		const breakMs = silentBreakMsOf(node as Element, root);
		if (breakMs !== null) {
			breakMsBefore = Math.max(breakMsBefore, breakMs);
			return "skip";
		}
		return undefined;
	});
	return entries;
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
