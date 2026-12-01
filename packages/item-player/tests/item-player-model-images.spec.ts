/**
 * Model strings reach PIE elements as authored, even when they carry images or
 * tables.
 *
 * Elements copy model strings into the session and resolve offsets against
 * them: image-cloze-association stores the dragged response's markup and scores
 * it against the authored key, select-text slices `text` at authored token
 * offsets. Images and tables still get their `pie-image-scroll` and
 * `pie-table-scroll` reflow wrappers, in the rendered DOM.
 */

import { createRequire } from "node:module";
import { expect, test, type Page } from "@playwright/test";
import icaDemo from "../../../apps/item-demos/src/lib/content/image-cloze-association-default";
import selectTextDemo from "../../../apps/item-demos/src/lib/content/select-text-default";
import { DND_DRAGGABLE } from "../../../test-support/dnd-draggable";

// The version demo-ui installs, which the demo pages load under esm: the ESM
// loader refuses `@latest`.
const { version: SELECT_TEXT_VERSION } = createRequire(
	new URL("../../../apps/demo-ui/package.json", import.meta.url),
)("@pie-element/select-text/package.json") as { version: string };
const SELECT_TEXT = `@pie-element/select-text@${SELECT_TEXT_VERSION}`;
const ICA_MODEL = icaDemo.item.config.models[0] as Record<string, any>;
const ICA_ELEMENT = 'pie-item-player [id="1"]';
const RESPONSE_AREAS = ICA_MODEL.response_containers as Array<{
	x: number;
	y: number;
	width: string;
	height: string;
}>;
// The authored key: container 0 takes one response, container 1 the other.
const KEY = (ICA_MODEL.validation.valid_response.value as Array<{
	images: string[];
}>).map((container) => container.images[0]);

const PROBE_ID = "model-images-probe";
const PROBE_MODEL_ID = "st-probe";
const IMAGE =
	'<img alt="Reading log" src="https://app.fluence.net/ia/image/select-text-reading-log"/>';
