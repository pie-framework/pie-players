/**
 * Makes an item player's content container a horizontally scrollable group
 * while its content is wider than it (PIE-1774, WCAG 1.4.10 Reflow).
 *
 * The table and image wrappers give authored tables and images their own
 * sideways scroll, and the section player's panes clip everything else, so any
 * other overwide content — an authored `min-width`, nowrap or preformatted text,
 * a long URL, an element's fixed-width layout — sits past the column's edge,
 * reachable only by Tab. The container is the fallback: a named, focusable
 * group while something in it overflows, a plain block otherwise. A group, where
 * the table and image wrappers are regions, because a page shows several item
 * players, a passage and its question among them, and landmarks need names that
 * tell them apart, which the container's one name cannot.
 *
 * It stays a plain block whenever it can, because a scrolling container clips:
 * `overflow-x: auto` forces `overflow-y` off `visible`. A popup an element
 * positions inside the item and opens past its bottom, a math keypad among them,
 * would be cut off while the container scrolls, so a scrolling container
 * reserves room below its content for every open
 * popup, through the `::after` the item player sizes from
 * {@link POPUP_SPACE_PROPERTY}. The popup is then shown whole, and scrolls
 * sideways with the content when it is wider than the column.
 *
 * Overflow is measured on in-flow boxes and text, never the container's
 * `scrollWidth`, which also counts what an element positions outside itself: an
 * open popup wider than the column would otherwise turn the container into the
 * scroll container that clips it. A descendant that clips or scrolls its own
 * overflow, the table and image wrappers among them, counts as its own box.
 */

import { OVERWIDE_WRAPPER_SELECTOR } from "./overwide-regions.js";
import { clearRegion, isFocused, markRegion } from "./wrap-overwide.js";

const POPUP_POSITIONS = new Set(["absolute", "fixed"]);

/** The container's role while it scrolls. */
export const SCROLLING_ROLE = "group";

/**
 * The height, in CSS pixels, of the room a scrolling container reserves below
 * its content for open popups. Set on the container itself; the item player's
 * `::after` on a scrolling container reads it.
 */
export const POPUP_SPACE_PROPERTY = "--pie-item-popup-space";

/**
 * Whether anything laid out in flow inside `container` reaches past its
 * inline-end edge. Unaffected by the container's own scroll position.
 */
export function contentOverflowsContainer(container: HTMLElement): boolean {
	const view = container.ownerDocument.defaultView;
	if (!view || !container.clientWidth || !container.offsetWidth) return false;

	// Rects are viewport pixels after every ancestor's transform and zoom; the
	// container's own metrics are not, so they are scaled into the same space.
	const bounds = container.getBoundingClientRect();
	const scale = bounds.width / container.offsetWidth;
	// Where the unscrolled content box starts and ends: a scrolled container has
	// moved its content by `scrollLeft`, negative in RTL.
	const start =
		bounds.left + (container.clientLeft - container.scrollLeft) * scale;
	const end = start + container.clientWidth * scale;
	const rtl = view.getComputedStyle(container).direction === "rtl";
	const range = container.ownerDocument.createRange();

	const overflows = (rect: DOMRect): boolean => {
		if (!rect.width) return false;
		return rtl ? rect.left < start - 1 : rect.right > end + 1;
	};

	// Text is measured by its own extent: a block holding nowrap or preformatted
	// text, or a word longer than the column, keeps its box at the column's width
	// while the text runs past it.
	const textOverflows = (text: Text): boolean => {
		if (!text.data.trim()) return false;
		range.selectNodeContents(text);
		return overflows(range.getBoundingClientRect());
	};

	const visit = (parent: Element | ShadowRoot): boolean => {
		for (const child of Array.from(parent.childNodes)) {
			if (child.nodeType === Node.TEXT_NODE) {
				if (textOverflows(child as Text)) return true;
				continue;
			}
			if (child.nodeType !== Node.ELEMENT_NODE) continue;
			const element = child as Element;
			const style = view.getComputedStyle(element);
			if (style.display === "none" || POPUP_POSITIONS.has(style.position)) {
				continue;
			}
			if (overflows(element.getBoundingClientRect())) return true;
			const clipsItself =
				element.matches(OVERWIDE_WRAPPER_SELECTOR) ||
				(style.overflowX !== "visible" && style.display !== "contents");
			if (clipsItself) continue;
			if (visit(element)) return true;
			if (element.shadowRoot && visit(element.shadowRoot)) return true;
		}
		return false;
	};

	try {
		return visit(container);
	} finally {
		range.detach();
	}
}

