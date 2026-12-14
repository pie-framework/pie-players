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
	/** False outside gather mode, where no choice can be eliminated. */
	gather = true;
	/** Name each choice apart from its content, as a drag tile's `aria-label` does. */
	named = false;
	texts: Array<[string, string]> = [];
	modes: boolean[] = [];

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
				isEliminable: () => this.gather && !this.selected.has(id),
				setEliminated: (eliminated: boolean) => {
					this.calls.push([id, eliminated]);
					if (this.rerenderOnSet) this.render();
				},
				...(this.named && {
					setEliminatedText: (text: string) => {
						this.texts.push([id, text]);
						if (this.rerenderOnSet) this.render();
					},
				}),
			};
		});
	}

	pieSupportMode(term: string, active: boolean) {
		if (term === "answer-masking") this.modes.push(active);
	}
}
customElements.define("mode-choices", ModeChoices);

const STATE_KEY = "assessment:section:attempt:item:mc1";

/** An element tool state store holding `eliminated` for the element `mc1`. */
const storeHolding = (eliminated: string[]) => {
	const states = new Map<string, unknown>([
		[`${STATE_KEY}|answerEliminator`, { eliminatedChoices: eliminated }],
	]);
	return {
		getState: (key: string, toolId: string) => states.get(`${key}|${toolId}`),
		setState: (key: string, toolId: string, state: unknown) => {
			states.set(`${key}|${toolId}`, state);
		},
	};
};

const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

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

test("a tool mounting off shows and blocks the masks its store holds, and offers no toggle", () => {
	const element = (document.createElement("mode-choices") as ModeChoices).render([
		"a",
		"b",
		"c",
	]);
	element.id = "mc1";
	document.body.append(element);
	core = new AnswerEliminatorCore("hatch");
	core.setInteraction("masking");
	core.setStoreIntegration(storeHolding(["b"]), { mc1: STATE_KEY });

	core.initializeForQuestion(element, false);

	const rows = Array.from(element.querySelectorAll<HTMLElement>(".row"));
	expect(rows.map((row) => row.classList.contains("pie-answer-eliminator-hatched"))).toEqual([
		false,
		true,
		false,
	]);
	expect(rows[1].getAttribute("data-pie-answer-eliminated")).toBe("true");
	// Only the masked choice is blocked: the mode itself is off.
	expect(element.calls).toEqual([["b", true]]);
	expect(element.modes).toEqual([]);
	expect(element.querySelectorAll("button.pie-answer-eliminator-toggle")).toHaveLength(0);

	element.calls = [];
	core.initializeForQuestion(element);
	expect(element.calls).toEqual([
		["a", true],
		["c", true],
	]);
	expect(element.modes).toEqual([true]);
	const covers = element.querySelectorAll<HTMLButtonElement>("button.pie-answer-eliminator-toggle--cover");
	expect(Array.from(covers, (cover) => cover.getAttribute("aria-pressed"))).toEqual([
		"false",
		"true",
		"false",
	]);
});

test("a masked legacy choice cannot be selected once the tool mounts off", () => {
	const root = document.createElement("multiple-choice");
	root.id = "mc1";
	root.innerHTML = choiceMarkup("a", "Alpha") + choiceMarkup("b", "Beta");
	document.body.append(root);
	core = new AnswerEliminatorCore("hatch");
	core.setInteraction("masking");
	core.setStoreIntegration(storeHolding(["b"]), { mc1: STATE_KEY });

	core.initializeForQuestion(root, false);

	expect(Array.from(root.querySelectorAll("input"), (input) => input.disabled)).toEqual([
		false,
		true,
	]);
	expect(root.querySelector(".pie-answer-eliminator-sr-announcement")?.textContent).toBe(
		" (masked)",
	);
});

test("with the toggle interaction, a struck choice comes back struck with the toggle that restores it", () => {
	const element = (document.createElement("mode-choices") as ModeChoices).render([
		"a",
		"b",
	]);
	element.id = "mc1";
	document.body.append(element);
	core = new AnswerEliminatorCore();
	core.setStoreIntegration(storeHolding(["b"]), { mc1: STATE_KEY });

	core.initializeForQuestion(element, false);

	expect(element.calls).toEqual([["b", true]]);
	const toggles = element.querySelectorAll<HTMLButtonElement>("button.pie-answer-eliminator-toggle");
	// As turning the tool off leaves it: the struck choice keeps its toggle.
	expect(toggles).toHaveLength(1);
	expect(toggles[0].getAttribute("aria-label")).toBe("Eliminate Choice b");
	expect(toggles[0].getAttribute("aria-pressed")).toBe("true");
	expect(toggles[0].style.display).toBe("");
});

