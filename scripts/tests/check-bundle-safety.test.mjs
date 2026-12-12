import { readFileSync } from "node:fs";
import { describe, expect, test } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import {
	analyzeSpeechRuleEngineBoundary,
	findInlinedLibrariesWithoutNotice,
	findInlinedSreLocaleTables,
	findModuleSpecifiers,
	findPromiseStaticsBeyondBaseline,
	findPublishedSourcemaps,
	findUnguardedCustomElementDefines,
	findUnresolvableBrowserSpecifiers,
	hasEagerMathJax3,
	hasInlinedSpeechRuleEngine,
	hasSourceMapCommentText,
	hasSvelteDevRuntime,
	hasViteConfig,
	looksUnminified,
	newUrlTailLength,
} from "../check-bundle-safety.mjs";
import {
	LICENSED_LIBRARIES,
	findLibrariesMissingFromNotices,
	packageRootOf,
	packagesListedIn,
	renderThirdPartyNotices,
	preserveLegalComments,
} from "../../packages/players-shared/legal-comments.mjs";
import { escapeSourceMapCommentText } from "../../packages/players-shared/source-map-comment-text.mjs";
import { replaceAllSettled } from "../../packages/players-shared/promise-statics.mjs";

// Roughly the shape the toolkit CE artifact had before it was minified:
// ~40 bytes per line across tens of thousands of lines.
const unminifiedLike = `${"var someReasonablyNamedIdentifier = 1;\n".repeat(1000)}`;
// And after: one very long line.
const minifiedLike = `var a=1,b=2,c=3;${"x".repeat(30_000)}`;

describe("looksUnminified", () => {
	test("flags a large bundle made of short lines", () => {
		expect(looksUnminified(unminifiedLike)).toBe(true);
	});

	test("accepts a large bundle on very few lines", () => {
		expect(looksUnminified(minifiedLike)).toBe(false);
	});

	test("skips small files, which can be one line either way", () => {
		expect(
			looksUnminified('import"./chunks/a.js";\nexport{a as default};\n'),
		).toBe(false);
	});

	test("a preserved licence block does not make minified code look unminified", () => {
		const licence = `/*!\n${" * Copyright holder, SPDX-License-Identifier: MIT\n".repeat(600)} */\n`;
		const content = `${licence}${"x".repeat(30_000)}`;
		expect(content.split("\n").length).toBeGreaterThan(500);
		expect(looksUnminified(content)).toBe(false);
		expect(looksUnminified(`${licence}${unminifiedLike}`)).toBe(true);
	});

	test("a multi-line template literal does not make minified code look unminified", () => {
		const css = `\`${"  .rule {\n    color: red;\n  }\n".repeat(2000)}\``;
		const content = `${"x".repeat(30_000)};var s=css${css};`;
		expect(content.split("\n").length).toBeGreaterThan(5000);
		expect(looksUnminified(content)).toBe(false);
		const spaced = Array.from(
			{ length: 600 },
			(_, i) => `function fn${i}(first, second) {\n\t// adds\n\tconst total = first + second;\n\treturn total;\n}\n`,
		).join("");
		expect(looksUnminified(`${spaced}var s=${css};`)).toBe(true);
	});

	test("a minified bundle with some newlines still passes", () => {
		// Minifiers keep the odd newline (license banners, template literals).
		const content = `${"y".repeat(25_000)}\n${"z".repeat(25_000)}`;
		expect(looksUnminified(content)).toBe(false);
	});
});

describe("hasViteConfig", () => {
	const withFiles = (...names) => {
		const dir = mkdtempSync(path.join(tmpdir(), "vite-config-"));
		for (const name of names) writeFileSync(path.join(dir, name), "");
		return dir;
	};

	test("finds the shared and the browser configs a package splits its build across", () => {
		expect(hasViteConfig(withFiles("package.json", "vite.config.ts"))).toBe(true);
		expect(hasViteConfig(withFiles("vite.config.browser.ts"))).toBe(true);
		expect(hasViteConfig(withFiles("vite.config.mjs"))).toBe(true);
	});

	test("a package without one ships tsc output, which is not held to minification", () => {
		expect(hasViteConfig(withFiles("package.json", "tsconfig.json"))).toBe(false);
		expect(hasViteConfig(withFiles("vitest.config.ts"))).toBe(false);
	});
});

