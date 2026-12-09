/**
 * Makes an item player's content container a horizontally scrollable region
 * while its content is wider than it (PIE-1774, WCAG 1.4.10 Reflow).
 *
 * The table and image wrappers give authored tables and images their own
 * sideways scroll, and the section player's panes clip everything else, so any
 * other overwide content — an authored `min-width`, a nowrap row, an element's
 * fixed-width layout — sits past the column's edge, reachable only by Tab. The
 * container is the fallback: a named, focusable region while something in it
 * overflows, a plain block otherwise. It stays a plain block whenever it can,
 * because a region clips: `overflow-x: auto` forces `overflow-y` off `visible`,
 * so a keypad or menu opening past the item's bottom would be cut off.
 *
 * Overflow is measured on in-flow boxes only, never the container's
 * `scrollWidth`, which also counts what an element positions outside itself: an
 * open popup wider than the column would otherwise turn the container into the
 * scroll container that clips it. A descendant that clips or scrolls its own
 * overflow, the table and image wrappers among them, counts as its own box.
 */

const POPUP_POSITIONS = new Set(["absolute", "fixed"]);
const WRAPPER_SELECTOR = ".pie-table-scroll, .pie-image-scroll";

/**
 * Whether anything laid out in flow inside `container` reaches past its
 * inline-end edge. Unaffected by the container's own scroll position.
 */
export function contentOverflowsContainer(container: HTMLElement): boolean {
	const view = container.ownerDocument.defaultView;
	if (!view || !container.clientWidth) return false;

	const bounds = container.getBoundingClientRect();
	// Where the unscrolled content box starts and ends: a scrolled container has
	// moved its content by `scrollLeft`, negative in RTL.
	const start = bounds.left + container.clientLeft - container.scrollLeft;
	const end = start + container.clientWidth;
	const rtl = view.getComputedStyle(container).direction === "rtl";

	const overflows = (element: Element): boolean => {
		const rect = element.getBoundingClientRect();
		if (!rect.width) return false;
		return rtl ? rect.left < start - 1 : rect.right > end + 1;
	};

	const visit = (parent: Element | ShadowRoot): boolean => {
		for (const child of Array.from(parent.children)) {
			const style = view.getComputedStyle(child);
			if (style.display === "none" || POPUP_POSITIONS.has(style.position)) {
				continue;
			}
			if (overflows(child)) return true;
			const clipsItself =
				child.matches(WRAPPER_SELECTOR) ||
				(style.overflowX !== "visible" && style.display !== "contents");
			if (clipsItself) continue;
			if (visit(child)) return true;
			if (child.shadowRoot && visit(child.shadowRoot)) return true;
		}
		return false;
	};

	return visit(container);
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
	if (contentOverflowsContainer(container)) {
		container.setAttribute("tabindex", "0");
		container.setAttribute("role", "region");
		container.setAttribute("aria-label", label);
		return;
	}
	const root = container.getRootNode() as Document | ShadowRoot;
	if (root.activeElement === container) return;
	container.removeAttribute("tabindex");
	container.removeAttribute("role");
	container.removeAttribute("aria-label");
}

export interface OverwideContentTracker {
	/** Re-measures every container: after content changed, or a pass wrapped. */
	sync(): void;
	disconnect(): void;
}

/**
 * Keeps each container from `containers()` in step with its content.
 *
 * A resized container (zoom, a narrower column) is caught by a
 * `ResizeObserver` and a loaded image by a capturing `load` listener on `root`;
 * a DOM change is the caller's to report through `sync()`. Both measure on a
 * timer, so a burst of changes is measured once.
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

	const run = () => {
		pending = null;
		const current = containers();
		if (resizes) {
			const live = new Set(current.map(({ element }) => element));
			for (const element of observed) {
				if (live.has(element)) continue;
				resizes.unobserve(element);
				observed.delete(element);
			}
			for (const element of live) {
				if (observed.has(element)) continue;
				resizes.observe(element);
				observed.add(element);
			}
		}
		for (const { element, label } of current) {
			syncOverwideContent(element, label);
		}
	};

	function schedule() {
		if (pending !== null) return;
		pending = setTimeout(run, 0);
	}

	root.addEventListener("load", schedule, true);

	return {
		sync: schedule,
		disconnect() {
			root.removeEventListener("load", schedule, true);
			resizes?.disconnect();
			observed.clear();
			if (pending !== null) {
				clearTimeout(pending);
				pending = null;
			}
		},
	};
}
