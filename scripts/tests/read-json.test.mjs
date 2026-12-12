import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { readJson, readJsonOrNull } from "../lib/read-json.mjs";

const fixtures = [];
afterEach(() => {
	for (const dir of fixtures.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** A temporary file holding `text`. */
function file(name, text) {
	const dir = mkdtempSync(path.join(tmpdir(), "pie-read-json-"));
	fixtures.push(dir);
	const filePath = path.join(dir, name);
	if (text !== undefined) writeFileSync(filePath, text);
	return filePath;
}

describe("readJson", () => {
	test("parses the file", () => {
		expect(readJson(file("package.json", '{ "name": "a", "private": true }'))).toEqual({
			name: "a",
			private: true,
		});
	});

	test("throws as readFileSync does for a missing file", () => {
		const missing = file("missing.json");
		expect(() => readJson(missing)).toThrow(expect.objectContaining({ code: "ENOENT" }));
	});

	test("names the file whose JSON is invalid, keeping the parser's error", () => {
		const broken = file("tsconfig.json", '{ // a comment\n "compilerOptions": {} }');
		let thrown;
		try {
			readJson(broken);
		} catch (error) {
			thrown = error;
		}
		expect(thrown).toBeInstanceOf(SyntaxError);
		expect(thrown.message.startsWith(`${broken}: `)).toBe(true);
		expect(thrown.cause).toBeInstanceOf(SyntaxError);
		expect(thrown.message).toBe(`${broken}: ${thrown.cause.message}`);
	});

	test("rejects an empty file", () => {
		expect(() => readJson(file("empty.json", ""))).toThrow(SyntaxError);
	});
});

describe("readJsonOrNull", () => {
	test("is the parsed file, or null when it is missing or invalid", () => {
		expect(readJsonOrNull(file("ok.json", "[1, 2]"))).toEqual([1, 2]);
		expect(readJsonOrNull(file("missing.json"))).toBeNull();
		expect(readJsonOrNull(file("broken.json", "{ nope"))).toBeNull();
	});
});

describe("repository scripts", () => {
	// Twenty-odd scripts once defined the same reader, with different handling
	// of a missing or invalid file; the deliberate variants are named wrappers.
	const REPO = path.join(import.meta.dir, "..", "..");
	const sources = ["scripts", "scripts/lib", "scripts/preloaded-player"]
		.flatMap((dir) =>
			readdirSync(path.join(REPO, dir))
				.filter((name) => /\.(?:mjs|ts)$/.test(name))
				.map((name) => `${dir}/${name}`),
		)
		.filter((file) => file !== "scripts/lib/read-json.mjs");

	test.each(sources)("%s defines no JSON file reader of its own", (file) => {
		expect(readFileSync(path.join(REPO, file), "utf8")).not.toMatch(
			/\b(?:const|function)\s+readJson(?:OrNull)?\b/,
		);
	});
});
