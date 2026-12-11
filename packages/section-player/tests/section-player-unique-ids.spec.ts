import { expect, type Page, test } from "@playwright/test";

/**
 * The ids a section player gives its own ARIA references (card headings, the
 * lead and docked-media regions and their resize handles, the passages pane, the
 * tabs and their panels), with two players on one page showing the same section,
 * as a host comparing two attempts does. Each id is unique on the page, and what
 * a player's `aria-controls` or `aria-labelledby` names lies inside that player:
 * the second player's handle must not resize, or name, the first player's region.
 */

const SIGNED_PASSAGE_PATH =
	"/sign-language?page=signing-passage&mode=candidate&layout=splitpane";
const TABBED_PATH = "/tabbed-layout/tabbed";

type IdReport = {
	/** The player's own ids each player renders, in page order. */
	idsPerPlayer: number[];
	referencesPerPlayer: number[];
	duplicates: string[];
	/** References whose target is missing or in another player. */
	foreignReferences: string[];
};

/**
 * Puts a second `tag` after the page's player, showing the same section under
 * its own attempt, with the first one's runtime and tool registry and, when
 * given, an assessment whose profile the toolkit's policy reads.
 */
async function addSecondPlayer(
	page: Page,
	tag: string,
	assessment?: Record<string, unknown>,
): Promise<void> {
	await page.evaluate(
		({ tagName, assessment }) => {
			type Player = HTMLElement & {
				runtime: unknown;
				section: unknown;
				toolRegistry?: unknown;
				assessment?: unknown;
				sectionId?: string;
				attemptId?: string;
			};
			const first = document.querySelector(tagName) as Player | null;
			if (!first) throw new Error(`no ${tagName} on the page`);
			const second = document.createElement(tagName) as Player;
			second.runtime = first.runtime;
			second.section = first.section;
			if (first.toolRegistry) second.toolRegistry = first.toolRegistry;
			if (assessment) second.assessment = assessment;
			if (first.sectionId) second.sectionId = first.sectionId;
			second.attemptId = `${first.attemptId || "attempt"}-second`;
			first.after(second);
		},
		{ tagName: tag, assessment },
	);
}

function idReport(page: Page, tag: string): Promise<IdReport> {
	return page.evaluate((tagName) => {
		const players = [...document.querySelectorAll(tagName)];
		// Item content brings ids of its own; these are the player's.
		const owned = (id: string) => id.startsWith("pie-section-player-");
		const counts = new Map<string, number>();
		const idsPerPlayer: number[] = [];
		const referencesPerPlayer: number[] = [];
		const foreignReferences: string[] = [];
		for (const player of players) {
			const ids = [...player.querySelectorAll("[id]")]
				.map((node) => node.id)
				.filter(owned);
			for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
			idsPerPlayer.push(ids.length);
			let references = 0;
			for (const node of player.querySelectorAll(
				"[aria-controls], [aria-labelledby]",
			)) {
				for (const attribute of ["aria-controls", "aria-labelledby"]) {
					const named = (node.getAttribute(attribute) ?? "")
						.split(/\s+/)
						.filter(owned);
					for (const id of named) {
						references += 1;
						if (document.getElementById(id)?.closest(tagName) !== player) {
							foreignReferences.push(`${attribute}="${id}"`);
						}
					}
				}
			}
			referencesPerPlayer.push(references);
		}
		return {
			idsPerPlayer,
			referencesPerPlayer,
			duplicates: [...counts]
				.filter(([, count]) => count > 1)
				.map(([id]) => id),
			foreignReferences,
		};
	}, tag);
}

/** The report once both players render the same, non-zero number of their own ids. */
async function settledReport(page: Page, tag: string): Promise<IdReport> {
	let report = await idReport(page, tag);
	await expect
		.poll(
			async () => {
				report = await idReport(page, tag);
				const [first, second] = report.idsPerPlayer;
				return (
					report.idsPerPlayer.length === 2 && first > 0 && first === second
				);
			},
			{ timeout: 30_000 },
		)
		.toBe(true);
	return report;
}

test.describe("section player ids with two players on a page", () => {
	test("splitpane cards, their docked media and the passages pane", async ({
		page,
	}) => {
		// Wide enough that the passage card docks its media beside the passage,
		// with a resize handle, rather than stacking it underneath.
		await page.setViewportSize({ width: 1920, height: 1080 });
		await page.goto(SIGNED_PASSAGE_PATH, { waitUntil: "networkidle" });
		await expect(
			page.locator('pie-section-player-passage-card [data-region="media"]'),
		).toHaveCount(1, { timeout: 30_000 });
		// The profile the demo grants signing with.
		await addSecondPlayer(page, "pie-section-player-splitpane", {
			id: "section-demos.sign-language.second-player",
			name: "Second player",
			personalNeedsProfile: { supports: ["signLanguage"] },
		});
		// Each player docks the passage's signed reading beside it, with a handle.
		await expect(
			page.locator('pie-section-player-passage-card [data-region="media"]'),
		).toHaveCount(2, { timeout: 30_000 });
		await expect(
			page.locator(
				"pie-section-player-splitpane .pie-section-player-split-divider",
			),
		).toHaveCount(2);
		await expect(
			page.locator(
				'pie-section-player-passage-card [role="separator"][aria-controls]',
			),
		).toHaveCount(2);

		const report = await settledReport(page, "pie-section-player-splitpane");
		expect(report.duplicates).toEqual([]);
		expect(report.foreignReferences).toEqual([]);
		// The passages divider and the passage card's media handle, at least.
		expect(Math.min(...report.referencesPerPlayer)).toBeGreaterThanOrEqual(2);
	});

	test("tabbed tabs and their panels", async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 900 });
		await page.goto(TABBED_PATH, { waitUntil: "networkidle" });
		await addSecondPlayer(page, "pie-section-player-tabbed");
		await expect(
			page.locator('pie-section-player-tabbed [role="tab"]'),
		).toHaveCount(4, { timeout: 30_000 });

		const report = await settledReport(page, "pie-section-player-tabbed");
		expect(report.duplicates).toEqual([]);
		expect(report.foreignReferences).toEqual([]);
		// Two tabs naming their panels, two panels naming their tabs.
		expect(Math.min(...report.referencesPerPlayer)).toBeGreaterThanOrEqual(4);
	});
});
