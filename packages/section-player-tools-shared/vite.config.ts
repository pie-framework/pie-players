import { svelte } from "@sveltejs/vite-plugin-svelte";
import { resolve } from "path";
import { defineConfig } from "vite";
import dts from "vite-plugin-dts";
import { playersSharedSvelteSourceAliases } from "../players-shared/svelte-source-aliases.js";
import { svelteRootDir } from "../players-shared/svelte-root-dir.js";
import { preserveLegalComments } from "../players-shared/legal-comments.mjs";
import { minifyChunks } from "../players-shared/minify-chunks.mjs";

export default defineConfig({
	plugins: [
		preserveLegalComments(),
		minifyChunks(),
		svelte({
			compilerOptions: { rootDir: svelteRootDir(__dirname) },
			emitCss: false,
		}),
		dts({
			tsconfigPath: resolve(__dirname, "tsconfig.json"),
			outDirs: "dist",
			// `index.types.ts` is the types entry. `insertTypesEntry` would write a
			// re-export of `index.ts` over it, and the components `index.ts`
			// exports declare as stubs importing `svelte`, which hosts do not
			// install.
			include: [
				"index.types.ts",
				"record-caps.ts",
				"section-controller.ts",
				"section-controller-subscription.ts",
				"svelte-shims.d.ts",
			],
		}),
	],
	resolve: {
		// The floating panel compiles into this bundle from players-shared
		// source; see svelte-source-aliases.ts.
		alias: playersSharedSvelteSourceAliases(
			resolve(__dirname, "../players-shared"),
			resolve,
		),
	},
	build: {
		lib: {
			// `record-caps` is its own entry so that a module importing it loads no
			// Svelte component: the instrumentation panel's record module is unit
			// tested without a DOM.
			entry: {
				index: resolve(__dirname, "index.ts"),
				"record-caps": resolve(__dirname, "record-caps.ts"),
			},
			name: "PieSectionPlayerToolsShared",
			fileName: (_format, entryName) => `${entryName}.js`,
			formats: ["es"],
		},
		outDir: "dist",
		emptyOutDir: true,
		target: "es2020",
		minify: false,
		sourcemap: false,
		rollupOptions: {
			output: {
				format: "es",
			},
		},
	},
});
