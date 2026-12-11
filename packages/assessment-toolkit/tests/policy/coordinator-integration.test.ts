/**
 * ToolkitCoordinator ↔ ToolPolicyEngine integration (M8 PR 2 + PR 4).
 *
 * Verifies the additive engine surface introduced in PR 2 and the
 * auto-detection heuristic tightened in PR 4:
 *
 *   - `decideToolPolicy(...)` round-trips through the engine for the
 *     section level under the no-assessment default.
 *   - `onPolicyChange(...)` fires for `updateAssessment`,
 *     `registerItemSettings`, `updateToolConfig`, `updateToolsPlacement`,
 *     and `setPnpEnforcement`.
 *   - `pnpEnforcement: "off"` short-circuits the PNP/profile source so a
 *     PNP-supported tool does NOT auto-promote to `alwaysAvailable`.
 *   - The auto-mode heuristic — `pnpEnforcement` defaults to `"off"`
 *     until profile material is bound (PNP / district policy / test
 *     administration on the assessment, or, for a decision scoped to an
 *     item, `requiredTools` / `restrictedTools` in the
 *     item's settings). A bare assessment record (just `id` / `name`) keeps
 *     `"off"`. Host overrides via {@link setPnpEnforcement} are
 *     sticky across assessment swaps.
 */

import { describe, expect, test } from "bun:test";

import type { AssessmentEntity } from "@pie-players/pie-players-shared/types";

import { ToolkitCoordinator } from "../../src/services/ToolkitCoordinator.js";
import type {
	PolicySource,
	PolicySourceResult,
	ToolPolicyChangeEvent,
} from "../../src/policy/engine.js";
import type { ToolContext } from "../../src/services/tool-context.js";
import type {
	ToolbarContext,
	ToolContextResolverResult,
} from "../../src/services/ToolRegistry.js";
import { createTestToolRegistry } from "../fixtures/test-tool-registry.js";

// Tool ids chosen to satisfy the registry's per-tool `supportedLevels`
// validation. `graph` / `periodicTable` are section-only; `theme` is
// assessment+section; `lineReader` works across section/passage/item.
// `textToSpeech` is item+passage.
//
// Supplied explicitly from a test-local registry: the coordinator no longer
// falls back to a packaged one, and this package cannot import the composition
// package that owns it without a dependency cycle.
function makeCoordinator(extra?: {
	tools?: ConstructorParameters<typeof ToolkitCoordinator>[0]["tools"];
	toolContextResolvers?: ConstructorParameters<
		typeof ToolkitCoordinator
	>[0]["toolContextResolvers"];
}) {
	return new ToolkitCoordinator({
		assessmentId: "coord-integration",
		lazyInit: true,
		tools: extra?.tools ?? {
			placement: {
				section: ["graph", "theme"],
				item: ["textToSpeech"],
			},
		},
		toolContextResolvers: extra?.toolContextResolvers,
		toolRegistry: createTestToolRegistry(),
	});
}

function readVisibleToolIds(
	coord: ToolkitCoordinator,
	level: "section" | "item" | "passage" = "section",
	scopeId = "*",
): string[] {
	return coord
		.decideToolPolicy({
			level,
			scope: { level, scopeId },
		})
		.visibleTools.map((entry) => entry.toolId);
}

