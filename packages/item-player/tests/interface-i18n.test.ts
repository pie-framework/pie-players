import { afterEach, describe, expect, test } from "bun:test";
import { flushSync } from "svelte";
import {
	createPieI18n,
	type I18nProvider,
	loadBundledCatalog,
	PSEUDO_LOCALE_RTL,
	pseudoLocalize,
} from "@pie-players/pie-players-shared/i18n";
import { mountInterfaceI18n } from "./support/interface-i18n-root.svelte";

/**
 * `useInterfaceI18n` from players-shared, the interface-locale wiring this
 * player, its session debugger and the item list share. No DOM: a failed load
 * is reported on any event target, and Bun provides `EventTarget` and
 * `CustomEvent`.
 */

const mounted: Array<() => void> = [];
afterEach(() => {
	for (const dispose of mounted.splice(0)) dispose();
});

function mount(...args: Parameters<typeof mountInterfaceI18n>) {
	const root = mountInterfaceI18n(...args);
	mounted.push(root.dispose);
	flushSync();
	return root;
}

async function settle(rounds = 20): Promise<void> {
	for (let round = 0; round < rounds; round += 1) {
		await new Promise((resolve) => setTimeout(resolve, 0));
		flushSync();
	}
}

/** An element stand-in that records the `framework-error` details it receives. */
function reportingHost(): { host: Element; errors: Record<string, unknown>[] } {
	const target = new EventTarget();
	const errors: Record<string, unknown>[] = [];
	target.addEventListener("framework-error", (event) => {
		errors.push((event as CustomEvent<Record<string, unknown>>).detail);
	});
	return { host: target as unknown as Element, errors };
}

/** A provider whose Dutch catalog loads only when `release` settles it. */
function dutch(outcome: "fails" | "loads") {
	let loads = 0;
	let release: () => void = () => {};
	const gate = new Promise<void>((resolve) => {
		release = resolve;
	});
	const i18n: I18nProvider = createPieI18n({
		availableLocales: ["en-US", "nl-NL"],
		loadCatalog: async (locale) => {
			if (locale !== "nl-NL") return loadBundledCatalog(locale);
			loads += 1;
			await gate;
			if (outcome === "fails") throw new Error("chunk failed");
			return { common: { close: "Sluiten" } };
		},
	});
	return { i18n, loads: () => loads, release };
}

describe("useInterfaceI18n", () => {
	test("reports a catalog that fails to load on its host, under the element's tag", async () => {
		const { host, errors } = reportingHost();
		const provider = dutch("fails");
		provider.release();
		mount(host, "pie-test-element", { i18n: provider.i18n, locale: "nl-NL" });
		await settle();
		expect(provider.loads()).toBe(1);
		expect(errors).toEqual([
			expect.objectContaining({
				kind: "i18n-locale-load",
				source: "pie-test-element",
				recoverable: true,
			}),
		]);
	});

	test("reports on the element a getter returns when the load fails, bound after the start", async () => {
		const { host, errors } = reportingHost();
		let bound: Element | null = null;
		const provider = dutch("fails");
		mount(() => bound, "pie-test-element", {
			i18n: provider.i18n,
			locale: "nl-NL",
		});
		await settle();
		bound = host;
		provider.release();
		await settle();
		expect(errors).toHaveLength(1);
	});

	test("leaves a supplied provider alone when its owner already asked for the locale", async () => {
		const { host, errors } = reportingHost();
		const provider = dutch("fails");
		provider.release();
		await Promise.resolve(provider.i18n.setLocale("nl-NL")).catch(() => {});
		mount(host, "pie-test-element", { i18n: provider.i18n, locale: "nl-NL" });
		await settle();
		expect(provider.loads()).toBe(1);
		expect(errors).toEqual([]);
	});

	test("keeps a supplied provider's locale when no locale is set, and drives its own to en-US", async () => {
		const provider = dutch("loads");
		provider.release();
		await provider.i18n.setLocale("nl-NL");
		const supplied = mount(reportingHost().host, "pie-test-element", {
			i18n: provider.i18n,
		});
		const owned = mount(reportingHost().host, "pie-test-element");
		await settle();
		expect(supplied.interfaceI18n.provider.getLocale()).toBe("nl-NL");
		expect(owned.interfaceI18n.provider.getLocale()).toBe("en-US");
	});

	test("gives a fresh facade once a catalog loads, while the provider keeps its identity", async () => {
		const i18n = createPieI18n({
			availableLocales: ["en-US", PSEUDO_LOCALE_RTL],
			loadCatalog: async (locale) =>
				locale === PSEUDO_LOCALE_RTL
					? pseudoLocalize(await loadBundledCatalog("en-US"))
					: loadBundledCatalog(locale),
		});
		const { interfaceI18n } = mount(reportingHost().host, "pie-test-element", {
			i18n,
			locale: PSEUDO_LOCALE_RTL,
		});
		const before = interfaceI18n.messages;
		const english = before.t("common.close");
		await settle();
		expect(interfaceI18n.provider).toBe(i18n);
		expect(interfaceI18n.messages).not.toBe(before);
		expect(interfaceI18n.messages.t("common.close")).not.toBe(english);
		expect(interfaceI18n.messages.getDirection?.()).toBe("rtl");
	});

	test("follows a change of locale", async () => {
		const provider = dutch("loads");
		provider.release();
		const { interfaceI18n, props } = mount(
			reportingHost().host,
			"pie-test-element",
			{
				i18n: provider.i18n,
			},
		);
		await settle();
		expect(interfaceI18n.messages.t("common.close")).toBe("Close");
		props.locale = "nl-NL";
		flushSync();
		await settle();
		expect(interfaceI18n.messages.t("common.close")).toBe("Sluiten");
	});
});
