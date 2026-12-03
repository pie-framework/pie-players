/**
 * Ask the npm registry about a package through `npm view`, and keep "the registry does not have
 * it" apart from "the read failed".
 *
 * The release scripts ask about packages that may not be on npm yet: a package added in a change
 * has no release until the next one goes out. Each answer is one of three:
 *
 *   { status: "found", value }         npm answered. `value` is its JSON output, or undefined
 *                                      when npm printed nothing, as it does for a field the
 *                                      package does not have.
 *   { status: "unpublished", detail }  npm's E404: the registry has no such package, or, for a
 *                                      `name@range` spec, no version that matches.
 *   { status: "error", detail }        anything else: the network, auth, a timeout, npm itself
 *                                      missing, or output that is not JSON.
 *
 * Only an E404 is "unpublished". A read that cannot tell must not pass for one: a gate would
 * skip a package it should check, and bootstrap-package would publish by hand a package that
 * the release already publishes. What a caller does with "unpublished" is its own choice. A
 * gate skips the new package; check-published-closure reads it as registry lag and retries.
 *
 * npm runs without a shell, so a package name or range never reaches a shell parser. A read
 * that gets no answer within the timeout fails instead of holding up the job.
 *
 * Plain Node, no dependencies: bootstrap-package runs under `node`.
 */

import { spawnSync } from "node:child_process";

/** How long one `npm view` may run before the read counts as failed. */
export const NPM_VIEW_TIMEOUT_MS = 120_000;

/** npm's wording for a package or version the registry does not have. */
const NOT_FOUND = /E404|404 Not Found/;

/**
 * `npm view <spec> [...fields] --json`. `preferOnline` adds `--prefer-online`, so npm
 * revalidates a packument it has cached instead of answering from it.
 */
export function npmView(
	spec,
	fields = [],
	{ cwd, preferOnline = false, timeoutMs = NPM_VIEW_TIMEOUT_MS } = {},
) {
	const args = ["view", spec, ...fields, "--json"];
	if (preferOnline) args.push("--prefer-online");
	const command = `npm ${args.join(" ")}`;
	const res = spawnSync("npm", args, {
		cwd,
		encoding: "utf8",
		stdio: ["ignore", "pipe", "pipe"],
		timeout: timeoutMs,
	});
	if (res.error) {
		const detail =
			res.error.code === "ETIMEDOUT"
				? `${command} gave no answer within ${timeoutMs / 1_000}s`
				: `${command} could not run: ${res.error.message}`;
		return { status: "error", detail };
	}
	const stdout = (res.stdout ?? "").trim();
	const stderr = (res.stderr ?? "").trim();
	if (res.status !== 0) {
		const detail =
			stderr || stdout || `${command} exited with ${res.status ?? res.signal}`;
		// With --json npm prints its error object to stdout as well as to stderr.
		const status = NOT_FOUND.test(`${stderr}\n${stdout}`)
			? "unpublished"
			: "error";
		return { status, detail };
	}
	if (stdout === "") return { status: "found", value: undefined };
	try {
		return { status: "found", value: JSON.parse(stdout) };
	} catch (error) {
		return {
			status: "error",
			detail: `${command} printed something other than JSON: ${error.message}`,
		};
	}
}
