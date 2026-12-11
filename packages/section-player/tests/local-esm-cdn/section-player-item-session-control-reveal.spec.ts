import { expect, type Page, test } from "@playwright/test";

/**
 * What an element draws for each Feedback Reveal, against the pie-elements-ng
 * checkout on disk.
 *
 * `section-player-item-session-control.spec.ts` checks the env the section
 * projects. This spec checks what multiple-choice from the checkout does with
 * it, which the remote CDN shows only once that element is released: under
 * `"correctness"` the element marks the learner's own pick and nothing else,
 * so the next Try is not a copy; under `"solution"` it offers the answer.
 *
 * Not part of CI: it needs a pie-elements-ng checkout (`PIE_ELEMENTS_NG_PATH`,
 * else the sibling `../pie-elements-ng`) that is already built, because the config
 * sets `LOCAL_ESM_CDN_SKIP_BUILD=1`, and that checkout must contain the
 * multiple-choice change that honours `revealCorrectResponse`. Against a checkout
 * on `develop` or built before it, the correctness test's first failing
 * assertion is `tick(Mercury)`, which says the element build is stale, not that the
 * section player's projection regressed; `section-player-item-session-control.spec.ts`
 * covers the projection.
 */
const DEMO_PATH =
	"/item-session-control?mode=candidate&layout=splitpane&player=esm";

const card = (page: Page, itemId: string) =>
	page.locator(`[data-canonical-item-id="${itemId}"]`);

/** A choice row, which holds the feedback tick of a marked choice. */
const choiceRow = (page: Page, itemId: string, label: string) =>
	card(page, itemId).locator(".choice-input").filter({ hasText: label });

/** The tick or cross a marked choice shows; each icon draws several shapes. */
const tick = (page: Page, itemId: string, label: string) =>
	choiceRow(page, itemId, label).locator(
		"svg:has(.correct-fill), svg:has(.incorrect-fill)",
	);

const showCorrectAnswer = (page: Page, itemId: string) =>
	card(page, itemId).getByRole("button", { name: "Show correct answer" });

async function checkWrongAnswer(page: Page, itemId: string, label: string) {
	// The radio's input is visually hidden; its label takes the click.
	const choice = card(page, itemId).getByText(label, { exact: true }).first();
	await expect(choice).toBeVisible({ timeout: 60_000 });
	await choice.click();
	await card(page, itemId).locator("[data-pie-check-action]").first().click();
	await expect(
		card(page, itemId).locator("[data-pie-check-status]"),
	).toContainText("Not correct");
}

test.describe("item session control feedback reveal", () => {
	// The first test cold-loads the demo through Vite's ESM transform, and the
	// waits below allow 60s each; the 30s default would end it first.
	test.setTimeout(150_000);

	test.beforeEach(async ({ page }) => {
		await page.goto(DEMO_PATH, { waitUntil: "networkidle" });
		await expect(
			card(page, "isc-q1").locator("[data-pie-check-action]").first(),
		).toBeVisible({ timeout: 60_000 });
	});

	test("correctness marks the wrong pick and nothing of the correct answer", async ({
		page,
	}) => {
		await checkWrongAnswer(page, "isc-q1", "Venus");

		await expect(tick(page, "isc-q1", "Venus")).toHaveCount(1);
		// Mercury is the correct choice the learner did not pick.
		await expect(tick(page, "isc-q1", "Mercury")).toHaveCount(0);
		await expect(showCorrectAnswer(page, "isc-q1")).toHaveCount(0);
	});

	test("solution marks the missed correct choice and offers the answer", async ({
		page,
	}) => {
		await checkWrongAnswer(page, "isc-q2", "Oxygen");

		await expect(tick(page, "isc-q2", "Oxygen")).toHaveCount(1);
		// Nitrogen is the correct choice the learner did not pick.
		await expect(tick(page, "isc-q2", "Nitrogen")).toHaveCount(1);
		await expect(showCorrectAnswer(page, "isc-q2")).toBeVisible();
	});
});
