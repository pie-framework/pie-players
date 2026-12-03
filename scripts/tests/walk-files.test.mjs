import { afterEach, describe, expect, test } from "bun:test";
import {
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import {
	DEFAULT_SKIP_DIRS,
	walkEveryFile,
	walkFiles,
	withExtensions,
} from "../lib/walk-files.mjs";

const fixtures = [];
afterEach(() => {
	for (const dir of fixtures.splice(0))
		rmSync(dir, { recursive: true, force: true });
});

/** A temporary directory holding `files`, each a root-relative path. */
function tree(files) {
	const root = mkdtempSync(path.join(tmpdir(), "pie-walk-files-"));
	fixtures.push(root);
	for (const file of files) {
		mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
		writeFileSync(path.join(root, file), "");
	}
	return root;
}

const relativeTo = (root) => (files) =>
	files.map((file) => path.relative(root, file).replaceAll(path.sep, "/"));

describe("walkFiles", () => {
	test("skips dependencies, build output and tool caches at any depth", () => {
		const root = tree([
			"src/index.ts",
			...DEFAULT_SKIP_DIRS.map((name) => `${name}/skipped.ts`),
			...DEFAULT_SKIP_DIRS.map((name) => `src/${name}/skipped.ts`),
		]);
		expect(relativeTo(root)(walkFiles(root))).toEqual(["src/index.ts"]);
	});

	test("walks the root whatever its name", () => {
		const root = tree(["dist/index.js", "dist/nested/dist/skipped.js"]);
		const dist = path.join(root, "dist");
		expect(relativeTo(dist)(walkFiles(dist))).toEqual(["index.js"]);
	});

	test("adds the caller's directory names to the defaults", () => {
		const root = tree([
			"src/a.ts",
			"src/tests/a.test.ts",
			"tests/b.test.ts",
			"dist/a.js",
		]);
		expect(relativeTo(root)(walkFiles(root, { skipDirs: ["tests"] }))).toEqual([
			"src/a.ts",
		]);
	});

	test("prunes a directory by its path", () => {
		const root = tree([
			"a.ts",
			"nested/package.json",
			"nested/b.ts",
			"src/c.ts",
		]);
		const pruned = [];
		const files = walkFiles(root, {
			pruneDir: (dir) => {
				pruned.push(path.relative(root, dir));
				return dir === path.join(root, "nested");
			},
		});
		expect(relativeTo(root)(files)).toEqual(["a.ts", "src/c.ts"]);
		expect(pruned).toEqual(["nested", "src"]);
	});

	test("keeps the files includeFile accepts, given their absolute path", () => {
		const root = tree(["a.ts", "b.svelte", "c.md", "d.d.ts"]);
		const seen = [];
		const files = walkFiles(root, {
			includeFile: (file) => {
				seen.push(file);
				return withExtensions(".ts", ".svelte")(file);
			},
		});
		expect(relativeTo(root)(files)).toEqual(["a.ts", "b.svelte", "d.d.ts"]);
		expect(seen.every((file) => path.isAbsolute(file))).toBe(true);
	});

	test("lists files depth first in name order", () => {
		const root = tree(["b/z.ts", "a.ts", "b/a.ts", "a-b.ts", "c.ts", "a/b.ts"]);
		expect(relativeTo(root)(walkFiles(root))).toEqual([
			"a/b.ts",
			"a-b.ts",
			"a.ts",
			"b/a.ts",
			"b/z.ts",
			"c.ts",
		]);
	});

	test("neither follows nor lists a symbolic link", () => {
		const root = tree(["src/a.ts", "outside/b.ts"]);
		symlinkSync(
			path.join(root, "outside"),
			path.join(root, "src", "linked-dir"),
		);
		symlinkSync(
			path.join(root, "outside", "b.ts"),
			path.join(root, "src", "linked.ts"),
		);
		const src = path.join(root, "src");
		expect(relativeTo(src)(walkFiles(src))).toEqual(["a.ts"]);
		expect(relativeTo(src)(walkEveryFile(src))).toEqual(["a.ts"]);
	});

	test("throws for a missing root, as readdirSync does", () => {
		const root = tree([]);
		expect(() => walkFiles(path.join(root, "missing"))).toThrow(
			expect.objectContaining({ code: "ENOENT" }),
		);
	});
});

describe("walkEveryFile", () => {
	test("skips no directory", () => {
		const root = tree([
			"index.js",
			"node_modules/dep/index.js",
			"build/chunk.js",
			"a/dist/b.js",
		]);
		expect(relativeTo(root)(walkEveryFile(root))).toEqual([
			"a/dist/b.js",
			"build/chunk.js",
			"index.js",
			"node_modules/dep/index.js",
		]);
	});

	test("keeps the files includeFile accepts", () => {
		const root = tree(["a.js", "a.js.map", "types/a.d.ts"]);
		expect(
			relativeTo(root)(
				walkEveryFile(root, { includeFile: withExtensions(".js") }),
			),
		).toEqual(["a.js"]);
	});
});

describe("repository scripts", () => {
	// A dozen scripts once walked the source with their own list of directories
	// to skip, and the lists had drifted apart. Two of the names that appear only
	// in such a list mark a new one.
	const LIST_ONLY_NAMES = [
		".git",
		".svelte-kit",
		".turbo",
		"coverage",
		"node_modules",
	];
	const REPO = path.join(import.meta.dir, "..", "..");
	const sources = ["scripts", "scripts/lib", "scripts/preloaded-player"]
		.flatMap((dir) =>
			readdirSync(path.join(REPO, dir))
				.filter((name) => /\.(?:mjs|ts)$/.test(name))
				.map((name) => `${dir}/${name}`),
		)
		.filter((file) => file !== "scripts/lib/walk-files.mjs");

	test.each(sources)("%s keeps no directory skip list of its own", (file) => {
		const source = readFileSync(path.join(REPO, file), "utf8");
		const named = LIST_ONLY_NAMES.filter(
			(name) => source.includes(`"${name}"`) || source.includes(`'${name}'`),
		);
		expect(named.length).toBeLessThan(2);
	});
});
