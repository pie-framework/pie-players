#!/usr/bin/env bun
/**
 * Fails a release when the PIE proxy's ESM route refuses a third-party package
 * players load from it: the shared browser dependencies and their `+esm`
 * imports, elements' `pie.assetPackages`, FA Free and the speech rules. The
 * proxy serves third-party packages by allowlist; `--list` prints what it must
 * admit.
 */

import { existsSync, readFileSync, readdirSync } from "node:fs";

const PROXY = "https://proxy.pie-api.com/esm";
const read = (file) => readFileSync(file, "utf8");
const get = async (url) => {
	const response = await fetch(url);
	if (!response.ok) throw new Error(`${url} answered ${response.status}`);
	return response;
};

const adapter = read("packages/players-shared/src/loaders/esm-adapter.ts");
const shared = [
	...adapter
		.match(/SHARED_BROWSER_DEPENDENCIES = \[([^\]]*)\]/)[1]
		.matchAll(/"([^"]+)"/g),
].map((m) => m[1]);
const fa = read("packages/players-shared/src/ui/fontawesome.ts").match(
	/FONTAWESOME_FREE_FILE =\s*"((?:@[^/]+\/)?[^/@]+@[^/"]+)/,
)[1];
const math = read("packages/players-shared/src/pie/math-rendering.ts");
const sre = `${math.match(/\/([^/@]+)@\$\{DEFAULT_RENDERER_SRE_VERSION\}/)[1]}@${math.match(/DEFAULT_RENDERER_SRE_VERSION = "([^"]+)"/)[1]}`;
const packages = new Set([fa, sre]);

const manifests = [
	"package.json",
	...["packages", "apps", "tools"].flatMap((dir) =>
		readdirSync(dir).map((name) => `${dir}/${name}/package.json`),
	),
].filter(existsSync);
const elements = new Set();
for (const file of manifests) {
	const pkg = JSON.parse(read(file));
	for (const deps of [pkg.dependencies, pkg.devDependencies]) {
		for (const [name, spec] of Object.entries(deps ?? {})) {
			if (!name.startsWith("@pie-element/")) continue;
			elements.add(
				`${name}/${/^\d+\.\d+\.\d+\S*$/.test(spec) ? spec : "latest"}`,
			);
		}
	}
}

const esm = [];
for (const element of elements) {
	const { pie = {} } = await (
		await get(`https://registry.npmjs.org/${element}`)
	).json();
	for (const [name, version] of Object.entries(pie.assetPackages ?? {})) {
		packages.add(`${name}@${version}`);
	}
	for (const name of shared) {
		const version = pie.browserSharedDependencies?.[name];
		if (version) esm.push(`${name}@${version}`);
	}
}
while (esm.length > 0) {
	const pkg = esm.pop();
	if (packages.has(pkg)) continue;
	packages.add(pkg);
	const source = await (
		await get(`https://cdn.jsdelivr.net/npm/${pkg}/+esm`)
	).text();
	for (const m of source.matchAll(
		/["']\/npm\/((?:@[^/"']+\/)?[^/@"']+@[^/"']+)[^"']*\/\+esm["']/g,
	)) {
		esm.push(m[1]);
	}
}

if (process.argv.includes("--list")) {
	console.log([...packages].sort().join("\n"));
	process.exit(0);
}
const refused = [];
for (const pkg of packages) {
	const { status } = await fetch(`${PROXY}/${pkg}/package.json`, {
		method: "HEAD",
	});
	if (status !== 200) refused.push(`${pkg} (${status})`);
}
if (refused.length > 0) {
	console.error(`[check-esm-proxy] ${PROXY} refuses ${refused.join(", ")}`);
	process.exit(1);
}
console.log(`[check-esm-proxy] ${PROXY} serves all ${packages.size} packages.`);
