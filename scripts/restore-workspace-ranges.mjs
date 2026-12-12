#!/usr/bin/env node

import { readFileSync, writeFileSync } from "node:fs";

import { listWorkspacePackages } from "./lib/workspace-packages.mjs";

const repoRoot = process.cwd();
const depSections = [
	"dependencies",
	"peerDependencies",
	"optionalDependencies",
	"devDependencies",
];

const workspacePackages = listWorkspacePackages(repoRoot);
const packageJsonPaths = workspacePackages.map(({ manifestPath }) => manifestPath);
const localPackageNames = new Set(
	workspacePackages.map(({ name }) => name).filter(Boolean),
);

let changedFiles = 0;
let changedRanges = 0;

for (const pkgJsonPath of packageJsonPaths) {
	const original = readFileSync(pkgJsonPath, "utf8");
	const pkg = JSON.parse(original);
	let changed = false;

	for (const section of depSections) {
		const deps = pkg[section];
		if (!deps) continue;
		for (const [name, range] of Object.entries(deps)) {
			if (!localPackageNames.has(name)) continue;
			if (name === pkg.name) continue;
			if (typeof range !== "string") continue;
			if (range.startsWith("workspace:")) continue;
			deps[name] = "workspace:*";
			changed = true;
			changedRanges++;
		}
	}

	if (changed) {
		writeFileSync(pkgJsonPath, `${JSON.stringify(pkg, null, "\t")}\n`, "utf8");
		changedFiles++;
	}
}

if (changedFiles === 0) {
	console.log("[restore-workspace-ranges] OK: no changes needed");
} else {
	console.log(
		`[restore-workspace-ranges] Restored workspace:* for ${changedRanges} internal range(s) across ${changedFiles} package.json file(s)`,
	);
}