describe("hasInlinedSpeechRuleEngine", () => {
	test("flags the mathmaps CDN template that only exists inside SRE itself", () => {
		const content =
			"Variables.url = 'https://cdn.jsdelivr.net/npm/speech-rule-engine@' + Variables.VERSION + '/lib/mathmaps';";
		expect(hasInlinedSpeechRuleEngine(content)).toBe(true);
	});

	test("does not flag the toolkit mentioning SRE domains as config values", () => {
		// math-speech.ts documents and passes these as `domain` / `style` options,
		// so a domain name would be a false-positive marker.
		const content =
			'const domain = options.domain ?? "clearspeak"; const alt = "mathspeak";';
		expect(hasInlinedSpeechRuleEngine(content)).toBe(false);
	});

	test("does not flag merely importing the package", () => {
		expect(
			hasInlinedSpeechRuleEngine('await import("speech-rule-engine")'),
		).toBe(false);
	});
});

describe("findInlinedSreLocaleTables", () => {
	test("reads the locale of a table bundled as an object literal", () => {
		const content =
			'var e={"base/functions/algebra.min":[{locale:"base"}],"base/symbols/digits.min":[]};export{e as default};';
		expect(findInlinedSreLocaleTables(content)).toEqual(["base"]);
	});

	test("reads tables bundled as a JSON.parse string", () => {
		const content =
			'const e=JSON.parse(\'{"es/messages/alphabets.min":[],"en/rules/clearspeak_english.min":[]}\');';
		expect(findInlinedSreLocaleTables(content)).toEqual(["en", "es"]);
	});

	test("does not flag a dynamic import of a table", () => {
		expect(
			findInlinedSreLocaleTables(
				'en:()=>import("speech-rule-engine/lib/mathmaps/en.json")',
			),
		).toEqual([]);
	});
});

describe("findModuleSpecifiers", () => {
	test("reads a dynamic import as dynamic only", () => {
		expect(
			findModuleSpecifiers('let m=await import("speech-rule-engine");'),
		).toEqual({ static: [], dynamic: ["speech-rule-engine"] });
	});

	test("reads a dynamic import that carries import attributes", () => {
		expect(
			findModuleSpecifiers(
				'en:()=>import("speech-rule-engine/lib/mathmaps/en.json",{with:{type:"json"}})',
			).dynamic,
		).toEqual(["speech-rule-engine/lib/mathmaps/en.json"]);
	});

	test("reads a default import", () => {
		expect(
			findModuleSpecifiers('import sre from "speech-rule-engine";\n').static,
		).toEqual(["speech-rule-engine"]);
	});

	test("reads the minified no-space forms", () => {
		expect(
			findModuleSpecifiers(
				'import{a}from"./chunks/a.js";import*as b from"speech-rule-engine";',
			).static,
		).toEqual(["./chunks/a.js", "speech-rule-engine"]);
	});

	test("reads a subpath import", () => {
		expect(
			findModuleSpecifiers(
				'import { engineReady } from "speech-rule-engine/js/common/system";',
			).static,
		).toEqual(["speech-rule-engine/js/common/system"]);
	});

	test("reads a side-effect-only import", () => {
		expect(findModuleSpecifiers('import"./chunks/b.js";').static).toEqual([
			"./chunks/b.js",
		]);
	});

	test("reads a re-export", () => {
		expect(
			findModuleSpecifiers('export { toSpeech } from "speech-rule-engine";')
				.static,
		).toEqual(["speech-rule-engine"]);
	});

	test("ignores an export list with no source module", () => {
		expect(findModuleSpecifiers("var y=q;export{y as default};")).toEqual({
			static: [],
			dynamic: [],
		});
	});
});

