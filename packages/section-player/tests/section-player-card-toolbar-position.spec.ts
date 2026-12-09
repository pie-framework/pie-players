import { expect, type Page, test } from "@playwright/test";
import { withBrowserZoom } from "../../../test-support/browser-zoom";

/**
 * `card-toolbar-position` lays each item and passage card's own toolbar out as
 * a bar in its header row (`top`) or a rail along its trailing edge (`right`).
 * The toolbar keeps one node right after the card heading in both, so these
 * cases hold the geometry, the writing direction, the keyboard order, the
 * narrow fallback and the overlay frame to the same toolbar.
 */

const WIDE = { width: 1500, height: 950 };
const RAIL_ROUTE = "/question-passage?mode=candidate&layout=splitpane&cardToolbar=right";
const BAR_ROUTE = "/question-passage?mode=candidate&layout=splitpane";
const RTL_ROUTES = {
	rail: "/interface-locale?locale=ar&cardToolbar=right",
	bar: "/interface-locale?locale=ar",
} as const;
const CARD = ".pie-section-player-content-card[data-pie-card-toolbar-position]";
const ITEM_CARD = "[data-section-item-card]";

type Box = { left: number; right: number; top: number; bottom: number };
type CardGeometry = {
	position: string | undefined;
	card: Box;
	toolbar: Box;
	content: Box;
	buttons: Array<{ left: number; top: number }>;
	toolbarInsideBoundary: boolean;
};

async function waitForToolbars(page: Page): Promise<void> {
	await expect(page.locator(CARD)).toHaveCount(2, { timeout: 30_000 });
	await expect(
		page.locator(`${ITEM_CARD} pie-item-toolbar`).getByRole("button", { name: "Ruler" }),
	).toBeVisible({ timeout: 30_000 });
}

async function cardGeometry(page: Page): Promise<CardGeometry[]> {
	return page.evaluate((selector) => {
		const box = (element: Element | null): Box => {
			const rect = element?.getBoundingClientRect();
			return {
				left: Math.round(rect?.left ?? Number.NaN),
				right: Math.round(rect?.right ?? Number.NaN),
				top: Math.round(rect?.top ?? Number.NaN),
				bottom: Math.round(rect?.bottom ?? Number.NaN),
			};
		};
		return Array.from(document.querySelectorAll<HTMLElement>(selector)).map((card) => {
			const toolbar = card.querySelector("pie-item-toolbar");
			const buttons = Array.from(
				toolbar?.shadowRoot?.querySelectorAll<HTMLElement>(".item-toolbar__button") ?? [],
			)
				.map((button) => button.getBoundingClientRect())
				.filter((rect) => rect.width > 0)
				.map((rect) => ({ left: Math.round(rect.left), top: Math.round(rect.top) }));
			return {
				position: card.dataset.pieCardToolbarPosition,
				card: box(card),
				toolbar: box(toolbar),
				content: box(card.querySelector('[data-region="content"]')),
				buttons,
				toolbarInsideBoundary:
					toolbar?.closest("[data-pie-tool-overlay-boundary]") === card,
			};
		});
	}, CARD);
}

function expectRailAtTrailingEdge(cards: CardGeometry[], dir: "ltr" | "rtl"): void {
	expect(cards).toHaveLength(2);
	for (const card of cards) {
		expect(card.position).toBe("right");
		expect(card.toolbarInsideBoundary, "the toolbar stays inside its card").toBe(true);
		// The rail starts at the top of the card, beside the heading row.
		expect(card.toolbar.top - card.card.top).toBeLessThanOrEqual(2);
		if (dir === "ltr") {
			expect(card.card.right - card.toolbar.right).toBeLessThanOrEqual(2);
			expect(card.toolbar.left).toBeGreaterThanOrEqual(card.content.right - 1);
		} else {
			expect(card.toolbar.left - card.card.left).toBeLessThanOrEqual(2);
			expect(card.toolbar.right).toBeLessThanOrEqual(card.content.left + 1);
		}
		// One column of buttons, top to bottom.
		expect(card.buttons.length).toBeGreaterThan(0);
		expect(new Set(card.buttons.map((button) => button.left)).size).toBe(1);
		const tops = card.buttons.map((button) => button.top);
		expect(tops).toEqual([...tops].sort((a, b) => a - b));
	}
}

/**
 * Speech that starts and holds until cancelled, without sound, so the
 * read-aloud panel stays open on a runner with no voices.
 */
