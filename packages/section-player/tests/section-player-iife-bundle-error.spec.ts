import { expect, test } from "@playwright/test";
import { openPreloadedBase, PRELOADED_SECTION } from "./fixtures/preloaded-section";

// A stubbed bundle host on another origin, as the production builder is: the
// browser blocks its JSON error bodies as script, so only the loader's own
// request of the URL can read them.
const BUNDLE_HOST = "https://bundles.e2e.test/bundles/";
const SECTION_LOAD_ERROR = "Section content could not be loaded.";
const COMPILE_ERROR =
	"export 'color'.'editorToolbar' (imported as 'e') was not found in '@pie-lib/render-ui'";

type Recorded = { type: string; message?: string; error?: string };

declare global {
	interface Window {
		__pieBundleErrorEvents?: Recorded[];
	}
}

test.describe("section player IIFE bundle errors", () => {
	test("a bundle that fails to compile ends both panes' loading and reports the host's message", async ({
		page,
	}) => {
		let requests = 0;
		await page.route(`${BUNDLE_HOST}**`, async (route) => {
			requests++;
			// The first attempt's script load and its read both find the build running.
			const building = requests <= 2;
			await route.fulfill({
				status: building ? 503 : 500,
				headers: { "access-control-allow-origin": "*" },
				contentType: "application/json",
				body: JSON.stringify(
					building
						? { message: "Build in-progress. Try again later." }
						: {
								compilationSuccessful: false,
								errors: [{ message: COMPILE_ERROR }],
							},
				),
			});
		});
		await openPreloadedBase(page);

		await page.evaluate(
			({ fixture, bundleHost }) => {
				const existing = document.querySelector("pie-section-player-splitpane");
				if (!existing?.parentElement) throw new Error("demo section player not found");
				const section = structuredClone(fixture) as {
					rubricBlocks: Array<{ passage: { config: { elements: Record<string, string> } } }>;
					assessmentItemRefs: Array<{
						item: { config: { elements: Record<string, string> } };
					}>;
				};
				// Versions the page has not registered, so the IIFE backend loads them.
				const unregistered = (elements: Record<string, string>) => {
					for (const [tag, spec] of Object.entries(elements)) {
						elements[tag] = `${spec.slice(0, spec.lastIndexOf("@"))}@99.0.0`;
					}
				};
				for (const block of section.rubricBlocks) unregistered(block.passage.config.elements);
				for (const ref of section.assessmentItemRefs) unregistered(ref.item.config.elements);

				const events: Recorded[] = [];
				window.__pieBundleErrorEvents = events;
				const parent = existing.parentElement;
				existing.remove();
				const fresh = document.createElement("pie-section-player-splitpane") as HTMLElement & {
					runtime?: unknown;
					section?: unknown;
				};
				fresh.setAttribute("section-id", "bundle-error-section");
				fresh.setAttribute("attempt-id", `bundle-error-${Date.now()}`);
				fresh.addEventListener("element-preload-error", (event) => {
					events.push({
						type: "element-preload-error",
						error: (event as CustomEvent<{ error?: string }>).detail?.error,
					});
				});
				fresh.runtime = {
					assessmentId: "bundle-error-assessment",
					playerType: "iife",
					player: { loaderOptions: { bundleHost } },
					env: { mode: "gather", role: "student" },
					onFrameworkError: (model: { kind?: string; message?: string }) => {
						events.push({ type: `onFrameworkError:${model?.kind}`, message: model?.message });
					},
				};
				fresh.section = section;
				parent.appendChild(fresh);
			},
			{ fixture: PRELOADED_SECTION, bundleHost: BUNDLE_HOST },
		);

		const player = page.locator("pie-section-player-splitpane");
		const itemsPane = player.locator("pie-section-player-items-pane");
		const passagesPane = player.locator("pie-section-player-passages-pane");
		// Well inside the two-minute retry window the failure used to wait out.
		await expect(itemsPane.getByText(SECTION_LOAD_ERROR)).toBeVisible({ timeout: 20_000 });
		await expect(passagesPane.getByText(SECTION_LOAD_ERROR)).toBeVisible();
		await expect(player.getByText("Loading passage content")).toHaveCount(0);

		const events = await page.evaluate(() => window.__pieBundleErrorEvents ?? []);
		const preloadError = events.find((event) => event.type === "element-preload-error");
		expect(preloadError?.error).toContain(`HTTP 500: bundle compilation failed: ${COMPILE_ERROR}`);
		const frameworkError = events.find(
			(event) => event.type === "onFrameworkError:element-preload",
		);
		expect(frameworkError?.message).toContain("bundle compilation failed");
		// One script load and one read of its answer per attempt: the 503 was
		// retried, the compile failure was not.
		expect(requests).toBe(4);
	});
});
