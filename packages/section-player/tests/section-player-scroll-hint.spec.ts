import { expect, type Page, test } from "@playwright/test";

const ROUTE = "/three-questions?mode=candidate&layout=splitpane";
const VERTICAL_ROUTE = "/three-questions?mode=candidate&layout=vertical";
const HINT = ".pie-section-player-scroll-hint";

/**
 * The scroll hint is the discoverability affordance for content below the fold:
 * PIE-549 added it so a learner does not click "Next >" with questions still
 * unseen, and PIE-625 made it a control that scrolls when clicked. Its state is
 * recomputed off a ResizeObserver, a subtree MutationObserver and a scroll
 * listener that all coalesce into one deferred layout read, so these assertions
 * poll rather than expecting a synchronous update.
 */
/**
 * Scroll the pane so the first radio of the second question sits with its
 * bottom 20px into the hint's band, and mark it for the test to find.
 */
async function radioUnderTheHint(page: Page) {
	await page.setViewportSize({ width: 1280, height: 600 });
	await page.goto(ROUTE, { waitUntil: "networkidle" });
	await expect(page.locator(HINT).first()).toHaveCSS("visibility", "visible");
	await page.evaluate((hintSelector) => {
		const pane = document.querySelector("pie-section-player-items-pane") as HTMLElement;
		const container = pane.parentElement as HTMLElement;
		const band = pane.querySelector(hintSelector) as HTMLElement;
		const radios = [...pane.querySelectorAll<HTMLInputElement>('input[type="radio"]')];
		const names = [...new Set(radios.map((radio) => radio.name))];
		const radio = radios.find((candidate) => candidate.name === names[1]) as HTMLInputElement;
		radio.setAttribute("data-probe", "under-hint");
		const offset = radio.getBoundingClientRect().bottom - (band.getBoundingClientRect().top + 20);
		container.scrollTop += offset;
	}, HINT);
	return page.locator('[data-probe="under-hint"]');
}

const paneScrollTop = (page: Page) =>
	page.evaluate(() => ((document.querySelector("pie-section-player-items-pane") as HTMLElement).parentElement as HTMLElement).scrollTop);

const overlapWithHint = (page: Page) =>
	page.evaluate((hintSelector) => {
		const radio = document.querySelector('[data-probe="under-hint"]') as HTMLElement;
		const band = document.querySelector(`pie-section-player-items-pane ${hintSelector}`) as HTMLElement;
		return radio.getBoundingClientRect().bottom - band.getBoundingClientRect().top;
	}, HINT);

