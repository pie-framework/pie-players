import { afterEach, describe, expect, test } from "bun:test";
import {
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import {
	byName,
	isPublishable,
	listPublishablePackages,
	listWorkspacePackages,
} from "../lib/workspace-packages.mjs";

const fixtures = [];
afterEach(() => {
	for (const root of fixtures.splice(0)) {
		rmSync(root, { recursive: true, force: true });
	}
});

/** A root whose manifest declares `workspaces`, with `files` written under it. */
function workspace(workspaces, files = {}) {
	const root = mkdtempSync(path.join(tmpdir(), "pie-workspace-packages-"));
	fixtures.push(root);
	const write = (relPath, content) => {
		mkdirSync(path.dirname(path.join(root, relPath)), { recursive: true });
		writeFileSync(
			path.join(root, relPath),
			typeof content === "string" ? content : JSON.stringify(content),
		);
	};
	write("package.json", { private: true, workspaces });
	for (const [relPath, content] of Object.entries(files)) write(relPath, content);
	return root;
}

const relativeDirs = (packages) => packages.map(({ relativeDir }) => relativeDir);

describe("listWorkspacePackages", () => {
	test("lists every package the globs name, sorted by directory, with its manifest", () => {
		const root = workspace(["packages/*", "tools/*", "apps/*"], {
			"packages/b/package.json": { name: "@scope/b" },
			"packages/a/package.json": { name: "@scope/a", version: "1.0.0" },
			"tools/cli/package.json": { name: "@scope/cli", private: true },
			"apps/demo/package.json": { name: "@scope/demo", private: true },
		});
		const packages = listWorkspacePackages(root);
		expect(relativeDirs(packages)).toEqual([
			"apps/demo",
			"packages/a",
			"packages/b",
			"tools/cli",
		]);
		const [, a] = packages;
		expect(a).toEqual({
			name: "@scope/a",
			dir: path.join(root, "packages/a"),
			relativeDir: "packages/a",
			manifestPath: path.join(root, "packages/a/package.json"),
			manifest: { name: "@scope/a", version: "1.0.0" },
		});
	});

	test("reads literal entries and the object form of workspaces", () => {
		const files = {
			"packages/a/package.json": { name: "@scope/a" },
			"docs/site/package.json": { name: "@scope/site" },
		};
		expect(
			relativeDirs(listWorkspacePackages(workspace(["packages/*", "docs/site"], files))),
		).toEqual(["docs/site", "packages/a"]);
		expect(
			relativeDirs(
				listWorkspacePackages(
					workspace({ packages: ["packages/*"], catalog: {} }, files),
				),
			),
		).toEqual(["packages/a"]);
	});

	test("skips what the glob does not match as a package", () => {
		const root = workspace(["packages/*", "apps/*"], {
			"packages/a/package.json": { name: "@scope/a" },
			// A directory with no manifest, a file, a dot-directory and
			// node_modules: none of them is a workspace package.
			"packages/scratch/notes.txt": "",
			"packages/README.md": "",
			"packages/.cache/package.json": { name: "@scope/cache" },
			"packages/node_modules/package.json": { name: "@scope/hoisted" },
		});
		// `apps/*` names a directory that does not exist.
		expect(relativeDirs(listWorkspacePackages(root))).toEqual(["packages/a"]);
	});

	test("keeps a package without a name, which only the publishable list drops", () => {
		const root = workspace(["packages/*"], {
			"packages/anonymous/package.json": { private: false },
		});
		const [anonymous] = listWorkspacePackages(root);
		expect(anonymous.name).toBeUndefined();
		expect(listPublishablePackages(root)).toEqual([]);
	});

	test("filters to top-level roots", () => {
		const root = workspace(["packages/*", "tools/*"], {
			"packages/a/package.json": { name: "@scope/a" },
			"tools/cli/package.json": { name: "@scope/cli" },
		});
		expect(relativeDirs(listWorkspacePackages(root, { roots: ["packages"] }))).toEqual(
			["packages/a"],
		);
		expect(listWorkspacePackages(root, { roots: ["pkgs"] })).toEqual([]);
	});

	test("fails on a pattern it cannot expand instead of listing fewer packages", () => {
		for (const pattern of ["packages/**", "packages/tool-*", "!packages/a"]) {
			expect(() => listWorkspacePackages(workspace([pattern]))).toThrow(
				`workspaces pattern "${pattern}" is not supported`,
			);
		}
	});

	test("names the manifest that does not parse", () => {
		const root = workspace(["packages/*"], {
			"packages/broken/package.json": "{ not json",
		});
		expect(() => listWorkspacePackages(root)).toThrow("packages/broken/package.json");
	});
});

describe("publishable", () => {
	test("is a name whose private is not truthy, as changeset publish reads it", () => {
		expect(isPublishable({ name: "@scope/a" })).toBe(true);
		expect(isPublishable({ name: "@scope/a", private: false })).toBe(true);
		expect(isPublishable({ name: "@scope/a", private: true })).toBe(false);
		// Changesets tests `private` for truthiness, so a string still keeps it.
		expect(isPublishable({ name: "@scope/a", private: "true" })).toBe(false);
		expect(isPublishable({ private: false })).toBe(false);
		expect(isPublishable({ name: "" })).toBe(false);
		expect(isPublishable(undefined)).toBe(false);
	});

	test("reaches every root the globs name, not only packages/", () => {
		// The case the separate listers missed: a package without `private`
		// under tools/* ships, so every publish check must see it.
		const root = workspace(["packages/*", "tools/*", "apps/*"], {
			"packages/a/package.json": { name: "@scope/a" },
			"tools/new/package.json": { name: "@scope/new" },
			"tools/cli/package.json": { name: "@scope/cli", private: true },
			"apps/demo/package.json": { name: "@scope/demo", private: true },
		});
		expect(relativeDirs(listPublishablePackages(root))).toEqual([
			"packages/a",
			"tools/new",
		]);
		expect(
			relativeDirs(listPublishablePackages(root, { roots: ["packages"] })),
		).toEqual(["packages/a"]);
	});

	test("sorts by name where a report lists packages that way", () => {
		const root = workspace(["packages/*"], {
			"packages/players-shared/package.json": { name: "@scope/pie-players-shared" },
			"packages/theme/package.json": { name: "@scope/pie-theme" },
			"packages/tts-core/package.json": { name: "@scope/a-tts-core" },
		});
		expect(listPublishablePackages(root).sort(byName).map(({ name }) => name)).toEqual([
			"@scope/a-tts-core",
			"@scope/pie-players-shared",
			"@scope/pie-theme",
		]);
	});
});

describe("repository scripts", () => {
	// Twenty-odd scripts once read the root manifest's globs on their own, with
	// four definitions of "publishable" and three root sets between them.
	const REPO = path.join(import.meta.dir, "..", "..");
	const OWN_RECORDS = {
		// bun.lock's `workspaces` holds what each package declares, not the globs.
		"scripts/check-lock-consistency.mjs": "bun.lock",
	};
	const sources = [
		...["scripts", "scripts/lib"].flatMap((dir) =>
			readdirSync(path.join(REPO, dir))
				.filter((file) => /\.(?:mjs|ts)$/.test(file))
				.map((file) => `${dir}/${file}`),
		),
		"test-support/workspace-sources.ts",
	].filter(
		(file) => file !== "scripts/lib/workspace-packages.mjs" && !(file in OWN_RECORDS),
	);

	test.each(sources)("%s reads no workspaces globs of its own", (file) => {
		expect(readFileSync(path.join(REPO, file), "utf8")).not.toMatch(
			/\.workspaces\b/,
		);
	});
});
