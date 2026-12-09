import { expect, test } from "@playwright/test";
import { expectDemoChromeReady } from "../../../test-support/demo-menu";

/**
 * A `right` section toolbar shows at the top below the layout's narrow
 * breakpoint. Re-rendering it there closed every open tool and dropped the
 * focus inside it whenever zoom crossed the breakpoint (PIE-1693).
 */
test("the section toolbar keeps its node, open tool and focus across the narrow breakpoint", async ({
	page,
}) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto("/tts-ssml?mode=candidate&layout=splitpane", {
		waitUntil: "networkidle",
	});
	await expectDemoChromeReady(page);

	const shell = page.locator(".pie-section-player-shell").first();
	await expect(shell).toHaveClass(/pie-section-player-shell--right/);
	const toolbar = page.locator("pie-section-toolbar").first();
	const button = toolbar.getByRole("button", {
		name: "Graph, coordinate plane",
	});
	await button.click();
	await expect(button).toHaveAttribute("aria-pressed", "true");
	const tool = page.locator("pie-tool-graph").first();
	await expect(tool).toBeVisible();
	await button.focus();
	await page.evaluate(() => {
		const marks = window as unknown as Record<string, unknown>;
		const deep = (root: ParentNode, tag: string): Element | null => {
			const hit = root.querySelector(tag);
			if (hit) return hit;
			for (const el of root.querySelectorAll("*")) {
				const found = el.shadowRoot && deep(el.shadowRoot, tag);
				if (found) return found;
			}
			return null;
		};
		marks.__deep = deep;
		marks.__toolbar = deep(document, "pie-section-toolbar");
		marks.__tool = deep(document, "pie-tool-graph");
	});
	const sameNodes = () =>
		page.evaluate(() => {
			const marks = window as unknown as Record<string, unknown>;
			const deep = marks.__deep as (r: ParentNode, t: string) => Element | null;
			return {
				toolbar:
					marks.__toolbar !== null &&
					deep(document, "pie-section-toolbar") === marks.__toolbar,
				tool:
					marks.__tool !== null &&
					deep(document, "pie-tool-graph") === marks.__tool,
			};
		});

	await page.setViewportSize({ width: 900, height: 800 });
	await expect(shell).toHaveClass(/pie-section-player-shell--top/);
	expect(await sameNodes()).toEqual({ toolbar: true, tool: true });
	await expect(button).toHaveAttribute("aria-pressed", "true");
	await expect(button).toBeFocused();

	await page.setViewportSize({ width: 1280, height: 800 });
	await expect(shell).toHaveClass(/pie-section-player-shell--right/);
	expect(await sameNodes()).toEqual({ toolbar: true, tool: true });
	await expect(button).toHaveAttribute("aria-pressed", "true");
	await expect(button).toBeFocused();
});