describe("analyzeSpeechRuleEngineBoundary", () => {
	// The shape the toolkit's CE build emits: the entry reaches the engine chunk
	// only through `import()`, and the engine chunk imports SRE statically so it
	// can configure SRE the moment SRE evaluates.
	const toolkitShape = [
		{
			path: "Toolkit.custom-element.js",
			content:
				'import{k}from"./chunks/shared.js";const load=()=>import("./chunks/sre-engine.js");',
		},
		{
			path: "chunks/shared.js",
			content:
				'var t={en:()=>import("speech-rule-engine/lib/mathmaps/en.json",{with:{type:"json"}})};export{t as k};',
		},
		{
			path: "chunks/sre-engine.js",
			content:
				'import{k}from"./shared.js";import*as b from"speech-rule-engine";b.setupEngine(k);export{b as d};',
		},
	];

	test("accepts SRE imported statically from a lazily loaded chunk", () => {
		expect(analyzeSpeechRuleEngineBoundary(toolkitShape)).toEqual({
			issues: [],
			lazyEngineModules: ["chunks/sre-engine.js"],
			dynamicEngineImporters: [],
			tableImporters: ["chunks/shared.js"],
		});
	});

	test("accepts a static import further down a lazily loaded chain", () => {
		const result = analyzeSpeechRuleEngineBoundary([
			{ path: "entry.js", content: 'const l=()=>import("./lazy.js");' },
			{ path: "lazy.js", content: 'import"./engine.js";' },
			{ path: "engine.js", content: 'import*as b from"speech-rule-engine";' },
		]);
		expect(result.issues).toEqual([]);
		expect(result.lazyEngineModules).toEqual(["engine.js"]);
	});

	test("reports a dynamic import of SRE itself as a lazy route to it", () => {
		expect(
			analyzeSpeechRuleEngineBoundary([
				{
					path: "entry.js",
					content: 'const l=()=>import("speech-rule-engine");',
				},
			]).dynamicEngineImporters,
		).toEqual(["entry.js"]);
	});

	test("flags an entry that imports SRE statically", () => {
		expect(
			analyzeSpeechRuleEngineBoundary([
				{ path: "entry.js", content: 'import sre from "speech-rule-engine";' },
			]).issues,
		).toEqual([
			"entry.js imports speech-rule-engine statically and is an entry; only a module reached through a dynamic import may import it statically",
		]);
	});

	test("flags an engine chunk that an entry also imports statically", () => {
		const [entry, ...rest] = toolkitShape;
		const result = analyzeSpeechRuleEngineBoundary([
			{
				...entry,
				content: `import"./chunks/sre-engine.js";${entry.content}`,
			},
			...rest,
		]);
		expect(result.issues).toEqual([
			"chunks/sre-engine.js imports speech-rule-engine statically and loads eagerly with Toolkit.custom-element.js; only a module reached through a dynamic import may import it statically",
		]);
		expect(result.lazyEngineModules).toEqual([]);
	});

	test("flags a module that imports SRE statically but nothing loads", () => {
		// Two modules importing each other have no entry and no dynamic importer.
		expect(
			analyzeSpeechRuleEngineBoundary([
				{
					path: "a.js",
					content: 'import"./b.js";import*as s from"speech-rule-engine";',
				},
				{ path: "b.js", content: 'import"./a.js";' },
			]).issues,
		).toEqual([
			"a.js imports speech-rule-engine statically, but no dynamic import reaches it",
		]);
	});

	test("flags a locale table imported statically, even from a lazy chunk", () => {
		const result = analyzeSpeechRuleEngineBoundary([
			{ path: "entry.js", content: 'const l=()=>import("./lazy.js");' },
			{
				path: "lazy.js",
				content:
					'import en from"speech-rule-engine/lib/mathmaps/en.json"with{type:"json"};',
			},
		]);
		expect(result.issues).toEqual([
			"lazy.js imports a speech-rule-engine locale table statically (speech-rule-engine/lib/mathmaps/en.json); the tables must stay behind a dynamic import",
		]);
		expect(result.tableImporters).toEqual([]);
	});

	test("finds nothing in a bundle that inlined SRE and its tables", () => {
		// What a Vite bundle emits when `speech-rule-engine` is not external.
		expect(
			analyzeSpeechRuleEngineBoundary([
				{
					path: "tool.js",
					content: 'const l=()=>import("./sre-engine-x.js");',
				},
				{
					path: "sre-engine-x.js",
					content:
						'var t={en:()=>import("./en-x.js")};var sre=(()=>{/* SRE */})();',
				},
				{ path: "en-x.js", content: "var e={};export{e as default};" },
			]),
		).toEqual({
			issues: [],
			lazyEngineModules: [],
			dynamicEngineImporters: [],
			tableImporters: [],
		});
	});
});