async function holdSilentSpeech(page: Page): Promise<void> {
	await page.addInitScript(() => {
		if (!("speechSynthesis" in window)) return;
		const original = window.speechSynthesis;
		let active: SpeechSynthesisUtterance | null = null;
		let paused = false;
		const fire = (callback: ((event: SpeechSynthesisEvent) => void) | null) =>
			callback?.(new Event("speech") as SpeechSynthesisEvent);
		const held = {
			getVoices: () => original.getVoices(),
			speak: (utterance: SpeechSynthesisUtterance) => {
				active = utterance;
				paused = false;
				fire(utterance.onstart);
			},
			cancel: () => {
				const ending = active;
				active = null;
				paused = false;
				if (ending) fire(ending.onend);
			},
			pause: () => {
				paused = active !== null;
			},
			resume: () => {
				paused = false;
			},
			get speaking() {
				return active !== null;
			},
			get paused() {
				return paused;
			},
			get pending() {
				return false;
			},
			addEventListener: () => {},
			removeEventListener: () => {},
			onvoiceschanged: null,
		};
		Object.defineProperty(window, "speechSynthesis", { configurable: true, value: held });
	});
}

/**
 * Tabs from the item card's heading until focus reaches the item's content,
 * recording each control's accessible label on the way.
 */
async function tabOrderFromItemHeading(page: Page): Promise<string[]> {
	await page.locator(`${ITEM_CARD} [data-region="header"] :is(h1, h2, h3, h4, h5, h6)`).evaluate(
		(heading: HTMLElement) => {
			heading.tabIndex = -1;
			heading.focus();
		},
	);
	const labels: string[] = [];
	for (let step = 0; step < 20; step += 1) {
		await page.keyboard.press("Tab");
		const focused = await page.evaluate((itemCard) => {
			let element: Element | null = document.activeElement;
			while (element?.shadowRoot?.activeElement) element = element.shadowRoot.activeElement;
			const composedAncestors = (node: Element | null): Element[] => {
				const chain: Element[] = [];
				let current: Node | null = node;
				while (current) {
					if (current instanceof Element) chain.push(current);
					const parent: Node | null = current.parentNode;
					current = parent instanceof ShadowRoot ? parent.host : parent;
				}
				return chain;
			};
			const chain = composedAncestors(element);
			const card = document.querySelector(itemCard);
			return {
				label: element?.getAttribute("aria-label") ?? element?.tagName.toLowerCase() ?? "",
				inToolbar: chain.some((node) => node.matches("pie-item-toolbar") && card?.contains(node)),
				inContent: chain.some(
					(node) => node.matches('[data-region="content"]') && card?.contains(node),
				),
			};
		}, ITEM_CARD);
		if (focused.inContent) {
			labels.push("content");
			return labels;
		}
		expect(focused.inToolbar, `step ${step} left the toolbar before the content`).toBe(true);
		labels.push(focused.label);
	}
	throw new Error(`focus never reached the item content: ${labels.join(", ")}`);
}

