import { expect, test, type Locator, type Page } from "@playwright/test";
import { expectDemoChromeReady } from "../../../test-support/demo-menu";

/**
 * A highlight applied from a mouse selection shows at once (PIE-1802).
 *
 * Every engine paints the selection over a custom highlight, so while the
 * selection the learner highlighted from lasted, the new colour stayed hidden
 * under it and the highlight looked as if it had failed. The strip now collapses
 * the selection to where it ended once it has changed the annotations. Only a
 * real selection made with the pointer shows this, in a real engine: a unit test
 * cannot tell what the engine paints, nor how its selection reads across the
 * passage shell's shadow root.
 */

const DEMO_PATH = "/question-passage?mode=candidate&layout=splitpane";
const WORD = "Medici";

function strip(page: Page): Locator {
	return page.locator("pie-tool-annotation-toolbar [role='toolbar']");
}

async function gotoDemo(page: Page): Promise<void> {
	await page.goto(DEMO_PATH, { waitUntil: "networkidle" });
	await expectDemoChromeReady(page);
}

/** Double-click `word` in the passage, as a learner selects one with the mouse. */
async function doubleClickWord(page: Page, word: string): Promise<void> {
	const point = await page
		.locator("pie-passage-shell [data-region='content']")
		.first()
		.evaluate((root, target) => {
			const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
			while (walker.nextNode()) {
				const node = walker.currentNode as Text;
				const index = (node.textContent ?? "").indexOf(target);
				if (index < 0) continue;
				node.parentElement?.scrollIntoView({
					block: "center",
					behavior: "instant",
				});
				const range = document.createRange();
				range.setStart(node, index);
				range.setEnd(node, index + target.length);
				const rect = range.getBoundingClientRect();
				return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
			}
			throw new Error(`Passage has no "${target}" to select.`);
		}, word);
	await page.mouse.dblclick(point.x, point.y);
}

const selectedText = (page: Page) =>
	page.evaluate(() => window.getSelection()?.toString().trim() ?? "");

/** The text each range of the colour's custom highlight covers. */
const highlighted = (page: Page, color: string) =>
	page.evaluate(
		(name) =>
			[...(CSS.highlights.get(`pie-annotation-${name}`) ?? [])].map((range) =>
				range.toString().trim(),
			),
		color,
	);

test.describe("a highlight applied from a mouse selection", () => {
	test("shows at once: the selection collapses where it ended", async ({
		page,
	}) => {
		await gotoDemo(page);
		await doubleClickWord(page, WORD);
		await expect(strip(page)).toBeVisible();
		expect(await selectedText(page)).toBe(WORD);

		await strip(page).getByRole("button", { name: "Yellow highlight" }).click();

		await expect(strip(page)).toBeHidden();
		expect(await highlighted(page, "yellow")).toEqual([WORD]);
		await expect.poll(() => selectedText(page)).toBe("");
	});

	test("the same word selected again brings the strip back, to change its colour", async ({
		page,
	}) => {
		await gotoDemo(page);
		await doubleClickWord(page, WORD);
		await strip(page).getByRole("button", { name: "Yellow highlight" }).click();
		await expect(strip(page)).toBeHidden();

		await doubleClickWord(page, WORD);

		await expect(strip(page)).toBeVisible();
		await strip(page).getByRole("button", { name: "Pink highlight" }).click();
		expect(await highlighted(page, "pink")).toEqual([WORD]);
	});
});
