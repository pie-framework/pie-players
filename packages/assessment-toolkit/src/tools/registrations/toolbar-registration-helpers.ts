import type {
	ToolToolbarButtonDefinition,
	ToolToolbarRenderResult,
	ToolbarContext,
} from "../../services/ToolRegistry.js";
import { createScopedToolId } from "../../services/tool-instance-id.js";

export type ToolOverlaySurface = "default" | "frameless";

/**
 * The event a tool element dispatches, bubbling and composed, with
 * `{ active: boolean }` as its detail when it opens or closes its own panel.
 * A registration relays it as the toolbar button's active state.
 */
export const TOOL_ACTIVE_CHANGE_EVENT = "pie-tool-active-change";

/**
 * Keyboard selection: a selection gateway's mode in which the learner moves a
 * caret through a content region with the arrow keys and extends a selection
 * with Shift, which browsers otherwise allow in non-editable content only with
 * caret browsing on.
 *
 * A toolbar control asks for it by dispatching
 * {@link KEYBOARD_SELECTION_REQUEST_EVENT} on its scope's content region,
 * bubbling, composed and cancelable, with {@link KeyboardSelectionDetail}. The
 * gateway whose scope holds the region claims the request with
 * `preventDefault()` and stops it. While the mode is on in a region the gateway
 * marks it with {@link KEYBOARD_SELECTION_ATTRIBUTE}, and it dispatches
 * {@link KEYBOARD_SELECTION_CHANGE_EVENT} on the region, bubbling and composed,
 * whenever the mode starts or stops there.
 *
 * The change event is its own, rather than {@link TOOL_ACTIVE_CHANGE_EVENT}: the
 * state is a region's, which the event's target names, and one gateway holds it
 * for every region in its scope, so no tool element owns it.
 */
export interface KeyboardSelectionDetail {
	active: boolean;
}

export const KEYBOARD_SELECTION_REQUEST_EVENT = "pie-keyboard-selection-request";

export const KEYBOARD_SELECTION_CHANGE_EVENT = "pie-keyboard-selection-change";

/** Present on a content region while keyboard selection is on there. */
export const KEYBOARD_SELECTION_ATTRIBUTE = "data-pie-keyboard-selection";

export function createScopedVisibilityBinding(
	toolId: string,
	toolbarContext: ToolbarContext,
): {
	fullToolId: string;
	isActive: () => boolean;
	subscribeActive: ToolToolbarRenderResult["subscribeActive"];
} {
	const fullToolId = createScopedToolId(
		toolId,
		toolbarContext.scope.level,
		toolbarContext.scope.scopeId,
	);
	return {
		fullToolId,
		isActive: () => toolbarContext.isToolVisible(toolId),
		subscribeActive: (callback: (active: boolean) => void) => {
			if (!toolbarContext.subscribeVisibility) return () => {};
			return toolbarContext.subscribeVisibility(() => {
				callback(toolbarContext.isToolVisible(toolId));
			});
		},
	};
}

export function syncButtonAndOverlayVisibility(args: {
	button: ToolToolbarButtonDefinition;
	overlay: { visible?: boolean };
	isActive: () => boolean;
	onActiveChange?: (active: boolean) => void;
}): void {
	const active = args.isActive();
	args.button.active = active;
	args.overlay.visible = active;
	args.onActiveChange?.(active);
}

export function applyOverlaySurface(
	overlay: HTMLElement,
	surface: ToolOverlaySurface,
): void {
	overlay.setAttribute("data-pie-tool-surface", surface);
}
