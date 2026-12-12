import { afterEach, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const SCRIPT = path.resolve(import.meta.dir, "..", "check-provenance.mjs");
const roots = [];

afterEach(() => {
	for (const root of roots.splice(0)) {
		rmSync(root, { recursive: true, force: true });
	}
});

/**
 * Run check-provenance at 1.0.0 in a one-package workspace, with every registry read answered
 * `status` and `body`. A zero deadline turns off the wait for registry lag, so a missing
 * version is reported on the first read.
 */
const runAgainstRegistry = (status, body) => {
	const root = mkdtempSync(path.join(os.tmpdir(), "check-provenance-"));
	roots.push(root);
	writeFileSync(
		path.join(root, "package.json"),
		JSON.stringify({ name: "root", private: true, workspaces: ["packages/*"] }),
	);
	mkdirSync(path.join(root, "packages", "a"), { recursive: true });
	writeFileSync(
		path.join(root, "packages", "a", "package.json"),
		JSON.stringify({ name: "@scope/a", version: "1.0.0" }),
	);
	const registry = path.join(root, "registry.mjs");
	const registryBody = path.join(root, "registry-body.json");
	writeFileSync(registryBody, JSON.stringify(body));
	writeFileSync(
		registry,
		`import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
const body = JSON.parse(readFileSync(new URL(${JSON.stringify(pathToFileURL(registryBody).href)}), "utf8"));
globalThis.fetch = async () => new Response(JSON.stringify(body), { status: ${status}, headers: { "content-type": "application/json" } });
`,
	);
	const res = spawnSync(
		process.execPath,
		["--preload", registry, SCRIPT, "1.0.0"],
		{
			cwd: root,
			encoding: "utf8",
			env: { ...process.env, PIE_REGISTRY_PROPAGATION_DEADLINE_SECONDS: "0" },
		},
	);
	return { code: res.status, output: `${res.stdout}${res.stderr}` };
};

describe("check-provenance", () => {
	test("a version with attestations passes", () => {
		const { code, output } = runAgainstRegistry(200, {
			versions: { "1.0.0": { dist: { attestations: { url: "x" } } } },
		});
		expect(output).toContain("provenance ok");
		expect(code).toBe(0);
	});

	test("a version without attestations fails as published without provenance", () => {
		const { code, output } = runAgainstRegistry(200, {
			versions: { "1.0.0": { dist: {} } },
		});
		expect(output).toContain("NO PROVENANCE");
		expect(code).toBe(1);
	});

	test("a version the registry lacks is not published", () => {
		const { code, output } = runAgainstRegistry(200, {
			versions: { "0.9.0": {} },
		});
		expect(output).toContain("@scope/a: no 1.0.0 on the registry");
		expect(code).toBe(1);
	});

	test("a package the registry lacks is not published", () => {
		const { code, output } = runAgainstRegistry(404, { error: "Not found" });
		expect(output).toContain("@scope/a: no 1.0.0 on the registry");
		expect(code).toBe(1);
	});

	test("any other failed response is a failed fetch, not a missing release", () => {
		for (const status of [401, 403, 429, 500, 503]) {
			const { code, output } = runAgainstRegistry(status, { error: "nope" });
			expect(output).toContain(
				`@scope/a: registry fetch failed: HTTP ${status}`,
			);
			expect(output).not.toContain("NOT PUBLISHED");
			expect(code).toBe(1);
		}
	});
});
