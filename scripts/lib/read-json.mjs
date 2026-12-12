/**
 * How the repository scripts read a JSON file: manifests, policies, configs.
 *
 * `readJson` fails loudly: a missing file throws as `readFileSync` does, and
 * invalid JSON throws a SyntaxError that names the file, with the parser's own
 * error as its `cause`. `readJsonOrNull` is for the caller to which an absent
 * or unreadable file is an answer rather than an error, such as a directory
 * that may not be a package.
 *
 * Plain Node, no Bun API: `restore-workspace-ranges.mjs` and
 * `bootstrap-package.mjs` run under `node`.
 */

import { readFileSync } from "node:fs";

/** The parsed contents of the JSON file at `filePath`. */
export function readJson(filePath) {
	const text = readFileSync(filePath, "utf8");
	try {
		return JSON.parse(text);
	} catch (error) {
		throw new SyntaxError(`${filePath}: ${error.message}`, { cause: error });
	}
}

/** The parsed contents of the JSON file at `filePath`, or null when it is missing or invalid. */
export function readJsonOrNull(filePath) {
	try {
		return readJson(filePath);
	} catch {
		return null;
	}
}
