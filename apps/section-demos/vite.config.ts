/**
 * Workspace resolution: many `@pie-players/*` imports are aliased to each package’s
 * built `dist/` output so local dev matches npm consumers. See
 * docs/setup/demo_system.md#package-resolution
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import adapter from "@sveltejs/adapter-node";
import { sveltekit } from "@sveltejs/kit/vite";
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import { resolve } from "path";
import { playersSharedSvelteSourceAliases } from "../../packages/players-shared/svelte-source-aliases.js";
import { workspaceDistFullReload } from "./vite-plugins/workspace-dist-full-reload";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * `dev:cdn` (`LOCAL_ESM_CDN=true`) serves pie-elements-ng from this dev server,
 * so the ESM strategy and the preloaded demo's `@pie-element/*` imports take
 * the local ng build. The checkout is `PIE_ELEMENTS_NG_PATH`, else the sibling
 * `../pie-elements-ng`.
 */
async function createLocalEsmCdnPlugin() {
	if (process.env.LOCAL_ESM_CDN !== "true") {
		return null;
	}

	const pieElementsNgRoot = path.resolve(
		process.env.PIE_ELEMENTS_NG_PATH ||
			path.resolve(__dirname, "../../../pie-elements-ng"),
	);
	if (!fs.existsSync(pieElementsNgRoot)) {
		throw new Error(
			`[local-esm-cdn] pie-elements-ng not found at ${pieElementsNgRoot}; set PIE_ELEMENTS_NG_PATH`,
		);
	}
	const adapterPath = path.resolve(
		__dirname,
		"../local-esm-cdn/dist/adapters/vite.js",
	);
	if (!fs.existsSync(adapterPath)) {
		throw new Error(
			`[local-esm-cdn] ${adapterPath} not found; run bun run --cwd apps/local-esm-cdn build`,
		);
	}
	const { createVitePlugin } = await import(adapterPath);
	console.log(`[local-esm-cdn] serving pie-elements-ng from ${pieElementsNgRoot}`);
	return createVitePlugin({
		pieElementsNgRoot,
		piePlayersRoot: path.resolve(__dirname, "../.."),
		esmShBaseUrl: "https://esm.sh",
		debug: process.env.LOCAL_ESM_CDN_DEBUG === "true",
	});
}

