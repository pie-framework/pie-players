import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";
import { type Page, expect, test } from "@playwright/test";

/**
 * Pins, in a real layout engine, when an item player's content container is a
 * sideways-scrolling group (PIE-1774): only while in-flow content is wider
 * than it, never for an open popup or for a table its own wrapper scrolls.
 * Overflow is measured from layout and resizes arrive through
 * `ResizeObserver`, neither of which a DOM emulator provides.
 *
 * Bundles the compiled `dist/security/*.js`, as `overwide-regions.spec.ts`
 * does. The container's CSS is the item player's own rule, repeated here; the
 * section player's reflow spec runs the rule itself, in the real players.
 */

const PACKAGE_ROOT = path.resolve(
	path.dirname(fileURLToPath(import.meta.url)),
	"../..",
);
const CONTENT_ENTRY = path.join(
	PACKAGE_ROOT,
	"dist/security/overwide-content.js",
);
const TABLES_ENTRY = path.join(
	PACKAGE_ROOT,
	"dist/security/wrap-overwide-tables.js",
);
const REGIONS_ENTRY = path.join(
	PACKAGE_ROOT,
	"dist/security/overwide-regions.js",
);
const THEME_CSS = path.resolve(PACKAGE_ROOT, "../theme/src/components.css");

const CONTAINER_CSS = `
	.pie-item-container { display: block; width: 100%; }
	.pie-item-container[role="group"] { overflow-x: auto; overflow-y: hidden; }
	.pie-item-container[role="group"]::after {
		content: "";
		display: block;
		height: var(--pie-item-popup-space, 0px);
	}
`;

let bundledCode: string;

test.beforeAll(async () => {
	for (const entry of [CONTENT_ENTRY, TABLES_ENTRY, REGIONS_ENTRY]) {
		if (!existsSync(entry)) {
			throw new Error(
				`[overwide-content.spec] ${entry} does not exist. Run "bun run build:e2e:players-shared" (or "bun run build") before this suite.`,
			);
		}
	}

	const result = await esbuild.build({
		stdin: {
			contents: `
				export { createOverwideContentTracker, syncOverwideContent } from ${JSON.stringify(CONTENT_ENTRY)};
				export { wrapOverwideTablesInElement } from ${JSON.stringify(TABLES_ENTRY)};
				export { createOverwideRegionTracker } from ${JSON.stringify(REGIONS_ENTRY)};
			`,
			resolveDir: PACKAGE_ROOT,
			sourcefile: "overwide-content-under-test.js",
		},
		bundle: true,
		platform: "browser",
		format: "iife",
		globalName: "PieOverwideContentUnderTest",
		target: "es2020",
		write: false,
	});

	bundledCode = result.outputFiles[0].text;
});

interface OverwideContentUnderTest {
	createOverwideContentTracker: (
		root: HTMLElement,
		containers: () => Array<{ element: HTMLElement; label: string }>,
	) => { sync(): void; disconnect(): void };
	syncOverwideContent: (container: HTMLElement, label: string) => void;
	wrapOverwideTablesInElement: (root: Element) => number;
	createOverwideRegionTracker: (root: Element) => {
		track(): void;
		disconnect(): void;
	};
}

declare global {
	interface Window {
		PieOverwideContentUnderTest: OverwideContentUnderTest;
		pieContentTracker: { sync(): void; disconnect(): void };
	}
}

/**
 * Renders `markup` in a `width`-px item container inside a
 * `[data-pie-content]` root, wraps its tables and starts tracking it.
 */
async function renderTracked(
	page: Page,
	markup: string,
	width: number,
	dir = "ltr",
	rootStyle = "",
) {
	await page.setContent(
		`<!doctype html><html dir="${dir}"><body style="margin:0"><div id="root" data-pie-content style="width:${width}px;${rootStyle}"><div id="item" class="pie-item-container">${markup}</div></div></body></html>`,
	);
	await page.addStyleTag({ path: THEME_CSS });
	await page.addStyleTag({ content: CONTAINER_CSS });
	await page.addScriptTag({ content: bundledCode });
	await page.evaluate(() => {
		const root = document.getElementById("root") as HTMLElement;
		const item = document.getElementById("item") as HTMLElement;
		const api = window.PieOverwideContentUnderTest;
		api.wrapOverwideTablesInElement(root);
		window.pieContentTracker = api.createOverwideContentTracker(root, () => [
			{ element: item, label: "Question" },
		]);
		window.pieContentTracker.sync();
	});
	await settle(page);
}

