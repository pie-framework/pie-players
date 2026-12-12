import { describe, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { scanScriptImports } from "../lib/package-import-graph.mjs";

const REPO = path.join(import.meta.dir, "..", "..");
const ROOT_INPUT = "$TURBO_ROOT$/";

/** The repository scripts a package's own scripts run, as repo-relative paths. */
function scriptsRunByPackageBuilds() {
	const found = new Set();
	for (const top of ["packages", "apps", "tools"]) {
		for (const name of readdirSync(path.join(REPO, top))) {
			const manifestPath = path.join(REPO, top, name, "package.json");
			if (!existsSync(manifestPath)) continue;
			const { scripts = {} } = JSON.parse(readFileSync(manifestPath, "utf8"));
			for (const command of Object.values(scripts)) {
				for (const match of command.matchAll(
					/\.\.\/\.\.\/(scripts\/[\w./-]+\.mjs)/g,
				)) {
					found.add(match[1]);
				}
			}
		}
	}
	return [...found].sort();
}

/** `entries` and every repository module they import by relative path, recursively. */
function relativeImportClosure(entries) {
	const seen = new Set();
	const queue = [...entries];
	while (queue.length > 0) {
		const file = queue.shift();
		if (seen.has(file)) continue;
		seen.add(file);
		const source = readFileSync(path.join(REPO, file), "utf8");
		for (const { specifier, kind } of scanScriptImports(source)) {
			// The build scripts load modules only by import; an `asset-url` match
			// is a pattern over the text, which a comment may hold.
			if (kind === "asset-url" || !specifier.startsWith(".")) continue;
			const target = path.posix.normalize(
				path.posix.join(path.posix.dirname(file), specifier),
			);
			if (target.startsWith("scripts/")) queue.push(target);
		}
	}
	return [...seen].sort();
}

describe("turbo build inputs", () => {
	// A package build runs `prune-unreachable-declarations.mjs`, so its result
	// depends on that script and on every module the script loads. A module
	// missing from the build task's inputs would let turbo replay a cached build
	// that the changed module would have pruned differently.
	const inputs = new Set(
		JSON.parse(readFileSync(path.join(REPO, "turbo.json"), "utf8"))
			.tasks.build.inputs.filter((input) => input.startsWith(ROOT_INPUT))
			.map((input) => input.slice(ROOT_INPUT.length)),
	);
	const buildScripts = scriptsRunByPackageBuilds();

	test("a package build runs a repository script", () => {
		expect(buildScripts).toContain(
			"scripts/prune-unreachable-declarations.mjs",
		);
	});

	test.each(relativeImportClosure(buildScripts))(
		"%s is a build input",
		(file) => {
			expect(inputs.has(file)).toBe(true);
		},
	);
});