test("outside gather mode the masking mode is withheld and no choice shows masked", async () => {
	const element = (document.createElement("mode-choices") as ModeChoices).render([
		"a",
		"b",
		"c",
	]);
	document.body.append(element);
	core = new AnswerEliminatorCore("hatch");
	core.setInteraction("masking");
	core.disableStateRestoration();
	const availability: boolean[] = [];
	core.setAvailabilityListener((available) => availability.push(available));
	core.initializeForQuestion(element);
	const rows = Array.from(element.querySelectorAll<HTMLElement>(".row"));
	const covers = () =>
		Array.from(element.querySelectorAll<HTMLButtonElement>("button.pie-answer-eliminator-toggle--cover"));
	covers()[1].click();
	expect(element.modes).toEqual([true]);

	// The element leaves gather mode, as evaluate does, with the mode still on.
	element.calls = [];
	element.gather = false;
	element.setAttribute("data-mode", "evaluate");
	await settle();

	expect(core.isAvailable()).toBe(false);
	expect(availability).toEqual([false]);
	expect(rows.some((row) => row.classList.contains("pie-answer-eliminator-hatched"))).toBe(false);
	expect(rows.some((row) => row.hasAttribute("data-pie-answer-eliminated"))).toBe(false);
	expect(element.querySelector(".pie-answer-eliminator-sr-announcement")).toBe(null);
	expect(element.calls.toSorted()).toEqual([
		["a", false],
		["b", false],
		["c", false],
	]);
	expect(element.modes).toEqual([true, false]);
	expect(covers().map((cover) => cover.style.display)).toEqual(["none", "none", "none"]);
	// The mask is kept, for the item's return to gather mode.
	expect(core.getEliminatedCount()).toBe(1);

	element.calls = [];
	element.gather = true;
	element.setAttribute("data-mode", "gather");
	await settle();

	expect(core.isAvailable()).toBe(true);
	expect(availability).toEqual([false, true]);
	expect(rows.map((row) => row.classList.contains("pie-answer-eliminator-hatched"))).toEqual([
		false,
		true,
		false,
	]);
	expect(element.calls.toSorted()).toEqual([
		["a", true],
		["b", true],
		["c", true],
	]);
	expect(element.modes).toEqual([true, false, true]);
	expect(covers()[1].getAttribute("aria-pressed")).toBe("true");
});

test("the toggle interaction keeps its struck choices on show outside gather mode", async () => {
	const element = (document.createElement("mode-choices") as ModeChoices).render([
		"a",
		"b",
	]);
	document.body.append(element);
	core = new AnswerEliminatorCore();
	core.disableStateRestoration();
	core.initializeForQuestion(element);
	const toggles = () =>
		Array.from(element.querySelectorAll<HTMLButtonElement>("button.pie-answer-eliminator-toggle"));
	toggles()[1].click();

	element.gather = false;
	element.setAttribute("data-mode", "evaluate");
	await settle();

	const rows = element.querySelectorAll<HTMLElement>(".row");
	expect(rows[1].getAttribute("data-pie-answer-eliminated")).toBe("true");
	expect(toggles()[1].disabled).toBe(true);
	expect(toggles()[1].getAttribute("aria-pressed")).toBe("true");
	expect(element.calls).toEqual([["b", true]]);
	expect(element.modes).toEqual([]);
});

test("an element naming its choices apart from their content takes the state's wording", async () => {
	const element = document.createElement("mode-choices") as ModeChoices;
	element.named = true;
	element.render(["a", "b"]);
	document.body.append(element);
	core = new AnswerEliminatorCore("hatch");
	core.setInteraction("masking");
	core.disableStateRestoration();
	core.initializeForQuestion(element);
	const covers = () =>
		Array.from(element.querySelectorAll<HTMLButtonElement>("button.pie-answer-eliminator-toggle--cover"));

	covers()[1].click();
	expect(element.texts).toEqual([["b", "(masked)"]]);
	expect(element.querySelector(".pie-answer-eliminator-sr-announcement")).toBe(null);

	core.setInteraction("toggle");
	expect(element.texts).toEqual([
		["b", "(masked)"],
		["b", "(eliminated)"],
	]);
	core.setInteraction("masking");

	element.texts = [];
	element.gather = false;
	element.setAttribute("data-mode", "evaluate");
	await settle();
	expect(element.texts).toEqual([["b", ""]]);

	element.gather = true;
	element.setAttribute("data-mode", "gather");
	await settle();
	expect(element.texts).toEqual([
		["b", ""],
		["b", "(masked)"],
	]);

	element.texts = [];
	covers()[1].click();
	expect(element.texts).toEqual([["b", ""]]);
});

test("an element re-rendering from each call is told the wording and the mode once", async () => {
	const element = document.createElement("mode-choices") as ModeChoices;
	element.named = true;
	element.rerenderOnSet = true;
	element.render(["a", "b"]);
	document.body.append(element);
	core = new AnswerEliminatorCore("hatch");
	core.setInteraction("masking");
	core.disableStateRestoration();
	core.initializeForQuestion(element);
	await settle();

	(element.querySelectorAll<HTMLButtonElement>("button.pie-answer-eliminator-toggle--cover")[1]).click();
	await settle();
	await settle();

	expect(element.texts).toEqual([["b", "(masked)"]]);
	expect(element.modes).toEqual([true]);
	expect(element.querySelectorAll(".pie-answer-eliminator-hatched")).toHaveLength(1);

	core.cleanup();
	expect(element.modes).toEqual([true, false]);
});
