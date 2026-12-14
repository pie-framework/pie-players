/**
 * The answer eliminator appears where an element declares answer masking, with
 * a name-based fallback for elements that declare nothing, narrowed to the
 * elements its host config lists, and its policy parameter `strategy` reaches
 * the element the toolbar renders.
 */

import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
	ToolRegistry,
	type ToolContext,
	type ToolbarContext,
} from "@pie-players/pie-assessment-toolkit/tools/registration";
import { resolveInterfaceI18n } from "@pie-players/pie-players-shared/i18n/provider";

import { answerEliminatorToolRegistration } from "../src/index.js";
import { PACKAGED_TOOL_TAG_MAP } from "../src/packaged-capability-composition.js";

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

const createFakeElement = () => {
	const attrs = new Map<string, string>();
	return {
		style: {},
		setAttribute: (name: string, value: string) => attrs.set(name, value),
		getAttribute: (name: string) => attrs.get(name) ?? null,
	} as unknown as HTMLElement;
};

const context: ToolContext = {
	level: "item",
	assessment: {} as any,
	itemRef: { id: "i1" } as any,
	item: { id: "i1", config: { elements: {} } } as any,
};

const renderToolbar = (parameters: Record<string, unknown> | null) => {
	const toolbarContext = {
		scope: { level: "item", scopeId: "i1" },
		itemId: "i1",
		catalogId: "i1",
		i18n: resolveInterfaceI18n(null),
		toolCoordinator: null,
		toolkitCoordinator: null,
		getToolParameters: (toolId: string) =>
			toolId === "answerEliminator" ? parameters : null,
		toggleTool: () => {},
		isToolVisible: () => false,
		subscribeVisibility: null,
		componentOverrides: {
			toolTagMap: PACKAGED_TOOL_TAG_MAP,
			toolComponentFactories: { answerEliminator: () => createFakeElement() },
		},
	} as unknown as ToolbarContext;
	return answerEliminatorToolRegistration.renderToolbar?.(context, toolbarContext);
};

const renderStrategy = (parameters: Record<string, unknown> | null) =>
	renderToolbar(parameters)?.elements?.[0]?.element?.getAttribute("strategy");

test("the answer eliminator's button draws its registration's icon", () => {
	expect(renderToolbar(null)?.button?.icon).toBe(
		answerEliminatorToolRegistration.icon,
	);
});

test("the answer eliminator takes its strategy from its policy parameters", () => {
	expect(renderStrategy({ strategy: "mask" })).toBe("mask");
	expect(renderStrategy({ strategy: "cross" })).toBe("cross");
	expect(renderStrategy({ strategy: "hatch" })).toBe("hatch");
	expect(renderStrategy({ strategy: "erase" })).toBe("strikethrough");
	expect(renderStrategy(null)).toBe("strikethrough");
});

test("the answer eliminator takes its interaction from its policy parameters", () => {
	const renderInteraction = (parameters: Record<string, unknown> | null) =>
		renderToolbar(parameters)?.elements?.[0]?.element?.getAttribute("interaction");
	expect(renderInteraction({ interaction: "masking" })).toBe("masking");
	expect(renderInteraction({ interaction: "modal" })).toBe("toggle");
	expect(renderInteraction(null)).toBe("toggle");
});

test("the masking interaction names and draws the toolbar button for masking", () => {
	const toggle = renderToolbar(null)?.button;
	const masking = renderToolbar({ interaction: "masking" })?.button;
	expect(toggle?.ariaLabel).toBe("Strike Through, eliminate answer choices");
	expect(masking?.ariaLabel).toBe("Answer Masking, mask answer choices");
	expect(masking?.tooltip).toBe("Answer Masking");
	expect(masking?.icon).toBe("eye-slash");
	expect(masking?.faIconName).toBe("eye-slash");
});