export default (async () => {
	const localEsmCdn = await createLocalEsmCdnPlugin();

	// Playwright sets PLAYWRIGHT_DISABLE_VITE_OVERLAY=1 so the dev-only crash
	// overlay can't intercept clicks during E2E. Unhandled errors still surface
	// in console.error output and the webServer log.
	const disableErrorOverlay =
		process.env.PLAYWRIGHT_DISABLE_VITE_OVERLAY === "1";
	const packagesRoot = path.resolve(__dirname, "../../packages");

	return defineConfig({
		plugins: [
			workspaceDistFullReload(packagesRoot),
			sveltekit({
				preprocess: vitePreprocess(),
				adapter: adapter(),
				inspector: {
					toggleKeyCombo: "meta-shift",
					holdMode: true,
				},
			}),
			tailwindcss(),
			localEsmCdn,
		].filter(Boolean),
		define: {
			// Read by `withDemoLoaderOptions`: ESM element loads go to this origin.
			"import.meta.env.VITE_LOCAL_ESM_CDN": JSON.stringify(
				localEsmCdn ? "true" : "",
			),
		},
		server: {
			port: 5300,
			open: true,
			/*
			 * The repo root, because a package's `dist` is served over `/@fs/` and
			 * `fs.strict` denies anything outside the detected workspace root — which
			 * with this lockfile resolves to this app, not the monorepo. Modules that
			 * are imported never notice, since Vite bundles those; a runtime asset URL
			 * does. `@pie-players/pie-calculator-cortex` builds its evaluation worker
			 * to `dist/assets/`, and the 403 on it surfaced in the tool as "The
			 * calculator is temporarily unavailable" with nothing in the console.
			 */
			fs: { allow: [path.resolve(__dirname, "../..")] },
			hmr: disableErrorOverlay ? { overlay: false } : undefined,
			proxy: {
				// Same-origin proxy for FontAwesome 6 Pro served by Renaissance.
				// Renaissance's CDN ships the CSS but doesn't send CORS headers
				// on the underlying woff2/ttf files, which fails when the
				// stylesheet's `@font-face` rules are evaluated cross-origin.
				// Routing through Vite makes the fetches same-origin so the
				// browser skips the CORS check entirely. Dev-only — production
				// hosts must arrange their own same-origin path or get
				// Renaissance to add `Access-Control-Allow-Origin`.
				"/_fa-pro": {
					target: "https://ui.renaissance.com",
					changeOrigin: true,
					rewrite: (p) => p.replace(/^\/_fa-pro/, "/fonts/Font_Awesome_6_Pro"),
				},
				// Same-origin proxy for the Renaissance Roboto bundle. Same
				// rationale as `/_fa-pro` above: the CSS loads cross-origin
				// fine but the .ttf / .woff2 it references is CORS-blocked.
				"/_fonts/Roboto": {
					target: "https://ui.renaissance.com",
					changeOrigin: true,
					rewrite: (p) => p.replace(/^\/_fonts/, "/fonts"),
				},
			},
		},
		resolve: {
			alias: {
				"@pie-players/tts-client-server": resolve(
					__dirname,
					"../../packages/tts-client-server/dist/index.js",
				),
				"@pie-players/pie-calculator-desmos": resolve(
					__dirname,
					"../../packages/calculator-desmos/dist/index.js",
				),
				"@pie-players/pie-calculator-geogebra": resolve(
					__dirname,
					"../../packages/calculator-geogebra/dist/index.js",
				),
				"@pie-players/pie-tool-calculator-desmos": resolve(
					__dirname,
					"../../packages/tool-calculator-desmos/dist/pie-tool-calculator.js",
				),
				// tools-shared compiles the floating panel from players-shared source.
				...playersSharedSvelteSourceAliases(
					resolve(__dirname, "../../packages/players-shared"),
					resolve,
				),
				"@pie-players/pie-section-player-tools-shared": resolve(
					__dirname,
					"../../packages/section-player-tools-shared/index.ts",
				),
				"@pie-players/pie-tool-tts-inline": resolve(
					__dirname,
					"../../packages/tool-tts-inline/dist/tool-tts-inline.js",
				),
				"@pie-players/pie-tool-answer-eliminator": resolve(
					__dirname,
					"../../packages/tool-answer-eliminator/dist/tool-answer-eliminator.js",
				),
				"@pie-players/pie-tool-annotation-toolbar": resolve(
					__dirname,
					"../../packages/tool-annotation-toolbar/dist/tool-annotation-toolbar.js",
				),
				"@pie-players/pie-tool-theme": resolve(
					__dirname,
					"../../packages/tool-theme/dist/tool-color-scheme.js",
				),
				"@pie-players/pie-tool-graph": resolve(
					__dirname,
					"../../packages/tool-graph/dist/tool-graph.js",
				),
				"@pie-players/pie-tool-periodic-table": resolve(
					__dirname,
					"../../packages/tool-periodic-table/dist/tool-periodic-table.js",
				),
				"@pie-players/pie-tool-protractor": resolve(
					__dirname,
					"../../packages/tool-protractor/dist/tool-protractor.js",
				),
				"@pie-players/pie-tool-line-reader": resolve(
					__dirname,
					"../../packages/tool-line-reader/dist/tool-line-reader.js",
				),
				"@pie-players/pie-tool-magnifier": resolve(
					__dirname,
					"../../packages/tool-magnifier/dist/tool-magnifier.js",
				),
				"@pie-players/pie-tool-ruler": resolve(
					__dirname,
					"../../packages/tool-ruler/dist/tool-ruler.js",
				),
			},
		},
	});
})();
