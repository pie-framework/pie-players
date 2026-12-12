import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { afterAll, afterEach, describe, expect, test } from "bun:test";
import { ToolCoordinator, ZIndexLayer } from "../src/services/ToolCoordinator.js";
import { elementSupports } from "../src/services/tool-context.js";
import { createScopedToolId } from "../src/services/tool-instance-id.js";
import {
	type ToolbarContext,
	ToolRegistry,
} from "../src/services/ToolRegistry.js";
import {
	loadItemToolbar,
	mountItemToolbar,
	resolvedItem,
	settle,
	toolbarTool,
} from "./fixtures/item-toolbar-harness.js";

// Every `<pie-item-toolbar>` component test lives in this file: the element is
// defined once, in the window registered first, and a later test file
// registers a fresh window without it.

const ownsDom = typeof window === "undefined";
if (ownsDom) GlobalRegistrator.register();
await loadItemToolbar();

type Mounted = Awaited<ReturnType<typeof mountItemToolbar>>;
const mounted: Mounted[] = [];

afterEach(async () => {
	for (const toolbar of mounted.splice(0)) await toolbar.remove();
});

afterAll(async () => {
	document.body.replaceChildren();
	await settle();
	if (ownsDom && GlobalRegistrator.isRegistered) GlobalRegistrator.unregister();
});

/** A registry of the given tools, recording which tool modules it loads. */
function registryWith(tools: Parameters<typeof toolbarTool>[0][]) {
	const registry = new ToolRegistry();
	const loaded: string[] = [];
	for (const spec of tools) registry.register(toolbarTool(spec));
	registry.setToolModuleLoaders(
		Object.fromEntries(
			tools.map(({ toolId }) => [
				toolId,
				async () => {
					loaded.push(toolId);
				},
			]),
		),
	);
	return { registry, loaded };
}

describe("<pie-item-toolbar> three-pass filtering", () => {
	test("renders and loads exactly the tools that survive all three passes", async () => {
		const { registry, loaded } = registryWith([
			{ toolId: "relevant" },
			{ toolId: "unplaced" },
			{ toolId: "sectionOnly", supportedLevels: ["section"] },
			{ toolId: "irrelevant", visible: () => false },
			{ toolId: "grantedIrrelevant", visible: () => false },
			{ toolId: "inapplicable", applicable: () => false },
			{ toolId: "grantedInapplicable", applicable: () => false },
		]);

		const toolbar = await mountItemToolbar({
			registry,
			placed: [
				{ toolId: "relevant" },
				{ toolId: "sectionOnly" },
				{ toolId: "irrelevant" },
				{ toolId: "grantedIrrelevant", required: true },
				{ toolId: "inapplicable" },
				{ toolId: "grantedInapplicable", alwaysAvailable: true },
			],
		});
		mounted.push(toolbar);

		// Pass 1 drops `unplaced`, the level drops `sectionOnly`, pass 2 drops
		// `irrelevant` but not its granted twin, and pass 3 drops both
		// inapplicable tools, granted or not.
		expect(toolbar.buttonLabels().sort()).toEqual([
			"grantedIrrelevant",
			"relevant",
		]);
		expect(loaded.sort()).toEqual(["grantedIrrelevant", "relevant"]);
	});

	test("takes pass 1 from the tools attribute when no coordinator is in scope", async () => {
		const { registry, loaded } = registryWith([
			{ toolId: "listed" },
			{ toolId: "unlisted" },
			{ toolId: "listedIrrelevant", visible: () => false },
		]);

		const toolbar = await mountItemToolbar({
			registry,
			tools: "listed,listedIrrelevant",
		});
		mounted.push(toolbar);

		expect(toolbar.buttonLabels()).toEqual(["listed"]);
		expect(loaded).toEqual(["listed"]);
	});

	test("re-decides relevance when an element the content names is defined late", async () => {
		const { registry } = registryWith([
			{
				toolId: "masking",
				supportedLevels: ["item"],
				visible: (context) =>
					elementSupports(context).some((element) =>
						element.supports?.includes("answer-masking"),
					),
			},
		]);

		const toolbar = await mountItemToolbar({
			registry,
			placed: [{ toolId: "masking" }],
			item: {
				id: "item-late",
				config: {
					markup: '<late-choice id="q1"></late-choice>',
					elements: { "late-choice": "@acme/late-choice@1.0.0" },
					models: [{ id: "q1", element: "late-choice" }],
				},
			} as any,
		});
		mounted.push(toolbar);
		expect(toolbar.buttonLabels()).toEqual([]);

		class LateChoice extends HTMLElement {
			static pieSupports = ["answer-masking"];
		}
		customElements.define("late-choice--version-1-0-0", LateChoice);
		await settle();

		expect(toolbar.buttonLabels()).toEqual(["masking"]);
	});

	test("reports a throwing relevance or applicability check to the coordinator", async () => {
		const { registry } = registryWith([
			{ toolId: "relevant" },
			{
				toolId: "throwsRelevance",
				visible: () => {
					throw new Error("relevance threw");
				},
			},
			{
				toolId: "throwsApplicability",
				applicable: () => {
					throw new Error("applicability threw");
				},
			},
		]);
		const failures: [string, string][] = [];

		const toolbar = await mountItemToolbar({
			registry,
			placed: [
				{ toolId: "relevant" },
				{ toolId: "throwsRelevance" },
				{ toolId: "throwsApplicability" },
			],
			reportToolFailure: (toolId, phase) => failures.push([toolId, phase]),
		});
		mounted.push(toolbar);

		// Each check keeps its recovery: a throwing relevance check withholds the
		// tool and a throwing applicability gate keeps it.
		expect(toolbar.buttonLabels().sort()).toEqual([
			"relevant",
			"throwsApplicability",
		]);
		expect(new Set(failures.map((failure) => failure.join(" ")))).toEqual(
			new Set([
				"throwsRelevance tool-visibility",
				"throwsApplicability tool-applicability",
			]),
		);
	});
});