describe("outside gather mode", () => {
	/**
	 * The toolbar's view of one rendered eliminator: its overlay, which reports
	 * availability as `<pie-tool-answer-eliminator>` does, its button after each
	 * sync, and the toggles it asked for.
	 */
	const mount = (interaction: "toggle" | "masking") => {
		const overlay = document.createElement("div");
		let visible = false;
		const toggled: string[] = [];
		const toolbarContext = {
			scope: { level: "item", scopeId: "i1" },
			itemId: "i1",
			catalogId: "i1",
			i18n: resolveInterfaceI18n(null),
			toolCoordinator: null,
			toolkitCoordinator: null,
			getToolParameters: (toolId: string) =>
				toolId === "answerEliminator" ? { interaction } : null,
			toggleTool: (toolId: string) => {
				toggled.push(toolId);
				visible = !visible;
			},
			isToolVisible: () => visible,
			subscribeVisibility: null,
			componentOverrides: {
				toolTagMap: PACKAGED_TOOL_TAG_MAP,
				toolComponentFactories: { answerEliminator: () => overlay },
			},
		} as unknown as ToolbarContext;
		const rendered = answerEliminatorToolRegistration.renderToolbar?.(
			context,
			toolbarContext,
		);
		const notified: boolean[] = [];
		rendered?.subscribeActive?.((active) => {
			notified.push(active);
			rendered.sync?.();
		});
		const report = (available: boolean) => {
			overlay.setAttribute("data-available", String(available));
			overlay.dispatchEvent(
				new CustomEvent("pie-answer-eliminator-availability-change", {
					detail: { available },
				}),
			);
		};
		const open = () => {
			visible = true;
			rendered?.sync?.();
		};
		return { button: rendered?.button, report, open, toggled, notified };
	};

	test("the masking mode is withheld while the item offers nothing to mask", () => {
		const { button, report, notified } = mount("masking");
		report(false);
		expect(notified).toEqual([false]);
		expect(button?.disabled).toBe(true);
		report(true);
		expect(button?.disabled).toBe(false);
	});

	test("a masking mode on as the item leaves gather mode ends", () => {
		const { button, report, open, toggled, notified } = mount("masking");
		open();
		expect(button?.active).toBe(true);
		report(false);
		expect(toggled).toEqual(["answerEliminator"]);
		expect(notified).toEqual([false]);
		expect(button?.active).toBe(false);
		expect(button?.disabled).toBe(true);
	});

	test("the toggle interaction keeps its button", () => {
		const { button, report, open, toggled } = mount("toggle");
		open();
		report(false);
		expect(button?.disabled).toBe(false);
		expect(button?.active).toBe(true);
		expect(toggled).toEqual([]);
	});
});

function itemContext(config: Record<string, unknown>): ToolContext {
	return {
		level: "item",
		assessment: {} as any,
		itemRef: { id: "i1" } as any,
		item: { id: "i1", config } as any,
	};
}

/** Passes 2 and 3 as `<pie-item-toolbar>` asks them for an item and its elements. */
function toolbarShowsEliminator(
	config: Record<string, unknown>,
	toolConfig: Record<string, unknown> | null = null,
): boolean {
	const registry = new ToolRegistry();
	registry.register(answerEliminatorToolRegistration);
	const item = itemContext(config);
	const elementContexts = ((config.models as any[]) ?? [])
		.filter((model) => typeof model?.id === "string")
		.map((model) => ({ ...item, level: "element", elementId: model.id }) as ToolContext);
	return registry
		.filterDecidedToolIds(
			[{ toolId: "answerEliminator" }],
			"item",
			[item, ...elementContexts],
			undefined,
			(toolId) => (toolId === "answerEliminator" ? toolConfig : null),
		)
		.includes("answerEliminator");
}

function define(tag: string, pieSupports?: unknown): void {
	class Element extends HTMLElement {}
	if (pieSupports !== undefined) {
		Object.defineProperty(Element, "pieSupports", { value: pieSupports });
	}
	customElements.define(tag, Element);
}

