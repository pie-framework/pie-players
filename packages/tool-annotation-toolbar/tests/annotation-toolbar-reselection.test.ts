import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { afterEach, expect, test } from "bun:test";

const ownsDom = typeof window === "undefined";
if (ownsDom) GlobalRegistrator.register();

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

// Keeps what the strip applies, so a selection over it finds it again.
const coordinator = () => {
	const annotations: { id: string; range: Range; color: string }[] = [];
	return {
		addAnnotation: (range: Range, color: string) => {
			const id = `annotation-${annotations.length + 1}`;
			annotations.push({ id, range: range.cloneRange(), color });
			return id;
		},
		getAnnotations: () => annotations,
		getAnnotation: (id: string) =>
			annotations.find((annotation) => annotation.id === id),
		removeAnnotation: () => {},
		clearAnnotations: () => {
			annotations.length = 0;
		},
		exportAnnotations: () => "[]",
		importAnnotations: () => {},
	};
};

// A section holding one item shell and the section-wide strip.
function mount() {
	const section = document.createElement("section");
	const shellHost = document.createElement("div");
	shellHost.setAttribute("data-pie-shell-root", "");
	const content = document.createElement("div");
	content.setAttribute("data-region", "content");
	const paragraph = document.createElement("p");
	paragraph.textContent = "Pick a word";
	content.append(paragraph);
	shellHost.append(content);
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
		assessmentId: "a-1",
		sectionId: "s-1",
		highlightCoordinator: coordinator(),
	});
	const toolbar = document.createElement("pie-tool-annotation-toolbar");
	section.append(shellHost, toolbar);
	document.body.append(section);
	return { toolbar, paragraph };
}

// "Pick", selected with the mouse as a learner would. A double-click selects the
// same bounds every time.
async function selectPick(paragraph: HTMLElement) {
	const range = document.createRange();
	range.setStart(paragraph.firstChild as Text, 0);
	range.setEnd(paragraph.firstChild as Text, 4);
	const selection = window.getSelection();
	selection?.removeAllRanges();
	selection?.addRange(range);
	document.dispatchEvent(new Event("selectionchange"));
	await settle();
}

// A click in the text after "word", which leaves the caret there.
async function clickElsewhere(paragraph: HTMLElement) {
	window.getSelection()?.collapse(paragraph.firstChild as Text, 11);
	document.dispatchEvent(new Event("selectionchange"));
	await settle();
}

const strip = (toolbar: Element) =>
	toolbar.shadowRoot?.querySelector('[role="toolbar"]') ?? null;

const press = async (toolbar: Element, selector: string) => {
	const button = strip(toolbar)?.querySelector<HTMLButtonElement>(selector);
	if (!button) throw new Error(`No ${selector} in the strip`);
	button.click();
	document.dispatchEvent(new Event("selectionchange"));
	await settle();
};

const withLookUp = (toolbar: Element) => {
	(toolbar as HTMLElement & { selectionActions: unknown }).selectionActions = [
		{ id: "look-up", label: "Look up", run: () => {} },
	];
};

afterEach(async () => {
	window.getSelection()?.removeAllRanges();
	document.body.replaceChildren();
	await settle();
});

test("a highlighted word selected again after a click elsewhere brings the strip back, with Remove", async () => {
	const { toolbar, paragraph } = mount();
	await settle();
	await selectPick(paragraph);
	await press(toolbar, ".pie-tool-annotation-toolbar__highlight-swatch");

	await clickElsewhere(paragraph);
	await selectPick(paragraph);

	expect(strip(toolbar)).not.toBeNull();
	expect(
		strip(toolbar)?.querySelector(
			".pie-tool-annotation-toolbar__button--warning",
		),
	).not.toBeNull();
});

test("text an action handed to its panel, selected again after a click elsewhere, brings the strip back", async () => {
	const { toolbar, paragraph } = mount();
	withLookUp(toolbar);
	await settle();
	await selectPick(paragraph);
	await press(toolbar, '[data-pie-selection-action="look-up"]');

	await clickElsewhere(paragraph);
	await selectPick(paragraph);

	expect(strip(toolbar)).not.toBeNull();
});

test("while the selection an action handed to its panel lasts, the strip stays down", async () => {
	const { toolbar, paragraph } = mount();
	withLookUp(toolbar);
	await settle();
	await selectPick(paragraph);
	await press(toolbar, '[data-pie-selection-action="look-up"]');

	document.dispatchEvent(new Event("selectionchange"));
	await settle();

	expect(window.getSelection()?.toString()).toBe("Pick");
	expect(strip(toolbar)).toBeNull();
});