describe("<pie-item-toolbar> host resolvers", () => {
	test("a resolver's visible answer replaces relevance and applicability", async () => {
		const { registry } = registryWith([
			{ toolId: "hiddenRelevant" },
			{ toolId: "shownIrrelevant", visible: () => false },
			{ toolId: "shownInapplicable", applicable: () => false },
		]);

		const toolbar = await mountItemToolbar({
			registry,
			placed: [
				{ toolId: "hiddenRelevant" },
				{ toolId: "shownIrrelevant" },
				{ toolId: "shownInapplicable" },
			],
			resolvers: {
				hiddenRelevant: () => ({ visible: false }),
				shownIrrelevant: () => ({ visible: true }),
				shownInapplicable: () => ({ visible: true }),
			},
		});
		mounted.push(toolbar);

		expect(toolbar.buttonLabels().sort()).toEqual([
			"shownInapplicable",
			"shownIrrelevant",
		]);
	});

	test("a resolver that leaves visible out leaves the tool to the registry checks", async () => {
		const { registry } = registryWith([
			{ toolId: "relevant" },
			{ toolId: "irrelevant", visible: () => false },
			{ toolId: "grantedIrrelevant", visible: () => false },
			{ toolId: "grantedInapplicable", applicable: () => false },
		]);

		const toolbar = await mountItemToolbar({
			registry,
			placed: [
				{ toolId: "relevant" },
				{ toolId: "irrelevant" },
				{ toolId: "grantedIrrelevant", required: true },
				{ toolId: "grantedInapplicable", alwaysAvailable: true },
			],
			resolvers: {
				relevant: () => ({ params: { note: "kept" } }),
				irrelevant: () => null,
				grantedIrrelevant: () => undefined,
				grantedInapplicable: () => ({}),
			},
		});
		mounted.push(toolbar);

		// The same outcome as no resolver: relevance drops `irrelevant` but not
		// its granted twin, and applicability drops even a granted tool.
		expect(toolbar.buttonLabels().sort()).toEqual([
			"grantedIrrelevant",
			"relevant",
		]);
	});

	test("a deferring resolver's params still reach the tool", async () => {
		const registry = new ToolRegistry();
		const tool = toolbarTool({ toolId: "probe" });
		let params = null as Record<string, unknown> | null;
		registry.register({
			...tool,
			renderToolbar: (context, toolbarContext) => {
				params = toolbarContext.getToolRenderParams?.("probe") ?? null;
				return tool.renderToolbar?.(context, toolbarContext) ?? null;
			},
		});
		registry.setToolModuleLoaders({ probe: async () => {} });

		const toolbar = await mountItemToolbar({
			registry,
			placed: [{ toolId: "probe" }],
			resolvers: { probe: () => ({ params: { calculatorType: "basic" } }) },
		});
		mounted.push(toolbar);

		expect(toolbar.buttonLabels()).toEqual(["probe"]);
		expect(params).toEqual({ calculatorType: "basic" });
	});
});

