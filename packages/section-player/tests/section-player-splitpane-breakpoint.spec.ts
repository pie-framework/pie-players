import { expect, type Page, test } from "@playwright/test";

/**
 * A splitpane crossing its narrow breakpoint (1100px by default) changes layout
 * on the nodes it has. Swapping the subtree remounted every item, so browser
 * zoom past the breakpoint restarted autoplaying audio and stopped other media
 * (PIE-1693).
 */
const WIDE = { width: 1280, height: 800 };
const NARROW = { width: 900, height: 800 };

const markCards = (page: Page) =>
	page.evaluate(() => {
		const marks = window as unknown as Record<string, unknown>;
		marks.__itemCard = document.querySelector("pie-section-player-item-card");
		marks.__itemPlayer = document.querySelector(
			"pie-section-player-item-card pie-item-player",
		);
		marks.__passageCard = document.querySelector(
			"pie-section-player-passage-card",
		);
	});

const sameCards = (page: Page) =>
	page.evaluate(() => {
		const marks = window as unknown as Record<string, unknown>;
		return {
			item:
				marks.__itemCard !== null &&
				document.querySelector("pie-section-player-item-card") ===
					marks.__itemCard,
			// The item player is the node whose remount restarted the audio.
			player:
				marks.__itemPlayer !== null &&
				document.querySelector(
					"pie-section-player-item-card pie-item-player",
				) === marks.__itemPlayer,
			passage:
				marks.__passageCard !== null &&
				document.querySelector("pie-section-player-passage-card") ===
					marks.__passageCard,
		};
	});

test.describe("splitpane narrow breakpoint", () => {
	test("keeps items mounted and opens the tab holding focus", async ({ page }) => {
		await page.setViewportSize(WIDE);
		await page.goto("/question-passage?mode=candidate&layout=splitpane", {
			waitUntil: "networkidle",
		});
		await expect(page.getByRole("region", { name: "Items" })).toBeVisible();
		await expect(page.locator("pie-section-player-item-card").first()).toBeVisible();
		await expect(
			page.locator("pie-section-player-passage-card").first(),
		).toBeVisible();
		const control = page
			.locator("pie-section-player-item-card pie-item-player")
			.first()
			.getByRole("radio")
			.first();
		await expect(control).toBeVisible();
		await markCards(page);
		await control.focus();

		await page.setViewportSize(NARROW);
		const itemsTab = page.getByRole("tab", { name: "Questions" });
		await expect(itemsTab).toHaveAttribute("aria-selected", "true");
		expect(await sameCards(page)).toEqual({
			item: true,
			player: true,
			passage: true,
		});
		await expect(control).toBeFocused();

		await page.setViewportSize(WIDE);
		await expect(page.getByRole("tablist")).toHaveCount(0);
		await expect(page.getByRole("region", { name: "Items" })).toBeVisible();
		expect(await sameCards(page)).toEqual({
			item: true,
			player: true,
			passage: true,
		});

		// Focus in the passage opens the Passage tab instead.
		const passage = page.locator("pie-section-player-passage-card").first();
		await passage.evaluate((el) => {
			el.setAttribute("tabindex", "-1");
			(el as HTMLElement).focus();
		});
		await page.setViewportSize(NARROW);
		await expect(page.getByRole("tab", { name: "Passage" })).toHaveAttribute(
			"aria-selected",
			"true",
		);
		await expect(passage).toBeFocused();
	});

	test("opens the tab holding focus inside a host's shadow root", async ({
		page,
	}) => {
		await page.setViewportSize(WIDE);
		await page.goto("/question-passage?mode=candidate&layout=splitpane", {
			waitUntil: "networkidle",
		});
		await expect(page.locator("pie-section-player-item-card").first()).toBeVisible();
		// `document.activeElement` stops at the shadow host from here.
		await page.evaluate(() => {
			const player = document.querySelector("pie-section-player-splitpane");
			const parent = player?.parentElement;
			if (!player || !parent) throw new Error("no splitpane");
			const host = document.createElement("div");
			host.style.display = "contents";
			parent.insertBefore(host, player);
			host.attachShadow({ mode: "open" }).append(player);
		});
		const control = page
			.locator("pie-section-player-item-card pie-item-player")
			.first()
			.getByRole("radio")
			.first();
		await expect(control).toBeVisible();
		await control.focus();

		await page.setViewportSize(NARROW);
		await expect(page.getByRole("tab", { name: "Questions" })).toHaveAttribute(
			"aria-selected",
			"true",
		);
		await expect(control).toBeFocused();
	});

	test("the vertical collapse keeps items mounted and the scroll hint on the column", async ({
		page,
	}) => {
		await page.setViewportSize({ width: 1280, height: 600 });
		await page.goto("/three-questions?mode=candidate&layout=splitpane", {
			waitUntil: "networkidle",
		});
		await page
			.locator("pie-section-player-splitpane")
			.evaluate((el) => el.setAttribute("split-pane-collapse-strategy", "vertical"));
		await expect(
			page.locator("pie-section-player-item-card pie-item-player").first(),
		).toBeVisible();
		await expect(
			page.locator("pie-section-player-passage-card").first(),
		).toBeVisible();
		await markCards(page);

		await page.setViewportSize({ width: 900, height: 600 });
		const column = page.locator(".pie-section-player-vertical-content");
		await expect(column).toBeVisible();
		expect(await sameCards(page)).toEqual({
			item: true,
			player: true,
			passage: true,
		});

		// The column scrolls in this layout, where the items wrapper did before.
		const hint = page.locator(".pie-section-player-scroll-hint").first();
		await expect(hint).toHaveCSS("visibility", "visible");
		// Bring the button into view first: the click's own scroll-into-view
		// would move the column whether or not the button scrolls it.
		const scrollDown = hint.getByRole("button", { name: "Scroll down" });
		await scrollDown.scrollIntoViewIfNeeded();
		const before = await column.evaluate((el) => el.scrollTop);
		await scrollDown.click();
		await expect
			.poll(() => column.evaluate((el) => el.scrollTop))
			.toBeGreaterThan(before);
		await column.evaluate((el) => {
			el.scrollTop = el.scrollHeight;
		});
		await expect(hint).toHaveCSS("visibility", "hidden");
	});
});