describe("findPublishedSourcemaps", () => {
	test("flags .map files in published output", () => {
		expect(
			findPublishedSourcemaps([
				"packages/assessment-toolkit/dist/index.js",
				"packages/assessment-toolkit/dist/index.js.map",
				"packages/theme/dist/a.d.ts",
			]),
		).toEqual(["packages/assessment-toolkit/dist/index.js.map"]);
	});

	test("passes when no maps are published", () => {
		expect(
			findPublishedSourcemaps(["packages/assessment-toolkit/dist/index.js"]),
		).toEqual([]);
	});
});

describe("hasSvelteDevRuntime", () => {
	test("flags the Array patch Svelte's dev runtime installs", () => {
		// Minified shape of `init_array_prototype_warnings` from a DEV build.
		const content =
			"function R8(){let{prototype:J,__svelte_cleanup:Q}=Array;if(Q)Q();J.indexOf=W;Array.__svelte_cleanup=()=>{J.indexOf=X}}";
		expect(hasSvelteDevRuntime(content)).toBe(true);
	});

	test("passes production Svelte, where the DEV branch is gone", () => {
		const content =
			'if(ZQ(W))W[s7]=void 0}function u(J=""){return document.createTextNode(J)}';
		expect(hasSvelteDevRuntime(content)).toBe(false);
	});
});

describe("findUnguardedCustomElementDefines", () => {
	test("flags the define Svelte emits for a component that names its tag", () => {
		const content =
			'var r=class extends HTMLElement{};customElements.define("pie-tool-ruler",Ot(r,{},[],[]));';
		expect(findUnguardedCustomElementDefines(content)).toEqual([
			"pie-tool-ruler",
		]);
	});

	test("flags the single-quoted form", () => {
		expect(
			findUnguardedCustomElementDefines(
				"customElements.define('pie-item-scope', $.create_custom_element(S, {}, [], []));",
			),
		).toEqual(["pie-item-scope"]);
	});

	test("passes a define the same tag's customElements.get guards", () => {
		expect(
			findUnguardedCustomElementDefines(
				'customElements.get("pie-nds-icon-button")||customElements.define("pie-nds-icon-button",n);',
			),
		).toEqual([]);
	});

	test("does not accept a guard for a different tag", () => {
		expect(
			findUnguardedCustomElementDefines(
				'customElements.get("pie-a")||customElements.define("pie-a",a);customElements.define("pie-b",b);',
			),
		).toEqual(["pie-b"]);
	});

	test("passes the guard plugin's helper, whose define takes a variable tag", () => {
		const content =
			'Ot(r,{},[],[]);e("pie-tool-ruler",r);function e(t,n){customElements.get(t)||customElements.define(t,n)}';
		expect(findUnguardedCustomElementDefines(content)).toEqual([]);
	});
});

describe("newUrlTailLength", () => {
	test("counts the characters after the first `new URL`", () => {
		expect(newUrlTailLength('let u=new URL("./w.js",import.meta.url);')).toBe(
			'("./w.js",import.meta.url);'.length,
		);
	});

	test("measures from the first of several, where the filter's backtracking starts", () => {
		const content = 'new URL(a).href;f();new URL("./w.js",import.meta.url)';
		expect(newUrlTailLength(content)).toBe(content.length - "new URL".length);
	});

	test("matches the whitespace the filter's `\\s+` allows", () => {
		expect(newUrlTailLength("x=new\n\tURL(y)")).toBe("(y)".length);
	});

	test("is 0 without a `new URL`, however large the module", () => {
		expect(
			newUrlTailLength(`URL.createObjectURL(b);${"x".repeat(5_000_000)}`),
		).toBe(0);
	});
});