/**
 * A registry with one toolbar tool that hands out its toolbar context. With
 * `selfRegister`, the tool registers its scoped entry when it renders, as a tool
 * element mounted with its button does.
 */
function probeRegistry(options: { selfRegister?: boolean } = {}) {
	const registry = new ToolRegistry();
	let toolbarContext: ToolbarContext | null = null;
	const tool = toolbarTool({ toolId: "probe" });
	registry.register({
		...tool,
		renderToolbar: (context, current) => {
			toolbarContext = current;
			if (options.selfRegister) {
				current.toolCoordinator?.registerTool(
					createScopedToolId("probe", current.scope.level, current.scope.scopeId),
					"Probe",
				);
			}
			return tool.renderToolbar?.(context, current) ?? null;
		},
	});
	registry.setToolModuleLoaders({ probe: async () => {} });
	return {
		registry,
		rendered: () => toolbarContext !== null,
		context: () => {
			if (!toolbarContext) throw new Error("probe did not render");
			return toolbarContext;
		},
	};
}

describe("<pie-item-toolbar> coordinator entries", () => {
	test("seeds a toggled tool on the tool layer and releases it with its scope", async () => {
		const coordinator = new ToolCoordinator();
		const { registry, rendered, context } = probeRegistry();
		const toolbar = await mountItemToolbar({
			registry,
			placed: [{ toolId: "probe" }],
			toolCoordinator: coordinator,
			item: resolvedItem("item-1"),
		});
		mounted.push(toolbar);
		for (let round = 0; round < 20 && !rendered(); round += 1) await settle();

		context().toggleTool("probe");
		const [seeded] = coordinator.getVisibleTools({ baseId: "probe" });
		expect(seeded?.id).toBe("probe:item:item-1");
		expect(seeded?.layer).toBe(ZIndexLayer.TOOL);
		expect(context().isToolVisible("probe")).toBe(true);

		toolbar.toolbar.setAttribute("item-id", "item-2");
		(toolbar.toolbar as HTMLElement & { item: unknown }).item =
			resolvedItem("item-2");
		await settle();
		expect(coordinator.getToolState("probe:item:item-1")).toBeUndefined();
		expect(context().isToolVisible("probe")).toBe(false);

		context().toggleTool("probe");
		expect(coordinator.getToolState("probe:item:item-2")?.isVisible).toBe(true);

		await mounted.splice(0)[0]?.remove();
		expect(coordinator.getVisibleTools({ baseId: "probe" })).toEqual([]);
	});

	test("turns an activate-at-init tool on once per scope", async () => {
		const coordinator = new ToolCoordinator();
		const { registry, rendered, context } = probeRegistry();
		const toolbar = await mountItemToolbar({
			registry,
			placed: [{ toolId: "probe", alwaysAvailable: true, activateAtInit: true }],
			toolCoordinator: coordinator,
			item: resolvedItem("item-1"),
		});
		mounted.push(toolbar);
		for (let round = 0; round < 20 && !rendered(); round += 1) await settle();
		await settle();
		expect(coordinator.isToolVisible("probe:item:item-1")).toBe(true);

		context().toggleTool("probe");
		expect(coordinator.isToolVisible("probe:item:item-1")).toBe(false);
		(toolbar.toolbar as HTMLElement & { item: unknown }).item =
			resolvedItem("item-1");
		await settle();
		expect(coordinator.isToolVisible("probe:item:item-1")).toBe(false);

		toolbar.toolbar.setAttribute("item-id", "item-2");
		(toolbar.toolbar as HTMLElement & { item: unknown }).item =
			resolvedItem("item-2");
		await settle();
		expect(coordinator.isToolVisible("probe:item:item-2")).toBe(true);
	});

	test("leaves a tool off that the profile does not activate at init", async () => {
		const coordinator = new ToolCoordinator();
		const { registry, rendered } = probeRegistry();
		const toolbar = await mountItemToolbar({
			registry,
			placed: [{ toolId: "probe", alwaysAvailable: true }],
			toolCoordinator: coordinator,
			item: resolvedItem("item-1"),
		});
		mounted.push(toolbar);
		for (let round = 0; round < 20 && !rendered(); round += 1) await settle();
		await settle();
		expect(coordinator.isToolVisible("probe:item:item-1")).toBe(false);
	});

	test("releases an entry its tool registered itself with its scope", async () => {
		const coordinator = new ToolCoordinator();
		const { registry, rendered, context } = probeRegistry({ selfRegister: true });
		const toolbar = await mountItemToolbar({
			registry,
			placed: [{ toolId: "probe" }],
			toolCoordinator: coordinator,
			item: resolvedItem("item-1"),
		});
		mounted.push(toolbar);
		for (let round = 0; round < 20 && !rendered(); round += 1) await settle();
		expect(coordinator.getToolState("probe:item:item-1")).toBeDefined();

		context().toggleTool("probe");
		expect(coordinator.isToolVisible("probe:item:item-1")).toBe(true);

		toolbar.toolbar.setAttribute("item-id", "item-2");
		(toolbar.toolbar as HTMLElement & { item: unknown }).item =
			resolvedItem("item-2");
		await settle();
		expect(coordinator.getToolState("probe:item:item-1")).toBeUndefined();
		expect(coordinator.getToolState("probe:item:item-2")?.isVisible).toBe(false);

		await mounted.splice(0)[0]?.remove();
		expect(coordinator.getToolState("probe:item:item-2")).toBeUndefined();
	});
});

