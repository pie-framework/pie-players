import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { afterAll, afterEach, expect, test } from "bun:test";

const ownsDom = typeof window === "undefined";
if (ownsDom) GlobalRegistrator.register();

const { AnswerEliminatorCore } = await import("../answer-eliminator-core");

const choiceMarkup = (value: string, label: string) =>
	`<div class="corespring-radio-button"><input type="radio" value="${value}"><label>${label}</label></div>`;

/** A declaring element that records every block the eliminator asks for. */
class ModeChoices extends HTMLElement {
	static pieSupports = ["answer-masking"];
	selected = new Set<string>();
	calls: Array<[string, boolean]> = [];
	ids: string[] = [];
	/** Replace every choice's markup on each `setEliminated`, as the README allows. */
	rerenderOnSet = false;
	/** Render each choice as an inline box, as select-text renders its tokens. */
	inline = false;

	render(ids = this.ids): this {
		this.ids = ids;
		this.innerHTML = ids
			.map(
				(id) =>
					this.inline
						? `<span class="row" data-id="${id}" style="display: inline"><span class="text">Choice ${id}</span></span>`
						: `<div class="row" data-id="${id}"><span class="text">Choice ${id}</span></div>`,
			)
			.join("");
		return this;
	}

	pieSupportTargets(term: string) {
		if (term !== "answer-masking") return [];
		return Array.from(this.querySelectorAll<HTMLElement>(".row")).map((row) => {
			const id = row.dataset.id as string;
			return {
				id,
				label: `Choice ${id}`,
				container: row,
				content: row.querySelector(".text") as Element,
				isSelected: () => this.selected.has(id),
				isEliminable: () => !this.selected.has(id),
				setEliminated: (eliminated: boolean) => {
					this.calls.push([id, eliminated]);
					if (this.rerenderOnSet) this.render();
				},
			};
		});
	}
}
customElements.define("mode-choices", ModeChoices);

let core: InstanceType<typeof AnswerEliminatorCore> | null = null;

afterEach(() => {
	core?.destroy();
	core = null;
	document.body.replaceChildren();
});

afterAll(() => {
	if (ownsDom && GlobalRegistrator.isRegistered) GlobalRegistrator.unregister();
});

const legacyQuestion = () => {
	const root = document.createElement("multiple-choice");
	root.innerHTML = choiceMarkup("a", "Alpha") + choiceMarkup("b", "Beta");
	document.body.append(root);
	core = new AnswerEliminatorCore("hatch");
	core.setInteraction("masking");
	core.disableStateRestoration();
	core.initializeForQuestion(root);
	const toggles = () =>
		Array.from(
			root.querySelectorAll<HTMLButtonElement>("button.pie-answer-eliminator-toggle"),
		);
	const inputs = () =>
		Array.from(root.querySelectorAll<HTMLInputElement>("input")).map(
			(input) => input.disabled,
		);
	const containers = Array.from(
		root.querySelectorAll<HTMLElement>(".corespring-radio-button"),
	);
	return { root, toggles, inputs, containers };
};

test("in the masking mode, each choice is covered by a plain, named toggle", () => {
	const { toggles, containers } = legacyQuestion();

	expect(toggles()).toHaveLength(2);
	for (const [index, toggle] of toggles().entries()) {
		expect(toggle.classList.contains("pie-answer-eliminator-toggle--cover")).toBe(true);
		expect(toggle.classList.contains("pie-answer-eliminator-toggle--plain")).toBe(false);
		expect(toggle.querySelector("svg")).toBe(null);
		expect(toggle.getAttribute("aria-pressed")).toBe("false");
		expect(containers[index].getAttribute("data-pie-answer-eliminator-cover")).toBe(
			"block",
		);
	}
	expect(toggles()[0].getAttribute("aria-label")).toBe("Mask Alpha");
});

test("no choice is selectable while the masking mode is on", () => {
	const { toggles, inputs, containers } = legacyQuestion();
	expect(inputs()).toEqual([true, true]);

	toggles()[1].click();
	expect(containers[1].classList.contains("pie-answer-eliminator-hatched")).toBe(true);
	expect(toggles()[1].getAttribute("aria-pressed")).toBe("true");

	// Restoring a choice in the mode leaves it blocked with the others.
	toggles()[1].click();
	expect(containers[1].classList.contains("pie-answer-eliminator-hatched")).toBe(false);
	expect(inputs()).toEqual([true, true]);
});

test("ending the masking mode frees the other choices and keeps the eliminated ones", () => {
	const { toggles, inputs, containers } = legacyQuestion();
	toggles()[1].click();

	core?.cleanup();

	expect(inputs()).toEqual([false, true]);
	expect(containers[1].classList.contains("pie-answer-eliminator-hatched")).toBe(true);
	// Restored only with the mode on, so no toggle offers it.
	expect(toggles().map((toggle) => toggle.style.display)).toEqual(["none", "none"]);

	core?.initializeForQuestion(containers[0].parentElement as HTMLElement);
	expect(inputs()).toEqual([true, true]);
	expect(toggles().map((toggle) => toggle.style.display)).toEqual(["", ""]);
	expect(toggles()[1].getAttribute("aria-pressed")).toBe("true");
});

