import { expect, type Locator, type Page, test } from "@playwright/test";

/**
 * The demos link FA Pro and Roboto in their own document head, which the
 * toolbar and the read-aloud trigger detect and reuse. Most of these tests
 * strip those links, the setup of a host that links no FontAwesome: the
 * players then add FA Free and render every NDS glyph in Solid, the one Free
 * weight carrying them all.
 */
const desmosStub = `window.Desmos = Object.fromEntries(
	["GraphingCalculator", "ScientificCalculator", "FourFunctionCalculator"].map((name) => [
		name,
		() => ({ destroy() {}, resize() {}, setBlank() {}, getState() { return {}; }, setState() {}, focusFirstExpression() {} }),
	]),
);`;

const asHostWithoutFontAwesome = async (
	page: Page,
	{ faFreeLoads = true } = {},
) => {
	const requests: string[] = [];
	// The shadow roots copy the FA Free link once it has loaded, so a browser
	// takes the copies from its cache. Routing turns that cache off, and since
	// Chromium 161 each copy is a request of its own here. Only a request made
	// before its stylesheet loaded is a download.
	const loadedFaFree = new Set<string>();
	page.on("request", (request) => {
		const url = new URL(request.url());
		if (url.pathname.startsWith("/_fa-pro/")) requests.push(url.pathname);
		if (
			url.pathname.includes("/@fortawesome/fontawesome-free") &&
			!loadedFaFree.has(url.href)
		)
			requests.push("fa-free");
		if (request.resourceType() === "stylesheet" && /roboto/i.test(url.href))
			requests.push(`roboto:${url.hostname}`);
	});
	await page.route("**/_fa-pro/**", (route) =>
		route.fulfill({ status: 404, body: "" }),
	);
	await page.route("https://ui.renaissance.com/fonts/Roboto/**", (route) =>
		route.fulfill({ status: 200, contentType: "text/css", body: "" }),
	);
	await page.route("**/@fortawesome/fontawesome-free@*/**", async (route) => {
		if (!faFreeLoads) return route.fulfill({ status: 404, body: "" });
		await route.fulfill({
			status: 200,
			contentType: "text/css",
			headers: { "cache-control": "max-age=3600" },
			body: "",
		});
		loadedFaFree.add(route.request().url());
	});
	await page.route("**/*", async (route) => {
		if (route.request().resourceType() !== "document") return route.fallback();
		const response = await route.fetch();
		const body = (await response.text()).replace(
			/<link rel="stylesheet" href="\/_(?:fa-pro|fonts\/Roboto)\/[^"]*" \/>/g,
			"",
		);
		await route.fulfill({ response, body });
	});
	await page.route("https://www.desmos.com/api/**/calculator.js**", (route) =>
		route.fulfill({
			status: 200,
			contentType: "application/javascript",
			body: desmosStub,
		}),
	);
	return requests;
};

const count = (requests: string[], name: string) =>
	requests.filter((request) => request === name).length;

const headFaFreeLinks = (page: Page) =>
	page.locator('head link[rel="stylesheet"][href*="/fontawesome-free@"]');

const shadowStylesheets = (host: Locator) =>
	host.evaluate((element) =>
		Array.from(
			element.shadowRoot?.querySelectorAll<HTMLLinkElement>(
				"link[rel=stylesheet]",
			) ?? [],
			(link) => new URL(link.href).pathname,
		),
	);

/** The FA weight class on each NDS glyph, deduplicated. */
const glyphWeights = async (scope: Locator) => [
	...new Set(
		await scope.evaluate((element) =>
			Array.from(
				(element.shadowRoot ?? element).querySelectorAll("pie-nds-icon-button i"),
				(icon) => icon.className.match(/\bfa-(light|regular|solid)\b/)?.[0],
			),
		),
	),
];

const NDS_ICON_PAGE = "/quiz-engine-nds-icon?mode=candidate&layout=splitpane";

