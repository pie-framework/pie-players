/**
 * The highlighter's toolbar button reaches the section's gateway through the
 * toolbar's content region, and reads its pressed state off the region.
 */

import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { afterAll, afterEach, beforeAll, expect, test } from "bun:test";
import {
	KEYBOARD_SELECTION_ATTRIBUTE,
	KEYBOARD_SELECTION_CHANGE_EVENT,
	KEYBOARD_SELECTION_REQUEST_EVENT,
	type ToolContext,
	type ToolbarContext,
} from "@pie-players/pie-assessment-toolkit/tools/registration";
import { resolveInterfaceI18n } from "@pie-players/pie-players-shared/i18n/provider";

import { annotationToolbarRegistration } from "../src/index.js";

beforeAll(() => {
	if (typeof (globalThis as { window?: unknown }).window === "undefined") {
		GlobalRegistrator.register();
	}
});

afterAll(() => {
	if (GlobalRegistrator.isRegistered) {
		GlobalRegistrator.unregister();
	}
});

afterEach(() => {
	document.body.replaceChildren();
});

const context: ToolContext = { level: "item", assessment: {} as any };

function render() {
	const scope = document.createElement("div");
	const region = document.createElement("div");
	region.setAttribute("data-region", "content");
	scope.append(region);
	document.body.append(scope);
	const failures: Array<{ toolId: string; phase: string }> = [];
	const toolbarContext = {
		scope: { level: "item", scopeId: "item-1" },
		i18n: resolveInterfaceI18n(null),
		toolCoordinator: null,
		toolkitCoordinator: {
			reportToolFailure: (toolId: string, phase: string) =>
				failures.push({ toolId, phase }),
		},
		getScopeElement: () => scope,
		toggleTool: () => {},
		isToolVisible: () => false,
		subscribeVisibility: null,
	} as unknown as ToolbarContext;
	const result = annotationToolbarRegistration.renderToolbar?.(
		context,
		toolbarContext,
	);
	if (!result?.button) throw new Error("No button rendered.");
	return { scope, region, result, button: result.button, failures };
}

test("renders a button and no element of its own", () => {
	const { result, button } = render();
	expect(result.elements ?? []).toHaveLength(0);
	expect(button.ariaLabel).toBe("Annotate, highlight and mark up text");
	expect(button.active).toBe(false);
});

test("asks the region to start, and to stop once the gateway marks it", () => {
	const { region, button } = render();
	const asked: boolean[] = [];
	region.addEventListener(KEYBOARD_SELECTION_REQUEST_EVENT, (event) => {
		event.preventDefault();
		asked.push((event as CustomEvent<{ active: boolean }>).detail.active);
	});
	button.onClick();
	region.setAttribute(KEYBOARD_SELECTION_ATTRIBUTE, "");
	button.onClick();
	expect(asked).toEqual([true, false]);
});

test("reports a request no gateway claims", () => {
	const { button, failures } = render();
	button.onClick();
	expect(failures).toEqual([
		{ toolId: "annotationToolbar", phase: "tool-request-open" },
	]);
});

test("the pressed state follows its own region's change events only", () => {
	const { scope, region, result, button } = render();
	const seen: boolean[] = [];
	const unsubscribe = result.subscribeActive?.((active) => seen.push(active));

	const nested = document.createElement("div");
	region.append(nested);
	nested.dispatchEvent(
		new CustomEvent(KEYBOARD_SELECTION_CHANGE_EVENT, {
			detail: { active: true },
			bubbles: true,
			composed: true,
		}),
	);
	region.dispatchEvent(
		new CustomEvent(KEYBOARD_SELECTION_CHANGE_EVENT, {
			detail: { active: true },
			bubbles: true,
			composed: true,
		}),
	);
	expect(seen).toEqual([true]);

	// A re-render mid-mode reads the mark rather than starting unpressed.
	region.setAttribute(KEYBOARD_SELECTION_ATTRIBUTE, "");
	result.sync?.();
	expect(button.active).toBe(true);

	unsubscribe?.();
	scope.remove();
});
