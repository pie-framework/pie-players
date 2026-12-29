/**
 * `<pie-assessment-toolkit>` mounted in happy-dom: the lifecycle edges that only
 * its effects reach.
 */

import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { afterAll, afterEach, describe, expect, test } from "bun:test";
import type { I18nProvider } from "@pie-players/pie-players-shared/i18n";
import type {
	InterfaceLocaleContextValue,
	ReadAloudContextValue,
} from "@pie-players/pie-context";

const ownsDom = typeof window === "undefined";
if (ownsDom) GlobalRegistrator.register();
const { commitPendingSessions } = await import("@pie-players/pie-players-shared");
const { createPieI18n } = await import("@pie-players/pie-players-shared/i18n");
const {
	ContextConsumer,
	ContextRequestEvent,
	interfaceLocaleContext,
	readAloudContext,
} = await import("@pie-players/pie-context");
const { ToolkitCoordinator } = await import("../src/services/ToolkitCoordinator.js");
await import("../src/components/PieAssessmentToolkit.svelte");

const OBSERVED_EVENTS = [
	"runtime-ready",
	"framework-error",
	"pie-stage-change",
	"pie-loading-complete",
	"toolkit-ready",
	"section-ready",
	"composition-changed",
] as const;

type ToolkitElement = HTMLElement & Record<string, unknown>;

interface Mounted {
	element: ToolkitElement;
	events: Array<{ type: string; detail: any }>;
	hookCalls: Array<{ kind: string }>;
	of(type: string): Array<{ type: string; detail: any }>;
}

async function settle(rounds = 20): Promise<void> {
	for (let round = 0; round < rounds; round += 1) {
		await new Promise((resolve) => setTimeout(resolve, 0));
	}
}

function section(identifier: string) {
	return { identifier, assessmentItemRefs: [] };
}

/** A controller stub; `initialize` decides whether the section starts. */
function controller(initialize: () => Promise<void> = async () => {}) {
	return {
		initialize,
		getSession: () => null,
		subscribe: () => () => {},
		dispose: async () => {},
	};
}

/** A controller stub that announces each item session it is handed. */
function sessionController() {
	const listeners = new Set<(event: unknown) => void>();
	return {
		...controller(),
		subscribe: (listener: (event: unknown) => void) => {
			listeners.add(listener);
			return () => listeners.delete(listener);
		},
		updateItemSession: (itemId: string, session: unknown) => {
			for (const listener of listeners) {
				listener({ type: "item-session-data-changed", itemId, session });
			}
			return null;
		},
	};
}

/**
 * An item shell holding a delivery element whose response it has not announced,
 * forwarding the element's `session-changed` to the toolkit as a shell does.
 */
function shellWithPendingResponse(runtimeId: string, itemId: string) {
	const shell = document.createElement("div");
	const delivery = Object.assign(document.createElement("x-delivery"), {
		model: {},
		session: { id: itemId, data: [{ id: "choice", value: ["a"] }] },
	});
	shell.append(delivery);
	shell.addEventListener("session-changed", (event) => {
		event.stopPropagation();
		shell.dispatchEvent(
			new CustomEvent("pie-item-session-changed", {
				bubbles: true,
				composed: true,
				detail: { itemId, session: (event as CustomEvent).detail, runtimeId },
			}),
		);
	});
	return shell;
}

/** An item scope inside `toolkit`, registering as an item shell does. */
function registerItem(toolkit: HTMLElement, itemId: string): void {
	const item = document.createElement("div");
	toolkit.append(item);
	item.dispatchEvent(
		new CustomEvent("pie-register", {
			bubbles: true,
			composed: true,
			detail: { kind: "item", itemId, element: item },
		}),
	);
}

const mounted: Mounted[] = [];

async function mount(props: Record<string, unknown>): Promise<Mounted> {
	const element = document.createElement(
		"pie-assessment-toolkit",
	) as ToolkitElement;
	const events: Mounted["events"] = [];
	const hookCalls: Mounted["hookCalls"] = [];
	for (const type of OBSERVED_EVENTS) {
		element.addEventListener(type, (event) => {
			events.push({ type, detail: (event as CustomEvent).detail });
		});
	}
	element.onFrameworkError = (model: { kind: string }) => hookCalls.push(model);
	element.assessmentId = "assessment-1";
	Object.assign(element, props);
	document.body.append(element);
	await settle();
	const result: Mounted = {
		element,
		events,
		hookCalls,
		of: (type) => events.filter((event) => event.type === type),
	};
	mounted.push(result);
	return result;
}

