import { expect, type Page, test } from "@playwright/test";

/**
 * The interface locale of the item player's session debugger, against the built
 * bundle: it follows the player's rules, so a catalog that fails to load is
 * reported on the panel, as the player reports its own, and a provider its
 * owner already asked for the locale is left alone. Each test mounts a fresh
 * element on a demo page, which registers both tags, with a stub provider whose
 * catalog load always fails.
 */

const DELIVERY_PATH =
	"/demo/multiple-choice-radio-simple/delivery?mode=gather&role=student";

type Probe = {
	requests: string[];
	errors: Array<{ kind: unknown; source: unknown; recoverable: unknown }>;
};

async function openDemo(page: Page): Promise<void> {
	await page.goto(DELIVERY_PATH, { waitUntil: "networkidle" });
	await page.waitForFunction(
		() =>
			customElements.get("pie-item-player-session-debugger") !== undefined &&
			customElements.get("pie-item-player") !== undefined,
	);
}

/**
 * Mounts `tag` with a provider whose `setLocale` always rejects, and records the
 * locales it is asked for and the `framework-error` details the element sends.
 */
async function mountWithFailingProvider(
	page: Page,
	tag: string,
	options: { alreadyRequested?: string } = {},
): Promise<void> {
	await page.evaluate(
		({ tag, alreadyRequested }) => {
			const probe: Probe = { requests: [], errors: [] };
			(window as unknown as { __localeProbe: Probe }).__localeProbe = probe;
			const provider = {
				getLocale: () => "en-US",
				getRequestedLocale: () => alreadyRequested,
				setLocale: (locale: string) => {
					probe.requests.push(locale);
					return Promise.reject(new Error("chunk failed"));
				},
				t: (key: string) => key,
				getDirection: () => "ltr",
				subscribe: () => () => {},
				formatNumber: (value: number) => String(value),
				formatDate: (value: Date) => value.toISOString(),
			};
			const element = document.createElement(tag) as HTMLElement & {
				i18n: unknown;
				locale: string;
			};
			element.addEventListener("framework-error", (event) => {
				const detail = (event as CustomEvent<Record<string, unknown>>).detail;
				probe.errors.push({
					kind: detail.kind,
					source: detail.source,
					recoverable: detail.recoverable,
				});
			});
			element.i18n = provider;
			element.locale = "nl-NL";
			document.body.append(element);
		},
		{ tag, alreadyRequested: options.alreadyRequested },
	);
}

const probe = (page: Page) =>
	page.evaluate(
		() => (window as unknown as { __localeProbe: Probe }).__localeProbe,
	);

test.describe("item session debugger interface locale", () => {
	test("reports a catalog its provider fails to load, on the panel", async ({
		page,
	}) => {
		await openDemo(page);
		await mountWithFailingProvider(page, "pie-item-player-session-debugger");
		await expect
			.poll(async () => (await probe(page)).errors)
			.toEqual([
				{
					kind: "i18n-locale-load",
					source: "pie-item-player-session-debugger",
					recoverable: true,
				},
			]);
		expect((await probe(page)).requests).toEqual(["nl-NL"]);
	});

	test("leaves a provider alone when its owner already asked for the locale", async ({
		page,
	}) => {
		await openDemo(page);
		await mountWithFailingProvider(page, "pie-item-player-session-debugger", {
			alreadyRequested: "nl-NL",
		});
		await expect(
			page.locator("body > pie-item-player-session-debugger"),
		).toBeAttached();
		// Enough turns of the event loop for an effect's request and its rejection.
		await page.evaluate(
			() => new Promise((resolve) => setTimeout(resolve, 250)),
		);
		expect(await probe(page)).toEqual({ requests: [], errors: [] });
	});

	test("the item player still reports a catalog its provider fails to load", async ({
		page,
	}) => {
		await openDemo(page);
		await mountWithFailingProvider(page, "pie-item-player");
		await expect
			.poll(async () => (await probe(page)).errors)
			.toEqual([
				{
					kind: "i18n-locale-load",
					source: "pie-item-player",
					recoverable: true,
				},
			]);
		expect((await probe(page)).requests).toEqual(["nl-NL"]);
	});
});