test.describe("FontAwesome assets on a host that links none", () => {
	test("plain controls load FA Free alone", async ({ page }) => {
		const requests = await asHostWithoutFontAwesome(page);
		await page.goto("/three-questions?mode=candidate&layout=splitpane", {
			waitUntil: "networkidle",
		});
		const player = page.locator("pie-section-player-splitpane");
		await expect(
			player.getByRole("button", { name: "Calculator", exact: true }).first(),
		).toBeVisible();
		await expect(
			player.getByRole("button", { name: "Play reading", exact: true }).first(),
		).toBeVisible();

		// The read-aloud glyphs are FA Free's `fa-solid`, requested once for every
		// trigger on the page.
		expect(requests).toEqual(["fa-free"]);
		await expect(headFaFreeLinks(page)).toHaveCount(1);
	});

	test("NDS icon buttons render in FA Free Solid", async ({ page }) => {
		const requests = await asHostWithoutFontAwesome(page);
		await page.goto(NDS_ICON_PAGE, { waitUntil: "networkidle" });
		const toolbar = page.locator("pie-item-toolbar").first();
		const calculatorButton = toolbar.locator("pie-nds-icon-button").first();
		await expect(calculatorButton).toBeVisible();
		// A button created before the tag is defined upgrades with
		// `disabled="false"` read as true, and swallows every click.
		expect(
			await calculatorButton.evaluate(
				(element) => (element as HTMLElement & { disabled: boolean }).disabled,
			),
		).toBe(false);
		await expect(
			page.locator("pie-tool-tts-inline pie-nds-icon-button").first(),
		).toBeVisible();

		// The toolbar's shadow root copies the stylesheet the toolbar added. FA
		// Free has no Light weight, so `fa-light` would render no glyph.
		await expect
			.poll(() => shadowStylesheets(toolbar))
			.toEqual([expect.stringContaining("/@fortawesome/fontawesome-free@")]);
		expect(await glyphWeights(toolbar)).toEqual(["fa-solid"]);
		// The scroll hint's chevron is drawn by the same FA Free stylesheet.
		const scrollHint = page.locator(".pie-section-player-scroll-hint").first();
		await expect(scrollHint.locator("pie-nds-icon-button i")).toHaveClass(
			/\bfa-solid\b/,
		);
		expect(count(requests, "fa-free")).toBe(1);
		await expect(headFaFreeLinks(page)).toHaveCount(1);
		expect(
			requests.filter((request) => request.startsWith("/_fa-pro/")),
		).toEqual([]);
		// The NDS buttons link Renaissance's Roboto, once between them.
		expect(requests.filter((request) => request.startsWith("roboto"))).toEqual([
			"roboto:ui.renaissance.com",
		]);

		// Free's Regular font lacks the window controls' icons, which drew as
		// boxes before they moved to Solid.
		await calculatorButton.click();
		const shell = page.locator('[data-pie-tool-shell="calculator"]').first();
		await expect(shell).toBeVisible();
		expect(await glyphWeights(shell)).toEqual(["fa-solid"]);
	});

	test("stylesheets that all fail are requested once each", async ({
		page,
	}) => {
		const requests = await asHostWithoutFontAwesome(page, {
			faFreeLoads: false,
		});
		await page.goto(NDS_ICON_PAGE, { waitUntil: "networkidle" });
		const toolbars = page.locator("pie-item-toolbar");
		await expect(
			toolbars.first().locator("pie-nds-icon-button").first(),
		).toBeVisible();
		await expect(
			page.locator("pie-tool-tts-inline pie-nds-icon-button").first(),
		).toBeVisible();

		// Every toolbar and read-aloud button finds the failed links still in the
		// document head, so none adds or copies them again.
		expect(await toolbars.count()).toBeGreaterThan(1);
		for (const toolbar of await toolbars.all()) {
			expect(await shadowStylesheets(toolbar)).toEqual([]);
		}
		expect(count(requests, "fa-free")).toBe(1);
	});
});

