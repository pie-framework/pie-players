import { describe, expect, test } from "bun:test";
import {
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import {
	analyzePackage,
	scanDeclarationImports,
	scanScriptImports,
	scanSourceImports,
	scanStylesheetImports,
	sourceLocation,
} from "../lib/package-import-graph.mjs";

function createPackage(files) {
	const dir = mkdtempSync(path.join(tmpdir(), "pie-import-graph-"));
	for (const [relPath, content] of Object.entries(files)) {
		const absPath = path.join(dir, relPath);
		mkdirSync(path.dirname(absPath), { recursive: true });
		writeFileSync(absPath, content);
	}
	return dir;
}

const codes = (findings) => findings.map((finding) => finding.code).sort();

describe("scanScriptImports", () => {
	test("finds static, dynamic and required specifiers", () => {
		const specifiers = scanScriptImports(
			[
				'import a from "static-dep";',
				'import "side-effect";',
				'export * from "./local.js";',
				'export { x } from "re-export";',
				'const lazy = () => import("lazy-dep");',
				'const c = require("cjs-dep");',
			].join("\n"),
		);
		expect(specifiers).toEqual([
			{ specifier: "static-dep", kind: "static" },
			{ specifier: "side-effect", kind: "static" },
			{ specifier: "./local.js", kind: "static" },
			{ specifier: "re-export", kind: "static" },
			{ specifier: "lazy-dep", kind: "dynamic" },
			{ specifier: "cjs-dep", kind: "require" },
		]);
	});

	test("finds the relative files located with new URL(…, import.meta.url)", () => {
		expect(
			scanScriptImports(
				[
					'new Worker(new URL("./assets/worker.js", import.meta.url), { type: "module" });',
					"const wasm = new URL('../engine.wasm', import.meta.url);",
					'const remote = new URL("https://cdn.example/x.js", import.meta.url);',
				].join("\n"),
			),
		).toEqual([
			{ specifier: "./assets/worker.js", kind: "asset-url" },
			{ specifier: "../engine.wasm", kind: "asset-url" },
		]);
	});

	test("ignores specifiers in comments, strings and template literals", () => {
		const specifiers = scanScriptImports(
			[
				'// import "in-comment";',
				'/* import("in-block") */',
				'const s = \'import("in-string")\';',
				"const t = `import x from \"${url}\"`;",
				'import real from "real-dep";',
				"import(`${base}/chunk.js`);",
			].join("\n"),
		);
		expect(specifiers.map((entry) => entry.specifier)).toEqual(["real-dep"]);
	});
});

describe("scanDeclarationImports", () => {
	test("keeps type-only imports and import types", () => {
		const specifiers = scanDeclarationImports(
			[
				'/// <reference types="node" />',
				'import type { A } from "type-only";',
				'import { type B, C } from "mixed";',
				'export type { D } from "type-reexport";',
				'export * from "./sub.js";',
				'type T = import("import-type").Bar;',
				'// import "in-comment";',
			].join("\n"),
		);
		expect(specifiers).toEqual([
			{ specifier: "type-only", kind: "type" },
			{ specifier: "mixed", kind: "type" },
			{ specifier: "type-reexport", kind: "type" },
			{ specifier: "./sub.js", kind: "type" },
			{ specifier: "import-type", kind: "type" },
			{ specifier: "node", kind: "reference-types" },
		]);
	});
});

describe("scanDeclarationImports with module declarations", () => {
	const augmentation = [
		'import "svelte";',
		'declare module "svelte" {',
		"\texport interface Extra {}",
		"}",
	].join("\n");

	test("leaves a declare module out by default", () => {
		expect(scanDeclarationImports(augmentation)).toEqual([
			{ specifier: "svelte", kind: "type" },
		]);
	});

	test("names the module a declare module augments when asked", () => {
		expect(
			scanDeclarationImports(augmentation, "index.d.ts", {
				moduleDeclarations: true,
			}),
		).toEqual([
			{ specifier: "svelte", kind: "type" },
			{ specifier: "svelte", kind: "declare-module" },
		]);
	});
});

describe("scanScriptImports with a hashbang", () => {
	test("reads the imports of a script that starts with one", () => {
		expect(
			scanScriptImports('#!/usr/bin/env node\nimport "./run.mjs";\n').map(
				(entry) => entry.specifier,
			),
		).toEqual(["./run.mjs"]);
	});
});

describe("scanSourceImports", () => {
	const kinds = (entries) =>
		entries.map(({ specifier, kind }) => `${kind} ${specifier}`);

	test("names every import form once, by kind", () => {
		const code = [
			'import { a } from "static-from";',
			'import "side-effect";',
			'import type { B } from "type-only";',
			'import { type C } from "inline-type";',
			'export { d } from "re-export";',
			'export type { E } from "type-re-export";',
			'const lazy = await import("dynamic");',
			'const json = await import("./data.json", { with: { type: "json" } });',
			'const cjs = require("required");',
			'const where = require.resolve("resolved");',
			'import legacy = require("import-equals");',
			'type F = import("import-type").F;',
		].join("\n");
		expect(kinds(scanSourceImports(code, "module.ts"))).toEqual([
			"static static-from",
			"static side-effect",
			"type type-only",
			"static inline-type",
			"static re-export",
			"type type-re-export",
			"dynamic dynamic",
			"dynamic ./data.json",
			"require required",
			"require resolved",
			"require import-equals",
			"type import-type",
		]);
	});

	test("ignores specifiers in comments and strings", () => {
		const code = [
			'// import "in-line-comment";',
			'/* import { x } from "in-block-comment"; */',
			"const hint = 'import \"in-a-string\";';",
			'const fixture = `export * from "in-a-template";`;',
			'import "real";',
		].join("\n");
		expect(kinds(scanSourceImports(code, "module.js"))).toEqual([
			"static real",
		]);
	});

	test("reads each script block of a Svelte component, and no markup", () => {
		const code = [
			'<script module lang="ts">',
			'\texport { shared } from "module-block";',
			"</script>",
			'<script lang="ts" generics="T extends Record<string, unknown>">',
			'\timport Child from "./Child.svelte";',
			"</script>",
			'<pre>import { sample } from "in-markup";</pre>',
		].join("\n");
		const entries = scanSourceImports(code, "Widget.svelte");
		expect(kinds(entries)).toEqual([
			"static module-block",
			"static ./Child.svelte",
		]);
		for (const { specifier, start } of entries) {
			expect(code.slice(start + 1, start + 1 + specifier.length)).toBe(
				specifier,
			);
		}
		expect(sourceLocation(code, entries[1].start)).toBe("5:20");
	});

	const expectLocated = (code, entries) => {
		for (const { specifier, start } of entries) {
			expect(code.slice(start + 1, start + 1 + specifier.length)).toBe(
				specifier,
			);
		}
	};

	// Svelte ends a script block at `</script`, optional whitespace and `>`.
	test.each([
		["</script >", "</script >"],
		["</script\\n>", "</script\n>"],
		["</script\\t\\n >", "</script\t\n >"],
	])("reads a Svelte script block closed by %s", (_, closing) => {
		const code = `<script lang="ts">\n\timport pad from "left-pad";\n${closing}\n<p>{pad}</p>\n`;
		const entries = scanSourceImports(code, "Probe.svelte");
		expect(kinds(entries)).toEqual(["static left-pad"]);
		expectLocated(code, entries);
	});

	// Svelte takes `<Script>` for a component, but reading one errs on the side
	// of a reported import, as the whole-file scan before this one did.
	test.each(["SCRIPT", "Script"])(
		"reads a <%s> block, whatever the tag's letter case",
		(tag) => {
			const code = `<${tag} lang="ts">\n\timport pad from "left-pad";\n</${tag}>\n`;
			const entries = scanSourceImports(code, "Probe.svelte");
			expect(kinds(entries)).toEqual(["static left-pad"]);
			expectLocated(code, entries);
		},
	);

	test("reads no markup or style beside a block closed by </script >", () => {
		const code = [
			'<script module lang="ts">',
			'\texport { shared } from "module-block";',
			"</script >",
			'<pre>import { sample } from "in-markup";</pre>',
			'<style>/* import x from "in-style"; */ @import "in-style.css";</style>',
			'<script lang="ts">',
			'\timport Child from "./Child.svelte";',
			"</script>",
		].join("\n");
		const entries = scanSourceImports(code, "Widget.svelte");
		expect(kinds(entries)).toEqual([
			"static module-block",
			"static ./Child.svelte",
		]);
		expectLocated(code, entries);
	});

	test("locates each specifier's string literal", () => {
		const code = 'import a from "a";\n\tconst b = await import("b");\n';
		expect(
			scanSourceImports(code, "module.ts").map(({ start }) =>
				sourceLocation(code, start),
			),
		).toEqual(["1:15", "2:25"]);
	});
});

describe("repository scripts", () => {
	// Scripts once found imports with visitors and patterns of their own, and
	// each missed different forms. These two read something other than the
	// specifiers: an export surface, and the names an index re-exports.
	const OWN_VISITORS = new Set([
		"scripts/lib/api-exports.mjs",
		"scripts/lib/custom-elements-manifest.mjs",
		"scripts/lib/package-import-graph.mjs",
	]);
	const REPO = path.join(import.meta.dir, "..", "..");
	const sources = ["scripts", "scripts/lib", "scripts/preloaded-player"]
		.flatMap((dir) =>
			readdirSync(path.join(REPO, dir))
				.filter((name) => /\.(?:mjs|ts)$/.test(name))
				.map((name) => `${dir}/${name}`),
		)
		.filter((file) => !OWN_VISITORS.has(file));

	test.each(sources)("%s walks no import declarations of its own", (file) => {
		expect(readFileSync(path.join(REPO, file), "utf8")).not.toMatch(
			/\bts\.isImportDeclaration\(/,
		);
	});
});

describe("scanStylesheetImports", () => {
	test("reads @import and skips commented ones", () => {
		expect(
			scanStylesheetImports(
				'@import "css-dep/tokens.css";\n/* @import "old.css"; */\n@import url("other.css");',
			).map((entry) => entry.specifier),
		).toEqual(["css-dep/tokens.css", "other.css"]);
	});
});

const MANIFEST = {
	name: "@pie-players/fixture",
	exports: {
		".": { types: "./dist/index.d.ts", import: "./dist/index.js" },
		"./browser": {
			types: "./dist/browser.d.ts",
			import: "./dist/browser/entry.js",
		},
	},
};

const FILES = {
	"dist/index.js":
		'import "used-dep";\nexport * from "./chunk.js";\nexport const lazy = () => import("lazy-dep");\n',
	"dist/chunk.js": 'import { x } from "peer-dep";\nexport const y = x;\n',
	"dist/index.d.ts":
		'import type { T } from "types-dep";\nexport type { T };\nexport * from "./chunk.js";\n',
	"dist/chunk.d.ts": "export declare const y: number;\n",
	"dist/browser.d.ts": "export {};\n",
	"dist/browser/entry.js": "export const bundled = 1;\n",
};

const DEPENDENCIES = {
	"used-dep": "^1.0.0",
	"lazy-dep": "^1.0.0",
	"types-dep": "^1.0.0",
};

describe("analyzePackage", () => {
	test("accepts a package whose imports are all declared and reachable", () => {
		const dir = createPackage(FILES);
		expect(
			analyzePackage({
				dir,
				pkg: {
					...MANIFEST,
					dependencies: DEPENDENCIES,
					peerDependencies: { "peer-dep": "^1.0.0" },
				},
				allowed: { typeOnly: ["types-dep"] },
			}),
		).toEqual([]);
	});

	test("follows a worker located with new URL and checks its imports", () => {
		const dir = createPackage({
			...FILES,
			"dist/chunk.js":
				'import { x } from "peer-dep";\nexport const worker = () => new Worker(new URL("./assets/worker.js", import.meta.url), { type: "module" });\nexport const y = x;\n',
			"dist/assets/worker.js": 'import "worker-only-dep";\n',
		});
		const findings = analyzePackage({
			dir,
			pkg: {
				...MANIFEST,
				dependencies: DEPENDENCIES,
				peerDependencies: { "peer-dep": "^1.0.0" },
			},
			allowed: { typeOnly: ["types-dep"] },
		});
		expect(codes(findings)).toEqual(["phantom-import"]);
		expect(findings[0].message).toContain("worker-only-dep");
	});

	test("catches a phantom import in a chunk and in a dynamic import", () => {
		const dir = createPackage({
			...FILES,
			"dist/chunk.js":
				'import { x } from "peer-dep";\nimport("ghost-dep/deep");\nexport const y = x;\n',
		});
		const findings = analyzePackage({
			dir,
			pkg: {
				...MANIFEST,
				dependencies: DEPENDENCIES,
				peerDependencies: { "peer-dep": "^1.0.0" },
			},
			allowed: { typeOnly: ["types-dep"] },
		});
		expect(codes(findings)).toEqual(["phantom-import"]);
		expect(findings[0].message).toContain('"ghost-dep/deep"');
	});

	test("does not read a phantom import from a comment or a string", () => {
		const dir = createPackage({
			...FILES,
			"dist/chunk.js":
				'// import "ghost-dep";\nconst hint = \'import("ghost-dep")\';\nexport const y = hint;\n',
		});
		expect(
			analyzePackage({
				dir,
				pkg: {
					...MANIFEST,
					dependencies: DEPENDENCIES,
				},
				allowed: { typeOnly: ["types-dep"] },
			}),
		).toEqual([]);
	});

	test("reports a dependency only the declarations name apart from one nothing names", () => {
		const dir = createPackage(FILES);
		const findings = analyzePackage({
			dir,
			pkg: {
				...MANIFEST,
				dependencies: { ...DEPENDENCIES, "orphan-dep": "^1.0.0" },
				peerDependencies: { "peer-dep": "^1.0.0" },
			},
		});
		expect(codes(findings)).toEqual([
			"type-only-dependency",
			"unreachable-dependency",
		]);
		expect(
			findings.find((finding) => finding.code === "type-only-dependency")
				.message,
		).toContain('"types-dep"');
		expect(
			findings.find((finding) => finding.code === "unreachable-dependency")
				.message,
		).toContain('"orphan-dep"');
	});

	test("excuses a listed type-only or unreachable dependency", () => {
		const dir = createPackage(FILES);
		expect(
			analyzePackage({
				dir,
				pkg: {
					...MANIFEST,
					dependencies: { ...DEPENDENCIES, "orphan-dep": "^1.0.0" },
					peerDependencies: { "peer-dep": "^1.0.0" },
				},
				allowed: { typeOnly: ["types-dep"], unreachable: ["orphan-dep"] },
			}),
		).toEqual([]);
	});

	test("fails an allowance that excuses nothing", () => {
		const dir = createPackage(FILES);
		const findings = analyzePackage({
			dir,
			pkg: {
				...MANIFEST,
				dependencies: DEPENDENCIES,
				peerDependencies: { "peer-dep": "^1.0.0" },
			},
			allowed: {
				// "used-dep" is imported by a script, so it is no longer type-only.
				typeOnly: ["types-dep", "used-dep"],
				unreachable: ["lazy-dep"],
				undeclaredNpm: ["https://esm.run/lib"],
			},
		});
		expect(codes(findings)).toEqual([
			"stale-allowance",
			"stale-allowance",
			"stale-allowance",
		]);
		expect(findings.map((finding) => finding.message).join("\n")).toContain(
			'"https://esm.run/lib" in allowedUndeclaredRuntimeImports.npm',
		);
	});

	test("counts only files reachable from the manifest", () => {
		const dir = createPackage({
			...FILES,
			"dist/unlisted.js": 'import "ghost-dep";\nimport "orphan-dep";\n',
		});
		const findings = analyzePackage({
			dir,
			pkg: {
				...MANIFEST,
				dependencies: { ...DEPENDENCIES, "orphan-dep": "^1.0.0" },
				peerDependencies: { "peer-dep": "^1.0.0" },
			},
			allowed: { typeOnly: ["types-dep"] },
		});
		expect(codes(findings)).toEqual(["unreachable-dependency"]);
	});

	test("satisfies a type import with its @types package", () => {
		const dir = createPackage({
			...FILES,
			"dist/index.d.ts": 'import type { T } from "types-dep";\nexport type { T };\n',
		});
		const findings = analyzePackage({
			dir,
			pkg: {
				...MANIFEST,
				dependencies: {
					"used-dep": "^1.0.0",
					"lazy-dep": "^1.0.0",
					"@types/types-dep": "^1.0.0",
				},
				peerDependencies: { "peer-dep": "^1.0.0" },
			},
		});
		expect(codes(findings)).toEqual([]);
	});

	test("reports a declaration naming a package the manifest does not declare", () => {
		const dir = createPackage({
			...FILES,
			"dist/index.d.ts": 'import type { T } from "ghost-types";\nexport type { T };\n',
		});
		const findings = analyzePackage({
			dir,
			pkg: {
				...MANIFEST,
				dependencies: { "used-dep": "^1.0.0", "lazy-dep": "^1.0.0" },
				peerDependencies: { "peer-dep": "^1.0.0" },
			},
		});
		expect(codes(findings)).toEqual(["phantom-type-import"]);
	});

	test("holds the browser build to no bare imports, declared or not", () => {
		const dir = createPackage({
			...FILES,
			"dist/browser/entry.js":
				'import "used-dep";\nimport("https://esm.run/lib");\nexport const bundled = 1;\n',
		});
		const pkg = {
			...MANIFEST,
			dependencies: DEPENDENCIES,
			peerDependencies: { "peer-dep": "^1.0.0" },
		};
		const strict = analyzePackage({
			dir,
			pkg,
			allowed: { typeOnly: ["types-dep"] },
		});
		expect(codes(strict)).toEqual(["browser-bare-import", "browser-bare-import"]);
		expect(
			analyzePackage({
				dir,
				pkg,
				allowed: {
					typeOnly: ["types-dep"],
					undeclaredBrowser: ["used-dep", "https://esm.run/lib"],
				},
			}),
		).toEqual([]);
	});

	test("takes the npm and browser allowlists separately", () => {
		const dir = createPackage({
			...FILES,
			"dist/chunk.js":
				'import { x } from "peer-dep";\nimport("https://esm.run/lib");\nexport const y = x;\n',
		});
		const pkg = {
			...MANIFEST,
			dependencies: DEPENDENCIES,
			peerDependencies: { "peer-dep": "^1.0.0" },
		};
		expect(
			codes(
				analyzePackage({
					dir,
					pkg,
					allowed: {
						typeOnly: ["types-dep"],
						undeclaredBrowser: ["https://esm.run/lib"],
					},
				}),
			),
		).toEqual(["phantom-import"]);
		expect(
			analyzePackage({
				dir,
				pkg,
				allowed: {
					typeOnly: ["types-dep"],
					undeclaredNpm: ["https://esm.run/lib"],
				},
			}),
		).toEqual([]);
	});

	test("follows a declaration's .js specifier to the .d.ts, not the script beside it", () => {
		const dir = createPackage({
			...FILES,
			"dist/chunk.d.ts":
				'import type { P } from "peer-dep";\nexport declare const y: P;\n',
			"dist/chunk.js": "export const y = 1;\n",
		});
		const findings = analyzePackage({
			dir,
			pkg: {
				...MANIFEST,
				dependencies: { ...DEPENDENCIES, "peer-dep": "^1.0.0" },
			},
			allowed: { typeOnly: ["types-dep"] },
		});
		expect(codes(findings)).toEqual(["type-only-dependency"]);
	});

	test("reports a relative import that resolves to no shipped file", () => {
		const dir = createPackage({
			...FILES,
			"dist/chunk.js": 'import { x } from "peer-dep";\nexport * from "./gone.js";\n',
		});
		const findings = analyzePackage({
			dir,
			pkg: {
				...MANIFEST,
				dependencies: DEPENDENCIES,
				peerDependencies: { "peer-dep": "^1.0.0" },
			},
			allowed: { typeOnly: ["types-dep"] },
		});
		expect(codes(findings)).toEqual(["dangling-import"]);
	});
});
