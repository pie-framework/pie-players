#!/usr/bin/env node

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { scanSourceImports } from "./lib/package-import-graph.mjs";
import { walkFiles } from "./lib/walk-files.mjs";

const ROOT = process.cwd();
const TARGET_DIRS = [path.join(ROOT, "apps")];
const VALID_EXTENSIONS = new Set([
	".js",
	".mjs",
	".cjs",
	".ts",
	".mts",
	".cts",
	".svelte",
]);

const FORBIDDEN_RULES = [
	{
		id: "workspace-source-import",
		description: "Do not import workspace package source paths",
		test: (specifier) => /^@pie-players\/[^/]+\/src\//.test(specifier),
	},
	{
		id: "custom-element-query-import",
		description: "Do not import package Svelte files via ?customElement",
		test: (specifier) =>
			/^@pie-players\/.+\.svelte\?customElement$/.test(specifier),
	},
	{
		id: "raw-component-svelte-import",
		description: "Do not import package component .svelte files directly",
		test: (specifier) =>
			/^@pie-players\/[^/]+\/components\/.+\.svelte(?:\?.*)?$/.test(specifier),
	},
];

/**
 * Every module specifier `content` imports or re-exports, side-effect imports
 * included: the usual form of a `?customElement` registration. `filePath`
 * says how to parse it, as a Svelte component's script blocks or as a module.
 */
export function collectImportSpecifiers(content, filePath = "source.ts") {
	return new Set(
		scanSourceImports(content, filePath).map(({ specifier }) => specifier),
	);
}

const rel = (filePath) => path.relative(ROOT, filePath).replaceAll("\\", "/");

function main() {
	const violations = [];

	for (const dir of TARGET_DIRS) {
		if (!existsSync(dir)) continue;
		const sourceFiles = walkFiles(dir, {
			includeFile: (filePath) => VALID_EXTENSIONS.has(path.extname(filePath)),
		});
		for (const filePath of sourceFiles) {
			const content = readFileSync(filePath, "utf8");
			for (const specifier of collectImportSpecifiers(content, filePath)) {
				for (const rule of FORBIDDEN_RULES) {
					if (!rule.test(specifier)) continue;
					violations.push({
						file: rel(filePath),
						specifier,
						ruleId: rule.id,
						description: rule.description,
					});
				}
			}
		}
	}

	if (violations.length > 0) {
		console.error(
			`[check-consumer-boundaries] Found ${violations.length} import boundary violation(s)`,
		);
		for (const violation of violations) {
			console.error(
				`- ${violation.file}\n  ${violation.description} (${violation.ruleId})\n  import: ${violation.specifier}`,
			);
		}
		process.exit(1);
	}

	console.log(
		"[check-consumer-boundaries] OK: no import boundary violations found",
	);
}

if (import.meta.main) main();
