import adapter from "@sveltejs/adapter-node";
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";

/**
 * Mix of explicit `dist/` aliases (where listed) and normal `exports` resolution.
 * See docs/setup/demo_system.md#package-resolution
 */
import { sveltekit } from "@sveltejs/kit/vite";
import tailwindcss from "@tailwindcss/vite";
import { resolve } from "path";
import { playersSharedSvelteSourceAliases } from "../../packages/players-shared/svelte-source-aliases.js";
import { defineConfig } from "vite";

// Playwright sets PLAYWRIGHT_DISABLE_VITE_OVERLAY=1 so the dev-only crash
// overlay can't intercept clicks during E2E. Unhandled errors still surface
// in console.error output and the webServer log.
const disableErrorOverlay = process.env.PLAYWRIGHT_DISABLE_VITE_OVERLAY === "1";

export default defineConfig({
	plugins: [
		sveltekit({ preprocess: vitePreprocess(), adapter: adapter() }),
		tailwindcss(),
	],
	server: {
		port: 5500,
		open: true,
		hmr: disableErrorOverlay ? { overlay: false } : undefined,
	},
	resolve: {
		alias: {
			// tools-shared compiles the floating panel from players-shared source.
			...playersSharedSvelteSourceAliases(
				resolve(__dirname, "../../packages/players-shared"),
				resolve,
			),
			"@pie-players/pie-section-player-tools-shared": resolve(
				__dirname,
				"../../packages/section-player-tools-shared/index.ts",
			),
		},
	},
});
