import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { type Page, expect, test } from "@playwright/test";
import { contrastRatio } from "../../../theme/src/contrast.js";

/**
 * Verifies the content stylesheet's fallback keyboard focus ring by computed
 * style in a real engine: happy-dom does not decide `:focus-visible` from the
 * input modality.
 */

const THEME_SRC = path.resolve(
	path.dirname(fileURLToPath(import.meta.url)),
	"../../../theme/src",
);
const read = (file: string) => readFileSync(path.join(THEME_SRC, file), "utf8");
const TOKENS_CSS = read("tokens.css");
const SCHEMES_CSS = read("color-schemes.css");
const COMPONENTS_CSS = read("components.css");

const SCHEMES = [
	...SCHEMES_CSS.matchAll(/^\[data-color-scheme="([\w-]+)"\]/gm),
].map(([, id]) => id);

// Focus styles an element sets for itself: its own outline, and an indicator
// drawn with a box-shadow beside an outline removal.
const ELEMENT_CSS = `
.own-outline:focus-visible { outline: 3px dashed rgb(200, 0, 0); outline-offset: 0px; }
.own-shadow:focus-visible { outline: none; box-shadow: 0 0 0 3px rgb(200, 0, 0); }`;

// `#probe` paints the token the ring should resolve to, in the same scope.
const CONTENT = `
<div data-pie-content>
	<span id="probe" style="color: var(--pie-focus-keyboard-outline)">probe</span>
	<button id="plain">Plain</button>
	<a id="link" href="#anchor">Link</a>
	<div id="focusable" tabindex="0">Focusable</div>
	<button id="own-outline" class="own-outline">Own outline</button>
	<button id="own-shadow" class="own-shadow">Own shadow</button>
	<span id="image-scroll" class="pie-image-scroll" tabindex="0"><img alt="wide"></span>
</div>
<button id="outside">Outside</button>`;

async function load(
	page: Page,
	{ htmlAttributes = "", tokens = true, rootStyle = "" } = {},
) {
	await page.setContent(
		`<!doctype html><html ${htmlAttributes} style="${rootStyle}"><head></head><body>${CONTENT}</body></html>`,
	);
	if (tokens) {
		await page.addStyleTag({ content: TOKENS_CSS });
		await page.addStyleTag({ content: SCHEMES_CSS });
	}
	await page.addStyleTag({ content: ELEMENT_CSS });
	await page.addStyleTag({ content: COMPONENTS_CSS });
}

type Ring = {
	id: string;
	style: string;
	width: string;
	offset: string;
	color: string;
};

/** Tabs from the top of the page until `id` has focus, then reads its outline. */
async function tabTo(page: Page, id: string): Promise<Ring> {
	await page.evaluate(() => (document.activeElement as HTMLElement)?.blur());
	for (let step = 0; step < 12; step += 1) {
		await page.keyboard.press("Tab");
		if (await page.evaluate((id) => document.activeElement?.id === id, id)) {
			break;
		}
	}
	return page.evaluate(() => {
		const element = document.activeElement as HTMLElement;
		const style = getComputedStyle(element);
		return {
			id: element.id,
			style: style.outlineStyle,
			width: style.outlineWidth,
			offset: style.outlineOffset,
			color: style.outlineColor,
		};
	});
}

type Pixel = { r: number; g: number; b: number };
const pixel = (r: number, g: number, b: number): Pixel => ({ r, g, b });
const same = (a: Pixel, b: Pixel) => a.r === b.r && a.g === b.g && a.b === b.b;

/**
 * The colours of the eight pixels left of `#plain`, outermost first: the
 * backdrop, then the ring, then the gap between ring and control.
 */
async function pixelsBeside(page: Page): Promise<Pixel[]> {
	const box = await page.locator("#plain").boundingBox();
	if (!box) throw new Error("#plain is not rendered");
	const png = await page.screenshot({
		clip: {
			x: box.x - 8,
			y: Math.round(box.y + box.height / 2),
			width: 8,
			height: 1,
		},
	});
	return page.evaluate(async (base64) => {
		const image = new Image();
		image.src = `data:image/png;base64,${base64}`;
		await image.decode();
		const canvas = document.createElement("canvas");
		canvas.width = image.width;
		canvas.height = 1;
		const context = canvas.getContext("2d") as CanvasRenderingContext2D;
		context.drawImage(image, 0, 0);
		const { data } = context.getImageData(0, 0, image.width, 1);
		return Array.from({ length: image.width }, (_, x) => ({
			r: data[x * 4],
			g: data[x * 4 + 1],
			b: data[x * 4 + 2],
		}));
	}, png.toString("base64"));
}

/** Places `#plain` on a backdrop, as a control on an image, clear of the other content. */
const placeOn = (page: Page, backdrop: string) =>
	page.addStyleTag({
		content: `
			html { background: ${backdrop} !important; }
			#plain { position: fixed; left: 40px; top: 400px; width: 80px; height: 40px; }`,
	});

const probeColor = (page: Page) =>
	page.evaluate(
		() => getComputedStyle(document.getElementById("probe") as HTMLElement).color,
	);

