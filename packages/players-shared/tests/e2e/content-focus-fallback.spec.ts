import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { type Page, expect, test } from "@playwright/test";
import { type Srgb, contrastRatio } from "../../../../test-support/contrast";

/**
 * Verifies the content stylesheet's fallback keyboard focus ring in a real
 * engine, by computed style and, for the contrast of its edges, by pixel:
 * happy-dom neither paints nor decides `:focus-visible` from the input modality.
 */

const THEME_SRC = path.resolve(
	path.dirname(fileURLToPath(import.meta.url)),
	"../../../theme/src",
);
const read = (file: string) => readFileSync(path.join(THEME_SRC, file), "utf8");
const TOKENS_CSS = read("tokens.css");
const SCHEMES_CSS = read("color-schemes.css");
const COMPONENTS_CSS = read("components.css");

/** Each scheme's id and page colour. */
const SCHEMES = [
	...SCHEMES_CSS.matchAll(
		/^\[data-color-scheme="([\w-]+)"\] \{[^}]*?--pie-background: ([^;]+);/gm,
	),
].map(([, id, background]) => [id, background] as const);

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
	<div style="position: relative; height: 24px"><button id="cover" class="pie-answer-eliminator-toggle--cover">Cover</button></div>
	<input id="field" aria-label="Field">
	<div id="editor" contenteditable="true" role="textbox" aria-label="Editor"></div>
	<svg width="80" height="24"><foreignObject width="80" height="24"><button id="in-svg">In SVG</button></foreignObject></svg>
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
	for (let step = 0; step < 16; step += 1) {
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

const opaque = (r: number, g: number, b: number): Srgb => ({ r, g, b, a: 1 });

/**
 * The colours of the eight pixels left of `#plain`, outermost first, in pairs:
 * the backdrop, the band outside the ring, the ring, and the band inside it.
 */
async function pixelsBeside(page: Page): Promise<Srgb[]> {
	const box = await page.locator("#plain").boundingBox();
	if (!box) throw new Error("#plain is not rendered");
	const png = await page.screenshot({
		scale: "css",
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
			a: data[x * 4 + 3] / 255,
		}));
	}, png.toString("base64"));
}

/** How many pixels darkened by text in `before` are the white page in `after`. */
async function erasedPixels(
	page: Page,
	before: Buffer,
	after: Buffer,
): Promise<number> {
	return page.evaluate(
		async (sources) => {
			const [text, focused] = await Promise.all(
				sources.map(async (base64) => {
					const image = new Image();
					image.src = `data:image/png;base64,${base64}`;
					await image.decode();
					const canvas = document.createElement("canvas");
					canvas.width = image.width;
					canvas.height = image.height;
					const context = canvas.getContext("2d") as CanvasRenderingContext2D;
					context.drawImage(image, 0, 0);
					return context.getImageData(0, 0, image.width, image.height).data;
				}),
			);
			let erased = 0;
			for (let i = 0; i < text.length; i += 4) {
				const wasText = Math.min(text[i], text[i + 1], text[i + 2]) < 128;
				const isPage =
					focused[i] + focused[i + 1] + focused[i + 2] === 3 * 255;
				if (wasText && isPage) erased += 1;
			}
			return erased;
		},
		[before.toString("base64"), after.toString("base64")],
	);
}

/**
 * Places `#plain` on a backdrop, as a control on an image, clear of the other
 * content, and inside an authored `fill` when one is named.
 */