test.describe("section player card toolbar position", () => {
	test("the default keeps each toolbar in its card's header row", async ({ page }) => {
		await page.setViewportSize(WIDE);
		await page.goto(BAR_ROUTE, { waitUntil: "networkidle" });
		await waitForToolbars(page);

		for (const card of await cardGeometry(page)) {
			expect(card.position).toBe("top");
			expect(card.toolbarInsideBoundary).toBe(true);
			expect(card.toolbar.bottom).toBeLessThanOrEqual(card.content.top + 1);
			expect(new Set(card.buttons.map((button) => button.top)).size).toBe(1);
		}
	});

	test("a right rail runs along each card's trailing edge and flips with dir", async ({
		page,
	}) => {
		await page.setViewportSize(WIDE);
		await page.goto(RAIL_ROUTE, { waitUntil: "networkidle" });
		await waitForToolbars(page);

		expectRailAtTrailingEdge(await cardGeometry(page), "ltr");

		await page.evaluate(() => {
			document.querySelector("pie-section-player-shell")?.setAttribute("dir", "rtl");
		});
		expectRailAtTrailingEdge(await cardGeometry(page), "rtl");
	});

	test("keyboard order is heading, tools, content in both positions", async ({ page }) => {
		await page.setViewportSize(WIDE);
		await page.goto(BAR_ROUTE, { waitUntil: "networkidle" });
		await waitForToolbars(page);
		const barOrder = await tabOrderFromItemHeading(page);

		await page.goto(RAIL_ROUTE, { waitUntil: "networkidle" });
		await waitForToolbars(page);
		const railOrder = await tabOrderFromItemHeading(page);

		expect(barOrder).toContain("Ruler");
		expect(barOrder.at(-1)).toBe("content");
		expect(railOrder).toEqual(barOrder);
	});

	for (const [layout, route] of [
		["rail", RAIL_ROUTE],
		["bar", BAR_ROUTE],
	] as const)
	for (const dir of ["ltr", "rtl"] as const) {
		test(`the read-aloud panel leaves the ${layout}'s tools uncovered (${dir})`, async ({ page }) => {
			await holdSilentSpeech(page);
			await page.setViewportSize(WIDE);
			// Right-to-left through an Arabic interface locale, the way a host opts in:
			// it sets the direction of the card and of the toolbar's own root together,
			// where a `dir` on the shell alone leaves the toolbar left-to-right. Only
			// the interface-locale demo serves a catalog for it.
			await page.goto(dir === "rtl" ? RTL_ROUTES[layout] : route, { waitUntil: "networkidle" });
			const itemToolbar = page.locator(`${ITEM_CARD} pie-item-toolbar`).first();
			if (dir === "rtl") {
				await expect(itemToolbar.locator("pie-tool-tts-inline")).toBeVisible({ timeout: 30_000 });
				await expect
					.poll(() =>
						itemToolbar.evaluate((toolbar) =>
							toolbar.shadowRoot?.querySelector(".item-toolbar")?.getAttribute("dir"),
						),
					)
					.toBe("rtl");
				await expect(page.locator(CARD).first()).toHaveAttribute(
					"data-pie-card-toolbar-position",
					layout === "rail" ? "right" : "top",
				);
			} else {
				await waitForToolbars(page);
			}
			const tts = itemToolbar.locator("pie-tool-tts-inline");
			const trigger = tts.locator(".pie-tool-tts-inline__trigger");
			await trigger.click();
			const panel = tts.locator(".pie-tool-tts-inline__panel");
			await expect(panel).toBeVisible();
			// The panel is placed on a frame after it opens.
			await expect.poll(() => panel.evaluate((node) => node.getAttribute("style") ?? "")).toContain("top:");
			if (dir === "rtl") {
				// Under a right-to-left interface the panel opens to the trigger's
				// right, beside it rather than below: toward the content from a rail,
				// and away from the toolbar's other tools in a bar.
				const triggerBox = await trigger.boundingBox();
				const panelBox = await panel.boundingBox();
				expect(triggerBox && panelBox && panelBox.x >= triggerBox.x + triggerBox.width - 1).toBe(true);
				expect(triggerBox && panelBox && panelBox.y < triggerBox.y + triggerBox.height).toBe(true);
			}

			const hits = await page.evaluate((itemCard) => {
				const toolbar = document.querySelector(`${itemCard} pie-item-toolbar`) as HTMLElement;
				const composedChain = (node: Element | null): Element[] => {
					const chain: Element[] = [];
					let current: Node | null = node;
					while (current) {
						if (current instanceof Element) chain.push(current);
						const parent: Node | null = current.parentNode;
						current = parent instanceof ShadowRoot ? parent.host : parent;
					}
					return chain;
				};
				return Array.from(
					toolbar.shadowRoot?.querySelectorAll<HTMLElement>(".item-toolbar__button") ?? [],
				)
					.filter((button) => button.getBoundingClientRect().width > 0)
					.map((button) => {
						const rect = button.getBoundingClientRect();
						const x = rect.left + rect.width / 2;
						const y = rect.top + rect.height / 2;
						let hit = document.elementFromPoint(x, y);
						while (hit?.shadowRoot) {
							const inner = hit.shadowRoot.elementFromPoint(x, y);
							if (!inner || inner === hit) break;
							hit = inner;
						}
						return {
							label: button.getAttribute("aria-label"),
							reachable: composedChain(hit).includes(button),
						};
					});
			}, ITEM_CARD);
			expect(hits.length).toBeGreaterThan(0);
			for (const hit of hits) expect(hit, `${hit.label} is under the panel`).toMatchObject({ reachable: true });
		});
	}

	test("the read-aloud panel opens to the trigger's left in a bar with a tool before it", async ({ page }) => {
		await holdSilentSpeech(page);
		await page.setViewportSize(WIDE);
		await page.goto("/two-passages?mode=candidate&layout=splitpane", { waitUntil: "networkidle" });
		const toolbar = page.locator(`${ITEM_CARD} pie-item-toolbar`).first();
		const tts = toolbar.locator("pie-tool-tts-inline");
		const trigger = tts.locator(".pie-tool-tts-inline__trigger");
		const calculator = toolbar.getByRole("button", { name: "Calculator" });
		await expect(calculator).toBeVisible({ timeout: 30_000 });
		// Text-to-speech after the calculator, as a host's toolbar can order them.
		await tts.evaluate((element) => {
			(element as HTMLElement).style.order = "1";
		});
		const triggerBox = await trigger.boundingBox();
		const calculatorBox = await calculator.boundingBox();
		expect(calculatorBox && triggerBox && calculatorBox.x + calculatorBox.width <= triggerBox.x).toBe(true);

		await trigger.click();
		const panel = tts.locator(".pie-tool-tts-inline__panel");
		await expect(panel).toBeVisible();
		await expect.poll(() => panel.evaluate((node) => node.getAttribute("style") ?? "")).toContain("top:");
		const panelBox = await panel.boundingBox();
		expect(panelBox && triggerBox && panelBox.x + panelBox.width <= triggerBox.x + 1).toBe(true);
	});

	test("a tool opened from the rail mounts in its card's overlay frame", async ({ page }) => {
		await page.setViewportSize(WIDE);
		await page.goto(RAIL_ROUTE, { waitUntil: "networkidle" });
		await waitForToolbars(page);

		await page
			.locator(`${ITEM_CARD} pie-item-toolbar`)
			.getByRole("button", { name: "Ruler" })
			.click();
		const ruler = page.locator(`${ITEM_CARD} > pie-tool-ruler`);
		await expect(ruler).toHaveCount(1);
		await expect(ruler.locator(".pie-tool-ruler")).toBeVisible();
		// The ruler is positioned against the card and starts inside it.
		const frame = await page.evaluate((cardSelector) => {
			const card = document.querySelector(cardSelector) as HTMLElement;
			const host = card.querySelector(":scope > pie-tool-ruler") as HTMLElement;
			const surface = host.shadowRoot?.querySelector(".pie-tool-ruler") as HTMLElement;
			const cardRect = card.getBoundingClientRect();
			const rect = surface.getBoundingClientRect();
			const centreX = rect.left + rect.width / 2;
			const centreY = rect.top + rect.height / 2;
			return {
				positionedAgainstCard: surface.offsetParent === card,
				centreInsideCard:
					centreX > cardRect.left &&
					centreX < cardRect.right &&
					centreY > cardRect.top &&
					centreY < cardRect.bottom,
			};
		}, ITEM_CARD);
		expect(frame).toEqual({ positionedAgainstCard: true, centreInsideCard: true });
	});

	test("the rail moves to the top at 320px and nothing overflows", async ({ page }) => {
		await page.setViewportSize({ width: 320, height: 900 });
		await page.goto(RAIL_ROUTE, { waitUntil: "networkidle" });
		// The split pane is tabbed here, and a card in a hidden tab has no width to
		// measure, so the items tab is opened first.
		const questions = page.getByRole("tab", { name: "Questions", exact: true });
		await expect(questions).toBeVisible({ timeout: 30_000 });
		await questions.press("Enter");
		const itemCard = page.locator(ITEM_CARD);
		await expect(itemCard).toHaveAttribute("data-pie-card-toolbar-position", "top", {
			timeout: 30_000,
		});

		const overflow = await page.evaluate(() => ({
			page: document.documentElement.scrollWidth - innerWidth,
			cards: Array.from(
				document.querySelectorAll<HTMLElement>(".pie-section-player-content-card"),
			).map((card) => card.scrollWidth - card.clientWidth),
		}));
		expect(overflow.page).toBeLessThanOrEqual(1);
		for (const cardOverflow of overflow.cards) expect(cardOverflow).toBeLessThanOrEqual(1);
	});

	test("the rail keeps its toolbar node when 400% zoom moves it to the top", async ({
		baseURL,
	}, testInfo) => {
		await withBrowserZoom(baseURL!, testInfo, async (page, setZoom, capture) => {
			await page.goto(RAIL_ROUTE, { waitUntil: "networkidle" });
			const itemCard = page.locator(ITEM_CARD);
			await expect(itemCard).toHaveAttribute("data-pie-card-toolbar-position", "right", {
				timeout: 30_000,
			});
			await page.evaluate((selector) => {
				(window as unknown as { __railToolbar?: Element | null }).__railToolbar =
					document.querySelector(`${selector} pie-item-toolbar`);
			}, ITEM_CARD);

			await setZoom(4);
			const questions = page.getByRole("tab", { name: "Questions", exact: true });
			if (await questions.count()) await questions.press("Enter");
			await expect(itemCard).toHaveAttribute("data-pie-card-toolbar-position", "top");
			expect(
				await page.evaluate(
					(selector) =>
						(window as unknown as { __railToolbar?: Element | null }).__railToolbar ===
						document.querySelector(`${selector} pie-item-toolbar`),
					ITEM_CARD,
				),
				"the toolbar was not re-created",
			).toBe(true);
			await expect
				.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
				.toBe(true);
			await capture("card-toolbar-400.png");
		});
	});

	test("the kernel host publishes the position to a custom layout's cards", async ({
		page,
	}) => {
		// Wide enough that the passages column clears the rail's minimum width.
		await page.setViewportSize({ width: 1600, height: 900 });
		await page.goto("/custom-layout?cardToolbar=right", { waitUntil: "networkidle" });
		const cards = page.locator(
			"pie-section-player-kernel-host .pie-section-player-content-card",
		);
		await expect(cards).toHaveCount(4, { timeout: 30_000 });
		for (const card of await cards.all()) {
			await expect(card).toHaveAttribute("data-pie-card-toolbar-position", "right");
		}
	});
});
