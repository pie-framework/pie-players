/**
 * Keyboard selection: a caret the learner moves through a content region with
 * the keyboard, extending a selection from it with Shift.
 *
 * Browsers extend a selection with Shift+Arrow in non-editable content only with
 * caret browsing on, and draw no caret there. `Selection.modify` moves and
 * extends a selection in non-editable content in Chromium, Firefox and WebKit
 * alike, so the keys map onto it here and the strip paints the caret.
 *
 * Content can render into open shadow roots, where Chromium and WebKit report a
 * selection's ends retargeted to the host. The caret is read through
 * `getComposedRanges` there, with `Selection.direction` telling which end the
 * learner is moving.
 */

import {
	flatTreeParentElement,
	walkFlatTree,
} from "@pie-players/pie-assessment-toolkit/tools/registration";

/** One `Selection.modify` call. */
export interface CaretMove {
	alter: "move" | "extend";
	direction: "left" | "right" | "forward" | "backward";
	granularity: "character" | "word" | "line" | "lineboundary";
}

export interface CaretKey {
	key: string;
	shiftKey?: boolean;
	altKey?: boolean;
	ctrlKey?: boolean;
	metaKey?: boolean;
}

/**
 * The caret move a key asks for, or `null` for a key keyboard selection leaves
 * alone.
 *
 * The modifiers follow the platform's text editing: Option moves by word and
 * Command to a line's ends on Apple keyboards, Control moves by word elsewhere.
 * Left and Right are visual, so they follow the text in right-to-left content.
 */
export function caretMoveFor(
	event: CaretKey,
	applePlatform: boolean,
): CaretMove | null {
	const wordModifier = applePlatform ? event.altKey : event.ctrlKey;
	const lineModifier = applePlatform && event.metaKey === true;
	const unclaimedModifier = applePlatform
		? event.ctrlKey
		: event.altKey || event.metaKey;
	if (unclaimedModifier) return null;
	const alter = event.shiftKey ? "extend" : "move";

	switch (event.key) {
		case "ArrowLeft":
		case "ArrowRight": {
			if (wordModifier && lineModifier) return null;
			return {
				alter,
				direction: event.key === "ArrowLeft" ? "left" : "right",
				granularity: lineModifier
					? "lineboundary"
					: wordModifier
						? "word"
						: "character",
			};
		}
		case "ArrowUp":
		case "ArrowDown":
			if (wordModifier || lineModifier) return null;
			return {
				alter,
				direction: event.key === "ArrowUp" ? "backward" : "forward",
				granularity: "line",
			};
		case "Home":
		case "End":
			if (wordModifier || lineModifier) return null;
			return {
				alter,
				direction: event.key === "Home" ? "backward" : "forward",
				granularity: "lineboundary",
			};
		default:
			return null;
	}
}

type NavigatorLike = {
	platform?: string;
	userAgentData?: { platform?: string };
};

/** Whether the keyboard follows Apple's editing modifiers, iPad included. */
export function isApplePlatform(nav?: NavigatorLike): boolean {
	const source =
		nav ??
		(typeof navigator === "undefined"
			? undefined
			: (navigator as Navigator & NavigatorLike));
	const platform = source?.userAgentData?.platform || source?.platform || "";
	return /mac|iphone|ipad|ipod|ios/i.test(platform);
}

/** A position in the DOM, as a selection's ends are given. */
export interface CaretPoint {
	node: Node;
	offset: number;
}

export interface SelectionEnds {
	anchor: CaretPoint;
	/** The end the keys move; where the caret is painted. */
	focus: CaretPoint;
}

type ComposedRangesSelection = Selection & {
	getComposedRanges?: (...args: unknown[]) => StaticRange[];
	direction?: string;
};

/** Open shadow roots at any depth under `root`. */
export function openShadowRootsWithin(root: Element): ShadowRoot[] {
	const roots: ShadowRoot[] = [];
	const visit = (element: Element) => {
		const shadow = element.shadowRoot;
		if (shadow) {
			roots.push(shadow);
			for (const child of Array.from(shadow.children)) visit(child);
		}
		for (const child of Array.from(element.children)) visit(child);
	};
	visit(root);
	return roots;
}

/** The shadow roots `node` sits in, innermost first. */
const shadowRootsAround = (node: Node): ShadowRoot[] => {
	const roots: ShadowRoot[] = [];
	for (let root = node.getRootNode(); root instanceof ShadowRoot; root = root.host.getRootNode()) {
		roots.push(root);
	}
	return roots;
};

/**
 * The selection's anchor and focus as the nodes that hold them, also when they
 * lie in open shadow roots under `region` or `region` itself lies in one.
 */
export function readSelectionEnds(
	selection: Selection,
	region: Element,
): SelectionEnds | null {
	if (selection.rangeCount === 0) return null;
	const composed = composedRangeWithin(
		selection as ComposedRangesSelection,
		region,
	);
	if (composed) {
		const start = { node: composed.startContainer, offset: composed.startOffset };
		const end = { node: composed.endContainer, offset: composed.endOffset };
		return (selection as ComposedRangesSelection).direction === "backward"
			? { anchor: end, focus: start }
			: { anchor: start, focus: end };
	}
	if (!selection.anchorNode || !selection.focusNode) return null;
	return {
		anchor: { node: selection.anchorNode, offset: selection.anchorOffset },
		focus: { node: selection.focusNode, offset: selection.focusOffset },
	};
}

