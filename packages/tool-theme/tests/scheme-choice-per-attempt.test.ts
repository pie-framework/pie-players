import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { afterEach, expect, test } from "bun:test";

// The picker's custom element is defined once per test process, in the window
// registered first, so this file leaves happy-dom registered for the next one.
if (typeof window === "undefined") GlobalRegistrator.register();

const { listPieColorSchemes } = await import("@pie-players/pie-theme");
await import("../dist/tool-color-scheme.js");

// The toolkit's runtime-context key; pie-context keys are the value passed in.
const assessmentToolkitRuntimeContext = Symbol.for(
	"pie.assessmentToolkit.runtimeContext",
);

const settle = async () => {
	await Promise.resolve();
	await new Promise((resolve) => setTimeout(resolve, 0));
};

// The store's key format and the two calls the picker makes.
const createStore = () => {
	const states = new Map<string, Record<string, unknown>>();
	return {
		states,
		getGlobalElementId: (parts: Record<string, string>) =>
			["assessmentId", "sectionId", "attemptId", "itemId", "elementId"]
				.map((name) => parts[name])
				.join(":"),
		getState: (key: string, toolId: string) => states.get(key)?.[toolId],
		setState: (key: string, toolId: string, value: unknown) =>
			states.set(key, { ...states.get(key), [toolId]: value }),
	};
};

// Stands in for the toolkit of one section: answers the picker's runtime-context request.
const mountPicker = async (
	store: ReturnType<typeof createStore>,
	context: Record<string, string>,
) => {
	const toolkit = document.createElement("div");
	toolkit.addEventListener("context-request", (event: any) => {
		if (event.context !== assessmentToolkitRuntimeContext) return;
		event.stopPropagation();
		event.callback({ elementToolStateStore: store, ...context }, () => {});
	});
	const picker = document.createElement("pie-tool-theme");
	picker.setAttribute("visible", "");
	toolkit.append(picker);
	document.body.append(toolkit);
	await settle();
	await settle();
	return picker;
};

afterEach(async () => {
	document.body.replaceChildren();
	document.documentElement.removeAttribute("data-color-scheme");
	await settle();
});

test("a scheme chosen in one section is reapplied in the next section of the attempt", async () => {
	const scheme = listPieColorSchemes().schemes.find(
		(candidate) => candidate.id !== "default",
	)!;
	const store = createStore();

	const first = await mountPicker(store, {
		assessmentId: "a1",
		sectionId: "s1",
		attemptId: "t1",
	});
	first.shadowRoot
		?.querySelector<HTMLButtonElement>(
			".pie-tool-color-scheme__dropdown-trigger",
		)
		?.click();
	await settle();
	first.shadowRoot
		?.querySelector<HTMLButtonElement>(`[data-scheme-id="${scheme.id}"]`)
		?.click();
	await settle();
	expect([...store.states.keys()]).toEqual(["a1::t1::"]);

	document.body.replaceChildren();
	document.documentElement.removeAttribute("data-color-scheme");
	await settle();

	await mountPicker(store, {
		assessmentId: "a1",
		sectionId: "s2",
		attemptId: "t1",
	});
	expect(document.documentElement.getAttribute("data-color-scheme")).toBe(
		scheme.id,
	);
});

test("another attempt starts from the host's scheme", async () => {
	const scheme = listPieColorSchemes().schemes.find(
		(candidate) => candidate.id !== "default",
	)!;
	const store = createStore();
	store.setState("a1::t1::", "theme", scheme.id);

	await mountPicker(store, {
		assessmentId: "a1",
		sectionId: "s1",
		attemptId: "t2",
	});
	expect(document.documentElement.getAttribute("data-color-scheme")).toBeNull();
});