test.describe("section player scroll hint", () => {
	test("tracks scroll position and content growth", async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 600 });
		await page.goto(ROUTE, { waitUntil: "networkidle" });

		const pane = page.locator("pie-section-player-items-pane").first();
		await expect(pane).toBeVisible();

		const hint = page.locator(HINT).first();
		await expect(hint).toHaveCSS("visibility", "visible");

		// The control is labelled, whichever presentation the host opted into.
		await expect(
			page.getByRole("button", { name: "Scroll down" }).first(),
		).toBeAttached();

		const scrollToBottom = () =>
			page.evaluate(() => {
				const container = document.querySelector("pie-section-player-items-pane")
					?.parentElement as HTMLElement;
				container.scrollTop = container.scrollHeight;
			});

		await scrollToBottom();
		await expect(hint).toHaveCSS("visibility", "hidden");

		await page.evaluate(() => {
			const container = document.querySelector("pie-section-player-items-pane")
				?.parentElement as HTMLElement;
			container.scrollTop = 0;
		});
		await expect(hint).toHaveCSS("visibility", "visible");

		// Content that grows below the fold has to re-arm the hint: this is the
		// subtree childList path into the coalesced read.
		await scrollToBottom();
		await expect(hint).toHaveCSS("visibility", "hidden");

		await page.evaluate(() => {
			const cards = document.querySelectorAll("pie-section-player-item-card");
			const grown = document.createElement("div");
			grown.style.height = "600px";
			grown.setAttribute("data-test-grown", "1");
			cards[cards.length - 1]?.appendChild(grown);
		});
		await expect(hint).toHaveCSS("visibility", "visible");
	});

	// PIE-885: the coalesced read is scheduled on a timer, not an animation
	// frame, because a document with no compositor never runs a frame callback.
	// Constructed the same way as section-player-non-painting-document.spec.ts.
	test("arms in a document that never paints", async ({ page }) => {
		await page.addInitScript(() => {
			let nextFrameHandle = 0;
			window.requestAnimationFrame = ((): number => {
				nextFrameHandle += 1;
				return nextFrameHandle;
			}) as typeof window.requestAnimationFrame;
			window.cancelAnimationFrame = (() => {
				/* no queued callback to cancel */
			}) as typeof window.cancelAnimationFrame;
		});

		await page.setViewportSize({ width: 1280, height: 600 });
		await page.goto(ROUTE, { waitUntil: "networkidle" });

		const hint = page.locator(HINT).first();
		await expect(hint).toHaveCSS("visibility", "visible", { timeout: 30_000 });
	});

	// The vertical layout wraps the pane in an `overflow: visible` <section> and
	// scrolls one level further up, so the hint has to resolve the scrolling
	// ancestor rather than the pane's parent. Taking the parent reported content
	// below the fold permanently and clicked to no effect.
	test("tracks the real scroller in the vertical layout", async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 500 });
		await page.goto(VERTICAL_ROUTE, { waitUntil: "networkidle" });

		const scroller = page.locator(".pie-section-player-vertical-content");
		await expect(scroller).toBeVisible();

		const hint = page.locator(HINT).first();
		await expect(hint).toHaveCSS("visibility", "visible");

		await page.getByRole("button", { name: "Scroll down" }).first().click();
		await expect
			.poll(async () =>
				page.evaluate(
					() =>
						(
							document.querySelector(
								".pie-section-player-vertical-content",
							) as HTMLElement
						).scrollTop,
				),
			)
			.toBeGreaterThan(0);

		await page.evaluate(() => {
			const el = document.querySelector(
				".pie-section-player-vertical-content",
			) as HTMLElement;
			el.scrollTop = el.scrollHeight;
		});
		await expect(hint).toHaveCSS("visibility", "hidden");
	});

	// The defect in its plainest form: the vertical layout's <section> reported a
	// 16px overflow of the hint's own sticky box, so the hint claimed content
	// below the fold on a section that fits its viewport whole.
	test("stays hidden in the vertical layout when content fits", async ({
		page,
	}) => {
		await page.setViewportSize({ width: 1280, height: 700 });
		await page.goto("/single-question?mode=candidate&layout=vertical", {
			waitUntil: "networkidle",
		});

		await expect(
			page.locator("pie-section-player-item-card").first(),
		).toBeVisible();
		await expect
			.poll(async () =>
				page.evaluate(() => {
					const el = document.querySelector(
						".pie-section-player-vertical-content",
					) as HTMLElement;
					return el.scrollHeight <= el.clientHeight + 1;
				}),
			)
			.toBe(true);

		await expect(page.locator(HINT).first()).toHaveCSS("visibility", "hidden");
	});

	test("clicking the hint scrolls the items pane down", async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 600 });
		await page.goto(ROUTE, { waitUntil: "networkidle" });

		const hint = page.locator(HINT).first();
		await expect(hint).toHaveCSS("visibility", "visible");

		await page.getByRole("button", { name: "Scroll down" }).first().click();

		await expect
			.poll(async () =>
				page.evaluate(() => {
					const container = document.querySelector(
						"pie-section-player-items-pane",
					)?.parentElement as HTMLElement;
					return container.scrollTop;
				}),
			)
			.toBeGreaterThan(0);
	});

	test("keyboard focus under the hint scrolls the control clear of it", async ({ page }) => {
		const radio = await radioUnderTheHint(page);
		expect(await overlapWithHint(page)).toBeGreaterThan(0);
		await radio.focus();
		await page.keyboard.press("Shift+Tab");
		await page.keyboard.press("Tab");
		await expect(radio).toBeFocused();
		await expect.poll(() => overlapWithHint(page)).toBeLessThanOrEqual(0);
	});

	test("a pointer press under the hint leaves the pane where it is", async ({ page }) => {
		const radio = await radioUnderTheHint(page);
		const before = await paneScrollTop(page);
		const box = (await radio.boundingBox())!;
		await page.mouse.click(box.x + box.width / 2, box.y + 4);
		await expect(radio).toBeChecked();
		await page.waitForTimeout(200);
		expect(await paneScrollTop(page)).toBe(before);
	});

	for (const [variant, route] of [
		["plain", ROUTE],
		["NDS", "/quiz-engine-nds-icon?mode=candidate&layout=splitpane"],
	] as const) {
		test(`keyboard focus on the hint's own ${variant} button leaves the pane where it is`, async ({ page }) => {
			await page.setViewportSize({ width: 1280, height: 420 });
			await page.goto(route, { waitUntil: "networkidle" });
			await expect(page.locator(HINT).first()).toHaveCSS("visibility", "visible");
			const hintButton = page.getByRole("button", { name: "Scroll down" }).first();
			const before = await paneScrollTop(page);
			// Focus following a key press is keyboard focus to the pane.
			await page.keyboard.press("Shift");
			await hintButton.focus();
			await expect(hintButton).toBeFocused();
			await page.waitForTimeout(200);
			expect(await paneScrollTop(page)).toBe(before);
		});
	}
});
