import { expect, test, type Locator, type Page } from "@playwright/test";
import { expectDemoChromeReady } from "../../../test-support/demo-menu";

/**
 * The line reader grows to 1500px tall (PIE-1833), but no taller than the box
 * it was placed on: the viewport at section level, the card at item level.
 */

const DEMO_PATH = "/question-passage?mode=candidate&layout=splitpane";
const LINE_READER = "Line Reader, reading guide";
const TALL_SCREEN = { width: 2560, height: 1600 };

async function open(page: Page, toolbar: string, level: string) {
	await page.setViewportSize(TALL_SCREEN);
	await page.goto(DEMO_PATH, { waitUntil: "networkidle" });
	await expectDemoChromeReady(page);
	await page
		.locator(toolbar)
		.getByRole("button", { name: LINE_READER, exact: true })
		.click();
	const host = page.locator(`pie-tool-line-reader[tool-id*=":${level}:"]`);
	const panel = host.locator(".pie-tool-line-reader");
	// The panel takes focus shortly after opening, which would take it from the grip.
	await expect(panel).toBeFocused();
	return { host, panel };
}

/** Holds the down arrow on the frame grip, which grows the bands. */
async function growFrame(page: Page, panel: Locator) {
	await panel.locator(".pie-tool-line-reader__resize-handle--frame").focus();
	for (let i = 0; i < 80; i++) await page.keyboard.press("ArrowDown");
}

async function boxOf(locator: Locator) {
	const box = await locator.boundingBox();
	if (!box) throw new Error("the element has no box");
	return { top: box.y, bottom: box.y + box.height, height: box.height };
}

test.describe("line reader height", () => {
	test("at section level, the frame grows the reader to 1500px, inside the viewport", async ({
		page,
	}) => {
		const { panel } = await open(page, "pie-section-toolbar", "section");

		await growFrame(page, panel);

		const reader = await boxOf(panel);
		expect(reader.height).toBe(1500);
		expect(reader.top).toBeGreaterThanOrEqual(0);
		expect(reader.bottom).toBeLessThanOrEqual(TALL_SCREEN.height);
	});

	test("on an item card, the reader grows to the card's height and keeps its close control in reach", async ({
		page,
	}) => {
		const { host, panel } = await open(
			page,
			"pie-item-toolbar[item-id='renaissance-q1']",
			"item",
		);
		const card = await host.evaluate((element) => {
			const rect = element.parentElement
				?.closest("[data-pie-tool-overlay-boundary]")
				?.getBoundingClientRect();
			if (!rect) throw new Error("the reader is not on a card");
			return { top: rect.top, bottom: rect.bottom, height: rect.height };
		});
		// Shorter than 1500px, so the card is what stops the reader.
		expect(card.height).toBeLessThan(1500);

		await growFrame(page, panel);

		const reader = await boxOf(panel);
		expect(reader.height).toBeGreaterThan(680);
		expect(reader.top).toBeGreaterThanOrEqual(card.top);
		expect(reader.bottom).toBeLessThanOrEqual(card.bottom);

		await panel.locator(".pie-tool-line-reader__close").click();
		await expect(panel).toBeHidden();
	});
});
