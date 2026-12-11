import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
	applyPiePatches,
	bridgeColourHooks,
	updateProvenance,
} from "../sync-nds-icon-button.mjs";

const vendorDir = resolve(
	import.meta.dir,
	"../../packages/players-shared/src/components/vendor/nds",
);

const built = `
function defineElement(tagName) { return (c) => c; }
class NdsIconButton {
	get buttonClasses() { return ["nds-icon-button", \`nds-icon-button--\${this.variant}\`]; }
	render() {
		return b\`
      <style>
        nds-icon-button {
          display: inline-block;
        }
        .nds-icon-button { display: inline-flex; }
      </style>\`;
	}
}
NdsIconButton = __decorate([defineElement("nds-icon-button")], NdsIconButton);
`;

describe("applyPiePatches", () => {
	test("renames the registered tag and its element selector, not the BEM classes", () => {
		const patched = applyPiePatches(built);
		expect(patched).toContain('defineElement("pie-nds-icon-button")');
		expect(patched).toMatch(/\spie-nds-icon-button \{\n\s+display: inline-block;/);
		expect(patched).toContain('["nds-icon-button", `nds-icon-button--');
		expect(patched).toContain(".nds-icon-button { display: inline-flex; }");
	});

	test("fails when upstream moved the define call", () => {
		const moved = built.replace('defineElement("nds-icon-button")', "defineElement(TAG)");
		expect(() => applyPiePatches(moved)).toThrow(/define decorator/);
	});

	test("fails when upstream dropped the element selector", () => {
		const moved = built.replace("nds-icon-button {\n", ":host {\n");
		expect(() => applyPiePatches(moved)).toThrow(/element selector/);
	});
});

// Upstream's colour reads, as many of each as its styles make.
const colourReads = (counts = {}) =>
	Object.entries({
		"--color-interactive-blue, #146eb3": 11,
		"--color-primary-white, #ffffff": 9,
		"--color-primary-black, #000000": 8,
		"--color-new-gray, #f3f5f7": 3,
		"--color-focus-blue, #2b87ff": 1,
		"--color-website-red, #cf3a4e": 1,
		...counts,
	})
		.flatMap(([read, n]) => Array(n).fill(`color: var(${read});`))
		.join("\n");

describe("bridgeColourHooks", () => {
	test("puts each hook's fallback through --pie-* tokens ahead of upstream's literal", () => {
		const bridged = bridgeColourHooks(colourReads());
		expect(bridged).toContain(
			"var(--color-interactive-blue, var(--pie-button-color, var(--pie-text, #146eb3)))",
		);
		expect(bridged).toContain(
			"var(--color-primary-white, var(--pie-button-bg, var(--pie-white, #ffffff)))",
		);
		expect(bridged).toContain(
			"var(--color-primary-black, var(--pie-text, #000000))",
		);
		expect(bridged).toContain(
			"var(--color-new-gray, var(--pie-background-dark, #f3f5f7))",
		);
		expect(bridged).toContain(
			"var(--color-focus-blue, var(--pie-button-focus-outline, #2b87ff))",
		);
		expect(bridged).toContain("var(--color-website-red, #cf3a4e)");
	});

	test("fails when upstream changed how often a hook is read", () => {
		expect(() =>
			bridgeColourHooks(colourReads({ "--color-new-gray, #f3f5f7": 4 })),
		).toThrow(/--color-new-gray reads/);
	});
});

describe("updateProvenance", () => {
	test("rewrites the release, commit and Lit rows", () => {
		const readme =
			"| Release | `v1.0.0` |\n| Source commit | `aaaaaaa` |\n| Inlined Lit | `3.0.0` |\n";
		expect(
			updateProvenance(readme, { release: "v5.6.0", commit: "a7ed2a9", lit: "3.3.3" }),
		).toBe("| Release | `v5.6.0` |\n| Source commit | `a7ed2a9` |\n| Inlined Lit | `3.3.3` |\n");
	});
});

describe("vendored nds-icon-button.js", () => {
	const bundle = readFileSync(resolve(vendorDir, "nds-icon-button.js"), "utf8");

	test("carries PIE's patches, so it can never register upstream's tag", () => {
		expect(bundle).toContain('defineElement("pie-nds-icon-button")');
		expect(bundle).not.toMatch(/defineElement\(["'`]nds-icon-button["'`]\)/);
		expect(bundle).toMatch(/\spie-nds-icon-button \{/);
	});

	// So a consumer that bridges none of the hooks still renders a themed button.
	test("falls back through --pie-* tokens for every colour hook but the danger red", () => {
		const unbridged = [...bundle.matchAll(/var\((--color-[a-z-]+), #/g)].map(
			([, hook]) => hook,
		);
		expect(unbridged).toEqual(["--color-website-red"]);
	});

	test("keeps the inlined Lit licence notices", () => {
		expect(bundle).toContain("SPDX-License-Identifier: BSD-3-Clause");
	});

	test("matches the release the README records", () => {
		const readme = readFileSync(resolve(vendorDir, "README.md"), "utf8");
		const release = readme.match(/^\| Release \| `([^`]+)` \|$/m)?.[1];
		const commit = readme.match(/^\| Source commit \| `([^`]+)` \|$/m)?.[1];
		expect(bundle).toContain(`Vendored NDS icon button, ${release} (${commit})`);
	});
});
