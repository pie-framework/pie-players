import { expect, type Page, test } from "@playwright/test";
import { expectDemoChromeReady } from "../../../test-support/demo-menu";

/**
 * Sequential keyboard navigation reaches the item toolbar and the item's own
 * controls from outside the player. `reading-flow` on the shell's grid left
 * the slotted layout out of Chromium's Tab order, so the only stops were the
 * section toolbar's (PIE-1767).
 */

type Stop = { tag: string; name: string; inItemCard: boolean };

async function focusedStop(page: Page): Promise<Stop | null> {
	return page.evaluate(() => {
		let el = document.activeElement;
		while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
		if (!el || el === document.body) return null;
		let inItemCard = false;
		for (let node: Node | null = el; node; ) {
			if (
				node instanceof Element &&
				node.hasAttribute("data-section-item-card")
			) {
				inItemCard = true;
				break;
			}
			node =
				node.parentNode instanceof ShadowRoot
					? node.parentNode.host
					: node.parentNode;
		}
		return {
			tag: el.tagName.toLowerCase(),
			name: (el.getAttribute("aria-label") ?? el.textContent ?? "").trim(),
			inItemCard,
		};
	});
}

/** Tab from the page start until focus leaves the document or wraps. */
async function tabStops(page: Page, max = 40): Promise<Stop[]> {
	const stops: Stop[] = [];
	for (let i = 0; i < max; i++) {
		await page.keyboard.press("Tab");
		const stop = await focusedStop(page);
		if (!stop) break;
		if (
			stops.length &&
			stop.name === stops[0].name &&
			stop.tag === stops[0].tag
		)
			break;
		stops.push(stop);
	}
	return stops;
}

function indexOf(stops: Stop[], predicate: (stop: Stop) => boolean): number {
	return stops.findIndex(predicate);
}

for (const [width, shown] of [
	[1280, "right"],
	[900, "top"],
] as const) {
	test(`Tab reaches the item toolbar and the answer choices before a ${shown} section toolbar`, async ({
		page,
	}) => {
		await page.setViewportSize({ width, height: 800 });
		await page.goto("/single-question", { waitUntil: "networkidle" });
		await expectDemoChromeReady(page);
		await expect(page.locator(".pie-section-player-shell").first()).toHaveClass(
			new RegExp(`pie-section-player-shell--${shown}`),
		);
		await expect(page.locator('input[type="radio"]').first()).toBeVisible();

		const stops = await tabStops(page);
		const itemTool = indexOf(
			stops,
			(stop) => stop.inItemCard && stop.tag === "button",
		);
		const choice = indexOf(
			stops,
			(stop) => stop.inItemCard && stop.tag === "input",
		);
		const sectionTool = indexOf(stops, (stop) =>
			stop.name.startsWith("Theme, change colors"),
		);

		expect(itemTool, JSON.stringify(stops)).toBeGreaterThanOrEqual(0);
		expect(choice, JSON.stringify(stops)).toBeGreaterThan(itemTool);
		// A `right` toolbar keeps its place after the content even where the
		// narrow layout shows it at the top.
		expect(sectionTool, JSON.stringify(stops)).toBeGreaterThan(choice);
	});
}