describe("<pie-item-toolbar> active-state wiring", () => {
	/**
	 * A tool whose `sync` reads reactive state, as a tool syncing from its
	 * element or coordinator does, and counts its active-state subscriptions.
	 */
	function syncingRegistry(cell: { value: number }) {
		const counts = { syncs: 0, subscribes: 0, unsubscribes: 0 };
		let notify: ((active: boolean) => void) | null = null;
		const base = toolbarTool({ toolId: "syncing" });
		const registry = new ToolRegistry();
		registry.register({
			...base,
			renderToolbar: () => ({
				toolId: "syncing",
				button: {
					toolId: "syncing",
					label: "syncing",
					icon: "test",
					ariaLabel: "syncing",
					onClick: () => {},
				},
				sync: () => {
					void cell.value;
					counts.syncs += 1;
				},
				subscribeActive: (callback) => {
					counts.subscribes += 1;
					notify = callback;
					return () => {
						counts.unsubscribes += 1;
					};
				},
			}),
		});
		registry.setToolModuleLoaders({ syncing: async () => {} });
		return { registry, counts, notify: (active: boolean) => notify?.(active) };
	}

	test("a tool's sync reading state does not resubscribe its active state", async () => {
		const { reactiveCell } = await import("./fixtures/reactive-cell.svelte.ts");
		const cell = reactiveCell(0);
		const { registry, counts } = syncingRegistry(cell);
		const toolbar = await mountItemToolbar({
			registry,
			placed: [{ toolId: "syncing", alwaysAvailable: true }],
		});
		mounted.push(toolbar);
		await settle();
		const settled = { ...counts };
		expect(settled.subscribes).toBeGreaterThan(0);
		expect(settled.syncs).toBeGreaterThan(0);

		cell.value = 1;
		await settle();
		expect(counts.subscribes).toBe(settled.subscribes);
		expect(counts.unsubscribes).toBe(settled.unsubscribes);
	});

	test("an active-state signal reaches the button and unsubscribes on removal", async () => {
		const { reactiveCell } = await import("./fixtures/reactive-cell.svelte.ts");
		const { registry, counts, notify } = syncingRegistry(reactiveCell(0));
		const toolbar = await mountItemToolbar({
			registry,
			placed: [{ toolId: "syncing", alwaysAvailable: true }],
		});
		await settle();
		const button = () =>
			toolbar.toolbar.shadowRoot?.querySelector<HTMLButtonElement>(
				"button.item-toolbar__button",
			);
		expect(button()?.getAttribute("aria-pressed")).toBe("false");

		notify(true);
		await settle();
		expect(button()?.getAttribute("aria-pressed")).toBe("true");

		await toolbar.remove();
		expect(counts.unsubscribes).toBe(counts.subscribes);
	});
});