/** Whether `node` is `ancestor` or sits under it, across shadow roots. */
function isWithin(ancestor: Node, node: Node | null): boolean {
	for (let current = node; current; ) {
		if (current === ancestor) return true;
		current =
			current.parentNode ??
			(current instanceof ShadowRoot ? current.host : null);
	}
	return false;
}

/**
 * The popups open inside `container`: rendered, absolutely positioned boxes
 * placed against a box inside it. One placed against the container or a box
 * outside it is left out, because the reserve resizes those boxes and so would
 * move it. A `fixed` popup is not clipped by the container, and one inside a
 * descendant that clips its own overflow, a scrolling table or image wrapper
 * among them, is clipped there whatever the container reserves.
 */
function openPopups(container: HTMLElement, view: Window): Element[] {
	const popups: Element[] = [];
	const visit = (parent: Element | ShadowRoot) => {
		for (const element of Array.from(parent.children)) {
			const style = view.getComputedStyle(element);
			if (style.display === "none") continue;
			if (style.position === "absolute") {
				const rect = element.getBoundingClientRect();
				const placer = (element as HTMLElement).offsetParent;
				if (
					rect.width &&
					rect.height &&
					style.visibility !== "hidden" &&
					placer !== container &&
					isWithin(container, placer)
				) {
					popups.push(element);
					continue;
				}
			}
			// A table wrapper that fits its column clips nothing, so it is entered.
			if (style.overflowX !== "visible" && style.display !== "contents") {
				continue;
			}
			visit(element);
			if (element.shadowRoot) visit(element.shadowRoot);
		}
	};
	visit(container);
	return popups;
}

/** The reserve a container last grew to, and where its popups ended then. */
interface PopupReserve {
	grewBy: number;
	bottom: number;
}

const popupReserves = new WeakMap<HTMLElement, PopupReserve>();

/** The space `container` reserves for popups now, in CSS pixels. */
function reservedPopupSpace(container: HTMLElement): number {
	return (
		Number.parseFloat(container.style.getPropertyValue(POPUP_SPACE_PROPERTY)) ||
		0
	);
}

function clearPopupSpace(container: HTMLElement): void {
	popupReserves.delete(container);
	if (!container.style.getPropertyValue(POPUP_SPACE_PROPERTY)) return;
	container.style.removeProperty(POPUP_SPACE_PROPERTY);
	if (!container.style.length) container.removeAttribute("style");
}

/**
 * Sizes the room below `container`'s content to the popups open inside it,
 * measured with the current reserve discounted, so a sync that changes nothing
 * writes nothing. A reserve does not grow again when its popups moved down by
 * exactly what it last grew: such a popup is placed from a box the reserve
 * resizes, and growing for it would never settle.
 */
function reservePopupSpace(container: HTMLElement, view: Window): void {
	const reserved = reservedPopupSpace(container);
	const popups = openPopups(container, view);
	if (!popups.length) {
		clearPopupSpace(container);
		return;
	}

	// Popup edges in the container's own pixels, from its border box's top
	// edge and before any scroll: a container clipping a popup can still be
	// scrolled vertically, by focus moving into the clipped part.
	const bounds = container.getBoundingClientRect();
	const scale = bounds.width / container.offsetWidth || 1;
	let bottom = 0;
	for (const popup of popups) {
		const edge =
			(popup.getBoundingClientRect().bottom - bounds.top) / scale +
			container.scrollTop;
		bottom = Math.max(bottom, edge);
	}
	const contentEnd = container.clientTop + container.clientHeight - reserved;
	const needed = Math.max(0, Math.ceil(bottom - contentEnd));
	if (Math.abs(needed - reserved) < 1) return;

	const last = popupReserves.get(container);
	if (
		needed > reserved &&
		last &&
		last.grewBy > 0 &&
		Math.abs(bottom - last.bottom - last.grewBy) < 1
	) {
		return;
	}
	if (!needed) {
		clearPopupSpace(container);
		return;
	}
	popupReserves.set(container, { grewBy: needed - reserved, bottom });
	container.style.setProperty(POPUP_SPACE_PROPERTY, `${needed}px`);
}

