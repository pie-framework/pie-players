import { expect, test, type Locator, type Page } from "@playwright/test";
import { expectDemoChromeReady } from "../../../test-support/demo-menu";

/**
 * A highlighted word selected again brings the strip back (PIE-1803).
 *
 * The strip latches on the selection an action finished with, so that selection
 * does not bring it straight back. A click elsewhere ended that selection but not
 * the latch, and the same word selected again, as a double-click selects it,
 * matched the latch and kept the strip down: the learner could not remove the
 * highlight they had just applied, nor change its colour.
 */

const DEMO_PATH = "/question-passage?mode=candidate&layout=splitpane";
const WORD = "Medici";
const ELSEWHERE = "Florence";

function strip(page: Page): Locator {
	return page.locator("pie-tool-annotation-toolbar [role='toolbar']");
}

async function gotoDemo(page: Page): Promise<void> {
	await page.goto(DEMO_PATH, { waitUntil: "networkidle" });
	await expectDemoChromeReady(page);
}

/** The middle of `word` in the passage, scrolled into view. */
function pointOf(page: Page, word: string): Promise<{ x: number; y: number }> {
	return page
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
			throw new Error(`Passage has no "${target}".`);
		}, word);
}

/** Double-click `word`, as a learner selects one with the mouse. */
async function doubleClickWord(page: Page, word: string): Promise<void> {
	const point = await pointOf(page, word);
	await page.mouse.dblclick(point.x, point.y);
}

/** Click on `word`, which ends the selection there. */
async function clickWord(page: Page, word: string): Promise<void> {
	const point = await pointOf(page, word);
	await page.mouse.click(point.x, point.y);
}

const selectedText = (page: Page) =>
	page.evaluate(() => window.getSelection()?.toString().trim() ?? "");

const highlighted = (page: Page, color: string) =>
	page.evaluate(
		(name) =>
			[...(CSS.highlights.get(`pie-annotation-${name}`) ?? [])].map((range) =>
				range.toString().trim(),
			),
		color,
	);

test.describe("a highlighted word selected again", () => {
	test("after a click elsewhere, brings the strip back, with Remove", async ({
		page,
	}) => {
		await gotoDemo(page);
		await doubleClickWord(page, WORD);
		await strip(page).getByRole("button", { name: "Yellow highlight" }).click();
		await expect(strip(page)).toBeHidden();
		expect(await highlighted(page, "yellow")).toEqual([WORD]);

		await clickWord(page, ELSEWHERE);
		await expect.poll(() => selectedText(page)).toBe("");
		await doubleClickWord(page, WORD);

		await expect(strip(page)).toBeVisible();
		await strip(page)
			.getByRole("button", { name: "Remove this annotation" })
			.click();
		await expect.poll(() => highlighted(page, "yellow")).toEqual([]);
	});

	test("after a click elsewhere, can take another colour", async ({ page }) => {
		await gotoDemo(page);
		await doubleClickWord(page, WORD);
		await strip(page).getByRole("button", { name: "Yellow highlight" }).click();
		await expect(strip(page)).toBeHidden();

		await clickWord(page, ELSEWHERE);
		await doubleClickWord(page, WORD);

		await expect(strip(page)).toBeVisible();
		await strip(page).getByRole("button", { name: "Pink highlight" }).click();
		await expect.poll(() => highlighted(page, "pink")).toEqual([WORD]);
	});
});