/** Lets the tracker's timer and any `ResizeObserver` delivery run. */
async function settle(page: Page) {
	await page.evaluate(
		() =>
			new Promise<void>((resolve) =>
				requestAnimationFrame(() =>
					requestAnimationFrame(() => setTimeout(resolve, 0)),
				),
			),
	);
	await page.evaluate(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));
}

/** Waits out the tracker's settle delay for style, class and text changes. */
async function settleMutations(page: Page) {
	await page.evaluate(() => new Promise<void>((resolve) => setTimeout(resolve, 200)));
	await settle(page);
}

function scrollState(page: Page) {
	return page.evaluate(() => {
		const item = document.getElementById("item") as HTMLElement;
		return {
			tabindex: item.getAttribute("tabindex"),
			role: item.getAttribute("role"),
			label: item.getAttribute("aria-label"),
			overflowX: getComputedStyle(item).overflowX,
		};
	});
}

const NOT_SCROLLING = {
	tabindex: null,
	role: null,
	label: null,
	overflowX: "visible",
};

const SCROLLING = {
	tabindex: "0",
	role: "group",
	label: "Question",
	overflowX: "auto",
};

/** The Star spelling item's row of blanks: an authored minimum width. */
const WIDE_ROW =
	'<p>Spell the word.</p><div id="row" style="min-width:530px;height:75px"></div>';

