import { expect, type Locator, type Page, test } from "@playwright/test";
import { expectDemoChromeReady } from "../../../test-support/demo-menu";

/**
 * The splitpane layout's passages/items divider under pointer and keyboard
 * input. A drag follows the pointer, whether a mouse or a finger moves it;
 * Escape during a drag puts the divider back; a right-to-left locale mirrors the
 * panes, and the arrow keys and the drag follow them. Touch input is driven
 * through CDP, so Chromium only.
 */

const DEMO_PATH = "/tts-ssml?mode=candidate&layout=splitpane";
const RTL_DEMO_PATH = "/interface-locale?locale=ar-XB&layout=splitpane";
const DIVIDER_NAME = "Resize passages and items panels";

async function openSplitPane(page: Page, path = DEMO_PATH): Promise<Locator> {
	await page.setViewportSize({ width: 1280, height: 900 });
	await page.goto(path, { waitUntil: "networkidle" });
	await expectDemoChromeReady(page);
	// Located by class, because a locale other than English renames it.
	const divider = page.locator(".pie-section-player-split-divider");
	await expect(divider).toBeVisible();
	await expect(divider).toHaveAttribute("aria-valuenow", "50");
	return divider;
}

/** The passages pane's box, and a point on the divider inside the viewport. */
async function measure(page: Page, divider: Locator) {
	const passagesId = await divider.getAttribute("aria-controls");
	const passages = await page.locator(`#${passagesId}`).boundingBox();
	const box = await divider.boundingBox();
	if (!passages || !box) throw new Error("the split has no layout");
	return {
		passages,
		grip: { x: box.x + box.width / 2, y: box.y + Math.min(box.height / 2, 120) },
	};
}

async function passagesWidth(page: Page, divider: Locator): Promise<number> {
	return (await measure(page, divider)).passages.width;
}

test.describe("section player split divider", () => {
	test("a mouse drag follows the pointer, and Escape during it puts the divider back", async ({
		page,
	}) => {
		const divider = await openSplitPane(page);
		await expect(divider).toHaveAccessibleName(DIVIDER_NAME);
		const { passages, grip } = await measure(page, divider);

		await page.mouse.move(grip.x, grip.y);
		await page.mouse.down();
		await page.mouse.move(grip.x + 120, grip.y, { steps: 6 });
		await expect
			.poll(async () => (await passagesWidth(page, divider)) - passages.width)
			.toBeCloseTo(120, 0);
		await expect(divider).toHaveClass(/pie-section-player-split-divider--dragging/);

		await page.keyboard.press("Escape");
		await expect(divider).toHaveAttribute("aria-valuenow", "50");
		await expect
			.poll(() => passagesWidth(page, divider))
			.toBeCloseTo(passages.width, 0);
		await expect(divider).not.toHaveClass(
			/pie-section-player-split-divider--dragging/,
		);

		// The drag is over: the pointer moving on resizes nothing.
		await page.mouse.move(grip.x + 200, grip.y, { steps: 4 });
		await page.mouse.up();
		await expect(divider).toHaveAttribute("aria-valuenow", "50");
	});

	test("a touch drag resizes the panes", async ({ page, browserName }) => {
		test.skip(browserName !== "chromium", "touch input is dispatched through CDP");
		const divider = await openSplitPane(page);
		const cdp = await page.context().newCDPSession(page);
		await cdp.send("Emulation.setTouchEmulationEnabled", {
			enabled: true,
			maxTouchPoints: 5,
		});
		const touch = (
			type: "touchStart" | "touchMove" | "touchEnd",
			points: Array<{ x: number; y: number }>,
		) =>
			cdp.send("Input.dispatchTouchEvent", {
				type,
				touchPoints: points.map((point, id) => ({ ...point, id })),
			});

		const { passages, grip } = await measure(page, divider);
		await touch("touchStart", [grip]);
		for (let step = 1; step <= 10; step++) {
			await touch("touchMove", [{ x: grip.x - step * 10, y: grip.y }]);
		}
		await touch("touchEnd", []);
		await expect
			.poll(async () => (await passagesWidth(page, divider)) - passages.width)
			.toBeCloseTo(-100, 0);
		await expect(divider).not.toHaveClass(
			/pie-section-player-split-divider--dragging/,
		);
	});

	test("under a right-to-left locale the arrow keys and a drag follow the mirrored panes", async ({
		page,
	}) => {
		const divider = await openSplitPane(page, RTL_DEMO_PATH);
		await expect(page.locator("pie-section-player-shell")).toHaveAttribute(
			"dir",
			"rtl",
		);
		const start = await measure(page, divider);
		// The passages pane leads, so it sits on the right.
		expect(start.passages.x).toBeGreaterThan(start.grip.x);

		// Left moves the divider left, which widens the passages pane.
		await divider.focus();
		await page.keyboard.press("ArrowLeft");
		await expect(divider).toHaveAttribute("aria-valuenow", "55");
		await page.keyboard.press("ArrowRight");
		await expect(divider).toHaveAttribute("aria-valuenow", "50");

		const { passages, grip } = await measure(page, divider);
		await page.mouse.move(grip.x, grip.y);
		await page.mouse.down();
		await page.mouse.move(grip.x - 100, grip.y, { steps: 5 });
		await page.mouse.up();
		await expect
			.poll(async () => (await passagesWidth(page, divider)) - passages.width)
			.toBeCloseTo(100, 0);
	});
});
