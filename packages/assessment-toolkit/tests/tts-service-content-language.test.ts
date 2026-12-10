import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import type {
	ITTSProvider,
	ITTSProviderImplementation,
	TTSConfig,
	TTSProviderCapabilities,
} from "@pie-players/pie-tts";
import {
	createPieI18n,
	type MessageCatalog,
} from "@pie-players/pie-players-shared/i18n";
import { TTSService } from "../src/services/TTSService";
import { contentWith } from "./fixtures/read-aloud-content";

beforeAll(() => {
	if (!GlobalRegistrator.isRegistered) {
		GlobalRegistrator.register();
	}
});

afterAll(() => {
	if (GlobalRegistrator.isRegistered) {
		GlobalRegistrator.unregister();
	}
});

/**
 * A read's content language is the nearest `lang` between the content and its
 * shell, else the language the speak names, else a pinned `lang_id`. It reaches
 * the provider as `contentLanguage`; a read naming none restores the host's
 * locales, and text processing reads the host's locale, else en-US.
 */

const startService = async (providerOptions?: Record<string, unknown>) => {
	const settings: Array<Record<string, unknown>> = [];
	const impl: ITTSProviderImplementation & {
		updateSettings: (next: Partial<TTSConfig>) => void;
	} = {
		async speak() {},
		pause() {},
		resume() {},
		stop() {},
		updateSettings(next) {
			settings.push({ ...(next.providerOptions as Record<string, unknown>) });
		},
	};
	const provider: ITTSProvider = {
		providerId: "mock",
		initialize: async () => impl,
		getCapabilities: () =>
			({
				supportsWordBoundary: false,
			}) as TTSProviderCapabilities,
		destroy() {},
	};
	const service = new TTSService();
	await service.initialize(provider, { providerOptions });
	// The locale each read hands math speech and text processing.
	const locales: string[] = [];
	const generated = (service as any).resolveGeneratedSpeechContent.bind(service);
	(service as any).resolveGeneratedSpeechContent = (
		element: Element,
		text: string,
		locale: string,
		range?: Range,
	) => {
		locales.push(locale);
		return generated(element, text, locale, range);
	};
	return { service, settings, locales };
};

const shellWith = (html: string): HTMLElement => {
	const shell = document.createElement("pie-item-scope");
	shell.setAttribute("data-pie-shell-root", "");
	shell.innerHTML = html;
	document.body.append(shell);
	return shell;
};

const rangeOver = (element: Element): Range => {
	const range = document.createRange();
	range.selectNodeContents(element);
	return range;
};