async function placeOn(page: Page, backdrop: string, fill = "") {
	await page.addStyleTag({
		content: `
			html { background: ${backdrop} !important; }
			#plain { position: fixed; left: 40px; top: 400px; width: 80px; height: 40px; }`,
	});
	await page.evaluate((fill) => {
		const wrapper = document.createElement("div");
		if (fill) wrapper.dataset.pieAuthoredFill = fill;
		const plain = document.getElementById("plain") as HTMLElement;
		plain.replaceWith(wrapper);
		wrapper.append(plain);
	}, fill);
}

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
		["the dark Base Theme", 'data-theme="dark"', "#000000"],
		...SCHEMES.map(
			([id, background]) =>
				[id, `data-color-scheme="${id}"`, background] as const,
		),
	] as const;

	test("covers the built-in schemes", () => {
		expect(SCHEMES.length).toBeGreaterThanOrEqual(10);
	});

	for (const [label, htmlAttributes] of DARK_AND_SCHEMES) {
		test(`takes the keyboard focus outline under ${label}`, async ({
			page,
		}) => {
			await load(page, { htmlAttributes });
			const token = await probeColor(page);
			expect(await tabTo(page, "plain")).toEqual(ring("plain", token));
		});
	}

	for (const [label, htmlAttributes, background] of [
		["the light Base Theme", "", "#ffffff"],
		...DARK_AND_SCHEMES,
	] as const) {
		test(`holds both edges of the ring at 3:1 under ${label}`, async ({
			page,
		}) => {
			// A shaded fill swaps `--pie-background` for the ink under a scheme.
			for (const fill of ["", "shade"]) {
				for (const backdrop of ["#ffffff", "#222222"]) {
					await load(page, { htmlAttributes });
					await expect(page.locator("html")).toHaveCSS(
						"--pie-background",
						background,
					);
					await placeOn(page, backdrop, fill);
					await tabTo(page, "plain");
					const [, , , outside, ring, , inside] = await pixelsBeside(page);
					for (const beside of [outside, inside]) {
						expect(
							contrastRatio(ring, beside),
							`${backdrop} ${fill}`,
						).toBeGreaterThanOrEqual(3);
					}
				}
			}
		});
	}

	for (const [theme, background] of [
		["light", "rgb(255, 255, 255)"],
		["dark", "rgb(0, 0, 0)"],
	] as const) {
		test(`takes the page of a ${theme} theme scope nested in a scheme`, async ({
			page,
		}) => {
			await load(page, {
				htmlAttributes: 'data-color-scheme="yellow-on-navy"',
			});
			await placeOn(page, "#ffffff", "shade");
			await page.evaluate((theme) => {
				const root = document.querySelector("[data-pie-content]");
				(root as HTMLElement).dataset.theme = theme;
			}, theme);
			await tabTo(page, "plain");
			await expect(page.locator("#plain")).toHaveCSS(
				"box-shadow",
				`${background} 0px 0px 0px 6px`,
			);
			// The shaded fill's ink is the same captured page.
			await expect(page.locator('[data-pie-authored-fill="shade"]')).toHaveCSS(
				"color",
				background,
			);
		});
	}

	test("keeps the scheme's page for a theme scope on or inside a shade fill", async ({
		page,
	}) => {
		const PAGE = "rgb(51, 80, 138)";
		for (const [theme, target] of [
			["dark", '[data-pie-authored-fill="shade"]'],
			["sepia", "#plain"],
		] as const) {
			await load(page, {
				htmlAttributes: 'data-color-scheme="yellow-on-navy"',
			});
			await placeOn(page, "#ffffff", "shade");
			const fill = page.locator('[data-pie-authored-fill="shade"]');
			const ink = await fill.evaluate(
				(element) => getComputedStyle(element).backgroundColor,
			);
			await page.locator(target).evaluate((element, theme) => {
				(element as HTMLElement).dataset.theme = theme;
			}, theme);
			await tabTo(page, "plain");
			await expect(page.locator("#plain")).toHaveCSS(
				"box-shadow",
				`${PAGE} 0px 0px 0px 6px`,
			);
			await expect(fill).toHaveCSS("background-color", ink);
			await expect(fill).toHaveCSS("color", PAGE);
		}
	});

	test("puts no band on editable text, in an SVG or on an inset ring", async ({
		page,
	}) => {
		await load(page);
		const token = await probeColor(page);
		for (const id of ["field", "editor", "in-svg"]) {
			expect(await tabTo(page, id)).toEqual(ring(id, token));
			await expect(page.locator(`#${id}`)).toHaveCSS("box-shadow", "none");
		}
		expect((await tabTo(page, "cover")).offset).toBe("-2px");
		await expect(page.locator("#cover")).toHaveCSS("box-shadow", "none");
	});

	// An inline box paints its shadow line by line, over the text before it.
	for (const [tag, attributes] of [
		["a", 'href="#anchor"'],
		["span", 'tabindex="0"'],
		["strong", 'tabindex="0"'],
	] as const) {
		test(`covers no text around a focused <${tag}> that wraps at normal line height`, async ({
			page,
		}) => {
			await load(page);
			await page.evaluate(([tag, attributes]) => {
				const words = "gypsy jigs quickly judge piggy ".repeat(4);
				const root = document.querySelector("[data-pie-content]");
				(root as HTMLElement).innerHTML =
					`<p id="passage" style="width: 380px; font: 16px/normal serif">${words}<${tag} id="wrapping" ${attributes}>${words}</${tag}>${words}</p>`;
			}, [tag, attributes] as const);
			const passage = page.locator("#passage");
			const before = await passage.screenshot({ scale: "css" });
			expect((await tabTo(page, "wrapping")).style).toBe("solid");
			const after = await passage.screenshot({ scale: "css" });
			expect(await erasedPixels(page, before, after)).toBe(0);
		});
	}

	test("keeps the band clear with no theme", async ({ page }) => {
		await load(page, { tokens: false });
		await placeOn(page, "#ffcc00");
		await tabTo(page, "plain");
		expect(await pixelsBeside(page)).toEqual([
			...Array(4).fill(opaque(255, 204, 0)),
			...Array(2).fill(opaque(21, 101, 192)),
			...Array(2).fill(opaque(255, 204, 0)),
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
		// Its band is separate from its outline, and stays.
		await expect(page.locator("#own-outline")).toHaveCSS(
			"box-shadow",
			"rgb(255, 255, 255) 0px 0px 0px 6px",
		);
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
		// A span, but one that lays out as a block, so it keeps the band.
		await expect(page.locator("#image-scroll")).toHaveCSS(
			"box-shadow",
			"rgb(255, 255, 255) 0px 0px 0px 6px",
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