const ring = (id: string, color: string): Ring => ({
	id,
	style: "solid",
	width: "2px",
	offset: "2px",
	color,
});

test.describe("item content focus fallback ring (real browser)", () => {
	test("rings each control with no focus style of its own on keyboard focus", async ({
		page,
	}) => {
		await load(page);
		const token = await probeColor(page);
		for (const id of ["plain", "link", "focusable"]) {
			expect(await tabTo(page, id)).toEqual(ring(id, token));
		}
	});

	const DARK_AND_SCHEMES = [
		["the dark Base Theme", 'data-theme="dark"'],
		...SCHEMES.map((scheme) => [scheme, `data-color-scheme="${scheme}"`]),
	] as const;

	for (const [label, htmlAttributes] of DARK_AND_SCHEMES) {
		test(`takes the keyboard focus outline under ${label}`, async ({
			page,
		}) => {
			await load(page, { htmlAttributes });
			const token = await probeColor(page);
			expect(await tabTo(page, "plain")).toEqual(ring("plain", token));
		});
	}

	for (const [label, htmlAttributes] of [
		["the light Base Theme", ""],
		...DARK_AND_SCHEMES,
	] as const) {
		test(`draws a 3:1 edge on any backdrop under ${label}`, async ({
			page,
		}) => {
			for (const backdrop of ["#ffffff", "#222222", "var(--pie-background)"]) {
				await load(page, { htmlAttributes });
				await placeOn(page, backdrop);
				const before = await pixelsBeside(page);
				await tabTo(page, "plain");
				const after = await pixelsBeside(page);
				// Only an edge that focus drew counts.
				const drawn = after.map((color, x) => !same(color, before[x]));
				const edges = after
					.slice(1)
					.map((color, x) =>
						drawn[x] || drawn[x + 1] ? contrastRatio(after[x], color) : 1,
					);
				expect(Math.max(...edges), backdrop).toBeGreaterThanOrEqual(3);
			}
		});
	}

	test("leaves the gap inside the ring clear with no theme", async ({
		page,
	}) => {
		await load(page, { tokens: false });
		await placeOn(page, "#ffcc00");
		await tabTo(page, "plain");
		expect(await pixelsBeside(page)).toEqual([
			...Array(4).fill(pixel(255, 204, 0)),
			...Array(2).fill(pixel(21, 101, 192)),
			...Array(2).fill(pixel(255, 204, 0)),
		]);
	});

	test("keeps the ring and drops the band under forced colors", async ({
		page,
	}) => {
		await page.emulateMedia({ forcedColors: "active" });
		await load(page, {
			htmlAttributes: 'data-color-scheme="yellow-on-navy"',
		});
		expect(await tabTo(page, "plain")).toMatchObject({
			style: "solid",
			width: "2px",
		});
		await expect(page.locator("#plain")).toHaveCSS("box-shadow", "none");
	});

	test("falls through the keyboard focus chain in order", async ({ page }) => {
		const chain = [
			["--pie-focus-keyboard-outline", "rgb(1, 1, 1)"],
			["--pie-focus-outline", "rgb(2, 2, 2)"],
			["--pie-button-focus-outline", "rgb(3, 3, 3)"],
			["--pie-focus-checked-border", "rgb(4, 4, 4)"],
		];
		for (let start = 0; start <= chain.length; start += 1) {
			const set = chain.slice(start);
			await load(page, {
				tokens: false,
				rootStyle: set.map(([name, value]) => `${name}: ${value}`).join("; "),
			});
			expect(await tabTo(page, "plain")).toEqual(
				ring("plain", set[0]?.[1] ?? "rgb(21, 101, 192)"),
			);
		}
	});

	test("leaves a control's own focus indicator alone", async ({ page }) => {
		await load(page);
		expect(await tabTo(page, "own-outline")).toEqual({
			id: "own-outline",
			style: "dashed",
			width: "3px",
			offset: "0px",
			color: "rgb(200, 0, 0)",
		});
		expect((await tabTo(page, "own-shadow")).style).toBe("none");
		await expect(page.locator("#own-shadow")).toHaveCSS(
			"box-shadow",
			"rgb(200, 0, 0) 0px 0px 0px 3px",
		);
	});

	test("keeps the image scroll wrapper on its registered chain", async ({
		page,
	}) => {
		await load(page, { rootStyle: "--pie-focus-ring-color: rgb(9, 9, 9)" });
		expect(await tabTo(page, "image-scroll")).toEqual(
			ring("image-scroll", "rgb(9, 9, 9)"),
		);
	});

	test("rings nothing on pointer focus or outside the content root", async ({
		page,
	}) => {
		await load(page);
		await page.click("#plain");
		expect(
			await page.evaluate(() => {
				const element = document.activeElement as HTMLElement;
				return [element.id, getComputedStyle(element).outlineStyle];
			}),
		).toEqual(["plain", "none"]);
		const outside = await tabTo(page, "outside");
		expect(outside.id).toBe("outside");
		expect(outside.style).toBe("auto");
	});
});
