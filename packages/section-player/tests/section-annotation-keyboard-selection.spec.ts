import { expect, test, type Locator, type Page } from "@playwright/test";
import { expectDemoChromeReady } from "../../../test-support/demo-menu";

/**
 * Keyboard annotation, end to end: the highlighter's toolbar button starts a
 * caret in its card's content region, the arrow keys move it, Shift extends a
 * selection, and Tab reaches the strip.
 *
 * Browsers extend a selection with Shift+Arrow in non-editable content only
 * with caret browsing on, so without this mode a sighted keyboard-only learner
 * cannot originate a selection at all (WCAG 2.2 SC 2.1.1). It runs in every
 * engine because each one differs where it matters: Firefox extends natively
 * on Shift+Arrow, WebKit clears the selection when focus moves into the strip
 * and does not focus a clicked button.
 */

const DEMO_PATH = "/tts-ssml?mode=candidate&layout=splitpane";
const BUTTON_NAME = "Annotate, highlight and mark up text";

const SHELLS = {
	passage: "pie-passage-shell",
	item: "pie-item-scope",
} as const;

async function gotoDemo(page: Page) {
	await page.goto(DEMO_PATH, { waitUntil: "networkidle" });
	await expectDemoChromeReady(page);
}

function button(page: Page, shell: string): Locator {
	return page
		.locator(`${shell} pie-item-toolbar`)
		.first()
		.getByRole("button", { name: BUTTON_NAME });
}

function region(page: Page, shell: string): Locator {
	return page.locator(`${shell} [data-region='content']`).first();
}

function caret(page: Page): Locator {
	return page.locator(
		"pie-tool-annotation-toolbar .pie-tool-annotation-toolbar__caret",
	);
}

function strip(page: Page): Locator {
	return page.locator("pie-tool-annotation-toolbar [role='toolbar']");
}

function announcement(page: Page): Locator {
	return page.locator("pie-tool-annotation-toolbar [role='status']");
}

const selectedText = (page: Page) =>
	page.evaluate(() => window.getSelection()?.toString() ?? "");

/** Option on Apple keyboards, Control elsewhere, as the page itself decides. */
async function wordModifier(page: Page): Promise<string> {
	const apple = await page.evaluate(() => {
		const nav = navigator as Navigator & {
			userAgentData?: { platform?: string };
		};
		return /mac|iphone|ipad|ipod|ios/i.test(
			nav.userAgentData?.platform || nav.platform || "",
		);
	});
	return apple ? "Alt" : "Control";
}

async function startFromKeyboard(page: Page, shell: string) {
	await button(page, shell).focus();
	await page.keyboard.press("Enter");
	await expect(region(page, shell)).toBeFocused();
}

/** Arrow through the strip, its one tab stop, to the control named `name`. */
async function focusStripControl(page: Page, name: string) {
	const control = strip(page).getByRole("button", { name });
	for (let step = 0; step < 12; step += 1) {
		if (await control.evaluate((node) => node.matches(":focus"))) return;
		await page.keyboard.press("ArrowRight");
	}
	await expect(control).toBeFocused();
}

