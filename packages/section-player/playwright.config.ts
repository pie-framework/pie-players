import { defineConfig, devices } from "@playwright/test";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { iifeGrepInvert } from "../../scripts/lib/playwright-iife.mjs";
import { a11yMediaProjects } from "../../scripts/lib/playwright-media-projects.mjs";
import { viteListeningOn } from "../../scripts/lib/playwright-web-server.mjs";

const configDir = dirname(fileURLToPath(import.meta.url));
const workspaceRootCwd = resolve(configDir, "../..");
const sectionDemosHost = process.env.SECTION_DEMOS_HOST || "127.0.0.1";
const sectionDemosPort = Number(process.env.SECTION_DEMOS_PORT || "5300");
const defaultBaseUrl = `http://${sectionDemosHost}:${sectionDemosPort}`;
const baseURL = process.env.PLAYWRIGHT_BASE_URL || defaultBaseUrl;
const parsedBaseUrl = new URL(baseURL);
const webServerCommand = `bun run --cwd "${workspaceRootCwd}" dev:section -- --host ${parsedBaseUrl.hostname} --port ${parsedBaseUrl.port || "80"} --strictPort`;

export default defineConfig({
	testDir: "./tests",
	testMatch: /.*\.spec\.ts/,
	// Needs a pie-elements-ng checkout: `playwright.local-esm-cdn.config.ts`.
	testIgnore: /local-esm-cdn\//,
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
		// Only on failure: the suite runs every spec in CI, and a PNG per passing
		// test is artifact weight nobody reads.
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
		// when a backing service (e.g. Polly auth) throws unhandled in CI.
		// Desmos loads only with a key; the specs that open a calculator serve a
		// stub calculator.js, so any key reaches it.
		env: {
			PLAYWRIGHT_DISABLE_VITE_OVERLAY: "1",
			BROWSER: "none",
			DESMOS_API_KEY: process.env.DESMOS_API_KEY || "e2e-desmos-key",
		},
	},
	projects: [
		{
			name: "chromium",
			use: { ...devices["Desktop Chrome"] },
		},
		// The esm strategy's import maps: Firefox rejects a map added after the
		// page's first module load, or after another map, so the player loads
		// through es-module-shims there. The preloaded npm demo runs in every
		// engine, as a host's pages do, and so do an annotation over an image,
		// which each engine paints its own way, and keyboard annotation and the
		// selection a highlight collapses, which each engine selects its own way.
		{
			name: "firefox",
			testMatch: /section-(demos-esm|player-host-section-switch|player-preloaded-npm|annotation-highlight-images|annotation-highlight-selection|annotation-keyboard-selection|annotation-toolbar-keyboard)\.spec\.ts/,
			use: { ...devices["Desktop Firefox"] },
		},
		// Focus order: WebKit does not focus a clicked button. The ruler's,
		// protractor's and line reader's pointer handling runs here too, since
		// Safari's pointer capture is what iPads get, and the annotation over an
		// image, as in Firefox.
		{
			name: "webkit",
			testMatch: /section-(player-host-section-switch|player-preloaded-npm|ruler-pointer|protractor-pointer|line-reader-pointer|annotation-highlight-images|annotation-highlight-selection|annotation-keyboard-selection|annotation-toolbar-keyboard)\.spec\.ts/,
			use: { ...devices["Desktop Safari"] },
		},
		...a11yMediaProjects(/section-(demos-chrome-a11y|player-tts-ssml)\.spec\.ts/),
	],
});