describe("source-map comment text", () => {
	// The literal es-module-shims appends to the sources it rewrites.
	const shimLiteral = "o0=`\n//# sourceMappingURL=`,K0=1";

	test("flags the text source-map-loader strips, inside a literal too", () => {
		expect(hasSourceMapCommentText(shimLiteral)).toBe(true);
		expect(hasSourceMapCommentText("/*# sourceMappingURL=a.map */")).toBe(true);
		expect(hasSourceMapCommentText("//@ sourceMappingURL=a.map")).toBe(true);
	});

	test("accepts code that only names the property or escapes the regex", () => {
		expect(hasSourceMapCommentText("m.sourceMappingURL=u")).toBe(false);
		expect(
			hasSourceMapCommentText("s.replace(/\\/\\/# sourceMappingURL=.*$/m,'')"),
		).toBe(false);
	});

	test("escaping keeps the runtime string and clears the check", () => {
		const literal = "`\n//# sourceMappingURL=`";
		const escaped = escapeSourceMapCommentText(literal);
		expect(hasSourceMapCommentText(escaped)).toBe(false);
		expect(new Function(`return ${escaped}`)()).toBe(
			new Function(`return ${literal}`)(),
		);
	});
});

describe("hasEagerMathJax3", () => {
	const setup =
		'typeof MathJax<"u"&&MathJax.loader&&MathJax.loader.preLoad("[tex]/ams")';

	test("flags MathJax 3 exported as the renderer", () => {
		expect(
			hasEagerMathJax3(`${setup};export{rz as _dll_pie_lib__math_rendering};`),
		).toBe(true);
	});

	test("accepts MathJax 3 behind the deferred factory, minified or not", () => {
		expect(
			hasEagerMathJax3(
				`function k(){${setup}}export{j as evaluateMathRenderingModule};`,
			),
		).toBe(false);
		expect(
			hasEagerMathJax3(
				`function k() {\n  ${setup};\n}\nexport {\n  kW as evaluateMathRenderingModule\n};\n`,
			),
		).toBe(false);
	});

	test("accepts a chunk without MathJax 3", () => {
		expect(hasEagerMathJax3('export{a as renderMath};')).toBe(false);
	});
});

describe("findUnresolvableBrowserSpecifiers", () => {
	test("accepts relative imports, static and dynamic", () => {
		expect(
			findUnresolvableBrowserSpecifiers(
				'import { a } from "./chunks/a.js";import("../b.js");export * from "./c.js";',
			),
		).toEqual([]);
	});

	test("flags a bare package and an absolute URL", () => {
		expect(
			findUnresolvableBrowserSpecifiers(
				'import "@pie-players/pie-default-tool-loaders";import("https://cdn.example/x.js");',
			),
		).toEqual(["@pie-players/pie-default-tool-loaders", "https://cdn.example/x.js"]);
	});

	test("skips text in a template literal and specifiers the policy allows", () => {
		const content =
			'const s=`import "${r.s}"`;console.error(`Load it: import "canvas.js"`);';
		expect(findUnresolvableBrowserSpecifiers(content)).toEqual(["canvas.js"]);
		expect(findUnresolvableBrowserSpecifiers(content, ["canvas.js"])).toEqual([]);
	});
});

describe("findPromiseStaticsBeyondBaseline", () => {
	test("reports statics a host's replacement Promise can lack", () => {
		expect(
			findPromiseStaticsBeyondBaseline(
				"await Promise.allSettled(a);Promise.any(b);globalThis.Promise.withResolvers()",
			),
		).toEqual(["allSettled", "any", "withResolvers"]);
	});

	test("accepts the baseline statics and the prototype", () => {
		expect(
			findPromiseStaticsBeyondBaseline(
				"Promise.all(a);Promise.race(b);Promise.resolve();Promise.reject(e);Promise.prototype.then",
			),
		).toEqual([]);
	});

	test("ignores identifiers that end in Promise", () => {
		expect(
			findPromiseStaticsBeyondBaseline("this.disposePromise.finally(f);initPromise.any"),
		).toEqual([]);
	});
});