test.describe("keyboard annotation", () => {
	for (const [where, shell] of Object.entries(SHELLS)) {
		test(`the button starts it in the ${where}, and Escape returns to the button`, async ({
			page,
		}) => {
			await gotoDemo(page);
			await startFromKeyboard(page, shell);

			await expect(button(page, shell)).toHaveAttribute("aria-pressed", "true");
			await expect(caret(page)).toBeVisible();
			await expect(announcement(page)).toContainText("Keyboard annotation on");

			await page.keyboard.press("Escape");

			await expect(button(page, shell)).toBeFocused();
			await expect(button(page, shell)).toHaveAttribute("aria-pressed", "false");
			await expect(caret(page)).toHaveCount(0);
			await expect(announcement(page)).toContainText("Keyboard annotation off");
		});

		test(`a keyboard selection in the ${where} takes a highlight from the strip`, async ({
			page,
		}) => {
			await gotoDemo(page);
			await startFromKeyboard(page, shell);
			const modifier = await wordModifier(page);

			await page.keyboard.press(`Shift+${modifier}+ArrowRight`);
			await page.keyboard.press(`Shift+${modifier}+ArrowRight`);
			await expect(strip(page)).toBeVisible();

			await page.keyboard.press("Tab");
			await expect(strip(page).locator("button").first()).toBeFocused();
			await page.keyboard.press("Enter");

			await expect(announcement(page)).toContainText("highlighted");
			await expect(strip(page)).toBeHidden();
			// Back in the text, still in the mode, at the end of what was highlighted.
			await expect(region(page, shell)).toBeFocused();
			await expect(button(page, shell)).toHaveAttribute("aria-pressed", "true");
			expect(await selectedText(page)).toBe("");
			await expect(caret(page)).toBeVisible();
		});
	}

	test("arrows move the caret, and Shift extends by character and by word", async ({
		page,
	}) => {
		await gotoDemo(page);
		await startFromKeyboard(page, SHELLS.passage);
		const startX = (await caret(page).boundingBox())?.x ?? 0;

		await page.keyboard.press("ArrowRight");
		await expect
			.poll(async () => (await caret(page).boundingBox())?.x ?? 0)
			.toBeGreaterThan(startX);
		expect(await selectedText(page)).toBe("");

		await page.keyboard.press("Shift+ArrowRight");
		await expect.poll(() => selectedText(page)).toHaveLength(1);

		await page.keyboard.press(`Shift+${await wordModifier(page)}+ArrowRight`);
		await expect
			.poll(async () => (await selectedText(page)).length)
			.toBeGreaterThan(1);
	});

	test("the caret stays inside the region it started in", async ({ page }) => {
		await gotoDemo(page);
		await startFromKeyboard(page, SHELLS.item);
		for (const key of ["ArrowUp", "ArrowUp", "ArrowLeft", "Home", "ArrowLeft"]) {
			await page.keyboard.press(key);
		}

		await expect(region(page, SHELLS.item)).toBeFocused();
		const inside = await region(page, SHELLS.item).evaluate((node) => {
			const focus = window.getSelection()?.focusNode;
			return !!focus && node.contains(focus);
		});
		expect(inside).toBe(true);
		await expect(caret(page)).toBeVisible();
	});

	test("Escape in the strip goes back to the text and keeps the mode", async ({
		page,
	}) => {
		await gotoDemo(page);
		await startFromKeyboard(page, SHELLS.passage);
		await page.keyboard.press(`Shift+${await wordModifier(page)}+ArrowRight`);
		await page.keyboard.press("Tab");
		await expect(strip(page).locator("button").first()).toBeFocused();

		await page.keyboard.press("Escape");

		await expect(region(page, SHELLS.passage)).toBeFocused();
		await expect(button(page, SHELLS.passage)).toHaveAttribute(
			"aria-pressed",
			"true",
		);
		// Down until the selection moves: WebKit cleared it when the strip took
		// focus, and putting it back must not bring the strip straight back.
		await page.waitForTimeout(200);
		await expect(strip(page)).toBeHidden();
		expect(await selectedText(page)).not.toBe("");
		// The selection is back where the learner left it, ready to extend further.
		await page.keyboard.press("Shift+ArrowRight");
		await expect(strip(page)).toBeVisible();
	});

	test("starting from the keyboard leaves the items pane where it is", async ({
		page,
	}) => {
		await page.setViewportSize({ width: 1280, height: 520 });
		await gotoDemo(page);
		const paneScroll = () =>
			page.evaluate(() => {
				const pane = document.querySelector("pie-section-player-items-pane");
				return ((pane as HTMLElement).parentElement as HTMLElement).scrollTop;
			});
		// A region taller than the pane, as passages and long items are: the
		// scroll hint's focus correction must leave it be.
		expect(
			await region(page, SHELLS.item).evaluate((node) => {
				const pane = document.querySelector("pie-section-player-items-pane");
				return node.getBoundingClientRect().height - ((pane as HTMLElement).parentElement as HTMLElement).clientHeight;
			}),
		).toBeGreaterThan(0);
		await button(page, SHELLS.item).focus();
		const before = await paneScroll();
		await page.keyboard.press("Enter");
		await expect(region(page, SHELLS.item)).toBeFocused();
		await page.waitForTimeout(200);
		expect(await paneScroll()).toBe(before);
	});

	test("a pointer turns it on and off again", async ({ page }) => {
		await gotoDemo(page);
		await button(page, SHELLS.item).click();
		await expect(button(page, SHELLS.item)).toHaveAttribute(
			"aria-pressed",
			"true",
		);
		await expect(caret(page)).toBeVisible();

		await button(page, SHELLS.item).click();

		await expect(button(page, SHELLS.item)).toHaveAttribute(
			"aria-pressed",
			"false",
		);
		await expect(caret(page)).toHaveCount(0);
	});

	test("a pointer start, then Escape, returns focus to the button", async ({
		page,
	}) => {
		await gotoDemo(page);
		await button(page, SHELLS.item).click();
		await expect(region(page, SHELLS.item)).toBeFocused();

		await page.keyboard.press("Escape");

		await expect(button(page, SHELLS.item)).toBeFocused();
		await expect(button(page, SHELLS.item)).toHaveAttribute(
			"aria-pressed",
			"false",
		);
	});

	test("a press held past any click delay still turns it off", async ({
		page,
	}) => {
		await gotoDemo(page);
		await startFromKeyboard(page, SHELLS.item);
		const box = await button(page, SHELLS.item).boundingBox();
		if (!box) throw new Error("The button has no box.");

		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
		await page.mouse.down();
		await page.waitForTimeout(900);
		await page.mouse.up();

		await expect(button(page, SHELLS.item)).toHaveAttribute(
			"aria-pressed",
			"false",
		);
		await expect(caret(page)).toHaveCount(0);
		await expect(announcement(page)).toContainText("Keyboard annotation off");
	});

	test("Shift+Tab to the button stops it, and Enter there starts it again", async ({
		page,
	}) => {
		await gotoDemo(page);
		await startFromKeyboard(page, SHELLS.item);
		await button(page, SHELLS.item).focus();
		await expect(button(page, SHELLS.item)).toHaveAttribute(
			"aria-pressed",
			"false",
		);

		await page.keyboard.press("Enter");

		await expect(region(page, SHELLS.item)).toBeFocused();
		await expect(button(page, SHELLS.item)).toHaveAttribute(
			"aria-pressed",
			"true",
		);
	});

	test("a keyboard selection takes an underline, and Clear All removes it", async ({
		page,
	}) => {
		await gotoDemo(page);
		await startFromKeyboard(page, SHELLS.passage);
		const modifier = await wordModifier(page);

		await page.keyboard.press(`Shift+${modifier}+ArrowRight`);
		await page.keyboard.press("Tab");
		await focusStripControl(page, "Underline selected text");
		await page.keyboard.press("Enter");
		await expect(announcement(page)).toContainText("underlined");

		await page.keyboard.press(`Shift+${modifier}+ArrowLeft`);
		await page.keyboard.press("Tab");
		await focusStripControl(page, "Clear all annotations from document");
		await page.keyboard.press("Enter");
		await expect(announcement(page)).toContainText(/cleared/i);
		await expect(region(page, SHELLS.passage)).toBeFocused();
	});

	test("a pointer selection still opens the strip, with no caret", async ({
		page,
	}) => {
		await gotoDemo(page);
		const paragraph = page
			.locator(`${SHELLS.passage} [data-region='content'] p`)
			.first();
		const box = await paragraph.boundingBox();
		if (!box) throw new Error("Passage paragraph has no box.");
		await page.mouse.move(box.x + 5, box.y + 8);
		await page.mouse.down();
		await page.mouse.move(box.x + 160, box.y + 8, { steps: 6 });
		await page.mouse.up();

		await expect(strip(page)).toBeVisible();
		await expect(caret(page)).toHaveCount(0);
	});
});