const composedRangeWithin = (
	selection: ComposedRangesSelection,
	region: Element,
): StaticRange | null => {
	const getComposedRanges = selection.getComposedRanges;
	if (typeof getComposedRanges !== "function") return null;
	const shadowRoots = [...shadowRootsAround(region), ...openShadowRootsWithin(region)];
	if (shadowRoots.length === 0) return null;
	try {
		return getComposedRanges.call(selection, { shadowRoots })[0] ?? null;
	} catch {
		// The first shipped signature took the roots as arguments.
		try {
			return getComposedRanges.call(selection, ...shadowRoots)[0] ?? null;
		} catch {
			return null;
		}
	}
};

/** Controls the caret does not start in: their text is a label to activate. */
const CONTROL_SELECTOR =
	'button, select, textarea, option, [role="button"], [contenteditable="true"]';

/**
 * Where the caret starts: the first visible character of text under `region`, in
 * rendering order, outside the controls in {@link CONTROL_SELECTOR}.
 */
export function firstTextPoint(region: Element): CaretPoint | null {
	let found: CaretPoint | null = null;
	walkFlatTree(region, (node) => {
		if (node.nodeType === Node.ELEMENT_NODE) {
			return (node as Element).matches(CONTROL_SELECTOR) ? "skip" : undefined;
		}
		if (node.nodeType !== Node.TEXT_NODE) return undefined;
		const offset = (node as Text).data.search(/\S/);
		if (offset < 0) return undefined;
		// Rendered, and larger than the 1px box visually hidden text keeps for
		// screen readers: the caret starts where the learner can see it.
		const parent = flatTreeParentElement(node);
		const rects = parent ? Array.from(parent.getClientRects()) : [];
		if (!rects.some((rect) => rect.width > 1 && rect.height > 1)) return undefined;
		found = { node, offset };
		return "stop";
	});
	return found;
}

/** A caret's box in viewport coordinates. */
export interface CaretRect {
	left: number;
	top: number;
	height: number;
}

const toCaretRect = (rect: DOMRect | undefined, edge: "left" | "right") =>
	rect && rect.height > 0
		? { left: edge === "left" ? rect.left : rect.right, top: rect.top, height: rect.height }
		: null;

/**
 * The box a caret at `point` occupies, or `null` when it has none.
 *
 * A collapsed range at a text boundary has no box in some engines, so the
 * character after the point is measured instead, or the one before it.
 */
export function caretRectAt(point: CaretPoint): CaretRect | null {
	const doc = point.node.ownerDocument;
	if (!doc) return null;
	const range = doc.createRange();
	try {
		range.setStart(point.node, point.offset);
		range.collapse(true);
	} catch {
		return null;
	}
	const rects = range.getClientRects();
	const collapsed = toCaretRect(rects[rects.length - 1], "left");
	if (collapsed) return collapsed;

	if (point.node.nodeType === Node.TEXT_NODE) {
		const length = (point.node as Text).length;
		if (point.offset < length) {
			range.setEnd(point.node, point.offset + 1);
			const after = toCaretRect(range.getClientRects()[0], "left");
			if (after) return after;
		}
		if (point.offset > 0) {
			range.setStart(point.node, point.offset - 1);
			range.setEnd(point.node, point.offset);
			const before = range.getClientRects();
			return toCaretRect(before[before.length - 1], "right");
		}
		return null;
	}
	const child =
		point.node.childNodes[point.offset] ??
		point.node.childNodes[point.offset - 1];
	if (!child) return null;
	if (child.nodeType === Node.TEXT_NODE) {
		const atEnd = child !== point.node.childNodes[point.offset];
		return caretRectAt({
			node: child,
			offset: atEnd ? (child as Text).length : 0,
		});
	}
	if (child.nodeType !== Node.ELEMENT_NODE) return null;
	const boxes = (child as Element).getClientRects();
	// After the last child, as Select All leaves the focus, the caret is at its end.
	return child === point.node.childNodes[point.offset]
		? toCaretRect(boxes[0], "left")
		: toCaretRect(boxes[boxes.length - 1], "right");
}

const SCROLL_MARGIN = 8;

const scrollsVertically = (element: Element): boolean => {
	if (element.scrollHeight <= element.clientHeight) return false;
	const overflow = getComputedStyle(element).overflowY;
	return overflow === "auto" || overflow === "scroll" || overflow === "overlay";
};

/**
 * Scroll the scrollers holding `from`, innermost first, then the window, until
 * `rect` is in view. Vertical only: content wraps, so a caret leaves a region's
 * view by line.
 */
export function scrollRectIntoView(rect: CaretRect, from: Node): void {
	let top = rect.top;
	let bottom = rect.top + rect.height;
	for (
		let element = flatTreeParentElement(from);
		element;
		element = flatTreeParentElement(element)
	) {
		if (!scrollsVertically(element)) continue;
		const box = element.getBoundingClientRect();
		const delta =
			top < box.top
				? top - box.top - SCROLL_MARGIN
				: bottom > box.bottom
					? bottom - box.bottom + SCROLL_MARGIN
					: 0;
		if (delta === 0) continue;
		const before = element.scrollTop;
		element.scrollTop = before + delta;
		const moved = element.scrollTop - before;
		top -= moved;
		bottom -= moved;
	}
	const view = from.ownerDocument?.defaultView;
	if (!view) return;
	const delta =
		top < 0
			? top - SCROLL_MARGIN
			: bottom > view.innerHeight
				? bottom - view.innerHeight + SCROLL_MARGIN
				: 0;
	if (delta !== 0) view.scrollBy(0, delta);
}