const SENTENCES = [
	"Maya reread the chapter before class discussion.",
	"She highlighted two details that showed the narrator was unreliable.",
];
// Authored as real content is: offsets into the raw string, and a table without
// the `<tbody>` an HTML parser adds when it re-serializes one.
const SELECT_TEXT_CASES = [
	{
		holds: "an image",
		text: `<p>${IMAGE}</p><p>${SENTENCES.join(" ")}</p>`,
		wrapped: 'img[alt="Reading log"]',
		wrapper: /pie-image-scroll/,
	},
	{
		holds: "a table",
		text: `<table><tr><td><p>${SENTENCES.join(" ")}</p></td></tr></table>`,
		wrapped: "table",
		wrapper: /pie-table-scroll/,
	},
];
// Selectable tokens; index -1 marks the element's hidden style primers.
const TOKEN = '[data-indexkey]:not([data-indexkey="-1"])';

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="40"><rect width="120" height="40" fill="#8ac"/></svg>`;

declare global {
	interface Window {
		__pieLastSession?: { data?: Array<Record<string, any>> };
	}
}

// The probe's image URL names no real image; any image does here.
async function serveImages(page: Page) {
	await page.route("https://app.fluence.net/**", (route) =>
		route.fulfill({ status: 200, contentType: "image/svg+xml", body: SVG }),
	);
}

async function recordSessions(page: Page, playerSelector: string) {
	await page.evaluate((selector) => {
		window.__pieLastSession = undefined;
		document.querySelector(selector)?.addEventListener("session-changed", (event) => {
			const session = (event as CustomEvent).detail?.session;
			if (session) window.__pieLastSession = structuredClone(session);
		});
	}, playerSelector);
}

function srcOf(markup: string): string {
	const src = /src="([^"]+)"/.exec(markup)?.[1];
	if (!src) throw new Error(`no src in ${markup}`);
	return src;
}

async function dragResponse(page: Page, response: string, areaIndex: number) {
	const draggable = page
		.locator(`${ICA_ELEMENT} ${DND_DRAGGABLE}`, {
			has: page.locator(`img[src="${srcOf(response)}"]`),
		})
		.first();
	await expect(draggable).toBeVisible();
	// The answer choices sit below the fold of the 720px viewport. A drag
	// started there auto-scrolls the page, and the drop lands where the target
	// was before the scroll.
	await draggable.scrollIntoViewIfNeeded();
	const from = await draggable.boundingBox();
	const board = await page
		.locator(`${ICA_ELEMENT} img[src="${ICA_MODEL.image.src}"]`)
		.boundingBox();
	if (!from || !board) throw new Error("drag source or board not laid out");
	// The element lays response areas out against the model's image size.
	const area = RESPONSE_AREAS[areaIndex];
	const to = {
		x:
			board.x +
			((area.x + Number.parseFloat(area.width) / 2) / 100) * ICA_MODEL.image.width,
		y:
			board.y +
			((area.y + Number.parseFloat(area.height) / 2) / 100) * ICA_MODEL.image.height,
	};
	const start = { x: from.x + from.width / 2, y: from.y + from.height / 2 };
	await page.mouse.move(start.x, start.y);
	await page.mouse.down();
	// Past the 8px activation distance before heading for the target.
	await page.mouse.move(start.x + 12, start.y - 12, { steps: 4 });
	await page.mouse.move(to.x, to.y, { steps: 16 });
	await page.mouse.up();
}

test.describe("item-player model images", () => {
	test("image-cloze-association stores the authored responses and scores the correct placement 1", async ({
		page,
	}) => {
		await page.goto(
			"/demo/image-cloze-association-default/delivery?mode=gather&role=student",
			{ waitUntil: "domcontentloaded" },
		);
		await expect(
			page.locator(`${ICA_ELEMENT} ${DND_DRAGGABLE}`),
		).toHaveCount(2, { timeout: 30_000 });
		await recordSessions(page, "pie-item-player");

		for (const [areaIndex, response] of KEY.entries()) {
			await dragResponse(page, response, areaIndex);
			await expect
				.poll(
					() =>
						page.evaluate(
							() =>
								window.__pieLastSession?.data?.find((entry) => entry.id === "1")
									?.answers?.length ?? 0,
						),
					{ timeout: 10_000 },
				)
				.toBe(areaIndex + 1);
		}

		const answers = await page.evaluate(
			() =>
				window.__pieLastSession?.data?.find((entry) => entry.id === "1")
					?.answers as Array<{ value: string; containerIndex: number }>,
		);
		expect(
			[...answers]
				.sort((a, b) => a.containerIndex - b.containerIndex)
				.map((answer) => answer.value),
		).toEqual(KEY);

		const results = await page.evaluate(async () => {
			const player = document.querySelector("pie-item-player") as any;
			return player.provideScore();
		});
		expect(results?.[0]?.score).toBe(1);

		// The reflow wrapper still lands, in the DOM.
		await expect(
			page
				.locator(`${ICA_ELEMENT} img[src="${srcOf(KEY[0])}"]`)
				.first()
				.locator(".."),
		).toHaveClass(/pie-image-scroll/);
	});

	for (const { holds, text, wrapped, wrapper } of SELECT_TEXT_CASES) {
		test(`select-text renders the authored tokens when its text holds ${holds}`, async ({
			page,
		}) => {
			await serveImages(page);
			await page.goto(
				"/demo/select-text-default/delivery?mode=gather&role=student",
				{ waitUntil: "domcontentloaded" },
			);
			await expect(page.locator(`pie-item-player [id="1"] ${TOKEN}`).first()).toBeVisible({
				timeout: 30_000,
			});

			const authored = SENTENCES.map((sentence) => ({
				start: text.indexOf(sentence),
				end: text.indexOf(sentence) + sentence.length,
			}));
			const model = {
				...(selectTextDemo.item.config.models[0] as Record<string, any>),
				id: PROBE_MODEL_ID,
				maxSelections: 1,
				partialScoring: false,
				prompt: "Select the sentence that shows the narrator is unreliable.",
				text,
				tokens: SENTENCES.map((sentence, index) => ({
					text: sentence,
					...authored[index],
					correct: index === 1,
				})),
			};
			await page.evaluate(
				({ id, config }) => {
					const player = document.createElement("pie-item-player") as any;
					player.id = id;
					document.body.appendChild(player);
					player.strategy = "esm";
					player.env = { mode: "gather", role: "student" };
					player.session = { id: `${id}-session`, data: [] };
					player.config = config;
				},
				{
					id: PROBE_ID,
					config: {
						id: PROBE_ID,
						markup: `<select-text id="${PROBE_MODEL_ID}"></select-text>`,
						elements: { "select-text": SELECT_TEXT },
						models: [model],
					},
				},
			);

			const tokens = page.locator(`#${PROBE_ID} ${TOKEN}`);
			await expect(tokens).toHaveCount(SENTENCES.length, { timeout: 30_000 });
			await expect(tokens).toHaveText(SENTENCES);
			await expect(
				page.locator(`#${PROBE_ID} ${wrapped}`).locator(".."),
			).toHaveClass(wrapper);

			await recordSessions(page, `#${PROBE_ID}`);
			await tokens.filter({ hasText: SENTENCES[1] }).click();
			await expect
				.poll(
					() =>
						page.evaluate(
							(modelId) =>
								window.__pieLastSession?.data?.find((entry) => entry.id === modelId)
									?.selectedTokens?.length ?? 0,
							PROBE_MODEL_ID,
						),
					{ timeout: 10_000 },
				)
				.toBe(1);

			// select-text re-serializes `text` and moves `start`/`end` to match the
			// result, so the authored offsets it scores against are `oldStart`/`oldEnd`.
			const selected = await page.evaluate(
				(modelId) =>
					window.__pieLastSession?.data?.find((entry) => entry.id === modelId)
						?.selectedTokens?.[0],
				PROBE_MODEL_ID,
			);
			expect(selected).toMatchObject({
				text: SENTENCES[1],
				oldStart: authored[1].start,
				oldEnd: authored[1].end,
			});

			const results = await page.evaluate(async (id) => {
				const player = document.getElementById(id) as any;
				return player.provideScore();
			}, PROBE_ID);
			expect(results?.[0]?.score).toBe(1);
		});
	}
});
