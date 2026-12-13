import { expect, type Page } from "@playwright/test";

export async function openDemoMenuIfCollapsed(page: Page): Promise<void> {
	const demoControls = page.getByRole("navigation", { name: "Demo controls" });
	await expect(demoControls).toBeVisible();
	const menuButton = demoControls.getByRole("button", {
		name: "Menu",
		exact: true,
	});
	if (!(await menuButton.isVisible())) return;

	await menuButton.click();
	const closeButton = demoControls.getByRole("button", {
		name: "Close",
		exact: true,
	});
	await expect(closeButton).toBeVisible();
	await expect(closeButton).toHaveAttribute("aria-expanded", "true");
}

/**
 * `timeout` bounds the wait for the page to render; a real device loading
 * through the BrowserStack tunnel can need far more than the default.
 */
export async function expectDemoChromeReady(
	page: Page,
	{ timeout }: { timeout?: number } = {},
): Promise<void> {
	await expect(
		page.getByRole("navigation", { name: "Demo controls" }),
	).toBeVisible({ timeout });
	await openDemoMenuIfCollapsed(page);
}
