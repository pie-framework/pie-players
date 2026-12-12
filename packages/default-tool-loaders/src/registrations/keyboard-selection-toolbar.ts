/**
 * The toolbar button of a selection gateway: it starts and stops the gateway's
 * keyboard selection in the toolbar's content region.
 *
 * The gateway is a section-scoped singleton that only reacts to a selection, and
 * browsers let a keyboard extend a selection in non-editable content only with
 * caret browsing on. This button is the keyboard route to a selection, so it
 * renders wherever the capability is placed.
 *
 * The button and the gateway share nothing but the content region: the request
 * goes to the region as an event the gateway claims, and the gateway marks the
 * region while the mode is on there. The mark is what the button's pressed state
 * reads, so a toolbar that re-renders mid-mode still shows it pressed.
 *
 * Catalog keys are derived from `toolId`, as for the overlay tools:
 * `tools.<toolId>.buttonA11y` and `tools.<toolId>.tooltip`.
 */

import type { MessageKey } from "@pie-players/pie-players-shared/i18n/types";
import {
	KEYBOARD_SELECTION_ATTRIBUTE,
	KEYBOARD_SELECTION_CHANGE_EVENT,
	KEYBOARD_SELECTION_REQUEST_EVENT,
	type KeyboardSelectionDetail,
	reportToolFailure,
	resolveContentRegion,
	type ToolContext,
	type ToolRegistration,
	type ToolToolbarButtonDefinition,
	type ToolToolbarRenderResult,
	type ToolbarContext,
} from "@pie-players/pie-assessment-toolkit/tools/registration";
import { resolveToolbarFaGlyph } from "./toolbar-glyphs.js";

export function renderKeyboardSelectionToolbar(
	registration: ToolRegistration,
	context: ToolContext,
	toolbarContext: ToolbarContext,
): ToolToolbarRenderResult {
	const { toolId } = registration;
	// Resolved at each use: a card renders its regions after its tools connect.
	const region = (): Element | null => {
		const scope = toolbarContext.getScopeElement?.() ?? null;
		return scope ? resolveContentRegion(scope) : null;
	};
	const isActive = () =>
		region()?.hasAttribute(KEYBOARD_SELECTION_ATTRIBUTE) === true;

	const icon =
		typeof registration.icon === "function"
			? registration.icon(context)
			: registration.icon;
	const button: ToolToolbarButtonDefinition = {
		toolId,
		label: registration.name,
		icon,
		faIconName: resolveToolbarFaGlyph(icon),
		disabled: false,
		ariaLabel: toolbarContext.i18n.t(
			`tools.${toolId}.buttonA11y` as MessageKey,
		),
		tooltip: toolbarContext.i18n.t(`tools.${toolId}.tooltip` as MessageKey),
		onClick: () => {
			const target = region();
			const detail: KeyboardSelectionDetail = { active: !isActive() };
			const unclaimed =
				!target ||
				target.dispatchEvent(
					new CustomEvent(KEYBOARD_SELECTION_REQUEST_EVENT, {
						detail,
						bubbles: true,
						composed: true,
						cancelable: true,
					}),
				);
			if (unclaimed) {
				reportToolFailure(
					toolbarContext.toolkitCoordinator,
					toolId,
					"tool-request-open",
					new Error(
						target
							? "No selection gateway holds this content region. The section player mounts one; a host composing toolbars without it mounts the gateway's element itself."
							: "This toolbar has no content region to start keyboard selection in.",
					),
				);
			}
		},
		active: isActive(),
	};

	return {
		toolId,
		button,
		sync: () => {
			button.active = isActive();
		},
		subscribeActive: (callback) => {
			const scope = toolbarContext.getScopeElement?.() ?? null;
			if (!scope) return () => {};
			const handler = (event: Event) => {
				// A passage's region can sit inside an item's scope, so only this
				// toolbar's own region counts.
				if (event.composedPath()[0] !== region()) return;
				callback(
					(event as CustomEvent<KeyboardSelectionDetail>).detail?.active ===
						true,
				);
			};
			scope.addEventListener(KEYBOARD_SELECTION_CHANGE_EVENT, handler);
			return () => {
				scope.removeEventListener(KEYBOARD_SELECTION_CHANGE_EVENT, handler);
			};
		},
	};
}