afterEach(async () => {
	for (const { element } of mounted.splice(0)) element.remove();
	await settle(2);
});

afterAll(() => {
	if (ownsDom && GlobalRegistrator.isRegistered) GlobalRegistrator.unregister();
});

describe("<pie-assessment-toolkit> lifecycle", () => {
	test("emits no stage events: the section player's kernel owns the stage chain", async () => {
		const { of } = await mount({
			sectionId: "s1",
			section: section("s1"),
			createSectionController: () => controller(),
		});
		expect(of("toolkit-ready")).toHaveLength(1);
		expect(of("pie-stage-change")).toEqual([]);
	});

	test("a toolkit without a section emits no stage events when its first item registers", async () => {
		const { element, of } = await mount({});
		registerItem(element, "item-1");
		await settle();
		const [runtimeReady] = of("runtime-ready");
		expect(runtimeReady?.detail.coordinator.isReady()).toBe(true);
		expect(of("pie-stage-change")).toEqual([]);
	});

	test("a toolkit without a section binds its first item to a coordinator built from inputs changed before it", async () => {
		const { element, of } = await mount({});
		element.assessmentId = "assessment-2";
		await settle();
		registerItem(element, "item-1");
		await settle();

		const coordinator = of("runtime-ready").at(-1)?.detail.coordinator;
		expect(coordinator.assessmentId).toBe("assessment-2");
		expect(coordinator.isReady()).toBe(true);
	});

	test("a toolkit without a section keeps the coordinator its first item bound, and reports a later change once", async () => {
		const warnings: string[] = [];
		const warn = console.warn;
		console.warn = (...args: unknown[]) => warnings.push(args.map(String).join(" "));
		try {
			const { element, of } = await mount({});
			registerItem(element, "item-1");
			await settle();
			const bound = of("runtime-ready").at(-1)?.detail.coordinator;

			element.assessmentId = "assessment-2";
			await settle();
			element.assessmentId = "assessment-3";
			await settle();

			expect(of("runtime-ready").at(-1)?.detail.coordinator).toBe(bound);
			expect(bound.assessmentId).toBe("assessment-1");
			const late = warnings.filter((message) =>
				message.includes("changed after an item registered"),
			);
			expect(late).toHaveLength(1);
			expect(late[0]).toContain("assessmentId");
		} finally {
			console.warn = warn;
		}
	});

	test("leaving a section commits its pending response to the host's subscription", async () => {
		const { element, of } = await mount({
			sectionId: "s1",
			section: section("s1"),
			createSectionController: () => sessionController(),
		});
		const [{ detail: ready }] = of("toolkit-ready");
		const received: Array<{ type: string; itemId: string }> = [];
		ready.coordinator.subscribeItemEvents({
			listener: ({ type, itemId }: { type: string; itemId: string }) =>
				received.push({ type, itemId }),
		});
		element.append(shellWithPendingResponse(ready.runtimeId, "item-1"));

		Object.assign(element, { sectionId: "s2", section: section("s2") });
		await settle();

		expect(of("toolkit-ready").map((event) => event.detail.sectionId)).toEqual([
			"s1",
			"s2",
		]);
		expect(received).toEqual([
			{ type: "item-session-data-changed", itemId: "item-1" },
		]);
	});

	test("removing the toolkit commits its pending response before the section persists", async () => {
		const log: string[] = [];
		const { element, of } = await mount({
			sectionId: "s1",
			section: section("s1"),
			createSectionController: () => {
				const base = sessionController();
				return {
					...base,
					updateItemSession: (itemId: string, session: unknown) => {
						log.push(`update:${itemId}`);
						return base.updateItemSession(itemId, session);
					},
					persist: async () => {
						log.push("persist");
					},
				};
			},
		});
		const [{ detail: ready }] = of("toolkit-ready");
		const received: string[] = [];
		ready.coordinator.subscribeItemEvents({
			listener: ({ itemId }: { itemId: string }) => received.push(itemId),
		});
		element.append(shellWithPendingResponse(ready.runtimeId, "item-1"));

		element.remove();
		await settle();

		expect(received).toEqual(["item-1"]);
		expect(log).toEqual(["update:item-1", "persist"]);
	});

	test("a session set for a section still starting never reaches the next section", async () => {
		const applied: Array<{ sectionId: string; session: unknown }> = [];
		let releaseFirst: () => void = () => {};
		const firstStarted = new Promise<void>((resolve) => {
			releaseFirst = resolve;
		});
		const sectionIds = ["s1", "s2"];
		const { element } = await mount({
			sectionId: "s1",
			section: section("s1"),
			createSectionController: () => {
				const sectionId = sectionIds.shift() as string;
				return {
					...controller(sectionId === "s1" ? () => firstStarted : undefined),
					applySession: async (session: unknown) => {
						applied.push({ sectionId, session });
					},
				};
			},
		});
		element.session = {
			itemSessions: { "s1-q1": { id: "s1-q1", data: [{ id: "a", value: ["x"] }] } },
		};
		await settle();

		Object.assign(element, { sectionId: "s2", section: section("s2") });
		await settle();
		releaseFirst();
		await settle();

		expect(applied.map(({ sectionId }) => sectionId)).not.toContain("s2");
	});

	test("a check on an item whose ref is not its item id reaches the controller", async () => {
		// The composition keys the renderable by its item id; the controller keys
		// Try state by the ref identifier the card names as canonical.
		const tries: string[] = [];
		const { element } = await mount({
			sectionId: "s1",
			section: section("s1"),
			createSectionController: () => ({
				...controller(),
				getCompositionModel: () => ({
					section: section("s1"),
					renderables: [{ flavor: "item", entity: { id: "item-1" } }],
				}),
				recordTry: ({ itemId }: { itemId: string }) => tries.push(itemId),
			}),
		});
		const card = document.createElement("div");
		element.append(card);
		card.dispatchEvent(
			new CustomEvent("pie-try-action", {
				bubbles: true,
				composed: true,
				detail: { itemId: "item-1", canonicalItemId: "ref-1", action: "check", outcomes: [] },
			}),
		);

		expect(tries).toEqual(["ref-1"]);
	});

	test("each section's composition is published before its section-ready", async () => {
		const composing = (sectionId: string) => ({
			...controller(),
			getCompositionModel: () => ({
				section: section(sectionId),
				renderables: [{ flavor: "item", entity: { id: `${sectionId}-q1` } }],
			}),
		});
		const sectionIds = ["s1", "s2"];
		const { element, events } = await mount({
			sectionId: "s1",
			section: section("s1"),
			createSectionController: () => composing(sectionIds.shift() as string),
		});
		Object.assign(element, { sectionId: "s2", section: section("s2") });
		await settle();

		const order = events.flatMap(({ type, detail }) => {
			if (type === "section-ready") return [`ready:${detail.sectionId}`];
			if (type === "composition-changed") {
				return [`composition:${detail.composition.section.identifier}`];
			}
			return [];
		});
		expect(order).toEqual([
			"composition:s1",
			"ready:s1",
			"composition:s2",
			"ready:s2",
		]);
	});

	test("a response the host committed before leaving the section reaches it once", async () => {
		const { element, of } = await mount({
			sectionId: "s1",
			section: section("s1"),
			createSectionController: () => sessionController(),
		});
		const [{ detail: ready }] = of("toolkit-ready");
		const received: string[] = [];
		ready.coordinator.subscribeItemEvents({
			listener: ({ itemId }: { itemId: string }) => received.push(itemId),
		});
		element.append(shellWithPendingResponse(ready.runtimeId, "item-1"));

		commitPendingSessions(element, { reason: "navigate" });
		Object.assign(element, { sectionId: "s2", section: section("s2") });
		await settle();

		expect(received).toEqual(["item-1"]);
	});

	test("a section that starts takes down the banner the previous section's failure raised", async () => {
		let created = 0;
		const { element, of } = await mount({
			sectionId: "s1",
			section: section("s1"),
			createSectionController: () => {
				created += 1;
				return created === 1
					? controller(async () => {
							throw new Error("s1 failed to start");
						})
					: controller();
			},
		});
		const banner = () =>
			element.shadowRoot?.querySelector(".pie-assessment-toolkit-error") ?? null;
		expect(banner()).not.toBeNull();

		Object.assign(element, { sectionId: "s2", section: section("s2") });
		await settle();

		expect(of("toolkit-ready").map((event) => event.detail.sectionId)).toEqual([
			"s2",
		]);
		expect(banner()).toBeNull();
	});

	test("a section that fails after the learner left it names that section", async () => {
		let rejectFirst: (error: Error) => void = () => {};
		const firstStart = new Promise<void>((_, reject) => {
			rejectFirst = reject;
		});
		let created = 0;
		const { element, of } = await mount({
			sectionId: "s1",
			attemptId: "attempt-1",
			section: section("s1"),
			createSectionController: () => {
				created += 1;
				return created === 1 ? controller(() => firstStart) : controller();
			},
		});

		Object.assign(element, { sectionId: "s2", section: section("s2") });
		await settle();
		rejectFirst(new Error("s1 failed to start"));
		await settle();

		expect(of("framework-error").map((event) => event.detail)).toMatchObject([
			{
				kind: "section-controller-init",
				scope: "cohort",
				cohort: { sectionId: "s1", attemptId: "attempt-1" },
			},
		]);
	});

	test("a toolkit unmounting from a coordinator the host passes disposes every section it bound", async () => {
		const disposed: string[] = [];
		const coordinator = new ToolkitCoordinator({
			assessmentId: "assessment-1",
			lazyInit: true,
		});
		const sectionIds = ["s1", "s2"];
		const { element } = await mount({
			coordinator,
			sectionId: "s1",
			section: section("s1"),
			createSectionController: () => {
				const sectionId = sectionIds.shift() as string;
				return {
					...controller(),
					dispose: async () => {
						disposed.push(sectionId);
					},
				};
			},
		});
		Object.assign(element, { sectionId: "s2", section: section("s2") });
		await settle();
		expect(coordinator.getSectionController({ sectionId: "s1" })).toBeDefined();
		expect(coordinator.getSectionController({ sectionId: "s2" })).toBeDefined();

		element.remove();
		await settle();

		expect(disposed.sort()).toEqual(["s1", "s2"]);
		expect(coordinator.getSectionController({ sectionId: "s1" })).toBeUndefined();
		expect(coordinator.getSectionController({ sectionId: "s2" })).toBeUndefined();
	});

	test("isolation=\"force\" as an attribute gives a nested toolkit its own coordinator", async () => {
		const outer = await mount({});
		const inner = document.createElement("pie-assessment-toolkit") as ToolkitElement;
		const ready: Array<{ ownership: string; coordinator: unknown }> = [];
		inner.addEventListener("runtime-ready", (event) => {
			ready.push((event as CustomEvent).detail);
		});
		inner.setAttribute("isolation", "force");
		inner.assessmentId = "assessment-1";
		outer.element.append(inner);
		await settle();

		const [outerReady] = outer.of("runtime-ready");
		expect(ready.map((detail) => detail.ownership)).toEqual(["owned"]);
		expect(ready[0]?.coordinator).not.toBe(outerReady?.detail.coordinator);
	});

	test("one controller-init failure is one framework-error and one hook call", async () => {
		const { of, hookCalls } = await mount({
			sectionId: "s1",
			section: section("s1"),
			createSectionController: () =>
				controller(async () => {
					throw new Error("controller init failed");
				}),
		});
		const errors = of("framework-error");
		expect(errors.map((event) => event.detail.kind)).toEqual([
			"section-controller-init",
		]);
		expect(hookCalls.map((model) => model.kind)).toEqual([
			"section-controller-init",
		]);
	});
});

