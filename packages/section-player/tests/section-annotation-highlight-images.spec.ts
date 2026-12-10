import { expect, test, type Locator, type Page } from "@playwright/test";
import { expectDemoChromeReady } from "../../../test-support/demo-menu";

/**
 * An image inside an annotation stays in view (PIE-1781).
 *
 * Chromium and WebKit paint a custom highlight's background over an image in
 * the highlighted range, and the annotation fills are opaque, so a highlight
 * that ran across an image hid it behind a block of the colour. Firefox paints
 * at most half of the fill there, which washed the image out. An image now
 * takes 35% of the fill: enough to show that it is highlighted, little enough
 * to keep it legible.
 *
 * Only the pixels show the defect: the ranges, the styles and the DOM are the
 * same either way. So the spec reads screenshots and measures the share of the
 * fill an image pixel moved towards, 0 for unchanged and 1 for replaced by the
 * fill, which holds for any image and any colour scheme. It runs in all three
 * engines, because each paints a highlight over an image its own way.
 */

const DEMO_PATH = "/question-passage?mode=candidate&layout=splitpane";
const SWATCHES = ["Yellow", "Pink", "Blue", "Green"] as const;

type Rect = { x: number; y: number; width: number; height: number };
type Rgb = [number, number, number];

function strip(page: Page): Locator {
	return page.locator("pie-tool-annotation-toolbar [role='toolbar']");
}

function passageFigure(page: Page): Locator {
	return page
		.locator("pie-passage-shell [data-region='content'] figure")
		.first();
}

async function gotoDemo(page: Page): Promise<Locator> {
	await page.goto(DEMO_PATH, { waitUntil: "networkidle" });
	await expectDemoChromeReady(page);
	const image = passageFigure(page).locator("img");
	await expect(image).toBeVisible();
	await image.evaluate(async (node) => {
		await (node as HTMLImageElement).decode();
		node.scrollIntoView({
			block: "center",
			inline: "nearest",
			behavior: "instant",
		});
	});
	await settle(page);
	return image;
}

async function settle(page: Page): Promise<void> {
	await page.evaluate(
		() =>
			new Promise<void>((resolve) =>
				requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
			),
	);
}

/**
 * The part of the image on screen: inside the viewport and every box that clips
 * it (the passage pane, the overwide image's own scroller), clear of their edges
 * and no bigger than the comparison needs. The image must be what paints there.
 */
async function visibleBox(image: Locator): Promise<Rect> {
	const edges = await image.evaluate((node) => {
		let { left, top, right, bottom } = node.getBoundingClientRect();
		for (let current: Element = node; ; ) {
			const root = current.getRootNode();
			const parent: Element | null =
				current.assignedSlot ??
				current.parentElement ??
				(root instanceof ShadowRoot ? root.host : null);
			if (!parent) break;
			const { overflowX, overflowY } = getComputedStyle(parent);
			if (/auto|scroll|hidden|clip/.test(`${overflowX} ${overflowY}`)) {
				const clip = parent.getBoundingClientRect();
				left = Math.max(left, clip.left);
				top = Math.max(top, clip.top);
				right = Math.min(right, clip.right);
				bottom = Math.min(bottom, clip.bottom);
			}
			current = parent;
		}
		left = Math.max(left, 0);
		top = Math.max(top, 0);
		right = Math.min(right, window.innerWidth);
		bottom = Math.min(bottom, window.innerHeight);
		const x = (left + right) / 2;
		const y = (top + bottom) / 2;
		let hit = document.elementFromPoint(x, y);
		while (hit?.shadowRoot) {
			const inner = hit.shadowRoot.elementFromPoint(x, y);
			if (!inner || inner === hit) break;
			hit = inner;
		}
		return { left, top, right, bottom, onTop: hit === node };
	});
	expect(edges.onTop, "the image paints at the centre of its box").toBe(true);
	const x = Math.ceil(edges.left) + 4;
	const y = Math.ceil(edges.top) + 4;
	const box = {
		x,
		y,
		width: Math.min(400, Math.floor(edges.right) - 4 - x),
		height: Math.min(240, Math.floor(edges.bottom) - 4 - y),
	};
	expect(box.width * box.height).toBeGreaterThan(10_000);
	return box;
}

/**
 * Text on either side of the figure: the last characters of the paragraph
 * before it and the first `length` of the paragraph after. "select-across"
 * selects from the first into the second, across the image; "select-tail" only
 * the second, which lies inside the highlight the first makes. Every action
 * returns the box of that tail on its first line.
 */