describe("answer eliminator relevance", () => {
	test("an element built outside pie-players that declares answer masking gets it", () => {
		define("acme-choice-grid--version-3-0-0", ["answer-masking"]);

		expect(
			toolbarShowsEliminator({
				elements: { "acme-choice-grid": "@acme/choice-grid@3.0.0" },
				models: [{ id: "q1", element: "acme-choice-grid" }],
			}),
		).toBe(true);
	});

	test("an element that declares nothing else does not, whatever its model holds", () => {
		define("acme-sorter");
		define("acme-other-supports", ["text-to-speech"]);

		expect(
			toolbarShowsEliminator({
				models: [
					{ id: "q1", element: "acme-sorter", choices: [{ value: "a" }] },
					{ id: "q2", element: "acme-other-supports" },
				],
			}),
		).toBe(false);
	});

	test("a declaration decides, even for an element the fallback names", () => {
		define("pie-multiple-choice--version-99-0-0", []);

		expect(
			toolbarShowsEliminator({
				elements: { "pie-multiple-choice": "@pie-element/multiple-choice@99.0.0" },
				models: [{ id: "q1", element: "pie-multiple-choice" }],
			}),
		).toBe(false);
	});

	test("one declaring element among others is enough", () => {
		define("acme-mixed-choice", ["answer-masking"]);
		define("acme-mixed-passage");

		expect(
			toolbarShowsEliminator({
				models: [
					{ id: "q1", element: "acme-mixed-passage" },
					{ id: "q2", element: "acme-mixed-choice" },
				],
			}),
		).toBe(true);
	});

	test("an undefined element is decided again once it is defined", () => {
		const config = {
			elements: { "acme-late-choice": "@acme/late-choice@1.0.0" },
			models: [{ id: "q1", element: "acme-late-choice" }],
		};
		expect(toolbarShowsEliminator(config)).toBe(false);

		define("acme-late-choice--version-1-0-0", ["answer-masking"]);
		expect(toolbarShowsEliminator(config)).toBe(true);
	});

	describe("elements that declare nothing", () => {
		for (const element of [
			"multiple-choice",
			"pie-multiple-choice",
			"pie-element-multiple-choice",
			"multiple-choice--version-13-4-0",
			"pie-element-multiple-choice--version-13-4-0-next-18",
			"ebsr",
			"pie-ebsr",
		]) {
			test(`${element} keeps the eliminator`, () => {
				expect(toolbarShowsEliminator({ models: [{ id: "q1", element }] })).toBe(true);
			});
		}

		test("a custom tag bound to @pie-element/multiple-choice keeps it", () => {
			expect(
				toolbarShowsEliminator({
					elements: { "mc-1": "@pie-element/multiple-choice@13.4.0" },
					models: [{ id: "q1", element: "mc-1" }],
				}),
			).toBe(true);
		});

		for (const element of [
			"select-text",
			"inline-choice",
			"inline-dropdown",
			"placement-ordering",
			"categorize",
			"drag-in-the-blank",
		]) {
			test(`${element} does not get it`, () => {
				expect(
					toolbarShowsEliminator({
						models: [{ id: "q1", element, choices: [{ value: "a" }] }],
					}),
				).toBe(false);
			});
		}

		test("a model that names no element does not count, whatever its choices", () => {
			expect(
				toolbarShowsEliminator({
					models: [{ id: "q1", choices: [{ value: "a" }, { value: "b" }] }],
				}),
			).toBe(false);
		});
	});
});