/**
 * `interfaceLocaleContext`, the host-neutral channel the PIE elements inside
 * the toolkit read the interface locale from. In this file because bun runs
 * test files in one process: a second file registering its own happy-dom
 * window would find the element module already evaluated, defined only in
 * the first window.
 */
describe("<pie-assessment-toolkit> interface locale context", () => {
	/** Requests the context from `child` as an element's bundled copy would. */
	function subscribe(child: Element): InterfaceLocaleContextValue[] {
		const seen: InterfaceLocaleContextValue[] = [];
		child.dispatchEvent(
			new ContextRequestEvent(
				interfaceLocaleContext,
				child,
				(value) => seen.push(value),
				true,
			),
		);
		return seen;
	}

	test("leaves an element unanswered until a host sets a locale, then answers and keeps answering", async () => {
		// Unanswered, a PIE element labels its chrome in the language its item
		// declares; a default `en-US` answer would override that declaration.
		const { element } = await mount({});
		const child = document.createElement("div");
		element.append(child);
		const unanswered = subscribe(child);
		await settle();
		expect(unanswered).toEqual([]);

		element.setAttribute("locale", "nl-NL");
		await settle();
		const seen = subscribe(child);
		await settle();
		expect(seen.at(-1)).toEqual({ locale: "nl-NL", direction: "ltr" });

		element.removeAttribute("locale");
		await settle();
		expect(seen.at(-1)).toEqual({ locale: "en-US", direction: "ltr" });
	});

	test("an element that subscribed while unanswered receives the answer once a host sets a locale", async () => {
		// A consumer installs the document's context root, which replays its
		// request when the toolkit starts providing, as an element bundle does.
		const { element } = await mount({});
		const child = document.createElement("div");
		element.append(child);
		const seen: InterfaceLocaleContextValue[] = [];
		const consumer = new ContextConsumer(child, {
			context: interfaceLocaleContext,
			subscribe: true,
			onValue: (value) => seen.push(value),
		});
		consumer.connect();
		await settle();
		expect(seen).toEqual([]);

		element.setAttribute("locale", "nl-NL");
		await settle();
		expect(seen).toEqual([{ locale: "nl-NL", direction: "ltr" }]);
		consumer.disconnect();
	});

	test("publishes the host's tag as requested, once, whatever the toolkit's catalogs serve", async () => {
		// `en-GB` and `fr-CA` resolve against an element's own catalogs; the
		// toolkit serves `en-US` and `fr` for them. The Dutch chunk landing
		// re-fires no subscriber, because the tag it answers did not move.
		const { element } = await mount({ locale: "en-GB" });
		const child = document.createElement("div");
		element.append(child);
		const seen = subscribe(child);
		await settle();
		expect(seen).toEqual([{ locale: "en-GB", direction: "ltr" }]);

		element.setAttribute("locale", "fr-ca");
		await settle();
		element.setAttribute("locale", "nl-NL");
		await settle(60);
		expect(seen).toEqual([
			{ locale: "en-GB", direction: "ltr" },
			{ locale: "fr-CA", direction: "ltr" },
			{ locale: "nl-NL", direction: "ltr" },
		]);
	});

	test("a supplied provider asked for en-US is not a choice; one asked for another locale is", async () => {
		const provider = (locale: string): I18nProvider => ({
			getLocale: () => locale,
			getDirection: () => "ltr",
			setLocale: async () => {},
			t: (key) => String(key),
		});
		const english = await mount({ i18n: provider("en-US") });
		const englishChild = document.createElement("div");
		english.element.append(englishChild);
		const unanswered = subscribe(englishChild);
		await settle();
		expect(unanswered).toEqual([]);

		const dutch = await mount({ i18n: provider("nl-NL") });
		const dutchChild = document.createElement("div");
		dutch.element.append(dutchChild);
		const seen = subscribe(dutchChild);
		await settle();
		expect(seen).toEqual([{ locale: "nl-NL", direction: "ltr" }]);
	});

	test("a supplied provider asked for a locale it serves in en-US is a choice, answered with the request", async () => {
		const i18n: I18nProvider = {
			getLocale: () => "en-US",
			getRequestedLocale: () => "he",
			getDirection: () => "ltr",
			setLocale: async () => {},
			t: (key) => String(key),
		};
		const { element } = await mount({ i18n });
		const child = document.createElement("div");
		element.append(child);
		const seen = subscribe(child);
		await settle();
		expect(seen).toEqual([{ locale: "he", direction: "rtl" }]);
	});

	test("a supplied right-to-left provider publishes its locale and direction as given", async () => {
		const i18n: I18nProvider = {
			getLocale: () => "ar-SA",
			getDirection: () => "rtl",
			setLocale: async () => {},
			t: (key) => String(key),
		};
		const { element } = await mount({ i18n });
		const child = document.createElement("div");
		element.append(child);
		const seen = subscribe(child);
		await settle();
		expect(seen).toEqual([{ locale: "ar-SA", direction: "rtl" }]);
	});
});

