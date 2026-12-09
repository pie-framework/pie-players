/**
 * Text in an anonymous box: a run of text that a flex or grid container wraps
 * as an item of its own, or inline content that a block container wraps beside
 * block-level children. Safari 26 and older paint no `::highlight()` on that
 * text (https://bugs.webkit.org/show_bug.cgi?id=307455), while an element's own
 * background paints in every engine. So where a range covers all the text of
 * the element generating such a box, the highlight coordinator marks the
 * element in place of the range, which paints the same text everywhere.
 *
 * A range over part of that text keeps its range: marking the element would
 * also paint the text the range leaves out.
 */

import {
	flatTextContent,
	flatTreeChildNodes,
	flatTreeParentElement,
} from "./tts/flat-tree.js";

const ELEMENT_NODE = 1;
const TEXT_NODE = 3;

const computedStyleOf = (element: Element): CSSStyleDeclaration | null => {
	try {
		return getComputedStyle(element);
	} catch {
		return null;
	}
};

const displayOf = (element: Element): string =>
	computedStyleOf(element)?.display ?? "";

const isFlexOrGrid = (display: string): boolean =>
	/(?:^|[\s-])(?:flex|grid)$/.test(display) ||
	/^-webkit-(?:inline-)?box$/.test(display);

/** A child laid out as a block of its own in its parent's flow. */
const isInFlowBlockLevel = (element: Element): boolean => {
	const style = computedStyleOf(element);
	const display = style?.display ?? "";
	if (!display || display === "none" || display === "contents") return false;
	if (/inline|^ruby|^table-/.test(display)) return false;
	if (style?.position === "absolute" || style?.position === "fixed") {
		return false;
	}
	return !style?.float || style.float === "none";
};

/** Whether `element` lays out a block-level child, looking through `display: contents`. */
const hasInFlowBlockChild = (element: Element): boolean =>
	flatTreeChildNodes(element).some((child) => {
		if (child.nodeType !== ELEMENT_NODE) return false;
		const childElement = child as Element;
		return displayOf(childElement) === "contents"
			? hasInFlowBlockChild(childElement)
			: isInFlowBlockLevel(childElement);
	});

/**
 * The element whose box holds `node`: its nearest flat-tree ancestor that
 * generates a box, so `display: contents` elements and slots are looked through.
 */
const boxParentOf = (node: Node): Element | null => {
	let element = flatTreeParentElement(node);
	while (element && displayOf(element) === "contents") {
		element = flatTreeParentElement(element);
	}
	return element;
};

/** Whether `node` renders inside `element`, slots included. */
const flatTreeContains = (element: Element, node: Node): boolean => {
	for (let current = flatTreeParentElement(node); current; ) {
		if (current === element) return true;
		current = flatTreeParentElement(current);
	}
	return false;
};

const normalizedText = (text: string): string =>
	text.replace(/\s+/g, " ").trim();

/**
 * The element to mark in place of `range`: the element whose box holds the
 * range's text in an anonymous box, when the range covers all of that
 * element's text. Null for every other range, which keeps painting as a range.
 */
export const anonymousBoxOwner = (range: Range): Element | null => {
	const start = range.startContainer;
	if (start.nodeType !== TEXT_NODE) return null;
	const owner = boxParentOf(start);
	if (!owner) return null;
	if (!isFlexOrGrid(displayOf(owner)) && !hasInFlowBlockChild(owner)) {
		return null;
	}
	if (!flatTreeContains(owner, range.endContainer)) return null;
	const text = normalizedText(range.toString());
	if (!text || text !== normalizedText(flatTextContent(owner))) return null;
	return owner;
};
