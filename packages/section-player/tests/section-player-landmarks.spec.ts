import { expect, test } from "@playwright/test";

/**
 * The passage is part of the question, so in the splitpane `main` holds the passages
 * and the items, each a labelled region, and neither is `complementary` (PIE-1796).
 */
test.describe("splitpane landmarks", () => {
	test("main holds both the passages and the items", async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 800 });
		await page.goto("/question-passage?mode=candidate&layout=splitpane", {
			waitUntil: "networkidle",
		});
		const main = page.locator("pie-section-player-splitpane").getByRole("main");
		await expect(main).toHaveCount(1);
		await expect(main.getByRole("region", { name: "Passages" })).toBeVisible();
		await expect(main.getByRole("region", { name: "Items" })).toBeVisible();
		await expect(
			main.locator("pie-section-player-passage-card").first(),
		).toBeVisible();
		await expect(
			main.locator("pie-section-player-item-card").first(),
		).toBeVisible();
		await expect(
			page.getByRole("complementary", { name: "Passages" }),
		).toHaveCount(0);
	});
});