describe("<pie-item-toolbar> page-tab-order shell", () => {
	/** A tool opening a page-tab-order shell around one control, as the calculator does. */
	function shelledRegistry() {
		let notify: ((active: boolean) => void) | null = null;
		const element = document.createElement("div");
		const control = document.createElement("button");
		control.textContent = "tool control";
		element.append(control);
		const registry = new ToolRegistry();
		registry.register({
			...toolbarTool({ toolId: "shelled" }),
			renderToolbar: () => ({
				toolId: "shelled",
				button: {
					toolId: "shelled",
					label: "shelled",
					icon: "test",
					ariaLabel: "shelled",
					onClick: () => {},
				},
				elements: [
					{
						element,
						mount: "after-buttons",
						shell: { title: "shelled", closeable: true, pageTabOrder: true },
					},
				],
				subscribeActive: (callback) => {
					notify = callback;
					return () => {};
				},
			}),
		});
		registry.setToolModuleLoaders({ shelled: async () => {} });
		return { registry, open: () => notify?.(true) };
	}

	function deepActiveElement(): Element | null {
		let active = document.activeElement;
		while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
		return active;
	}

	/** Opens the shell from its toolbar button, so the button is the opener. */
	async function openShell(toolbar: Mounted, open: () => void) {
		toolbar.toolbar.shadowRoot
			?.querySelector<HTMLButtonElement>('button[aria-label="shelled"]')
			?.focus();
		open();
		await settle();
		const guard = (edge: "start" | "end") =>
			document.querySelector<HTMLElement>(`[data-pie-tool-shell-focus-guard="${edge}"]`);
		return { start: guard("start"), end: guard("end") };
	}

	test("with no scope element, Tab off the shell's end reaches the page's next stop", async () => {
		const { registry, open } = shelledRegistry();
		const toolbar = await mountItemToolbar({
			registry,
			placed: [{ toolId: "shelled", alwaysAvailable: true }],
		});
		mounted.push(toolbar);
		const next = document.createElement("button");
		next.textContent = "after the toolbar";
		toolbar.toolbar.after(next);

		const { start, end } = await openShell(toolbar, open);
		expect(end).not.toBeNull();
		end?.focus();
		expect(deepActiveElement()).toBe(next);

		next.remove();
		// The guards ignore focus until the redirect that moved it has settled.
		await settle(1);
		end?.focus();
		expect(deepActiveElement()?.getAttribute("aria-label")).toBe("shelled");

		await settle(1);
		start?.focus();
		expect(deepActiveElement()?.getAttribute("aria-label")).toBe("shelled");
		expect(start?.hasAttribute("aria-hidden")).toBe(false);
		expect(end?.hasAttribute("aria-hidden")).toBe(false);
	});

	test("Tab off the shell's end skips a scope control that cannot take focus", async () => {
		const { registry, open } = shelledRegistry();
		const toolbar = await mountItemToolbar({
			registry,
			placed: [{ toolId: "shelled", alwaysAvailable: true }],
		});
		mounted.push(toolbar);
		const scope = document.createElement("div");
		const hidden = document.createElement("button");
		hidden.style.visibility = "hidden";
		const choice = document.createElement("input");
		choice.type = "radio";
		scope.append(hidden, choice);
		toolbar.toolbar.before(scope);
		(toolbar.toolbar as HTMLElement & { scopeElement: HTMLElement }).scopeElement = scope;
		await settle();

		const { end } = await openShell(toolbar, open);
		end?.focus();
		expect(deepActiveElement()).toBe(choice);
		scope.remove();
	});
});
