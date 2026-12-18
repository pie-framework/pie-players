import { defineConfig, devices } from "@playwright/test";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { iifeGrepInvert } from "../../scripts/lib/playwright-iife.mjs";
import { a11yMediaProjects } from "../../scripts/lib/playwright-media-projects.mjs";
import { viteListeningOn } from "../../scripts/lib/playwright-web-server.mjs";

const configDir = dirname(fileURLToPath(import.meta.url));
const itemDemosCwd = resolve(configDir, "../../apps/item-demos");
const itemDemosHost = process.env.ITEM_DEMOS_HOST || "127.0.0.1";
const itemDemosPort = Number(process.env.ITEM_DEMOS_PORT || "5400");
const defaultBaseUrl = `http://${itemDemosHost}:${itemDemosPort}`;
const baseURL = process.env.PLAYWRIGHT_BASE_URL || defaultBaseUrl;
const parsedBaseUrl = new URL(baseURL);
const webServerCommand = `bun run --cwd "${itemDemosCwd}" dev -- --host ${parsedBaseUrl.hostname} --port ${parsedBaseUrl.port || "80"} --strictPort`;

export default defineConfig({
	testDir: "./tests",
	// Playwright's default testMatch also claims `*.test.ts`, and those are bun
	// tests importing `bun:test` — one in testDir aborts discovery for the whole
	// suite. See AGENTS.md, "Playwright And Sandboxed Execution".
	testMatch: /.*\.spec\.ts/,
	// Owned by playwright.backend.config.ts, which serves apps/backend-demos.
	testIgnore: /backend-demo-(delivery|section)\.spec\.ts/,
	grepInvert: iifeGrepInvert(),
	fullyParallel: false,
	forbidOnly: false,
	// One retry in CI, none locally. develop requires these suites, so a single
	// intermittent failure otherwise reds a required check; a local retry would
	// only hide the flake from whoever can debug it.
	retries: process.env.CI ? 1 : 0,
	workers: 1,
	reporter: "list",
	use: {
		baseURL,
		screenshot: "only-on-failure",
		video: "retain-on-failure",
	},
	// A demo loads its elements as hundreds of dev-server modules, which takes
	// longer than the 5 s default on a loaded developer machine.
	expect: { timeout: 15_000 },
	webServer: {
		command: webServerCommand,
		wait: viteListeningOn(baseURL),
		timeout: 120_000,
		// Suppress vite's dev-only crash overlay so it can't intercept clicks
		// when something throws unhandled (e.g. lazy-loaded module errors).
		env: { PLAYWRIGHT_DISABLE_VITE_OVERLAY: "1", BROWSER: "none" },
	},
	projects: [
		{
			name: "chromium",
			use: { ...devices["Desktop Chrome"] },
		},
		// The esm strategy's import maps: Firefox rejects a map added after the
		// page's first module load, or after another map, so the player loads
		// through es-module-shims there.
		{
			name: "firefox",
			testMatch: /item-player-(esm-editor-runtime|multiple-choice)\.spec\.ts/,
			grep: /\besm\b/,
			use: { ...devices["Desktop Firefox"] },
		},
		// Focus order: WebKit does not focus a clicked button, and focus moved by
		// script has its own focus-visible heuristics per engine.
		{
			name: "firefox-focus",
			testMatch: /item-player-focus-(leave-flush|first-input)\.spec\.ts/,
			use: { ...devices["Desktop Firefox"] },
		},
		{
			name: "webkit",
			testMatch: /item-player-focus-(leave-flush|first-input)\.spec\.ts/,
			use: { ...devices["Desktop Safari"] },
		},
		...a11yMediaProjects(
			/item-(demos-chrome-a11y|player-multiple-choice|player-passage-split)\.spec\.ts/,
		),
	],
});
