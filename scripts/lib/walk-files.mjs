/**
 * The files under a directory, for the scripts that scan the repository.
 *
 * `walkFiles` is the walk over source and documentation. A directory is
 * skipped by name when it holds dependencies, build output or a tool's cache
 * (`DEFAULT_SKIP_DIRS`), or when the caller names it in `skipDirs`. `pruneDir`
 * skips one by path instead, such as a nested package.
 *
 * `walkEveryFile` skips no directory. It is the walk over what a build
 * emitted, where a directory named like build output is shipped all the same.
 *
 * In both, `includeFile` keeps the files the caller reads. Symbolic links are
 * neither followed nor listed: a link can point out of the tree or back into
 * it, and nothing a check reads is linked in. Entries are read in name order,
 * so a report lists files the same way on every file system.
 */

import { readdirSync } from "node:fs";
import path from "node:path";

export const DEFAULT_SKIP_DIRS = Object.freeze([
	".git",
	".svelte-kit",
	".turbo",
	"build",
	"coverage",
	"dist",
	"node_modules",
]);

const byName = (a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

/**
 * The absolute paths of the files under `root`, depth first. `root` itself is
 * walked whatever its name; a missing `root` throws, as `readdirSync` does.
 */
function collectFiles(root, skipDir, includeFile) {
	const files = [];
	const visit = (dir) => {
		const entries = readdirSync(dir, { withFileTypes: true }).sort(byName);
		for (const entry of entries) {
			const fullPath = path.join(dir, entry.name);
			if (entry.isDirectory()) {
				if (!skipDir(entry.name, fullPath)) visit(fullPath);
			} else if (entry.isFile() && (!includeFile || includeFile(fullPath))) {
				files.push(fullPath);
			}
		}
	};
	visit(root);
	return files;
}

/**
 * The source files under `root`: see the module comment.
 *
 * @param {string} root
 * @param {{
 *   skipDirs?: Iterable<string>,
 *   pruneDir?: (dirPath: string) => boolean,
 *   includeFile?: (filePath: string) => boolean,
 * }} [options]
 * @returns {string[]}
 */
export function walkFiles(root, { skipDirs = [], pruneDir, includeFile } = {}) {
	const skipped = new Set([...DEFAULT_SKIP_DIRS, ...skipDirs]);
	return collectFiles(
		root,
		(name, dirPath) => skipped.has(name) || Boolean(pruneDir?.(dirPath)),
		includeFile,
	);
}

/**
 * Every file under `root`, no directory skipped: see the module comment.
 *
 * @param {string} root
 * @param {{ includeFile?: (filePath: string) => boolean }} [options]
 * @returns {string[]}
 */
export function walkEveryFile(root, { includeFile } = {}) {
	return collectFiles(root, () => false, includeFile);
}

/** An `includeFile` that keeps the files ending in one of `extensions`. */
export const withExtensions =
	(...extensions) =>
	(filePath) =>
		extensions.some((extension) => filePath.endsWith(extension));