/**
 * The interface locale the toolkit stamps on its own host. It has to be the
 * host, not an element in the shadow tree: what a host composes inside the
 * toolkit is slotted light DOM, and `lang` resolution and CSS `direction`
 * reach slotted content only from a light-tree ancestor. It names the served
 * locale, so it moves once a lazily loaded catalog is resident, and it is
 * written only while a host chose a locale.
 *
 * In this file rather than its own because bun runs test files in one process:
 * a second file registering its own happy-dom window would find the element
 * module already evaluated, defined only in the first window.
 */
describe("<pie-assessment-toolkit> interface locale", () => {
	test("stamps nothing until a host chooses, and follows the attribute through a catalog load", async () => {
		const { element } = await mount({
			i18n: createPieI18n({
				availableLocales: ["nl-NL"],
				loadCatalog: async () => ({ common: { close: "Sluiten" } }),
			}),
		});
		expect(element.getAttribute("lang")).toBeNull();
		expect(element.getAttribute("dir")).toBeNull();

		element.setAttribute("locale", "nl-NL");
		await settle();
		expect(element.getAttribute("lang")).toBe("nl-NL");
		expect(element.getAttribute("dir")).toBe("ltr");
	});

	test("names the locale it serves, and removes its stamp when the choice is withdrawn", async () => {
		// The toolkit's own provider ships `en-US` alone, so a Dutch request
		// serves, and stamps, English.
		const { element } = await mount({});
		element.setAttribute("locale", "nl-NL");
		await settle();
		expect(element.getAttribute("lang")).toBe("en-US");
		expect(element.getAttribute("dir")).toBe("ltr");

		element.removeAttribute("locale");
		await settle();
		expect(element.getAttribute("lang")).toBeNull();
		expect(element.getAttribute("dir")).toBeNull();
	});

	test("an explicit en-US is a choice and is stamped", async () => {
		const { element } = await mount({ locale: "en-US" });
		expect(element.getAttribute("lang")).toBe("en-US");
		expect(element.getAttribute("dir")).toBe("ltr");
	});

	test("a host's own lang stays while it chooses no locale", async () => {
		const element = document.createElement(
			"pie-assessment-toolkit",
		) as ToolkitElement;
		element.setAttribute("lang", "fr");
		element.assessmentId = "assessment-1";
		document.body.append(element);
		await settle();
		expect(element.getAttribute("lang")).toBe("fr");
		element.remove();
	});

	test("a supplied provider's locale and direction reach the host as given", async () => {
		// A host provider with no `locale` attribute is never auto-driven, so the
		// stamp names exactly what its owner set.
		const i18n: I18nProvider = {
			getLocale: () => "ar-SA",
			getDirection: () => "rtl",
			setLocale: async () => {},
			t: (key) => String(key),
		};
		const { element } = await mount({ i18n });
		expect(element.getAttribute("lang")).toBe("ar-SA");
		expect(element.getAttribute("dir")).toBe("rtl");
	});

	test("never writes the document root", async () => {
		const root = document.documentElement;
		const before = {
			lang: root.getAttribute("lang"),
			dir: root.getAttribute("dir"),
		};
		await mount({ locale: "nl-NL" });
		expect(root.getAttribute("lang")).toBe(before.lang);
		expect(root.getAttribute("dir")).toBe(before.dir);
	});
});

describe("<pie-assessment-toolkit> read-aloud context", () => {
	test("tells an element that read-aloud reads marked hidden text", async () => {
		const { element } = await mount({});
		const child = document.createElement("div");
		element.append(child);
		const seen: ReadAloudContextValue[] = [];
		child.dispatchEvent(
			new ContextRequestEvent(
				readAloudContext,
				child,
				(value) => seen.push(value),
				true,
			),
		);
		expect(seen).toEqual([{ readsMarkedHiddenText: true }]);
	});
});