describe("ToolkitCoordinator policy-engine integration", () => {
	test("decideToolPolicy returns the section placement", () => {
		const coord = makeCoordinator();

		const decision = coord.decideToolPolicy({
			level: "section",
			scope: { level: "section", scopeId: "*" },
		});
		const decisionIds = decision.visibleTools.map((entry) => entry.toolId);

		expect(decisionIds).toEqual(["graph", "theme"]);
	});

	test("decideToolPolicy honors level scoping (item placement is independent)", () => {
		const coord = makeCoordinator();

		const itemDecision = coord.decideToolPolicy({
			level: "item",
			scope: { level: "item", scopeId: "i1" },
		});
		expect(itemDecision.visibleTools.map((e) => e.toolId)).toEqual([
			"textToSpeech",
		]);
	});

	test("tool context resolvers attach render params without changing policy gates", () => {
		const context = {
			level: "item",
			assessment: {},
			itemRef: { id: "i1" },
			item: { id: "i1", config: {} },
		} as ToolContext;
		const toolbarContext = {
			scope: { level: "item", scopeId: "i1" },
		} as ToolbarContext;
		const coord = makeCoordinator({
			tools: {
				placement: {
					item: ["calculator"],
				},
			},
			toolContextResolvers: {
				calculator: () => ({
					visible: true,
					params: {
						calculatorType: "scientific",
						availableTypes: ["scientific"],
					},
				}),
			},
		});

		expect(
			coord
				.decideToolPolicy({
					level: "item",
					scope: { level: "item", scopeId: "i1" },
				})
				.visibleTools.map((entry) => entry.toolId),
		).toEqual(["calculator"]);
		expect(
			coord.resolveToolContext({
				toolId: "calculator",
				context,
				toolbarContext,
			}),
		).toEqual({
			toolId: "calculator",
			visible: true,
			params: {
				calculatorType: "scientific",
				availableTypes: ["scientific"],
			},
			reason: undefined,
		});

		coord.updateToolConfig("calculator", { enabled: false });
		expect(
			coord
				.decideToolPolicy({
					level: "item",
					scope: { level: "item", scopeId: "i1" },
				})
				.visibleTools.map((entry) => entry.toolId),
		).toEqual([]);
	});

	test("a resolver that answers no visibility leaves it out of the resolved context", () => {
		const context = {
			level: "item",
			assessment: {},
			itemRef: { id: "i1" },
			item: { id: "i1", config: {} },
		} as ToolContext;
		const toolbarContext = {
			scope: { level: "item", scopeId: "i1" },
		} as ToolbarContext;
		const resolveWith = (result: ToolContextResolverResult | null | undefined) =>
			makeCoordinator({
				tools: { placement: { item: ["calculator"] } },
				toolContextResolvers: { calculator: () => result },
			}).resolveToolContext({ toolId: "calculator", context, toolbarContext });

		expect(resolveWith(null)).toEqual({ toolId: "calculator", params: {} });
		expect(resolveWith(undefined)).toEqual({ toolId: "calculator", params: {} });
		expect(resolveWith({ params: { calculatorType: "basic" } })).toEqual({
			toolId: "calculator",
			params: { calculatorType: "basic" },
			reason: undefined,
		});
		expect(resolveWith({ visible: false, reason: "none" })).toEqual({
			toolId: "calculator",
			visible: false,
			params: {},
			reason: "none",
		});
	});

	test("setToolContextResolvers replaces the resolver map and emits one change", () => {
		const coord = makeCoordinator({
			tools: {
				placement: {
					item: ["calculator", "textToSpeech"],
				},
			},
			toolContextResolvers: {
				calculator: () => ({ visible: true }),
			},
		});
		let changes = 0;
		coord.onToolContextResolverChange(() => {
			changes += 1;
		});

		coord.setToolContextResolvers({
			textToSpeech: () => ({ visible: false }),
		});

		expect(changes).toBe(1);
		expect(coord.hasToolContextResolver("calculator")).toBe(false);
		expect(coord.hasToolContextResolver("textToSpeech")).toBe(true);
	});

	test("updateToolConfig pushes tools changes into the engine and emits a change event", () => {
		const coord = makeCoordinator();
		const events: ToolPolicyChangeEvent[] = [];
		coord.onPolicyChange((event) => events.push(event));

		coord.updateToolConfig("graph", { enabled: false });

		expect(events.length).toBeGreaterThanOrEqual(1);
		expect(events.at(-1)?.reason).toBe("inputs");
		// Provider veto removes the tool from the section decision.
		expect(readVisibleToolIds(coord)).toEqual(["theme"]);
	});

	test("updateToolsPlacement rewrites section placement and emits a change event", () => {
		const coord = makeCoordinator();
		const events: ToolPolicyChangeEvent[] = [];
		coord.onPolicyChange((event) => events.push(event));

		coord.updateToolsPlacement({ section: ["theme"] });

		expect(events.length).toBeGreaterThanOrEqual(1);
		expect(events.at(-1)?.reason).toBe("inputs");
		expect(readVisibleToolIds(coord)).toEqual(["theme"]);
	});

	test("updateToolsPlacement rewrites non-section placement without changing floating tools", () => {
		const coord = makeCoordinator();
		const events: ToolPolicyChangeEvent[] = [];
		coord.onPolicyChange((event) => events.push(event));

		coord.updateToolsPlacement({ item: ["answerEliminator", "textToSpeech"] });

		expect(events.length).toBeGreaterThanOrEqual(1);
		expect(events.at(-1)?.reason).toBe("inputs");
		expect(readVisibleToolIds(coord)).toEqual(["graph", "theme"]);
		expect(
			coord
				.decideToolPolicy({
					level: "item",
					scope: { level: "item", scopeId: "i1" },
				})
				.visibleTools.map((entry) => entry.toolId),
		).toEqual(["answerEliminator", "textToSpeech"]);
	});

	test("updateToolsPlacement can patch multiple levels while preserving omitted levels", () => {
		const coord = makeCoordinator();

		coord.updateToolsPlacement({
			section: ["theme"],
			passage: ["textToSpeech"],
		});

		expect(readVisibleToolIds(coord)).toEqual(["theme"]);
		expect(
			coord
				.decideToolPolicy({
					level: "item",
					scope: { level: "item", scopeId: "i1" },
				})
				.visibleTools.map((entry) => entry.toolId),
		).toEqual(["textToSpeech"]);
		expect(
			coord
				.decideToolPolicy({
					level: "passage",
					scope: { level: "passage", scopeId: "p1" },
				})
				.visibleTools.map((entry) => entry.toolId),
		).toEqual(["textToSpeech"]);
	});

	test("updateAssessment with PNP supports auto-promotes pnpEnforcement to 'on'", () => {
		const coord = makeCoordinator({
			tools: {
				placement: { section: ["graph"] },
			},
		});
		expect(coord.getPolicyInputs().pnpEnforcement).toBe("off");

		const events: ToolPolicyChangeEvent[] = [];
		coord.onPolicyChange((event) => events.push(event));

		const assessment: AssessmentEntity = {
			id: "a1",
			personalNeedsProfile: { supports: ["graph"] },
		} as AssessmentEntity;
		coord.updateAssessment(assessment);

		expect(coord.getPolicyInputs().pnpEnforcement).toBe("on");
		expect(coord.getPolicyInputs().assessment).toBe(assessment);
		expect(events.length).toBeGreaterThanOrEqual(1);
		expect(events.at(-1)?.reason).toBe("inputs");

		const decision = coord.decideToolPolicy({
			level: "section",
			scope: { level: "section", scopeId: "*" },
		});
		// PNP-supported tool flips alwaysAvailable when enforcement is on.
		const graph = decision.visibleTools.find((e) => e.toolId === "graph");
		expect(graph?.alwaysAvailable).toBe(true);
	});

	test("updateAssessment(bare-assessment-no-profile) keeps auto-mode pnpEnforcement at 'off'", () => {
		// PR 4 narrows the heuristic: a non-null assessment that
		// carries no profile material (no PNP, no district policy, no
		// test-administration settings) must NOT auto-promote enforcement to
		// "on". Hosts that want enforcement in that case opt in explicitly via
		// `setPnpEnforcement("on")` or via attribute on the toolkit.
		const coord = makeCoordinator();
		coord.updateAssessment({ id: "a1" } as AssessmentEntity);
		expect(coord.getPolicyInputs().pnpEnforcement).toBe("off");
	});

	test("updateAssessment(null) keeps pnpEnforcement at 'off' under auto-mode", () => {
		const coord = makeCoordinator();
		// Bind profile material so auto-mode resolves to "on".
		coord.updateAssessment({
			id: "a1",
			personalNeedsProfile: { supports: ["graph"] },
		} as AssessmentEntity);
		expect(coord.getPolicyInputs().pnpEnforcement).toBe("on");

		coord.updateAssessment(null);
		expect(coord.getPolicyInputs().pnpEnforcement).toBe("off");
		expect(coord.getPolicyInputs().assessment).toBeNull();
	});

	test("setPnpEnforcement('off') overrides auto-promotion even when assessment is bound", () => {
		const coord = makeCoordinator({
			tools: { placement: { section: ["graph"] } },
		});
		coord.setPnpEnforcement("off");

		coord.updateAssessment({
			id: "a1",
			personalNeedsProfile: { supports: ["graph"] },
		} as AssessmentEntity);

		expect(coord.getPolicyInputs().pnpEnforcement).toBe("off");
		const decision = coord.decideToolPolicy({
			level: "section",
			scope: { level: "section", scopeId: "*" },
		});
		const graph = decision.visibleTools.find((e) => e.toolId === "graph");
		expect(graph?.alwaysAvailable).toBe(false);
	});

	test("PNP prohibitedSupports only affects visibility when enforcement is active", () => {
		const coord = makeCoordinator({
			tools: { placement: { section: ["lineReader"] } },
		});
		const assessment: AssessmentEntity = {
			id: "a1",
			personalNeedsProfile: { prohibitedSupports: ["lineReader"] },
		} as AssessmentEntity;

		coord.setPnpEnforcement("off");
		coord.updateAssessment(assessment);
		expect(readVisibleToolIds(coord)).toEqual(["lineReader"]);

		coord.setPnpEnforcement("on");
		expect(readVisibleToolIds(coord)).toEqual([]);
	});

	test("setPnpEnforcement('on') opts in even before an assessment is bound", () => {
		const coord = makeCoordinator({
			tools: { placement: { section: ["graph"] } },
		});
		expect(coord.getPolicyInputs().pnpEnforcement).toBe("off");

		coord.setPnpEnforcement("on");
		expect(coord.getPolicyInputs().pnpEnforcement).toBe("on");
	});

	test("setPnpEnforcement pins enforcement", () => {
		const coord = makeCoordinator();
		expect(coord.getPolicyInputs().pnpEnforcement).toBe("off");

		coord.setPnpEnforcement("on");
		expect(coord.getPolicyInputs().pnpEnforcement).toBe("on");

		coord.setPnpEnforcement(null);
		expect(coord.getPolicyInputs().pnpEnforcement).toBe("off");
	});

	test("tools.pnpEnforcement initializes the coordinator override", () => {
		const coord = makeCoordinator({
			tools: {
				pnpEnforcement: "on",
				placement: { section: ["lineReader"] },
			},
		});

		expect(coord.getPolicyInputs().pnpEnforcement).toBe("on");
	});

	test("setPnpEnforcement(null) clears the override and re-enters auto-mode", () => {
		const coord = makeCoordinator();
		coord.setPnpEnforcement("on");
		expect(coord.getPolicyInputs().pnpEnforcement).toBe("on");

		// Clear override; no assessment bound → auto-mode gives "off".
		coord.setPnpEnforcement(null);
		expect(coord.getPolicyInputs().pnpEnforcement).toBe("off");

		// Bind an assessment carrying profile material → auto-mode gives "on".
		coord.updateAssessment({
			id: "a1",
			personalNeedsProfile: { supports: ["graph"] },
		} as AssessmentEntity);
		expect(coord.getPolicyInputs().pnpEnforcement).toBe("on");
	});

	test("registerItemSettings files an item's settings with the engine and emits a change event", () => {
		const coord = makeCoordinator({
			tools: { placement: { item: ["textToSpeech"] } },
		});
		coord.updateAssessment({ id: "a1" } as AssessmentEntity);

		const events: ToolPolicyChangeEvent[] = [];
		coord.onPolicyChange((event) => events.push(event));

		coord.registerItemSettings("item-1", {
			restrictedTools: ["textToSpeech"],
		});

		expect(events.length).toBeGreaterThanOrEqual(1);
		expect(events.at(-1)?.reason).toBe("item-settings");

		const decision = coord.decideToolPolicy({
			level: "item",
			scope: { level: "item", scopeId: "item-1" },
		});
		expect(decision.visibleTools.map((e) => e.toolId)).toEqual([]);
	});

	test("onPolicyChange unsubscribe stops further notifications", () => {
		const coord = makeCoordinator();
		const events: ToolPolicyChangeEvent[] = [];
		const off = coord.onPolicyChange((event) => events.push(event));

		coord.updateToolsPlacement({ section: ["theme"] });
		const beforeUnsub = events.length;
		expect(beforeUnsub).toBeGreaterThan(0);

		off();
		coord.updateToolsPlacement({ section: ["graph"] });
		expect(events.length).toBe(beforeUnsub);
	});

	test("re-pushing the same input reference is a no-op (no spurious onPolicyChange events)", () => {
		// `ToolPolicyEngine.updateInputs` value-diffs each key with
		// `Object.is`. Re-running `PieAssessmentToolkit.svelte`'s
		// prop-forwarding effect because of an unrelated tracked
		// read must not fan out a new "inputs" event when nothing
		// changed. PR 3 toolbars subscribe via `onPolicyChange`;
		// they rely on this contract to avoid render thrash.
		const assessment = { id: "a1" } as AssessmentEntity;

		const coord = makeCoordinator();
		coord.updateAssessment(assessment);

		const events: ToolPolicyChangeEvent[] = [];
		coord.onPolicyChange((event) => events.push(event));

		coord.updateAssessment(assessment); // same reference
		coord.setPnpEnforcement(null); // override unchanged

		expect(events).toEqual([]);
	});

	test("a fresh but structurally equal input is a no-op", () => {
		const build = (): AssessmentEntity =>
			({
				id: "a1",
				personalNeedsProfile: { supports: ["graph"] },
				settings: { districtPolicy: { blockedTools: ["calculator"] } },
			}) as AssessmentEntity;
		const coord = makeCoordinator();
		coord.updateAssessment(build());
		coord.registerItemSettings("i1", { restrictedTools: ["graph"] });

		const events: ToolPolicyChangeEvent[] = [];
		coord.onPolicyChange((event) => events.push(event));

		coord.updateAssessment(build());
		// A second mount of the same item, with equal settings.
		coord.registerItemSettings("i1", { restrictedTools: ["graph"] });
		expect(events).toEqual([]);

		coord.updateAssessment({
			...build(),
			personalNeedsProfile: { supports: ["graph", "calculator"] },
		} as AssessmentEntity);
		expect(events).toHaveLength(1);
	});

	test("setPnpEnforcement-before-updateAssessment ordering avoids a transient 'on' policy event", () => {
		// `PieAssessmentToolkit.svelte` applies override → assessment in
		// that order. The contract this guards: when a host
		// configures `assessment={x}` (carrying profile material) and
		// `tools.pnpEnforcement: "off"` in one render, no intermediate
		// `onPolicyChange` snapshot should ever expose
		// `pnpEnforcement === "on"`. Attach the listener BEFORE the two
		// calls so we capture every emission (including the
		// `setPnpEnforcement("off")` event itself) and assert that none
		// of them surface auto-mode `"on"`.
		const coord = makeCoordinator();

		const seenModes: Array<"on" | "off"> = [];
		coord.onPolicyChange((event) => {
			seenModes.push(event.inputs.pnpEnforcement);
		});

		coord.setPnpEnforcement("off");
		coord.updateAssessment({
			id: "a1",
			personalNeedsProfile: { supports: ["graph"] },
		} as AssessmentEntity);

		expect(coord.getPolicyInputs().pnpEnforcement).toBe("off");
		expect(seenModes).not.toContain("on");
		expect(seenModes.length).toBeGreaterThan(0);
	});

	test("coordinator publishes onPolicyChange + decideToolPolicy lockstep across the input mutations toolbars subscribe to", () => {
		// The PR 3 consumers (`pie-item-toolbar`, `pie-section-toolbar`,
		// `pie-section-player-base`, `pie-section-player-tools-pnp-debugger`)
		// all wire reactivity through the same coordinator-level shape:
		//
		//   $effect(() => coord.onPolicyChange(() => version += 1));
		//   $derived(() => { void version; return coord.decideToolPolicy(...); });
		//
		// This test pins down that coordinator-level contract — for each
		// input mutation toolbars care about (assessment binding, PNP/profile
		// override, custom `PolicySource` registration) we see (a) an
		// `onPolicyChange` fire and (b) the next `decideToolPolicy` call
		// reflect the new state. It does NOT exercise the toolbar's own
		// scope-shape, Pass-2 registry filtering, or `ensureToolModulesLoaded`
		// plumbing — those live with their owning components.
		const coord = makeCoordinator({
			tools: { placement: { section: ["graph", "theme"] } },
		});

		let version = 0;
		coord.onPolicyChange(() => {
			version += 1;
		});
		const readVisible = () =>
			coord
				.decideToolPolicy({
					level: "section",
					scope: { level: "section", scopeId: "*" },
				})
				.visibleTools.map((entry) => entry.toolId);

		expect(version).toBe(0);
		expect(readVisible()).toEqual(["graph", "theme"]);

		coord.updateAssessment({
			id: "a1",
			personalNeedsProfile: { supports: ["graph"] },
		} as AssessmentEntity);
		expect(version).toBeGreaterThan(0);
		const versionAfterAssessment = version;
		const decisionAfterAssessment = coord.decideToolPolicy({
			level: "section",
			scope: { level: "section", scopeId: "*" },
		});
		expect(
			decisionAfterAssessment.visibleTools.find(
				(entry) => entry.toolId === "graph",
			)?.alwaysAvailable,
		).toBe(true);

		coord.setPnpEnforcement("off");
		expect(version).toBeGreaterThan(versionAfterAssessment);
		const decisionAfterOverride = coord.decideToolPolicy({
			level: "section",
			scope: { level: "section", scopeId: "*" },
		});
		expect(
			decisionAfterOverride.visibleTools.find(
				(entry) => entry.toolId === "graph",
			)?.alwaysAvailable,
		).toBe(false);

		const versionBeforeSource = version;
		const blockingSource: PolicySource = {
			id: "test-blocker",
			refine: (context): PolicySourceResult => ({
				refinedCandidates: context.candidates.filter((id) => id !== "graph"),
				decisions: [
					{
						rule: "custom-source",
						featureId: "graph",
						action: "block",
						sourceType: "custom",
						reason: "blocker test",
					},
				],
			}),
		};
		const dispose = coord.registerPolicySource(blockingSource);
		expect(version).toBeGreaterThan(versionBeforeSource);
		const decisionAfterSource = readVisible();
		expect(decisionAfterSource).not.toContain("graph");

		const versionBeforeDispose = version;
		dispose();
		expect(version).toBeGreaterThan(versionBeforeDispose);
		expect(readVisible()).toContain("graph");
	});

	test("registerPolicySource delegates to the engine and is observable from decideToolPolicy", () => {
		const coord = makeCoordinator();

		const events: ToolPolicyChangeEvent[] = [];
		coord.onPolicyChange((event) => events.push(event));

		const source: PolicySource = {
			id: "delegation-test",
			refine: (context): PolicySourceResult => ({
				refinedCandidates: context.candidates.filter((id) => id !== "theme"),
				decisions: [
					{
						rule: "custom-source",
						featureId: "theme",
						action: "block",
						sourceType: "custom",
						reason: "scoped block",
					},
				],
			}),
		};

		const dispose = coord.registerPolicySource(source);

		expect(events.at(-1)?.reason).toBe("policy-source-added");
		const beforeDispose = coord
			.decideToolPolicy({
				level: "section",
				scope: { level: "section", scopeId: "*" },
			})
			.visibleTools.map((entry) => entry.toolId);
		expect(beforeDispose).not.toContain("theme");

		dispose();
		expect(events.at(-1)?.reason).toBe("policy-source-removed");
		const afterDispose = coord
			.decideToolPolicy({
				level: "section",
				scope: { level: "section", scopeId: "*" },
			})
			.visibleTools.map((entry) => entry.toolId);
		expect(afterDispose).toContain("theme");

		// Idempotent dispose: calling the returned function twice
		// must not re-fire `policy-source-removed` (the engine
		// guards against duplicate removal).
		const lengthAfterFirstDispose = events.length;
		dispose();
		expect(events.length).toBe(lengthAfterFirstDispose);
	});
});