describe("replaceAllSettled", () => {
	const minified =
		"async function r(a){let T=await Promise.allSettled(a.map(D=>D()));return T}";

	test("clears the check on a minified call", () => {
		expect(
			findPromiseStaticsBeyondBaseline(replaceAllSettled(minified)),
		).toEqual([]);
	});

	test("settles as Promise.allSettled does on a Promise without it", async () => {
		const inputs = () => [
			Promise.resolve(1),
			Promise.reject(new Error("no")),
			2,
		];
		const expected = await Promise.allSettled(inputs());
		const allSettled = Promise.allSettled;
		delete Promise.allSettled;
		try {
			const run = new Function(
				"a",
				`return ${replaceAllSettled("Promise.allSettled(a)")}`,
			);
			expect(await run(inputs())).toEqual(expected);
		} finally {
			Promise.allSettled = allSettled;
		}
	});
});

describe("licence notices", () => {
	const dompurifyBody =
		"cfg.ADD_DATA_URI_TAGS;cfg.FORBID_CONTENTS;cfg.USE_PROFILES;";
	const mathliveBody = "class MathfieldElement{};window.mathVirtualKeyboard;";

	test("flags an inlined library whose notice was stripped", () => {
		expect(findInlinedLibrariesWithoutNotice(dompurifyBody)).toEqual([
			"DOMPurify",
		]);
	});

	test("accepts the same library with its notice", () => {
		expect(
			findInlinedLibrariesWithoutNotice(
				`/*! @license DOMPurify 3.4.17 | Apache-2.0 */${dompurifyBody}`,
			),
		).toEqual([]);
	});

	test("does not take a lone config key for the library", () => {
		expect(findInlinedLibrariesWithoutNotice("cfg.ADD_DATA_URI_TAGS")).toEqual(
			[],
		);
	});

	const mathliveChunk = {
		moduleIds: ["/repo/node_modules/.bun/mathlive@0.109.0/node_modules/mathlive/mathlive.mjs"],
	};

	test("the plugin writes the banner of a library with no upstream notice", () => {
		const out = preserveLegalComments().renderChunk(mathliveBody, mathliveChunk);
		expect(out.code.startsWith("/*! @license MathLive | MIT")).toBe(true);
		expect(
			preserveLegalComments().renderChunk(out.code, mathliveChunk),
		).toBeNull();
		expect(findInlinedLibrariesWithoutNotice(out.code)).toEqual([]);
	});

	test("the plugin judges a chunk by its module ids, not its text", () => {
		// A split MathJax chunk, such as a font table, keeps none of the strings the
		// library's main chunk carries.
		const out = preserveLegalComments().renderChunk("c.dynamicSetup(\"\",\"latin-b\",{})", {
			moduleIds: [
				"\0/repo/node_modules/.bun/@mathjax+src@4.0.0/node_modules/@mathjax/src/mjs/output/fonts/latin-b.js?commonjs",
			],
		});
		expect(out.code.startsWith("/*! @license MathJax")).toBe(true);
		expect(
			preserveLegalComments().renderChunk(mathliveBody, {
				moduleIds: ["/repo/packages/x/src/index.ts"],
			}),
		).toBeNull();
	});

	test("the dist check recognises a split MathJax chunk without its notice", () => {
		expect(
			findInlinedLibrariesWithoutNotice("c.dynamicSetup(\"\",\"latin-b\",{})"),
		).toEqual(["MathJax"]);
	});

	test("the plugin leaves a notice upstream owns to the bundler", () => {
		expect(
			preserveLegalComments().renderChunk(dompurifyBody, {
				moduleIds: ["/repo/node_modules/dompurify/dist/purify.es.mjs"],
			}),
		).toBeNull();
	});

	test("finds the package root below the last node_modules segment", () => {
		expect(
			packageRootOf("/r/node_modules/.bun/svelte@5.1.0/node_modules/svelte/src/index.js"),
		).toBe("/r/node_modules/.bun/svelte@5.1.0/node_modules/svelte");
		expect(
			packageRootOf("/r/node_modules/@cortex-js/compute-engine/dist/a.js"),
		).toBe("/r/node_modules/@cortex-js/compute-engine");
		expect(packageRootOf("/r/packages/x/src/index.ts")).toBeNull();
	});

	const fakeFs = (files, dirs) => ({
		readFile: (file) => files[file] ?? readFileSync(file, "utf8"),
		readDir: (dir) => dirs[dir],
		exists: (file) => file in files,
	});

	test("the notices file holds each package's licence text, and none of this suite's", () => {
		const reader = fakeFs(
			{
				"/n/node_modules/svelte/package.json": JSON.stringify({ name: "svelte", version: "5.1.0", license: "MIT" }),
				"/n/node_modules/svelte/LICENSE.md": "Copyright (c) 2016 Svelte contributors\n",
				"/n/node_modules/complex.js/package.json": JSON.stringify({ name: "complex.js", version: "2.4.2", license: { type: "MIT" } }),
				"/n/node_modules/@pie-players/pie-context/package.json": JSON.stringify({ name: "@pie-players/pie-context", version: "1.0.0" }),
			},
			{
				"/n/node_modules/svelte": ["package.json", "LICENSE.md", "README.md"],
				"/n/node_modules/complex.js": ["package.json"],
				"/n/node_modules/@pie-players/pie-context": ["package.json", "LICENSE"],
			},
		);
		const files = (...names) => names.map((name) => `/n/node_modules/${name}/index.js`);
		const text = renderThirdPartyNotices(
			files("svelte", "complex.js", "@pie-players/pie-context", "svelte"),
			reader,
		);
		expect(text.indexOf("complex.js 2.4.2")).toBeLessThan(text.indexOf("svelte 5.1.0"));
		expect(text).toContain("Copyright (c) 2016 Svelte contributors");
		expect(text).toContain("License: MIT");
		expect(text).toContain("ships no licence file");
		expect(text).not.toContain("pie-context");
		expect(text.match(/svelte 5\.1\.0/g)).toHaveLength(1);
		expect(packagesListedIn(text)).toEqual(["complex.js", "svelte"]);
		expect(
			renderThirdPartyNotices(files("@pie-players/pie-context"), reader),
		).toBeNull();
	});

	test("a package that pre-bundles a library brings that library's licence", () => {
		const embedding =
			"/r/node_modules/@pie-element/shared-math-rendering-mathjax/dist/browser/arrows.js";
		const text = renderThirdPartyNotices([embedding], fakeFs({}, {}));
		expect(packagesListedIn(text)).toEqual(["mathjax", "speech-rule-engine"]);
		expect(text).toContain("Apache License");
		expect(findLibrariesMissingFromNotices("c.dynamicSetup(\"\",\"x\",{})", text)).toEqual([]);
		expect(
			preserveLegalComments().renderChunk("c.dynamicSetup(\"\",\"x\",{})", {
				moduleIds: [embedding],
			}).code,
		).toStartWith("/*! @license MathJax");
	});

	test("the dist check needs every inlined library in the nearest notices file", () => {
		const svelteCode = 'throw new Error("https://svelte.dev/e/lifecycle_outside_component")';
		expect(
			findLibrariesMissingFromNotices(svelteCode, null).map((library) => library.name),
		).toEqual(["Svelte"]);
		expect(
			findLibrariesMissingFromNotices(
				`${svelteCode};${"cfg.ADD_DATA_URI_TAGS;cfg.FORBID_CONTENTS;cfg.USE_PROFILES;"}`,
				`intro\n\n${"=".repeat(72)}\n\nsvelte 5.1.0\nLicense: MIT\n\ntext`,
			).map((library) => library.name),
		).toEqual(["DOMPurify"]);
	});

	test("every banner satisfies its own notice pattern", () => {
		for (const library of LICENSED_LIBRARIES) {
			if (library.banner)
				expect(library.notice.test(library.banner)).toBe(true);
		}
	});
});
