import { expect, test, type Locator, type Page } from "@playwright/test";
import { expectDemoChromeReady } from "../../../test-support/demo-menu";

/**
 * The line reader's pointer handling (PIE-1747). The reading window is a hole
 * in the frame: a click or a drag inside it reaches the content beneath, so a
 * student can choose an answer or select text to highlight without closing the
 * tool. The frame around the window still moves the panel, and the controls on
 * it still take their own presses.
 *
 * Runs in WebKit as well as Chromium: a drag keeps its pointer capture on the
 * panel's root, which no longer takes presses itself, and Safari's pointer
 * capture is what iPad learners get.
 */

const SECTION_DEMO = "/single-question";
const PASSAGE_DEMO = "/question-passage?mode=candidate&layout=splitpane";
const LINE_READER = "Line Reader, reading guide";

type Point = { x: number; y: number };
type Rect = { left: number; top: number; right: number; bottom: number };

async function rectOf(locator: Locator): Promise<Rect> {
	const box = await locator.boundingBox();
	if (!box) throw new Error("the element has no box");
	return {
		left: box.x,
		top: box.y,
		right: box.x + box.width,
		bottom: box.y + box.height,
	};
}

const centreOf = (rect: Rect): Point => ({
	x: (rect.left + rect.right) / 2,
	y: (rect.top + rect.bottom) / 2,
});

async function mouseDrag(page: Page, from: Point, to: Point) {
	await page.mouse.move(from.x, from.y);
	await page.mouse.down();
	await page.mouse.move(to.x, to.y, { steps: 10 });
	await page.mouse.up();
}

/** Opens the line reader from the first toolbar under `scope`. */
async function openLineReader(page: Page, path: string, scope?: string) {
	await page.goto(path, { waitUntil: "networkidle" });
	await expectDemoChromeReady(page);
	const toolbarHost = scope ? page.locator(scope) : page;
	await toolbarHost
		.getByRole("button", { name: LINE_READER, exact: true })
		.first()
		.click();
	const panel = page.locator(".pie-tool-line-reader");
	await expect(panel).toBeVisible();
	return panel;
}

/** The reading window: the frame's transparent content box. */
function windowRect(panel: Locator): Promise<Rect> {
	return panel.locator(".pie-tool-line-reader__frame").evaluate((frame) => {
		const rect = frame.getBoundingClientRect();
		const style = getComputedStyle(frame);
		return {
			left: rect.left + Number.parseFloat(style.borderLeftWidth),
			top: rect.top + Number.parseFloat(style.borderTopWidth),
			right: rect.right - Number.parseFloat(style.borderRightWidth),
			bottom: rect.bottom - Number.parseFloat(style.borderBottomWidth),
		};
	});
}

/** On the frame band above the window, clear of the close and resize controls. */
const topBandPoint = (panel: Rect): Point => ({
	x: centreOf(panel).x - 100,
	y: panel.top + 12,
});

/**
 * Drags the panel by its top band so its centre, which is the reading window's
 * centre, lands on `target` as far as containment lets it.
 */
async function movePanelCentreTo(page: Page, panel: Locator, target: Point) {
	const before = await rectOf(panel);
	const centre = centreOf(before);
	const grab = topBandPoint(before);
	await mouseDrag(page, grab, {
		x: grab.x + target.x - centre.x,
		y: grab.y + target.y - centre.y,
	});
}

/** The middle of the part of `area` the reading window shows. */
function pointInWindow(window: Rect, area: Rect): Point {
	const overlap: Rect = {
		left: Math.max(window.left, area.left),
		top: Math.max(window.top, area.top),
		right: Math.min(window.right, area.right),
		bottom: Math.min(window.bottom, area.bottom),
	};
	expect(
		overlap.right - overlap.left,
		"the window shows the target",
	).toBeGreaterThan(8);
	expect(
		overlap.bottom - overlap.top,
		"the window shows the target",
	).toBeGreaterThan(4);
	return centreOf(overlap);
}

/** An answer choice's label, and the radio it controls. */
function answerChoice(page: Page, text: string) {
	const label = page.locator("label", { hasText: text });
	return { label, radio: label.getByRole("radio") };
}