test.describe("item content container scrolling", () => {
	test("scrolls while an authored minimum width overflows it, to the end", async ({
		page,
	}) => {
		await renderTracked(page, WIDE_ROW, 270);

		expect(await scrollState(page)).toEqual(SCROLLING);
		const reach = await page.evaluate(() => {
			const item = document.getElementById("item") as HTMLElement;
			item.scrollLeft = item.scrollWidth;
			const row = (document.getElementById("row") as HTMLElement).getBoundingClientRect();
			return row.right - item.getBoundingClientRect().right;
		});
		expect(Math.abs(reach)).toBeLessThanOrEqual(1);
	});

	test("stays a plain block when its content fits", async ({ page }) => {
		await renderTracked(page, "<p>Short text that wraps inside the column.</p>", 270);

		expect(await scrollState(page)).toEqual(NOT_SCROLLING);
	});

	test("ignores an open popup wider than the column", async ({ page }) => {
		await renderTracked(
			page,
			'<div style="position:relative"><span style="display:inline-block;width:50px;height:20px"></span><div style="position:absolute;top:100%;left:0;width:600px;height:200px"></div></div>',
			270,
		);

		expect(await scrollState(page)).toEqual(NOT_SCROLLING);
	});

	test("leaves an overwide table to its own scroll wrapper", async ({ page }) => {
		await renderTracked(
			page,
			'<table style="width:445px"><tr><td>poem</td></tr></table>',
			270,
		);

		expect(await scrollState(page)).toEqual(NOT_SCROLLING);
		expect(
			await page.evaluate(() =>
				document.querySelector(".pie-table-scroll")?.getAttribute("role"),
			),
		).toBe("region");
	});

	test("starts scrolling when its column narrows, without a DOM change", async ({
		page,
	}) => {
		await renderTracked(page, WIDE_ROW, 800);
		expect(await scrollState(page)).toEqual(NOT_SCROLLING);

		await page.evaluate(() => {
			(document.getElementById("root") as HTMLElement).style.width = "270px";
		});
		await settle(page);

		expect(await scrollState(page)).toEqual(SCROLLING);
	});

	test("stops scrolling once the content fits again, as soon as focus leaves it", async ({
		page,
	}) => {
		await renderTracked(page, `${WIDE_ROW}<button id="after">After</button>`, 270);
		await page.evaluate(() => {
			(document.getElementById("item") as HTMLElement).focus();
			(document.getElementById("row") as HTMLElement).style.minWidth = "0";
		});
		await settleMutations(page);
		expect(await scrollState(page)).toEqual(SCROLLING);

		await page.evaluate(() => {
			(document.getElementById("after") as HTMLElement).focus();
		});
		await settle(page);
		expect(await scrollState(page)).toEqual(NOT_SCROLLING);
	});

	test("re-measures content widened by a style change alone", async ({ page }) => {
		await renderTracked(page, '<div id="row" style="width:100px;height:20px"></div>', 270);
		expect(await scrollState(page)).toEqual(NOT_SCROLLING);

		await page.evaluate(() => {
			(document.getElementById("row") as HTMLElement).style.width = "530px";
		});
		await settleMutations(page);

		expect(await scrollState(page)).toEqual(SCROLLING);
	});

	for (const [name, markup] of [
		["nowrap text", `<p style="white-space:nowrap">${"word ".repeat(80)}</p>`],
		["preformatted text", `<pre>${"x".repeat(200)}</pre>`],
		["a word longer than the column", `<p>${"long".repeat(40)}</p>`],
	]) {
		test(`scrolls while ${name} runs past it`, async ({ page }) => {
			await renderTracked(page, markup, 270);

			expect(await scrollState(page)).toEqual(SCROLLING);
		});
	}

	test("measures against a scaled ancestor in the container's own pixels", async ({
		page,
	}) => {
		// 1.2 times the column, inside an ancestor shown at half size.
		await renderTracked(
			page,
			'<div style="width:324px;height:20px"></div>',
			270,
			"ltr",
			"transform:scale(0.5);transform-origin:0 0",
		);
		expect(await scrollState(page)).toEqual(SCROLLING);

		// 0.8 times the column, shown at double size.
		await renderTracked(
			page,
			'<div style="width:216px;height:20px"></div>',
			270,
			"ltr",
			"transform:scale(2);transform-origin:0 0",
		);
		expect(await scrollState(page)).toEqual(NOT_SCROLLING);
	});

	test("writes no attribute a sync leaves unchanged", async ({ page }) => {
		await renderTracked(page, WIDE_ROW, 270);
		const records = await page.evaluate(async () => {
			const item = document.getElementById("item") as HTMLElement;
			const seen: string[] = [];
			const observer = new MutationObserver((list) => {
				for (const record of list) seen.push(record.attributeName ?? "");
			});
			observer.observe(item, { attributes: true });
			window.pieContentTracker.sync();
			await new Promise((resolve) => setTimeout(resolve, 50));
			observer.disconnect();
			return seen;
		});

		expect(records).toEqual([]);
		expect(await scrollState(page)).toEqual(SCROLLING);
	});

	test("measures overflow toward the start in a right-to-left column", async ({
		page,
	}) => {
		await renderTracked(page, WIDE_ROW, 270, "rtl");

		expect(await scrollState(page)).toEqual(SCROLLING);
	});

	test("measures overflow inside an open shadow root", async ({ page }) => {
		await renderTracked(page, '<div id="host"></div>', 270);
		await page.evaluate(() => {
			const host = document.getElementById("host") as HTMLElement;
			host.attachShadow({ mode: "open" }).innerHTML =
				'<div style="width:530px;height:20px"></div>';
			window.pieContentTracker.sync();
		});
		await settle(page);

		expect(await scrollState(page)).toEqual(SCROLLING);
	});
});

/**
 * A field in an overwide item with its keypad open below it: the keypad is
 * placed against the field's own box, as an element's popup library places it.
 */
const OPEN_KEYPAD = `${WIDE_ROW}<div style="position:relative;width:120px;height:30px"><div id="keypad" style="position:absolute;top:100%;left:0;width:200px;height:150px"><button id="key" style="display:block;width:40px;height:40px;margin-top:100px">7</button></div></div>`;

function popupState(page: Page) {
	return page.evaluate(() => {
		const item = document.getElementById("item") as HTMLElement;
		const key = document.getElementById("key");
		const keypad = document.getElementById("keypad");
		const box = item.getBoundingClientRect();
		const keyBox = key?.getBoundingClientRect();
		const hit = keyBox
			? document.elementFromPoint(
					keyBox.left + keyBox.width / 2,
					keyBox.top + keyBox.height / 2,
				)
			: null;
		return {
			style: item.getAttribute("style"),
			height: item.clientHeight,
			clipsVertically: item.scrollHeight > item.clientHeight,
			keypadInside: keypad
				? keypad.getBoundingClientRect().bottom <= box.bottom + 1
				: null,
			keyHit: hit === key,
		};
	});
}