async function withFigureText(
	figure: Locator,
	length: number,
	action: "measure" | "select-across" | "select-tail",
): Promise<Rect> {
	return figure.evaluate(
		(node, { length, action }) => {
			const paragraph = (
				step: "previousElementSibling" | "nextElementSibling",
			): Element => {
				let current = node[step];
				while (current && current.tagName !== "P") current = current[step];
				if (!current) throw new Error(`No paragraph ${step} of the figure.`);
				return current;
			};
			const textIn = (element: Element, last: boolean): Text => {
				const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
				let found: Text | null = null;
				for (let text = walker.nextNode(); text; text = walker.nextNode()) {
					if (!text.textContent?.trim()) continue;
					found = text as Text;
					if (!last) break;
				}
				if (!found) throw new Error("The paragraph holds no text.");
				return found;
			};
			const after = textIn(paragraph("nextElementSibling"), false);
			const from = after.data.search(/\S/);
			const tail = document.createRange();
			tail.setStart(after, from);
			tail.setEnd(after, from + length);

			if (action !== "measure") {
				const range = tail.cloneRange();
				if (action === "select-across") {
					const before = textIn(paragraph("previousElementSibling"), true);
					range.setStart(before, Math.max(0, before.data.trimEnd().length - 40));
				}
				// No pointer event: the toolbar follows the selection itself.
				const selection = window.getSelection();
				if (!selection) throw new Error("Selection API unavailable.");
				selection.removeAllRanges();
				selection.addRange(range);
			}

			const box = tail.getClientRects()[0];
			if (!box) throw new Error("The tail of the selection has no box.");
			return {
				x: Math.ceil(box.left),
				y: Math.ceil(box.top),
				width: Math.floor(box.width),
				height: Math.floor(box.height),
			};
		},
		{ length, action },
	);
}

async function clearSelection(page: Page): Promise<void> {
	await page.evaluate(() => window.getSelection()?.removeAllRanges());
	await expect(strip(page)).toBeHidden();
	await page.mouse.move(0, 0);
	await settle(page);
}

async function annotationRanges(page: Page, color: string): Promise<number> {
	return page.evaluate(
		(name) => CSS.highlights.get(name)?.size ?? 0,
		`pie-annotation-${color}`,
	);
}

/** The swatch's fill as the page resolves it, so the theme decides the value. */
async function swatchFill(swatch: Locator): Promise<Rgb> {
	const color = await swatch.evaluate(
		(node) => getComputedStyle(node).backgroundColor,
	);
	const channels = color.match(/\d+(\.\d+)?/g)?.slice(0, 3).map(Number);
	if (channels?.length !== 3) throw new Error(`Unreadable fill ${color}.`);
	return channels as Rgb;
}

function shot(page: Page, box: Rect): Promise<Buffer> {
	return page.screenshot({ clip: box, scale: "css", animations: "disabled" });
}

/**
 * Compares two screenshots of one box. `share` is the median share of `fill`
 * a channel moved towards, over channels at least 48 away from the fill;
 * `changed` the fraction of pixels that moved at all; `cover` the fraction of
 * the second screenshot that is the fill itself.
 */
async function compare(
	page: Page,
	before: Buffer,
	after: Buffer,
	fill: Rgb,
): Promise<{ share: number; samples: number; changed: number; cover: number }> {
	return page.evaluate(
		async ({ before, after, fill }) => {
			const read = async (png: string) => {
				const image = new Image();
				image.src = `data:image/png;base64,${png}`;
				await image.decode();
				const canvas = document.createElement("canvas");
				canvas.width = image.naturalWidth;
				canvas.height = image.naturalHeight;
				const context = canvas.getContext("2d");
				if (!context) throw new Error("No 2D canvas context.");
				context.drawImage(image, 0, 0);
				return context.getImageData(0, 0, canvas.width, canvas.height).data;
			};
			const [a, b] = await Promise.all([read(before), read(after)]);
			if (a.length !== b.length) throw new Error("The screenshots differ in size.");
			const shares: number[] = [];
			let changed = 0;
			let cover = 0;
			for (let i = 0; i < a.length; i += 4) {
				let moved = 0;
				let isFill = true;
				for (let k = 0; k < 3; k++) {
					moved = Math.max(moved, Math.abs(b[i + k] - a[i + k]));
					if (Math.abs(b[i + k] - fill[k]) > 3) isFill = false;
					const span = fill[k] - a[i + k];
					if (Math.abs(span) >= 48) shares.push((b[i + k] - a[i + k]) / span);
				}
				if (moved > 8) changed++;
				if (isFill) cover++;
			}
			shares.sort((x, y) => x - y);
			const pixels = a.length / 4;
			return {
				share: shares[Math.floor(shares.length / 2)] ?? Number.NaN,
				samples: shares.length,
				changed: changed / pixels,
				cover: cover / pixels,
			};
		},
		{
			before: before.toString("base64"),
			after: after.toString("base64"),
			fill,
		},
	);
}

