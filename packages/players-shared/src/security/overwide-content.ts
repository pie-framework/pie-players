/**
 * Makes an item player's content container a horizontally scrollable region
 * while its content is wider than it (PIE-1774, WCAG 1.4.10 Reflow).
 *
 * The table and image wrappers give authored tables and images their own
 * sideways scroll, and the section player's panes clip everything else, so any
 * other overwide content — an authored `min-width`, nowrap or preformatted text,
 * a long URL, an element's fixed-width layout — sits past the column's edge,
 * reachable only by Tab. The container is the fallback: a named, focusable
 * region while something in it overflows, a plain block otherwise. It stays a
 * plain block whenever it can, because a region clips: `overflow-x: auto` forces
 * `overflow-y` off `visible`, so a popup an element positions inside the item
 * and opens past its bottom is cut off while the container scrolls. Escaping a
 * scroll container is the element's to do, by positioning the popup `fixed`, as
 * for the table wrapper.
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

/**
 * Sets or clears the region on `container` to match its content. A container
 * holding focus keeps its region, so a sync never drops focus.
 */
export function syncOverwideContent(
	container: HTMLElement,
	label: string,
): void {
	if (!container.isConnected) return;
	if (contentOverflowsContainer(container)) markRegion(container, label);
	else if (!isFocused(container)) clearRegion(container);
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
 * pass it runs. The tracker writes only `tabindex`, `role` and `aria-label`, so
 * it does not observe itself. A container holding focus keeps its region until
 * focus leaves it, which syncs it again. Every measurement runs on a timer, so
 * a burst of changes is measured once.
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