test.describe("item content container popups", () => {
	test("reserves room below its content for a popup that opens past it", async ({
		page,
	}) => {
		await renderTracked(page, OPEN_KEYPAD, 270);
		await settleMutations(page);

		expect(await scrollState(page)).toEqual(SCROLLING);
		expect(await popupState(page)).toMatchObject({
			clipsVertically: false,
			keypadInside: true,
			keyHit: true,
		});
	});

	test("releases the room once the popup closes", async ({ page }) => {
		await renderTracked(page, WIDE_ROW, 270);
		const closedHeight = (await popupState(page)).height;
		await page.evaluate(() => {
			const item = document.getElementById("item") as HTMLElement;
			item.insertAdjacentHTML(
				"beforeend",
				'<div id="field" style="position:relative;height:30px"><div id="keypad" style="position:absolute;top:100%;width:200px;height:150px"></div></div>',
			);
			window.pieContentTracker.sync();
		});
		await settleMutations(page);
		expect((await popupState(page)).height).toBeGreaterThan(closedHeight + 100);

		await page.evaluate(() => {
			document.getElementById("field")?.remove();
			window.pieContentTracker.sync();
		});
		await settleMutations(page);

		expect(await popupState(page)).toMatchObject({
			style: null,
			height: closedHeight,
		});
		expect(await scrollState(page)).toEqual(SCROLLING);
	});

	test("reserves room for a popup opened inside a table that fits its column", async ({
		page,
	}) => {
		await renderTracked(
			page,
			OPEN_KEYPAD.replace(WIDE_ROW, `${WIDE_ROW}<table><tr><td>`) +
				"</td></tr></table>",
			270,
		);
		// The item player's region tracker: a table that fits is no region, and
		// does not scroll.
		await page.evaluate(() => {
			const root = document.getElementById("root") as HTMLElement;
			window.PieOverwideContentUnderTest.createOverwideRegionTracker(
				root,
			).track();
		});
		await settle(page);
		await page.evaluate(() => window.pieContentTracker.sync());
		await settleMutations(page);

		expect(
			await page.evaluate(() =>
				document.querySelector(".pie-table-scroll")?.getAttribute("role"),
			),
		).toBeNull();
		expect(await scrollState(page)).toEqual(SCROLLING);
		expect(await popupState(page)).toMatchObject({
			clipsVertically: false,
			keypadInside: true,
			keyHit: true,
		});
	});

	test("reserves nothing for a popup placed against the container itself", async ({
		page,
	}) => {
		// The reserve resizes the container, so a popup placed from its box would
		// move with every reserve made for it.
		await renderTracked(
			page,
			`${WIDE_ROW}<div style="position:absolute;top:100%;left:0;width:200px;height:150px"></div>`,
			270,
		);
		await page.addStyleTag({ content: "#item { position: relative; }" });
		await page.evaluate(() => window.pieContentTracker.sync());
		await settleMutations(page);

		expect((await popupState(page)).style).toBeNull();
	});

	test("settles when a popup moves with the room reserved for it", async ({
		page,
	}) => {
		// A grid row stretches the container, the field fills it, and the keypad
		// hangs off the field's bottom: each reserve lengthens the field and moves
		// the keypad down by as much.
		await renderTracked(
			page,
			`${WIDE_ROW}<div style="position:relative;height:100%"><div style="position:absolute;top:100%;width:200px;height:150px"></div></div>`,
			270,
			"ltr",
			"display:grid;grid-template-columns:minmax(0,1fr)",
		);
		await settleMutations(page);
		const writes = await page.evaluate(async () => {
			const item = document.getElementById("item") as HTMLElement;
			let count = 0;
			const observer = new MutationObserver((list) => {
				count += list.length;
			});
			observer.observe(item, { attributes: true, attributeFilter: ["style"] });
			await new Promise((resolve) => setTimeout(resolve, 500));
			observer.disconnect();
			return count;
		});

		expect(writes).toBe(0);
		expect(await scrollState(page)).toEqual(SCROLLING);
	});
});
