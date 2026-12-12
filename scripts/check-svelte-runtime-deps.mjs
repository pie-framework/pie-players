#!/usr/bin/env node


import { readPublishPolicy } from "./lib/pack-inspection.mjs";
import { listPublishablePackages } from "./lib/workspace-packages.mjs";

const ROOT = process.cwd();

const policy = readPublishPolicy(ROOT);
const expectedRuntimeRange = policy.svelteRuntimeDependencyRange;
const allowedRuntimeDependencies = new Map(
	Object.entries(policy.allowedSvelteRuntimeDependencies || {}),
);

const violations = [];
const packages = listPublishablePackages(ROOT);
const publishablePackageNames = new Set(packages.map(({ name }) => name));
const allowedRuntimeDependenciesSeen = new Set();

for (const { name: packageName, manifest } of packages) {
	for (const dependencyBucket of ["dependencies", "optionalDependencies"]) {
		const svelteRange = manifest?.[dependencyBucket]?.svelte;
		if (!svelteRange) continue;

		const allowedReason = allowedRuntimeDependencies.get(packageName);
		if (!allowedReason) {
			violations.push(
				`${packageName}: ${dependencyBucket}.svelte is not allowed for publishable packages. Move Svelte to devDependencies, bundle it into browser entrypoints, or document a narrow exception in scripts/publish-policy.json.`,
			);
			continue;
		}

		allowedRuntimeDependenciesSeen.add(packageName);
		if (dependencyBucket !== "dependencies") {
			violations.push(
				`${packageName}: Svelte runtime exceptions must use dependencies.svelte, not ${dependencyBucket}.svelte.`,
			);
		}
		if (expectedRuntimeRange && svelteRange !== expectedRuntimeRange) {
			violations.push(
				`${packageName}: dependencies.svelte must stay aligned to ${expectedRuntimeRange}; found ${svelteRange}.`,
			);
		}
	}
}

for (const packageName of allowedRuntimeDependencies.keys()) {
	if (!publishablePackageNames.has(packageName)) {
		violations.push(
			`${packageName}: scripts/publish-policy.json allows a Svelte runtime dependency for a package that is not publishable in this workspace.`,
		);
		continue;
	}
	if (!allowedRuntimeDependenciesSeen.has(packageName)) {
		violations.push(
			`${packageName}: scripts/publish-policy.json allows a Svelte runtime dependency, but the package no longer declares dependencies.svelte. Remove the stale exception.`,
		);
	}
}

if (violations.length > 0) {
	console.error(
		`[check-svelte-runtime-deps] Found ${violations.length} Svelte runtime dependency violation(s)`,
	);
	for (const violation of violations) {
		console.error(`- ${violation}`);
	}
	process.exit(1);
}

console.log(
	`[check-svelte-runtime-deps] OK: validated ${packages.length} publishable package(s)`,
);
