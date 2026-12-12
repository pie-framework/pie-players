#!/usr/bin/env node

import { execSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import path from "node:path";

import { highestTaggedVersion } from "./lib/fixed-versioning.mjs";
import { byName, listPublishablePackages } from "./lib/workspace-packages.mjs";

const ROOT = process.cwd();
const CHANGESET_DIR = path.join(ROOT, ".changeset");
const CHANGESET_FILE = path.join(
	CHANGESET_DIR,
	"temporary-release-all-packages.md",
);

const fail = (message) => {
	console.error(`[create-temporary-release-changeset] ${message}`);
	process.exit(1);
};

/**
 * The last release only finishes publishing once npm reports the local version back, as the
 * highest dist-tag (`highestTaggedVersion`), since a prerelease leaves `latest` where it was. Until
 * then a stray merge to master must not manufacture a further bump on top of it — that is
 * exactly how local skipped 0.3.69 on npm straight to 0.3.70. Checked against whichever
 * discovered package npm has published before (a brand-new package 404s, and the group's
 * uniform-version invariant is check-fixed-versioning's job, not this script's).
 */
const releaseAlreadyPending = (packages) => {
	for (const pkg of packages) {
		let published;
		try {
			published = highestTaggedVersion(
				JSON.parse(
					execSync(`npm view "${pkg.name}" dist-tags --json`, {
						cwd: ROOT,
						stdio: "pipe",
					}).toString("utf8"),
				),
			);
		} catch (error) {
			const detail = error.stderr?.toString()?.trim() || error.message || "";
			if (/E404|404 Not Found/.test(detail)) continue;
			fail(`Failed to read published version for ${pkg.name} from npm: ${detail}`);
		}
		if (!published) continue;
		return published !== pkg.version
			? { pending: true, name: pkg.name, local: pkg.version, published }
			: { pending: false };
	}
	// Every discovered package is new to npm: nothing to compare against, and there is no
	// prior release that could be stuck.
	return { pending: false };
};

if (!existsSync(CHANGESET_DIR)) {
	fail("Missing .changeset directory.");
}

const packages = listPublishablePackages(ROOT)
	.sort(byName)
	.map(({ name, manifest }) => ({ name, version: manifest.version }));
if (packages.length === 0) {
	fail("No publishable workspace packages discovered.");
}

const pendingCheck = releaseAlreadyPending(packages);
if (pendingCheck.pending) {
	console.log(
		`[create-temporary-release-changeset] Skipping: local ${pendingCheck.name}@${pendingCheck.local} has not reached npm yet (published ${pendingCheck.published}). A previous release is still pending publish; not generating another bump on top of it.`,
	);
	process.exit(0);
}

const packageNames = packages.map((pkg) => pkg.name);
const frontmatterLines = packageNames.map(
	(packageName) => `"${packageName}": patch`,
);
const contents = [
	"---",
	...frontmatterLines,
	"---",
	"",
	"Temporary release changeset: patch all publishable packages to keep lockstep versions.",
	"",
].join("\n");

writeFileSync(CHANGESET_FILE, contents, "utf8");

console.log(
	`[create-temporary-release-changeset] Wrote ${path.relative(ROOT, CHANGESET_FILE)} for ${packageNames.length} packages.`,
);
