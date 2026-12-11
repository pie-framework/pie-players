import { svelte } from "@sveltejs/vite-plugin-svelte";
import { resolve } from "path";
import { defineConfig } from "vite";
import dts from "vite-plugin-dts";
import { guardSvelteCustomElementDefines } from "../players-shared/svelte-custom-element-guard.js";
import { playersSharedSvelteSourceAliases } from "../players-shared/svelte-source-aliases.js";
import { svelteRootDir } from "../players-shared/svelte-root-dir.js";
import { preserveLegalComments } from "../players-shared/legal-comments.mjs";
import { minifyChunks } from "../players-shared/minify-chunks.mjs";

export default defineConfig({
	plugins: [
		preserveLegalComments(),
		minifyChunks(),
		svelte({
			compilerOptions: {
				customElement: true,
				rootDir: svelteRootDir(__dirname),
			},
			emitCss: false,
		}),
		guardSvelteCustomElementDefines(),
		dts({
			tsconfigPath: resolve(__dirname, "tsconfig.json"),
			outDirs: "dist",
			// No `insertTypesEntry`: it derives the types entry from the bundle
			// entry, which is a `.svelte` file with no declarations, and writes a
			// stub over the `index.d.ts` emitted from `index.ts`. The stub imports
			// `svelte`, which hosts do not install, so no `.svelte` is included.
			include: [
				"index.ts",
				"element-props.ts",
				"panel-records.ts",
				"debug-record.ts",
			],
		}),
	],
	resolve: {
		alias: {
			// tools-shared compiles the floating panel from players-shared source.
			...playersSharedSvelteSourceAliases(
				resolve(__dirname, "../players-shared"),
				resolve,
			),
			// A subpath precedes the package's own alias, which would match it too.
			"@pie-players/pie-section-player-tools-shared/record-caps": resolve(
				__dirname,
				"../section-player-tools-shared/record-caps.ts",
			),
			"@pie-players/pie-section-player-tools-shared": resolve(
				__dirname,
				"../section-player-tools-shared/index.ts",
			),
		},
	},
	build: {
		lib: {
			entry: resolve(__dirname, "InstrumentationPanel.svelte"),
			name: "PieSectionPlayerToolsInstrumentationDebugger",
			fileName: () => "section-player-tools-instrumentation-debugger.js",
			formats: ["es"],
		},
		outDir: "dist",
		emptyOutDir: true,
		target: "es2020",
		minify: false,
		sourcemap: false,
		rollupOptions: {
			// speech-rule-engine and its locale tables resolve from the host's
			// node_modules, so every PIE bundle a host loads shares one copy.
			external: [/^speech-rule-engine(?:\/|$)/],
			output: {
				format: "es",
			},
		},
	},
});