test("a declaring element is blocked once per choice and freed when the mode ends", () => {
	const element = (document.createElement("mode-choices") as ModeChoices).render([
		"a",
		"b",
		"c",
	]);
	element.selected.add("a");
	document.body.append(element);
	core = new AnswerEliminatorCore();
	core.setInteraction("masking");
	core.disableStateRestoration();
	core.initializeForQuestion(element);
	const toggles = () =>
		Array.from(
			element.querySelectorAll<HTMLButtonElement>("button.pie-answer-eliminator-toggle"),
		);

	// The selected choice is blocked too, which keeps its selection.
	expect(element.calls).toEqual([
		["a", true],
		["b", true],
		["c", true],
	]);
	// A selected choice offers no toggle, as an inline one does not.
	expect(toggles()[0].style.visibility).toBe("hidden");

	element.calls = [];
	toggles()[2].click();
	toggles()[2].click();
	toggles()[1].click();
	expect(element.calls).toEqual([
		["c", true],
		["b", true],
	]);

	element.calls = [];
	core.cleanup();
	expect(element.calls).toEqual([
		["a", false],
		["c", false],
	]);
});

test("an element that re-renders on every block keeps its covers each time the mode turns on", async () => {
	const element = (document.createElement("mode-choices") as ModeChoices).render([
		"a",
		"b",
		"c",
	]);
	element.rerenderOnSet = true;
	document.body.append(element);
	core = new AnswerEliminatorCore("hatch");
	core.setInteraction("masking");
	core.disableStateRestoration();
	const covers = () =>
		element.querySelectorAll("button.pie-answer-eliminator-toggle--cover").length;
	const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

	core.initializeForQuestion(element);
	await settle();
	expect(covers()).toBe(3);
	expect(element.calls).toEqual([
		["a", true],
		["b", true],
		["c", true],
	]);

	core.cleanup();
	await settle();
	element.calls = [];
	core.initializeForQuestion(element);
	await settle();
	expect(covers()).toBe(3);
	expect(element.calls).toEqual([
		["a", true],
		["b", true],
		["c", true],
	]);
});

test("an inline choice takes the clicks for its toggle while the masking mode is on", () => {
	const element = document.createElement("mode-choices") as ModeChoices;
	element.inline = true;
	element.render(["a", "b"]);
	document.body.append(element);
	core = new AnswerEliminatorCore("hatch");
	core.setInteraction("masking");
	core.disableStateRestoration();
	core.initializeForQuestion(element);
	const rows = Array.from(element.querySelectorAll<HTMLElement>(".row"));
	const host = (row: HTMLElement) => row.getAttribute("data-pie-answer-eliminator-cover");
	const pressed = (row: HTMLElement) =>
		row.querySelector("button")?.getAttribute("aria-pressed");

	expect(rows.map(host)).toEqual(["inline", "inline"]);
	element.calls = [];
	(rows[1].querySelector(".text") as HTMLElement).click();
	expect(pressed(rows[1])).toBe("true");
	expect(element.calls).toEqual([["b", true]]);

	// Off, a click on a choice is the element's again.
	core.cleanup();
	expect(rows.map(host)).toEqual(["inline-off", "inline-off"]);
	(rows[0].querySelector(".text") as HTMLElement).click();
	expect(pressed(rows[0])).toBe("false");

	core.setInteraction("toggle");
	expect(rows.map((row) => row.hasAttribute("data-pie-answer-eliminator-cover"))).toEqual([
		false,
		false,
	]);
	(rows[0].querySelector(".text") as HTMLElement).click();
	expect(pressed(rows[0])).toBe("false");
});

test("switching the interaction replaces the toggles and keeps the eliminations", () => {
	const { toggles, inputs, containers } = legacyQuestion();
	toggles()[1].click();

	const announcement = () =>
		containers[1].querySelector(".pie-answer-eliminator-sr-announcement")?.textContent;
	expect(announcement()).toBe(" (masked)");

	core?.setInteraction("toggle");

	expect(announcement()).toBe(" (eliminated)");
	expect(toggles()[1].getAttribute("aria-label")).toBe("Eliminate Beta");
	expect(
		toggles().map((toggle) =>
			toggle.classList.contains("pie-answer-eliminator-toggle--plain"),
		),
	).toEqual([true, true]);
	expect(toggles()[1].getAttribute("aria-pressed")).toBe("true");
	expect(containers.map((container) => container.hasAttribute("data-pie-answer-eliminator-cover"))).toEqual([
		false,
		false,
	]);
	expect(inputs()).toEqual([false, true]);
	expect(core?.getEliminatedCount()).toBe(1);
});
