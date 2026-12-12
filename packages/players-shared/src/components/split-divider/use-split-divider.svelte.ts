/**
 * Pointer and keyboard operation of a split divider, shared by the players'
 * dividers. Each divider keeps its own markup and styles, whose classes are part
 * of its player's light-DOM surface, and hands its `role="separator"` element
 * the `pointerdown` and `keydown` handlers.
 *
 * A drag follows a mouse, pen or touch pointer, measured against the width the
 * two panes share: the container's content width less the divider's own.
 * Escape during a drag, or a cancelled pointer, puts the divider back where the
 * drag started. A right-to-left container reverses the drag and the arrow keys.
 */
import {
	type SplitDividerPane,
	splitPercentFromDrag,
	splitPercentFromKey,
} from "./split-divider-math.js";

export type SplitDividerOptions = {
	/** The divider's value, read when a drag starts and on each key press. */
	value: () => number;
	min: () => number;
	max: () => number;
	/** How far one arrow key press moves the value. */
	step: () => number;
	/** The element the divider splits, whose width a drag is measured against. */
	container: () => HTMLElement | null;
	pane: SplitDividerPane;
	disabled?: () => boolean;
	/** The value the input asks for, between `min` and `max`. */
	onresize: (value: number) => void;
};

export type SplitDivider = {
	readonly dragging: boolean;
	pointerdown: (event: PointerEvent) => void;
	keydown: (event: KeyboardEvent) => void;
};

type Drag = {
	pointerId: number;
	startX: number;
	startValue: number;
	trackWidthPx: number;
	rtl: boolean;
};

function isRtl(element: HTMLElement | null): boolean {
	return !!element && getComputedStyle(element).direction === "rtl";
}

function sharedTrackWidthPx(
	container: HTMLElement | null,
	divider: HTMLElement | null,
): number {
	if (!container) return 0;
	const style = getComputedStyle(container);
	const padding =
		(Number.parseFloat(style.paddingLeft) || 0) +
		(Number.parseFloat(style.paddingRight) || 0);
	const dividerWidth = divider?.getBoundingClientRect().width ?? 0;
	return container.clientWidth - padding - dividerWidth;
}

/**
 * Call while a component initialises: a drag's window listeners belong to the
 * component and are removed with it.
 */
export function useSplitDivider(options: SplitDividerOptions): SplitDivider {
	let drag = $state.raw<Drag | null>(null);

	function cancelDrag(current: Drag): void {
		drag = null;
		options.onresize(
			Math.max(options.min(), Math.min(options.max(), current.startValue)),
		);
	}

	$effect(() => {
		const current = drag;
		if (!current) return;
		const isDragPointer = (event: PointerEvent) =>
			event.pointerId === current.pointerId;
		const onPointerMove = (event: PointerEvent) => {
			if (!isDragPointer(event)) return;
			options.onresize(
				splitPercentFromDrag({
					startPercent: current.startValue,
					deltaX: event.clientX - current.startX,
					trackWidthPx: current.trackWidthPx,
					pane: options.pane,
					min: options.min(),
					max: options.max(),
					rtl: current.rtl,
				}),
			);
		};
		const onPointerUp = (event: PointerEvent) => {
			if (isDragPointer(event)) drag = null;
		};
		const onPointerCancel = (event: PointerEvent) => {
			if (isDragPointer(event)) cancelDrag(current);
		};
		// On the window, so Escape cancels a drag wherever focus is.
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key !== "Escape") return;
			event.preventDefault();
			cancelDrag(current);
		};
		window.addEventListener("pointermove", onPointerMove);
		window.addEventListener("pointerup", onPointerUp);
		window.addEventListener("pointercancel", onPointerCancel);
		window.addEventListener("keydown", onKeyDown, true);
		return () => {
			window.removeEventListener("pointermove", onPointerMove);
			window.removeEventListener("pointerup", onPointerUp);
			window.removeEventListener("pointercancel", onPointerCancel);
			window.removeEventListener("keydown", onKeyDown, true);
		};
	});

	return {
		get dragging() {
			return drag !== null;
		},
		pointerdown(event) {
			if (drag || options.disabled?.()) return;
			if (event.pointerType === "mouse" && event.button !== 0) return;
			event.preventDefault();
			const divider =
				event.currentTarget instanceof HTMLElement ? event.currentTarget : null;
			const container = options.container();
			drag = {
				pointerId: event.pointerId,
				startX: event.clientX,
				startValue: options.value(),
				trackWidthPx: sharedTrackWidthPx(container, divider),
				rtl: isRtl(container),
			};
			try {
				divider?.setPointerCapture(event.pointerId);
			} catch {
				// A pointer the browser no longer tracks cannot be captured; the
				// window listeners still follow the drag.
			}
		},
		keydown(event) {
			if (options.disabled?.()) return;
			const next = splitPercentFromKey({
				key: event.key,
				percent: options.value(),
				pane: options.pane,
				min: options.min(),
				max: options.max(),
				step: options.step(),
				rtl: isRtl(options.container()),
			});
			if (next === undefined) return;
			event.preventDefault();
			options.onresize(next);
		},
	};
}