test.describe("line reader pointer handling", () => {
	test("a click through the reading window chooses the answer under it", async ({
		page,
	}) => {
		const panel = await openLineReader(page, SECTION_DEMO);
		const { label, radio } = answerChoice(page, "Nitrogen");
		await expect(radio).not.toBeChecked();
		const area = await rectOf(label);

		await movePanelCentreTo(page, panel, centreOf(area));
		const press = pointInWindow(await windowRect(panel), area);
		await page.mouse.click(press.x, press.y);

		await expect(radio).toBeChecked();
		await expect(panel).toBeVisible();
	});

	test("a drag through the reading window selects the passage text under it", async ({
		page,
	}) => {
		const panel = await openLineReader(
			page,
			PASSAGE_DEMO,
			"pie-section-player-passage-card",
		);
		const paragraph = page
			.locator("pie-passage-shell [data-region='content'] p")
			.first();
		// The paragraph's first line box.
		const line = await paragraph.evaluate((node) => {
			const range = document.createRange();
			range.selectNodeContents(node);
			const first = range.getClientRects()[0];
			if (!first) throw new Error("the paragraph has no line box");
			return {
				left: first.left,
				top: first.top,
				right: first.right,
				bottom: first.bottom,
			};
		});

		await movePanelCentreTo(page, panel, centreOf(line));
		const window = await windowRect(panel);
		const middle = pointInWindow(window, line);
		const left = Math.max(window.left, line.left) + 4;
		const right = Math.min(window.right, line.right) - 4;
		expect(right - left).toBeGreaterThan(40);
		await mouseDrag(page, { x: left, y: middle.y }, { x: right, y: middle.y });

		const selected = await page.evaluate(
			() => window.getSelection()?.toString().trim() ?? "",
		);
		expect(selected.length).toBeGreaterThan(0);
		await expect(
			page.locator("pie-tool-annotation-toolbar [role='toolbar']:visible"),
		).toHaveCount(1);
	});

	test("the frame still moves the panel and keeps its press from the content", async ({
		page,
	}) => {
		const panel = await openLineReader(page, SECTION_DEMO);
		const { label, radio } = answerChoice(page, "Nitrogen");
		const area = await rectOf(label);
		const window = await windowRect(panel);
		const band = window.top - (await rectOf(panel)).top;
		const pane = window.bottom - window.top;

		// Put the middle of the top band, not the window, over the answer, and
		// press there.
		const target = centreOf(area);
		await movePanelCentreTo(page, panel, {
			x: target.x,
			y: target.y + band / 2 + pane / 2,
		});
		const placed = await rectOf(panel);
		const onBand = {
			x: Math.max(placed.left + 20, area.left + 40),
			y: target.y,
		};
		expect(onBand.y).toBeGreaterThan(placed.top);
		expect(onBand.y).toBeLessThan((await windowRect(panel)).top);
		expect(onBand.x).toBeLessThan(area.right);
		await page.mouse.click(onBand.x, onBand.y);
		await expect(radio).not.toBeChecked();
		await expect(panel).toBeFocused();

		// A drag on the band moves the panel by the pointer's travel.
		const before = await rectOf(panel);
		const grab = topBandPoint(before);
		await mouseDrag(page, grab, { x: grab.x + 80, y: grab.y + 60 });
		const after = await rectOf(panel);
		expect(after.left - before.left).toBeCloseTo(80, 0);
		expect(after.top - before.top).toBeCloseTo(60, 0);
	});

	test("the frame's controls still take their own presses", async ({
		page,
	}) => {
		const panel = await openLineReader(page, SECTION_DEMO);

		// The reading-window grip, just under the window: the window grows with
		// the pointer, at both ends, and the panel keeps its height.
		const before = await windowRect(panel);
		const panelBefore = await rectOf(panel);
		const gripRect = await rectOf(
			panel.locator(".pie-tool-line-reader__resize-handle--pane"),
		);
		expect(gripRect.top - before.bottom).toBeCloseTo(4, 0);
		const grip = centreOf(gripRect);
		await mouseDrag(page, grip, { x: grip.x, y: grip.y + 10 });
		const grown = await windowRect(panel);
		expect(grown.bottom - grown.top - (before.bottom - before.top)).toBeCloseTo(
			20,
			0,
		);
		expect(await rectOf(panel)).toEqual(panelBefore);

		// A tap control, shown while the panel holds focus.
		const placed = await rectOf(panel);
		await panel
			.getByRole("button", { name: "Move tool right", exact: true })
			.click();
		expect((await rectOf(panel)).left - placed.left).toBeCloseTo(10, 0);

		await panel.locator(".pie-tool-line-reader__close").click();
		await expect(panel).toHaveCount(0);
	});
});
