import { execSync } from "node:child_process";
import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

import { listPublishablePackages } from "./lib/workspace-packages.mjs";

/**
 * Local pack script.
 *
 * Produces installable tarballs for packages in ./local-builds.
 * Designed for fast iteration from PIEOneer/pie-api-aws without publishing.
 */

const repoRoot = process.cwd();
const outDir = join(repoRoot, "local-builds");

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });

// tools/cli is private and packed anyway.
const packagesToPack = [
	"tools/cli",
	...listPublishablePackages(repoRoot)
		.map(({ relativeDir }) => relativeDir)
		.filter((relativeDir) => relativeDir !== "tools/cli"),
];

for (const rel of packagesToPack) {
	const pkgDir = join(repoRoot, rel);
	try {
		// Prefer Bun's pack to avoid npm permission issues in locked-down environments.
		execSync(`bun pm pack --ignore-scripts --destination "${outDir}" --quiet`, {
			cwd: pkgDir,
			stdio: "inherit",
		});
	} catch (e) {
		console.error(`[pack-local] Failed to pack ${rel}`);
		throw e;
	}
}

const tgzs = readdirSync(outDir)
	.filter((f) => f.endsWith(".tgz"))
	.sort();

console.log("\nLocal packages written to:", outDir);
console.log("\nTarballs:");
for (const f of tgzs) console.log("  -", f);

console.log("\nInstall examples (from PIEOneer/pie-api-aws):");
console.log("  npm i " + tgzs.map((f) => `file:${join(outDir, f)}`).join(" "));
