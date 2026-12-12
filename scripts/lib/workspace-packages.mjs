/**
 * The workspace's packages, as the root manifest's `workspaces` globs name them.
 *
 * Every script that walks the workspace lists it here, so a package is seen by
 * every check wherever the globs place it, and "publishable" means one thing:
 * what `changeset publish` publishes. Changesets lists the directories the globs
 * match and publishes each manifest whose `private` is not truthy, so a package
 * without `private` under `tools/*` would ship even though a check scanning only
 * `packages/` never read it. A check that needs a narrower set filters this list
 * and says why, rather than listing directories of its own.
 *
 * Plain Node, no Bun API: `restore-workspace-ranges.mjs`, `bootstrap-package.mjs`
 * and `configure-trusted-publishers.mjs` run under `node`.
 */

import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const GLOB_SYNTAX = /[*?[\]{}!]/;

const toPosix = (value) => value.split(path.sep).join("/");

/** The `workspaces` patterns of a root manifest, in either form Bun accepts. */
const workspacePatterns = (rootManifest) => {
	const { workspaces } = rootManifest;
	if (Array.isArray(workspaces)) return workspaces;
	return Array.isArray(workspaces?.packages) ? workspaces.packages : [];
};

/**
 * The directories one `workspaces` pattern names: a literal path, or `<dir>/*`
 * for every directory in `<dir>` except dot-directories and `node_modules`, as
 * the glob matches them. Any other glob throws, so a pattern this cannot expand
 * never reads as a workspace with fewer packages.
 */
const expandPattern = (root, pattern) => {
	if (typeof pattern !== "string") {
		throw new Error(
			`package.json workspaces holds a non-string entry: ${JSON.stringify(pattern)}`,
		);
	}
	const parentPattern = pattern.endsWith("/*") ? pattern.slice(0, -2) : null;
	if (parentPattern !== null && !GLOB_SYNTAX.test(parentPattern)) {
		const parent = path.join(root, parentPattern);
		if (!existsSync(parent)) return [];
		return readdirSync(parent, { withFileTypes: true })
			.filter(
				(entry) =>
					entry.isDirectory() &&
					!entry.name.startsWith(".") &&
					entry.name !== "node_modules",
			)
			.map((entry) => path.join(parent, entry.name));
	}
	if (GLOB_SYNTAX.test(pattern)) {
		throw new Error(
			`package.json workspaces pattern "${pattern}" is not supported: list a directory or "<dir>/*"`,
		);
	}
	return [path.join(root, pattern)];
};

/**
 * Every workspace package, sorted by directory, as
 * `{ name, dir, relativeDir, manifestPath, manifest }`: `dir` is absolute,
 * `relativeDir` is the POSIX path from `root` (`packages/theme`), and `name` is
 * the manifest's name, or undefined when it has none.
 *
 * `roots` keeps the packages under those top-level directories (`["packages"]`).
 * A directory without a `package.json` is not a package; a manifest that does not
 * parse throws, naming its file.
 */
export function listWorkspacePackages(root = process.cwd(), { roots } = {}) {
	const rootManifest = JSON.parse(
		readFileSync(path.join(root, "package.json"), "utf8"),
	);
	const dirs = new Set(
		workspacePatterns(rootManifest).flatMap((pattern) =>
			expandPattern(root, pattern),
		),
	);
	const packages = [];
	for (const dir of dirs) {
		const manifestPath = path.join(dir, "package.json");
		if (!existsSync(manifestPath)) continue;
		const relativeDir = toPosix(path.relative(root, dir));
		if (roots && !roots.includes(relativeDir.split("/")[0])) continue;
		let manifest;
		try {
			manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
		} catch (error) {
			throw new Error(`${relativeDir}/package.json: ${error.message}`);
		}
		packages.push({
			name: typeof manifest?.name === "string" ? manifest.name : undefined,
			dir,
			relativeDir,
			manifestPath,
			manifest,
		});
	}
	return packages.sort((a, b) =>
		a.relativeDir < b.relativeDir ? -1 : a.relativeDir > b.relativeDir ? 1 : 0,
	);
}

/**
 * Whether `changeset publish` publishes the package: it has a name and its
 * `private` is not truthy. Changesets also skips a manifest without a `version`;
 * that one still counts here, so `check-fixed-versioning` fails on the missing
 * version instead of every publish check skipping the package without a word.
 */
export const isPublishable = (manifest) =>
	typeof manifest?.name === "string" &&
	manifest.name.length > 0 &&
	!manifest.private;

/** The publishable workspace packages, in `listWorkspacePackages` order and shape. */
export const listPublishablePackages = (root = process.cwd(), options) =>
	listWorkspacePackages(root, options).filter(({ manifest }) =>
		isPublishable(manifest),
	);

/** Sort comparator for a report that lists packages by name rather than directory. */
export const byName = (a, b) => (a.name ?? "").localeCompare(b.name ?? "");
