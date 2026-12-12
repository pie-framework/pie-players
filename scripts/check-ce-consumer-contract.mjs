#!/usr/bin/env node


import { readPublishPolicy } from "./lib/pack-inspection.mjs";
import { byName, listPublishablePackages } from "./lib/workspace-packages.mjs";

const ROOT = process.cwd();
const policy = readPublishPolicy(ROOT);
const allowedSveltePeerDependencies = new Map(
	Object.entries(policy.allowedSveltePeerDependencies || {}),
);
const expectedSveltePeerDependencyRange = policy.sveltePeerDependencyRange;

const violations = [];

const publishablePackages = listPublishablePackages(ROOT).sort(byName);
for (const { name: pkgName, manifest } of publishablePackages) {
	const sveltePeerRange = manifest?.peerDependencies?.svelte;
	if (!sveltePeerRange) continue;

	if (!allowedSveltePeerDependencies.has(pkgName)) {
		violations.push(
			`${pkgName}: peerDependencies.svelte is only allowed for documented raw Svelte source exports`,
		);
		continue;
	}

	if (
		expectedSveltePeerDependencyRange &&
		sveltePeerRange !== expectedSveltePeerDependencyRange
	) {
		violations.push(
			`${pkgName}: peerDependencies.svelte must be ${expectedSveltePeerDependencyRange}; found ${sveltePeerRange}`,
		);
	}

	if (manifest?.peerDependenciesMeta?.svelte?.optional !== true) {
		violations.push(
			`${pkgName}: peerDependenciesMeta.svelte.optional must be true so non-Svelte consumers do not get peer warnings`,
		);
	}
}

const publishablePackageNames = new Set(
	publishablePackages.map(({ name }) => name),
);
for (const pkgName of allowedSveltePeerDependencies.keys()) {
	if (!publishablePackageNames.has(pkgName)) {
		violations.push(
			`${pkgName}: scripts/publish-policy.json allows a Svelte peer dependency for a package that is not publishable in this workspace`,
		);
		continue;
	}
	const entry = publishablePackages.find(({ name }) => name === pkgName);
	if (!entry?.manifest?.peerDependencies?.svelte) {
		violations.push(
			`${pkgName}: scripts/publish-policy.json allows a Svelte peer dependency, but the package no longer declares one`,
		);
	}
}

if (violations.length > 0) {
	console.error(
		`[check-ce-consumer-contract] Found ${violations.length} violation(s)`,
	);
	for (const violation of violations) {
		console.error(`- ${violation}`);
	}
	process.exit(1);
}

console.log(
	`[check-ce-consumer-contract] OK: validated ${publishablePackages.length} publishable package(s)`,
);
