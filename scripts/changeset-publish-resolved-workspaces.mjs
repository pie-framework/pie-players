import { spawn } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
// By path: a root dependency on a workspace package enters Turbo's global
// hash, so every change beneath it would miss every cached task.
import { createNpmAuthEnvironment } from "../tools/cli/lib/npm-auth-env.mjs";
import { listWorkspacePackages } from "./lib/workspace-packages.mjs";
import {
	DEP_SECTIONS,
	resolveWorkspaceRange,
} from "./lib/workspace-ranges.mjs";

const repoRoot = process.cwd();
const depSections = DEP_SECTIONS;

const versionedPackages = listWorkspacePackages(repoRoot).filter(
	({ name, manifest }) => name && manifest.version,
);
const localPackages = new Map(
	versionedPackages.map(({ name, manifest }) => [name, manifest.version]),
);
const packageJsonPaths = versionedPackages.map(
	({ manifestPath }) => manifestPath,
);
const { env: npmEnv, cleanup: cleanupNpmEnv } = createNpmAuthEnvironment();

const backups = new Map();
const changedFiles = [];

const rewriteWorkspaceRanges = () => {
	for (const pkgJsonPath of packageJsonPaths) {
		const original = readFileSync(pkgJsonPath, "utf8");
		const pkg = JSON.parse(original);
		let changed = false;

		for (const section of depSections) {
			const deps = pkg[section];
			if (!deps) continue;
			for (const [name, range] of Object.entries(deps)) {
				if (typeof range === "string" && range.startsWith("workspace:")) {
					const next = resolveWorkspaceRange(range, localPackages.get(name));
					if (next !== range) {
						deps[name] = next;
						changed = true;
					}
				}
			}
		}

		if (changed) {
			backups.set(pkgJsonPath, original);
			writeFileSync(
				pkgJsonPath,
				`${JSON.stringify(pkg, null, "\t")}\n`,
				"utf8",
			);
			changedFiles.push(pkgJsonPath);
		}
	}
};

const restoreWorkspaceRanges = () => {
	for (const [path, contents] of backups.entries()) {
		writeFileSync(path, contents, "utf8");
	}
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const runChangesetPublishOnce = () =>
	new Promise((resolve, reject) => {
		const child = spawn("bunx", ["changeset", "publish"], {
			cwd: repoRoot,
			stdio: "inherit",
			env: npmEnv,
		});

		child.on("close", (code) => {
			if (code === 0) resolve();
			else reject(new Error(`changeset publish exited with code ${code}`));
		});
		child.on("error", reject);
	});

const runChangesetPublish = async () => {
	// Retry once to recover from transient npm issues or partial publishes.
	// On retry, Changesets skips versions that are already published.
	const maxAttempts = 2;
	let lastError;

	for (let attempt = 1; attempt <= maxAttempts; attempt++) {
		try {
			console.log(
				`[release] Running changeset publish (attempt ${attempt}/${maxAttempts})`,
			);
			await runChangesetPublishOnce();
			return;
		} catch (error) {
			lastError = error;
			if (attempt === maxAttempts) break;
			console.warn(
				`[release] changeset publish failed on attempt ${attempt}; retrying once in 5s...`,
			);
			await sleep(5000);
		}
	}

	throw lastError;
};

try {
	rewriteWorkspaceRanges();
	if (changedFiles.length > 0) {
		console.log(
			`[release] Rewrote workspace ranges in ${changedFiles.length} package.json file(s) for publish`,
		);
	}
	await runChangesetPublish();
} finally {
	restoreWorkspaceRanges();
	cleanupNpmEnv();
	if (changedFiles.length > 0) {
		console.log("[release] Restored workspace ranges after publish");
	}
}