test.describe("FontAwesome assets on a host that links FA Pro and Roboto", () => {
	test("NDS icon buttons keep the design weights and fetch nothing", async ({
		page,
	}) => {
		await page.route(/\/_(?:fa-pro|fonts\/Roboto)\//, (route) =>
			route.fulfill({ status: 200, contentType: "text/css", body: "" }),
		);
		await page.route("https://www.desmos.com/api/**/calculator.js**", (route) =>
			route.fulfill({
				status: 200,
				contentType: "application/javascript",
				body: desmosStub,
			}),
		);
		const injectedRequests: string[] = [];
		page.on("request", (request) => {
			const url = request.url();
			if (
				url.includes("/@fortawesome/fontawesome-free") ||
				url.includes("fonts.googleapis.com") ||
				url.includes("ui.renaissance.com")
			)
				injectedRequests.push(url);
		});
		await page.goto(NDS_ICON_PAGE, { waitUntil: "networkidle" });
		const toolbar = page.locator("pie-item-toolbar").first();
		const calculatorButton = toolbar.locator("pie-nds-icon-button").first();
		await expect(calculatorButton).toBeVisible();

		expect(await glyphWeights(toolbar)).toEqual(["fa-light"]);
		await expect(
			page.locator(".pie-section-player-scroll-hint pie-nds-icon-button i").first(),
		).toHaveClass(/\bfa-light\b/);
		await calculatorButton.click();
		const shell = page.locator('[data-pie-tool-shell="calculator"]').first();
		await expect(shell).toBeVisible();
		expect(await glyphWeights(shell)).toEqual(["fa-regular"]);
		expect(injectedRequests).toEqual([]);
	});
});

test.describe("the design-system button bundle", () => {
	test("a bundle that fails to load leaves working plain controls and one warning", async ({
		page,
	}) => {
		// Every NDS control shares one load: a failed one leaves plain buttons
		// everywhere, is requested once, and warns once.
		const bundleRequests: string[] = [];
		const warnings: string[] = [];
		page.on("console", (message) => {
			if (
				message.type() === "warning" &&
				message.text().includes("<pie-nds-icon-button>")
			)
				warnings.push(message.text());
		});
		await page.route(
			"**/components/vendor/nds/nds-icon-button.js*",
			(route) => {
				bundleRequests.push(new URL(route.request().url()).pathname);
				return route.fulfill({ status: 404, body: "" });
			},
		);
		await page.route("https://www.desmos.com/api/**/calculator.js**", (route) =>
			route.fulfill({
				status: 200,
				contentType: "application/javascript",
				body: desmosStub,
			}),
		);
		await page.goto(NDS_ICON_PAGE, { waitUntil: "networkidle" });

		const toolbar = page.locator("pie-item-toolbar").first();
		const calculatorButton = toolbar.getByRole("button", {
			name: "Calculator",
			exact: true,
		});
		await expect(calculatorButton).toBeVisible();
		await expect(
			page.getByRole("button", { name: "Play reading", exact: true }).first(),
		).toBeVisible();
		// The scroll hint and the calculator window's controls are plain buttons
		// too. Both used to stay undefined elements, which draw no button at all.
		await expect(
			page.locator(".pie-section-player-scroll-hint__button").first(),
		).toBeAttached();
		await expect(page.locator("pie-nds-icon-button")).toHaveCount(0);

		// The plain toolbar button opens its tool, and the window closes again.
		await calculatorButton.click();
		const shell = page.locator('[data-pie-tool-shell="calculator"]').first();
		await expect(shell).toBeVisible();
		await shell.getByRole("button", { name: "Close tool" }).click();
		await expect(shell).toBeHidden();

		expect(bundleRequests).toHaveLength(1);
		expect(warnings).toHaveLength(1);
	});
});