describe("TTSService content language", () => {
	test("a read loads the catalog for its content language before it speaks", async () => {
		const { service } = await startService();
		const loaded: string[] = [];
		service.setSpokenWordCatalogs(
			createPieI18n({
				availableLocales: ["en-US", "de"],
				loadCatalog: async (locale) => {
					loaded.push(locale);
					return {};
				},
			}),
		);

		await service.speak(contentWith("hallo"), { language: "de-DE" });
		await service.speak(contentWith("hello"), { language: "en-US" });

		expect(loaded).toEqual(["de"]);
	});

	// A provider that records what it is asked to speak, and a catalog loader a
	// test releases.
	const readingWhileTheCatalogLoads = async () => {
		const spoken: string[] = [];
		const impl: ITTSProviderImplementation & { updateSettings: () => void } = {
			updateSettings() {},
			async speak(text) {
				spoken.push(text);
			},
			async speakSegments(segments) {
				for (const segment of segments) spoken.push(segment.text);
			},
			pause() {},
			resume() {},
			stop() {},
		};
		const service = new TTSService();
		await service.initialize({
			providerId: "mock",
			initialize: async () => impl,
			getCapabilities: () =>
				({ supportsWordBoundary: false }) as TTSProviderCapabilities,
			destroy() {},
		});
		let release: (catalog: MessageCatalog) => void = () => {};
		const loads: string[] = [];
		service.setSpokenWordCatalogs(
			createPieI18n({
				availableLocales: ["en-US", "de"],
				loadCatalog: (locale) => {
					loads.push(locale);
					return new Promise((resolve) => {
						release = resolve;
					});
				},
			}),
		);
		return {
			service,
			spoken,
			loads,
			release: () =>
				release({ tools: { textToSpeech: { spoken: { answerBlank: "Lücke" } } } }),
		};
	};

	test("a stop while the catalog loads ends the read before it speaks", async () => {
		const { service, spoken, release } = await readingWhileTheCatalogLoads();
		const reading = service.speak(contentWith("Ich habe ein ___ Schuhe."), {
			language: "de-DE",
		});
		await Promise.resolve();
		service.stop();
		release();
		await reading;
		expect(spoken).toEqual([]);
	});

	test("a newer read while the catalog loads replaces the older one", async () => {
		const { service, spoken, release } = await readingWhileTheCatalogLoads();
		const first = service.speak(contentWith("Ich habe ein ___ Schuhe."), {
			language: "de-DE",
		});
		await Promise.resolve();
		await service.speak(contentWith("Second item."), { language: "en-US" });
		release();
		await first;
		expect(spoken).toEqual(["Second item."]);
	});

	test("a failed catalog load is not retried, and the read goes on without it", async () => {
		const { service, spoken, loads } = await readingWhileTheCatalogLoads();
		service.setSpokenWordCatalogs(
			createPieI18n({
				availableLocales: ["en-US", "de"],
				loadCatalog: async (locale) => {
					loads.push(locale);
					throw new Error("offline");
				},
			}),
		);
		await service.speak(contentWith("Ich habe ein ___ Schuhe."), { language: "de-DE" });
		await service.speak(contentWith("Ich habe ein ___ Schuhe."), { language: "de-DE" });
		expect(loads).toEqual(["de"]);
		expect(spoken.filter((text) => text.includes("Schuhe"))).toHaveLength(2);
	});

	test("a named language reaches the provider as its content language", async () => {
		const { service, settings, locales } = await startService();

		await service.speak(contentWith("hola"), { language: "es-MX" });

		expect(settings.at(-1)).toMatchObject({
			contentLanguage: "es-MX",
			locale: "es-MX",
		});
		expect(locales).toEqual(["es-MX"]);
	});

	test("a read naming no language after a named one restores the host's locales", async () => {
		const { service, settings, locales } = await startService({
			locale: "en-GB",
			textNormalization: { locale: "en-GB" },
		});

		await service.speak(contentWith("hola"), { language: "es-MX" });
		await service.speak(contentWith("hello"));

		const last = settings.at(-1);
		expect("contentLanguage" in (last ?? {})).toBe(true);
		expect(last?.contentLanguage).toBeUndefined();
		expect(last).toMatchObject({
			locale: "en-GB",
			textNormalization: { locale: "en-GB" },
		});
		expect((last?.segmenter as { locale?: string } | undefined)?.locale).toBeUndefined();
		expect(locales).toEqual(["es-MX", "en-GB"]);
	});

	test("a read naming no language leaves the provider alone and reads en-US", async () => {
		const { service, settings, locales } = await startService();

		await service.speak(contentWith("hello"));

		expect(settings).toEqual([]);
		expect(locales).toEqual(["en-US"]);
	});

	test("a pinned lang_id is the content language when nothing else names one", async () => {
		const { service, settings, locales } = await startService({
			lang_id: "es-MX",
		});

		await service.speak(contentWith("hola"));
		expect(settings.at(-1)).toMatchObject({
			contentLanguage: "es-MX",
			locale: "es-MX",
		});

		const shell = shellWith("<p lang='fr-FR'>bonjour</p>");
		await service.speak(shell.querySelector("p") as Element, {
			language: "de-DE",
		});
		await service.speak(contentWith("hallo"), { language: "de-DE" });

		expect(locales).toEqual(["es-MX", "fr-FR", "de-DE"]);
	});

	test("an element read and a selection read of the same content read in the same language", async () => {
		for (const named of [undefined, "es-MX"]) {
			const { service, settings, locales } = await startService({
				locale: "en-GB",
			});
			const shell = shellWith("<p>same words</p>");
			const paragraph = shell.querySelector("p") as Element;

			await service.speak(paragraph, { language: named });
			const elementRead = { ...settings.at(-1) };
			await service.speak(rangeOver(paragraph), { language: named });

			expect(locales[0]).toBe(named ?? "en-GB");
			expect(locales[1]).toBe(locales[0]);
			expect({ ...settings.at(-1) }).toEqual(elementRead);
			shell.remove();
		}
	});

	test("a read of a region takes the language the content root it holds stamps", async () => {
		const { service, settings, locales } = await startService();
		const shell = shellWith(
			"<div data-region='content'><div lang='es'><p>El agua hierve</p></div></div>",
		);
		const region = shell.querySelector("[data-region]") as Element;

		await service.speak(region, { language: "en-US" });
		await service.speak(rangeOver(shell.querySelector("p") as Element));

		expect(settings.at(-1)).toMatchObject({ contentLanguage: "es", locale: "es" });
		expect(locales).toEqual(["es", "es"]);
	});
});
