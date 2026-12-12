import { afterEach, describe, expect, test } from "bun:test";
import {
	chmodSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	realpathSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";

import { npmView } from "../lib/npm-registry.mjs";
import { stripComments } from "../lib/strip-comments.mjs";

const SCRIPTS_DIR = path.resolve(import.meta.dir, "..");
const ORIGINAL_PATH = process.env.PATH;
const dirs = [];

afterEach(() => {
	process.env.PATH = ORIGINAL_PATH;
	for (const dir of dirs.splice(0)) {
		rmSync(dir, { recursive: true, force: true });
	}
});

const tempDir = () => {
	const dir = mkdtempSync(path.join(os.tmpdir(), "npm-registry-"));
	dirs.push(dir);
	return dir;
};

/**
 * Put a stand-in `npm` first on PATH. It records its arguments and working directory, prints
 * `stdout` and `stderr` and exits with `code`; `script` replaces that last part.
 */
const fakeNpm = ({ stdout = "", stderr = "", code = 0, script } = {}) => {
	const dir = tempDir();
	writeFileSync(path.join(dir, "stdout"), stdout);
	writeFileSync(path.join(dir, "stderr"), stderr);
	const body =
		script ?? `cat "${dir}/stdout"; cat "${dir}/stderr" >&2; exit ${code}`;
	const npm = path.join(dir, "npm");
	writeFileSync(
		npm,
		`#!/bin/sh\nprintf '%s\\n' "$@" > "${dir}/args"\npwd -P > "${dir}/cwd"\n${body}\n`,
	);
	chmodSync(npm, 0o755);
	process.env.PATH = `${dir}${path.delimiter}${ORIGINAL_PATH}`;
	return {
		args: () =>
			readFileSync(path.join(dir, "args"), "utf8").trimEnd().split("\n"),
		cwd: () => readFileSync(path.join(dir, "cwd"), "utf8").trim(),
	};
};

// What npm 11 prints for `npm view <name> --json` when the registry has no such package.
const E404_PACKAGE = `npm error code E404
npm error 404 Not Found - GET https://registry.npmjs.org/@scope%2fnew - Not found
npm error 404
npm error 404  The requested resource '@scope/new@*' could not be found or you do not have permission to access it.`;
const E404_PACKAGE_JSON = JSON.stringify(
	{
		error: {
			code: "E404",
			summary:
				"Not Found - GET https://registry.npmjs.org/@scope%2fnew - Not found",
		},
	},
	null,
	2,
);
// And for `npm view <name>@<version>` when no release matches.
const E404_VERSION = `npm error code E404
npm error 404 No match found for version 9.9.9
npm error 404
npm error 404  The requested resource '@scope/pkg@9.9.9' could not be found or you do not have permission to access it.`;
const ECONNRESET = `npm error code ECONNRESET
npm error network request to https://registry.npmjs.org/@scope%2fpkg failed, reason: socket hang up`;
const E401 = `npm error code E401
npm error 401 Unauthorized - GET https://registry.npmjs.org/@scope%2fpkg`;

describe("npmView", () => {
	test("returns npm's JSON answer", () => {
		fakeNpm({ stdout: '{\n  "latest": "1.2.3"\n}\n' });
		expect(npmView("@scope/pkg", ["dist-tags"])).toEqual({
			status: "found",
			value: { latest: "1.2.3" },
		});
	});

	test("an empty answer is found with no value, as for a field the package lacks", () => {
		fakeNpm({ stdout: "" });
		expect(npmView("@scope/pkg", ["repository.url"])).toEqual({
			status: "found",
			value: undefined,
		});
	});

	test("npm's E404 for an unknown package is unpublished", () => {
		fakeNpm({ code: 1, stdout: E404_PACKAGE_JSON, stderr: E404_PACKAGE });
		expect(npmView("@scope/new", ["version"])).toEqual({
			status: "unpublished",
			detail: E404_PACKAGE,
		});
	});

	test("npm's E404 for a version no release matches is unpublished", () => {
		fakeNpm({ code: 1, stderr: E404_VERSION });
		expect(npmView("@scope/pkg@9.9.9", ["version"]).status).toBe("unpublished");
	});

	test("an E404 that npm prints only on stdout is still unpublished", () => {
		fakeNpm({ code: 1, stdout: E404_PACKAGE_JSON });
		expect(npmView("@scope/new")).toEqual({
			status: "unpublished",
			detail: E404_PACKAGE_JSON,
		});
	});

	test("every other failure is an error, never unpublished", () => {
		for (const stderr of [
			ECONNRESET,
			E401,
			"npm error code E403\nnpm error 403 Forbidden",
			"npm error code ETARGET\nnpm error notarget No matching version found for @scope/pkg@^9",
		]) {
			fakeNpm({ code: 1, stderr });
			expect(npmView("@scope/pkg", ["version"])).toEqual({
				status: "error",
				detail: stderr,
			});
		}
	});

	test("a failure with no output says how npm exited", () => {
		fakeNpm({ code: 3 });
		expect(npmView("@scope/pkg")).toEqual({
			status: "error",
			detail: "npm view @scope/pkg --json exited with 3",
		});
	});

	test("an answer that is not JSON is an error", () => {
		fakeNpm({ stdout: "1.2.3 is the latest\n" });
		const result = npmView("@scope/pkg", ["version"]);
		expect(result.status).toBe("error");
		expect(result.detail).toStartWith(
			"npm view @scope/pkg version --json printed something other than JSON:",
		);
	});

	test("a read that gets no answer in time is an error", () => {
		fakeNpm({ script: "exec sleep 5" });
		const startedAt = Date.now();
		expect(npmView("@scope/pkg", ["version"], { timeoutMs: 200 })).toEqual({
			status: "error",
			detail: "npm view @scope/pkg version --json gave no answer within 0.2s",
		});
		expect(Date.now() - startedAt).toBeLessThan(4_000);
	});

	test("npm missing from PATH is an error", () => {
		process.env.PATH = tempDir();
		const result = npmView("@scope/pkg");
		expect(result.status).toBe("error");
		expect(result.detail).toStartWith(
			"npm view @scope/pkg --json could not run:",
		);
	});

	test("passes the spec to npm as one argument, with no shell in between", () => {
		const npm = fakeNpm({ stdout: '"1.0.0"' });
		const spec = '@scope/pkg@>=1 <2 || "$(touch pwned)"';
		npmView(spec, ["version"], { preferOnline: true });
		expect(npm.args()).toEqual([
			"view",
			spec,
			"version",
			"--json",
			"--prefer-online",
		]);
	});

	test("runs npm in the directory it is given", () => {
		const npm = fakeNpm({ stdout: "{}" });
		const cwd = tempDir();
		npmView("@scope/pkg", ["dist-tags"], { cwd });
		expect(npm.cwd()).toBe(realpathSync(cwd));
	});
});

/**
 * Running `npm view` directly: a command string that names a quoted or interpolated spec, or
 * "npm" followed by an argument array that opens with "view". A message such as
 * `npm view failed for ...` is not a call.
 */
const NPM_VIEW_CALL =
	/["'`]npm view\s+["'$@]|["'`]npm["'`]\s*,\s*\[\s*["'`]view["'`]/;

describe("npm view lookups", () => {
	test("only the shared helper runs npm view", () => {
		// A script that runs `npm view` itself decides on its own which failures mean
		// "not published", and the copies drift apart.
		const helper = path.join("lib", "npm-registry.mjs");
		const offenders = readdirSync(SCRIPTS_DIR, { recursive: true })
			.filter((file) => /\.(?:c|m)?[jt]s$/.test(file))
			.filter((file) => !file.startsWith(`tests${path.sep}`) && file !== helper)
			.filter((file) =>
				NPM_VIEW_CALL.test(
					stripComments(readFileSync(path.join(SCRIPTS_DIR, file), "utf8")),
				),
			);
		expect(offenders).toEqual([]);
	});

	test("the guard sees both ways of running npm view", () => {
		expect(NPM_VIEW_CALL.test('execSync(`npm view "@scope/pkg" --json`)')).toBe(
			true,
		);
		expect(
			NPM_VIEW_CALL.test(
				'spawnSync(\n\t"npm",\n\t["view", name, "--json"],\n)',
			),
		).toBe(true);
		expect(NPM_VIEW_CALL.test('spawnSync("npm", ["pack", "--dry-run"])')).toBe(
			false,
		);
		expect(NPM_VIEW_CALL.test("new Error(`npm view failed for x`)")).toBe(
			false,
		);
	});
});