describe("answer eliminator element allowlist", () => {
	beforeAll(() => {
		define("pie-element-select-text--version-3-0-0", ["answer-masking"]);
		define("pie-element-multiple-choice--version-13-0-0", ["answer-masking"]);
	});

	const selectText = {
		elements: { "pie-element-select-text": "@pie-element/select-text@3.0.0" },
		models: [{ id: "q1", element: "pie-element-select-text" }],
	};
	const mixed = {
		elements: {
			"pie-element-select-text": "@pie-element/select-text@3.0.0",
			"pie-element-multiple-choice": "@pie-element/multiple-choice@13.0.0",
		},
		models: [
			{ id: "q1", element: "pie-element-select-text" },
			{ id: "q2", element: "pie-element-multiple-choice" },
		],
	};
	const onlyMultipleChoice = { elements: ["multiple-choice"] };

	test("an element the list leaves out does not get the eliminator", () => {
		expect(toolbarShowsEliminator(selectText)).toBe(true);
		expect(toolbarShowsEliminator(selectText, onlyMultipleChoice)).toBe(false);
	});

	test("a listed element keeps it, beside one left out", () => {
		expect(toolbarShowsEliminator(mixed, onlyMultipleChoice)).toBe(true);
	});

	test("a listed element that declares nothing keeps it", () => {
		expect(
			toolbarShowsEliminator(
				{ models: [{ id: "q1", element: "multiple-choice" }] },
				onlyMultipleChoice,
			),
		).toBe(true);
	});

	test("listing does not give it to an element without answer masking", () => {
		define("pie-element-categorize--version-1-0-0");
		expect(
			toolbarShowsEliminator(
				{ models: [{ id: "q1", element: "pie-element-categorize--version-1-0-0" }] },
				{ elements: ["categorize"] },
			),
		).toBe(false);
	});

	test("a tag bound to another package does not match by its own name", () => {
		define("multiple-choice--version-2-0-0", ["answer-masking"]);
		expect(
			toolbarShowsEliminator(
				{
					elements: { "multiple-choice": "@acme/multiple-choice@2.0.0" },
					models: [{ id: "q1", element: "multiple-choice" }],
				},
				onlyMultipleChoice,
			),
		).toBe(false);
	});

	test("an empty list, or one that is not a list, allows none", () => {
		expect(toolbarShowsEliminator(mixed, { elements: [] })).toBe(false);
		expect(toolbarShowsEliminator(mixed, { elements: "multiple-choice" })).toBe(false);
	});

	test("the overlay takes the listed elements' model ids", () => {
		const elementIds = (toolConfig: Record<string, unknown> | null) => {
			const overlay = createFakeElement() as HTMLElement & {
				elementIds?: readonly string[];
			};
			const toolbarContext = {
				scope: { level: "item", scopeId: "i1" },
				itemId: "i1",
				catalogId: "i1",
				i18n: resolveInterfaceI18n(null),
				toolCoordinator: null,
				toolkitCoordinator: {
					getToolConfig: (toolId: string) =>
						toolId === "answerEliminator" ? toolConfig : null,
				},
				getToolParameters: () => null,
				toggleTool: () => {},
				isToolVisible: () => false,
				subscribeVisibility: null,
				componentOverrides: {
					toolTagMap: PACKAGED_TOOL_TAG_MAP,
					toolComponentFactories: { answerEliminator: () => overlay },
				},
			} as unknown as ToolbarContext;
			answerEliminatorToolRegistration
				.renderToolbar?.(itemContext(mixed), toolbarContext)
				?.sync?.();
			return overlay.elementIds;
		};

		expect(elementIds(onlyMultipleChoice)).toEqual(["q2"]);
		expect(elementIds(null)).toBeUndefined();
	});

	test("config validation rejects an elements value that is not a list of names", () => {
		const validate = answerEliminatorToolRegistration.validateConfig!;
		expect(validate({})).toEqual([]);
		expect(validate(onlyMultipleChoice)).toEqual([]);
		for (const elements of ["multiple-choice", [""], [3]]) {
			expect(validate({ elements })).toEqual([
				expect.objectContaining({
					code: "tools.invalidProviderConfig",
					severity: "error",
					path: "providers.answerEliminator.elements",
				}),
			]);
		}
	});
});