/**
 * Makes `container` a scrolling group, or a plain block, to match its content,
 * and sizes a scrolling container's room for open popups. A container holding
 * focus keeps scrolling, so a sync never drops focus.
 */
export function syncOverwideContent(
	container: HTMLElement,
	label: string,
): void {
	if (!container.isConnected) return;
	const view = container.ownerDocument.defaultView;
	const focused = isFocused(container);
	if (
		contentOverflowsContainer(container) ||
		(focused && container.getAttribute("role") === SCROLLING_ROLE)
	) {
		markRegion(container, label, SCROLLING_ROLE);
		if (view) reservePopupSpace(container, view);
		return;
	}
	if (focused) return;
	clearRegion(container);
	clearPopupSpace(container);
}

export interface OverwideContentTracker {
	/** Re-measures every container: after content changed, or a pass wrapped. */
	sync(): void;
	disconnect(): void;
}

/**
 * Re-measures within this long of a style, class or text change. Those arrive
 * in bursts, a drag writing a transform on every pointer move among them, and
 * one measurement after the burst settles is enough.
 */
const SETTLE_MS = 100;

const CONTENT_MUTATIONS: MutationObserverInit = {
	subtree: true,
	attributes: true,
	attributeFilter: ["style", "class"],
	characterData: true,
};

/**
 * Keeps each container from `containers()` in step with its content.
 *
 * Overflow changes with the container's width (zoom, a narrower column), with
 * a loaded image, and with content that widens without changing the DOM's
 * shape: a style, class or text change, a blank sized to the choice dropped in
 * it. A `ResizeObserver` on each container, a capturing `load` listener on
 * `root` and a `MutationObserver` for those three changes catch them; a change
 * to the DOM's shape is the caller's to report through `sync()`, after any wrap
 * pass it runs. The tracker writes `tabindex`, `role` and `aria-label`, which
 * it does not observe, and the popup reserve, which it does: the measurement
 * that follows discounts the reserve and writes nothing. A container holding
 * focus keeps scrolling until focus leaves it, which syncs it again. Every
 * measurement runs on a timer, so a burst of changes is measured once.
 */
export function createOverwideContentTracker(
	root: HTMLElement,
	containers: () => Array<{ element: HTMLElement; label: string }>,
): OverwideContentTracker {
	let pending: ReturnType<typeof setTimeout> | null = null;
	const observed = new Set<HTMLElement>();
	const resizes =
		typeof ResizeObserver === "undefined"
			? null
			: new ResizeObserver(() => schedule());
	const mutations =
		typeof MutationObserver === "undefined"
			? null
			: new MutationObserver(() => schedule(SETTLE_MS));

	const observe = (live: Set<HTMLElement>) => {
		const unchanged =
			live.size === observed.size &&
			Array.from(live).every((element) => observed.has(element));
		if (unchanged) return;
		// A MutationObserver cannot drop one target, so a changed set is observed
		// afresh. Records already queued are measured by the run in progress.
		resizes?.disconnect();
		mutations?.disconnect();
		observed.clear();
		for (const element of live) {
			resizes?.observe(element);
			mutations?.observe(element, CONTENT_MUTATIONS);
			observed.add(element);
		}
	};

	const run = () => {
		pending = null;
		const current = containers();
		observe(new Set(current.map(({ element }) => element)));
		for (const { element, label } of current) {
			syncOverwideContent(element, label);
		}
	};

	function schedule(delay = 0) {
		if (pending !== null) return;
		pending = setTimeout(run, delay);
	}

	const onFocusOut = (event: FocusEvent) => {
		if (observed.has(event.target as HTMLElement)) schedule();
	};
	const onLoad = () => schedule();

	root.addEventListener("load", onLoad, true);
	root.addEventListener("focusout", onFocusOut);

	return {
		sync: () => schedule(),
		disconnect() {
			root.removeEventListener("load", onLoad, true);
			root.removeEventListener("focusout", onFocusOut);
			resizes?.disconnect();
			mutations?.disconnect();
			observed.clear();
			if (pending !== null) {
				clearTimeout(pending);
				pending = null;
			}
		},
	};
}