describe("a grant reaches the toolbar entry", () => {
	// `<pie-item-toolbar>` protects an entry from its relevance gate only when it
	// is `required` or `alwaysAvailable`, while `decideFeaturePolicy(...).granted`
	// is what makes a start failure fatal. Every rule that grants must set one, or
	// a granted tool can still be withdrawn from the toolbar.
	const cases: Array<{ rule: string; assessment: AssessmentEntity }> = [
		{
			rule: "test-admin-override",
			assessment: {
				id: "a1",
				settings: {
					testAdministration: { toolOverrides: { textToSpeech: true } },
				},
			},
		},
		{
			rule: "district-requirement",
			assessment: {
				id: "a1",
				settings: { districtPolicy: { requiredTools: ["textToSpeech"] } },
			},
		},
		{
			rule: "pnp-support",
			assessment: {
				id: "a1",
				personalNeedsProfile: { supports: ["textToSpeech"] },
			},
		},
	];

	for (const { rule, assessment } of cases) {
		test(rule, () => {
			const coord = makeCoordinator();
			coord.updateAssessment(assessment);

			const feature = coord.decideFeaturePolicy("textToSpeech");
			expect(feature).toMatchObject({ granted: true, rule });

			const entry = coord
				.decideToolPolicy({
					level: "item",
					scope: { level: "item", scopeId: "i1" },
				})
				.visibleTools.find((candidate) => candidate.toolId === "textToSpeech");
			expect(entry).toBeDefined();
			expect(entry?.required || entry?.alwaysAvailable).toBe(true);
		});
	}
});
