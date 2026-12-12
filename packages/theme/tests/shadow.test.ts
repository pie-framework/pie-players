import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

import { resolvePieTheme } from "../src/color-schemes.js";
import {
	getBaseThemeVariables,
	listBuiltInColorSchemeDefinitions,
} from "../src/theme-definitions.js";

const palettes = [
	["light", getBaseThemeVariables("light")],
	["dark", getBaseThemeVariables("dark")],
	...listBuiltInColorSchemeDefinitions().map(
		(scheme) => [scheme.id, scheme.variables] as const,
	),
] as const;

describe("--pie-shadow", () => {
	// An elevation shadow recedes on every palette: one that followed the ink
	// would glow on a dark page.
	test.each(palettes)("%s sets a black shadow colour", (_id, variables) => {
		expect(variables["--pie-shadow"]).toBe("#000000");
	});

	test("a host's variables override the scheme's shadow colour", () => {
		const resolution = resolvePieTheme({
			baseTheme: "dark",
			requestedScheme: "yellow-on-navy",
			variables: { "--pie-shadow": "#001a33" },
		});
		expect(resolution.variables["--pie-shadow"]).toBe("#001a33");
	});
});

const packagesRoot = resolve(import.meta.dir, "../..");
const SKIPPED_DIRS = new Set(["node_modules", "dist", "tests", "demo", "vendor"]);

function styleSources(dir: string, out: string[] = []): string[] {
	for (const name of readdirSync(dir)) {
		if (SKIPPED_DIRS.has(name) || name.startsWith(".")) continue;
		const path = join(dir, name);
		if (statSync(path).isDirectory()) styleSources(path, out);
		else if (/\.(svelte|css)$/.test(name)) out.push(path);
	}
	return out;
}

// A literal colour that is only a var() fallback is the token chain's last link,
// not a fixed shadow: drop those before looking.
const VAR_FALLBACK = /var\(--[a-z0-9-]+,\s*(#[0-9a-f]{3,8}|rgba?\([^)]*\))\s*\)/gi;
const LITERAL_COLOUR = /rgba?\(|#[0-9a-f]{3,8}\b/i;

// The line of each box-shadow declaration, which may run over several lines, that holds one.
function literalShadows(source: string): number[] {
	const hits: number[] = [];
	for (const match of source.matchAll(/box-shadow\s*:\s*([^;{}]*)/g)) {
		if (LITERAL_COLOUR.test(match[1].replace(VAR_FALLBACK, "var()"))) {
			hits.push(source.slice(0, match.index).split("\n").length);
		}
	}
	return hits;
}

describe("box-shadows in the packages", () => {
	test("a literal colour is caught, a var() fallback is not", () => {
		expect(literalShadows("a { box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2); }")).toEqual([1]);
		expect(literalShadows("a { box-shadow: 0 1px #9297a6 inset; }")).toEqual([1]);
		expect(
			literalShadows("a {\n\tbox-shadow:\n\t\t0 1px 2px var(--x, #000),\n\t\t0 2px 4px rgb(0 0 0 / 10%);\n}"),
		).toEqual([2]);
		expect(literalShadows("a { transition: box-shadow 120ms ease; }")).toEqual([]);
		expect(
			literalShadows(
				"a { box-shadow: 0 2px 4px color-mix(in srgb, var(--pie-shadow, #000) 20%, transparent); }",
			),
		).toEqual([]);
	});

	test("draw no literal colour; elevation mixes from --pie-shadow", () => {
		const files = styleSources(packagesRoot);
		expect(files.length).toBeGreaterThan(50);
		const offenders = files.flatMap((file) => {
			const source = readFileSync(file, "utf8");
			const lines = source.split("\n");
			return literalShadows(source).map(
				(line) => `${relative(packagesRoot, file)}:${line}: ${lines[line - 1].trim()}`,
			);
		});
		expect(offenders).toEqual([]);
	});
});
