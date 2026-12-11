/**
 * Keyboard selection's lifecycle in the strip: claiming a toolbar button's
 * request, marking and focusing the region, and handing focus back.
 *
 * The caret's movement is browser behaviour (`Selection.modify`), covered by
 * `section-annotation-keyboard-selection.spec.ts` in each engine.
 */

import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { afterEach, expect, test } from "bun:test";

const ownsDom = typeof window === "undefined";
if (ownsDom) GlobalRegistrator.register();

const { createPieI18n } = await import("@pie-players/pie-players-shared/i18n");
const {
	KEYBOARD_SELECTION_ATTRIBUTE,
	KEYBOARD_SELECTION_CHANGE_EVENT,
	KEYBOARD_SELECTION_REQUEST_EVENT,
} = await import("@pie-players/pie-assessment-toolkit/tools/registration");
await import("../tool-annotation-toolbar.svelte");

const RUNTIME = Symbol.for("pie.assessmentToolkit.runtimeContext");
const SHELL = Symbol.for("pie.assessmentToolkit.shellContext");

const settle = async (rounds = 4) => {
	for (let i = 0; i < rounds; i++) {
		await Promise.resolve();
		await new Promise((resolve) => setTimeout(resolve, 20));
	}
};

const answer = (host: Element, key: symbol, value: unknown): void => {
	host.addEventListener("context-request", (event: Event) => {
		const request = event as Event & {
			context: unknown;
			callback: (value: unknown) => void;
		};
		if (request.context !== key) return;
		event.stopPropagation();
		request.callback(value);
	});
};

// A section holding one item shell with its toolbar button, and the strip.
function mount() {
	const section = document.createElement("section");
	const shellHost = document.createElement("div");
	shellHost.setAttribute("data-pie-shell-root", "");
	const button = document.createElement("button");
	button.textContent = "Annotate";
	const region = document.createElement("div");
	region.setAttribute("data-region", "content");
	const paragraph = document.createElement("p");
	paragraph.textContent = "Photosynthesis";
	region.append(paragraph);
	shellHost.append(button, region);
	answer(shellHost, SHELL, {
		kind: "item",
		itemId: "item-1",
		canonicalItemId: "item-1",
		contentKind: "item",
		regionPolicy: "default",
		scopeElement: shellHost,
		item: {},
		contextVersion: 1,
	});
	answer(section, RUNTIME, {
		i18n: createPieI18n(),
		assessmentId: "a-1",
		sectionId: "s-1",
	});
	const toolbar = document.createElement("pie-tool-annotation-toolbar");
	section.append(shellHost, toolbar);
	document.body.append(section);
	const changes: boolean[] = [];
	region.addEventListener(KEYBOARD_SELECTION_CHANGE_EVENT, (event) =>
		changes.push((event as CustomEvent<{ active: boolean }>).detail.active),
	);
	return { toolbar, button, region, changes };
}

const request = (region: Element, active: boolean): boolean =>
	!region.dispatchEvent(
		new CustomEvent(KEYBOARD_SELECTION_REQUEST_EVENT, {
			detail: { active },
			bubbles: true,
			composed: true,
			cancelable: true,
		}),
	);

const status = (toolbar: Element) =>
	toolbar.shadowRoot?.querySelector('[role="status"]')?.textContent?.trim();

afterEach(async () => {
	window.getSelection()?.removeAllRanges();
	document.body.replaceChildren();
	await settle();
});

test("a request from the region is claimed, and the region takes focus", async () => {
	const { toolbar, button, region, changes } = mount();
	await settle();
	button.focus();

	expect(request(region, true)).toBe(true);
	expect(region.hasAttribute(KEYBOARD_SELECTION_ATTRIBUTE)).toBe(true);
	expect(region.getAttribute("tabindex")).toBe("-1");
	expect(document.activeElement).toBe(region);
	expect(changes).toEqual([true]);
	await settle();
	expect(status(toolbar)).toStartWith("Keyboard annotation on.");
});

test("Escape stops it and returns focus to the button", async () => {
	const { toolbar, button, region, changes } = mount();
	await settle();
	button.focus();
	request(region, true);

	region.dispatchEvent(
		new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
	);

	expect(document.activeElement).toBe(button);
	expect(region.hasAttribute(KEYBOARD_SELECTION_ATTRIBUTE)).toBe(false);
	expect(region.hasAttribute("tabindex")).toBe(false);
	expect(changes).toEqual([true, false]);
	await settle();
	expect(status(toolbar)).toBe("Keyboard annotation off");
});

test("the button's stop request ends it the same way", async () => {
	const { button, region, changes } = mount();
	await settle();
	button.focus();
	request(region, true);
	request(region, false);

	expect(document.activeElement).toBe(button);
	expect(changes).toEqual([true, false]);
});

test("a region's own tabindex survives", async () => {
	const { button, region } = mount();
	region.setAttribute("tabindex", "0");
	await settle();
	button.focus();
	request(region, true);
	request(region, false);

	expect(region.getAttribute("tabindex")).toBe("0");
});

test("focus moving elsewhere stops it", async () => {
	const { region, changes } = mount();
	const elsewhere = document.createElement("input");
	document.body.append(elsewhere);
	await settle();
	request(region, true);

	elsewhere.focus();
	await settle();

	expect(region.hasAttribute(KEYBOARD_SELECTION_ATTRIBUTE)).toBe(false);
	expect(changes).toEqual([true, false]);
});

test("a disabled strip leaves the request unclaimed", async () => {
	const { toolbar, region } = mount();
	(toolbar as HTMLElement & { enabled: boolean }).enabled = false;
	await settle();

	expect(request(region, true)).toBe(false);
	expect(region.hasAttribute(KEYBOARD_SELECTION_ATTRIBUTE)).toBe(false);
});
