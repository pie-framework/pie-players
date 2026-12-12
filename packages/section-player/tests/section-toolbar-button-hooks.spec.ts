import { expect, type Page, test } from "@playwright/test";

// The section toolbar renders two shadow roots deep (shell, then section
// toolbar), while item and passage toolbars sit in the host's light DOM, so a
// host can only style all three alike through inherited hooks. These tests set
// the hooks once on the player element and require every toolbar button, at
// every level, to come out the same shape and colour.

const FILL = "rgb(224, 227, 231)";
const INK = "rgb(85, 85, 85)";

type ToolbarButton = {
	level: string;
	kind: "nds" | "plain";
	label: string;
	radius: string;
	background: string;
	color: string;
};

async function setHostHooks(page: Page) {
	await page.addStyleTag({
		content: `
			pie-section-player-splitpane {
				--pie-tool-trigger-background: ${FILL};
				--pie-button-color: ${INK};
			}
			/* A host clearing the backdrop the shell paints from --pie-background-dark
			   must not clear the buttons' fill with it. */
			pie-section-player-splitpane pie-section-player-shell {
				--pie-background-dark: transparent;
			}
		`,
	});
}

function readToolbarButtons(page: Page): Promise<ToolbarButton[]> {
	return page.evaluate(() => {
		const all: Element[] = [];
		const walk = (root: Document | ShadowRoot) => {
			for (const el of root.querySelectorAll("*")) {
				all.push(el);
				if (el.shadowRoot) walk(el.shadowRoot);
			}
		};
		walk(document);
		const levelOf = (el: Element): string | null => {
			let node: Node | null = el;
			while (node) {
				if (node instanceof HTMLElement && node.classList.contains("item-toolbar")) {
					return node.dataset.level ?? null;
				}
				node = node.parentNode ?? (node instanceof ShadowRoot ? node.host : null);
			}
			return null;
		};
		return all
			.filter((el) => el.matches("pie-nds-icon-button, button.item-toolbar__button"))
			.flatMap((el) => {
				const level = levelOf(el);
				if (!level) return [];
				const nds = el.tagName === "PIE-NDS-ICON-BUTTON";
				const button = nds ? el.querySelector("button") : el;
				if (!button) return [];
				const style = getComputedStyle(button);
				return [
					{
						level,
						kind: nds ? "nds" : "plain",
						label: button.getAttribute("aria-label") ?? "",
						radius: style.borderRadius,
						background: style.backgroundColor,
						color: style.color,
					} as const,
				];
			});
	});
}

async function expectButtonsFollowHooks(
	page: Page,
	kind: ToolbarButton["kind"],
	levels: string[],
) {
	// Buttons transition their colours, so poll until they settle.
	await expect
		.poll(async () => {
			const buttons = await readToolbarButtons(page);
			return {
				levels: [...new Set(buttons.map((b) => b.level))].sort(),
				kinds: [...new Set(buttons.map((b) => b.kind))],
				shapes: [...new Set(buttons.map((b) => b.radius))].length,
				off: buttons
					.filter((b) => b.background !== FILL || b.color !== INK)
					.map((b) => `${b.level} ${b.label}: ${b.background} / ${b.color}`),
			};
		})
		.toEqual({ levels: [...levels].sort(), kinds: [kind], shapes: 1, off: [] });
}

test("NDS section and item toolbar buttons share one shape and the host's colour hooks", async ({ page }) => {
	await page.goto("/quiz-engine-nds-icon?mode=candidate&layout=splitpane", { waitUntil: "networkidle" });
	await expect(page.locator("pie-section-toolbar").locator("pie-nds-icon-button").first()).toBeVisible();
	await setHostHooks(page);
	await expectButtonsFollowHooks(page, "nds", ["item", "section"]);
	const radii = new Set((await readToolbarButtons(page)).map((b) => b.radius));
	expect([...radii]).toEqual(["50%"]);
});

test("NDS passage toolbar buttons follow the same shape and hooks", async ({ page }) => {
	await page.goto("/question-passage?mode=candidate&layout=splitpane", { waitUntil: "networkidle" });
	const player = page.locator("pie-section-player-splitpane");
	await player.evaluate((el) => el.setAttribute("nds-icons", "true"));
	await expect(page.locator("pie-section-toolbar").locator("pie-nds-icon-button").first()).toBeVisible();
	await setHostHooks(page);
	await expectButtonsFollowHooks(page, "nds", ["item", "passage", "section"]);
});

test("plain toolbar buttons at every level follow the same hooks", async ({ page }) => {
	await page.goto("/question-passage?mode=candidate&layout=splitpane", { waitUntil: "networkidle" });
	await expect(page.locator("pie-section-toolbar").locator("button.item-toolbar__button").first()).toBeVisible();
	await setHostHooks(page);
	await expectButtonsFollowHooks(page, "plain", ["item", "passage", "section"]);
});