/** Highlight from before the figure, across its image, with one swatch. */
async function highlightAcrossImage(
	page: Page,
	figure: Locator,
	name: (typeof SWATCHES)[number],
): Promise<Rgb> {
	await withFigureText(figure, 30, "select-across");
	await expect(strip(page)).toBeVisible();
	const swatch = strip(page).getByRole("button", { name: `${name} highlight` });
	const fill = await swatchFill(swatch);
	await swatch.click();
	await expect
		.poll(() => annotationRanges(page, name.toLowerCase()))
		.toBe(1);
	await clearSelection(page);
	return fill;
}

/** Select text inside the highlight and press one of the strip's buttons. */
async function pressOnHighlight(
	page: Page,
	figure: Locator,
	button: string,
): Promise<void> {
	await withFigureText(figure, 10, "select-tail");
	await expect(strip(page)).toBeVisible();
	await strip(page).getByRole("button", { name: button }).click();
	await clearSelection(page);
}

test.describe("annotation highlight over an image", () => {
	// The passage image keeps its authored 592 px height, so the viewport must be
	// tall enough for it and a line of text on either side, where the selection
	// starts and ends: the toolbar withdraws while its selection is off screen.
	test.use({ viewport: { width: 1280, height: 1400 } });

	test("each colour tints the image lightly, keeps the text's fill, and Remove takes it off", async ({
		page,
	}) => {
		const image = await gotoDemo(page);
		const figure = passageFigure(page);
		const box = await visibleBox(image);
		const textBox = await withFigureText(figure, 30, "measure");
		expect(
			textBox.y + textBox.height,
			"the text after the image is on screen",
		).toBeLessThanOrEqual(page.viewportSize()?.height ?? 0);
		const clean = await shot(page, box);
		const cleanText = await shot(page, textBox);

		for (const name of SWATCHES) {
			await test.step(name, async () => {
				const fill = await highlightAcrossImage(page, figure, name);
				expect(await visibleBox(image), "the passage did not move").toEqual(
					box,
				);

				const tinted = await compare(page, clean, await shot(page, box), fill);
				expect(tinted.samples).toBeGreaterThan(1_000);
				// 1 is the image hidden behind the fill, 0.5 Firefox's own wash.
				expect(tinted.share, "share of the fill on the image").toBeGreaterThan(
					0.25,
				);
				expect(tinted.share, "share of the fill on the image").toBeLessThan(
					0.45,
				);

				const text = await compare(
					page,
					cleanText,
					await shot(page, textBox),
					fill,
				);
				expect(text.cover, "the text keeps the full fill").toBeGreaterThan(0.3);

				await pressOnHighlight(page, figure, "Remove this annotation");
				await expect
					.poll(() => annotationRanges(page, name.toLowerCase()))
					.toBe(0);
				await expect
					.poll(
						async () =>
							(await compare(page, clean, await shot(page, box), fill)).changed,
						{ message: "the image is as it was" },
					)
					.toBeLessThan(0.01);
			});
		}
	});

	test("Clear All takes a highlight off an image", async ({ page }) => {
		const image = await gotoDemo(page);
		const figure = passageFigure(page);
		const box = await visibleBox(image);
		const clean = await shot(page, box);

		const fill = await highlightAcrossImage(page, figure, "Green");
		const tinted = await compare(page, clean, await shot(page, box), fill);
		expect(tinted.changed, "the highlight reached the image").toBeGreaterThan(
			0.5,
		);

		await pressOnHighlight(page, figure, "Clear all annotations from document");
		await expect.poll(() => annotationRanges(page, "green")).toBe(0);
		await expect
			.poll(
				async () =>
					(await compare(page, clean, await shot(page, box), fill)).changed,
				{ message: "the image is as it was" },
			)
			.toBeLessThan(0.01);
	});
});
