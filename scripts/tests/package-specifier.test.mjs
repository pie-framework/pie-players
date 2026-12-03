import { describe, expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import {
	splitPackageSpecifier,
	toPackageName,
} from "../lib/package-specifier.mjs";

describe("splitPackageSpecifier", () => {
	test("splits a specifier into its package name and exports key", () => {
		expect(splitPackageSpecifier("@pie-players/pie-section-player")).toEqual({
			name: "@pie-players/pie-section-player",
			subpath: ".",
		});
		expect(
			splitPackageSpecifier(
				"@pie-players/pie-section-player/contracts/host-hooks",
			),
		).toEqual({
			name: "@pie-players/pie-section-player",
			subpath: "./contracts/host-hooks",
		});
		expect(splitPackageSpecifier("semver/functions/parse")).toEqual({
			name: "semver",
			subpath: "./functions/parse",
		});
	});
});

describe("toPackageName", () => {
	test("names the package of a scoped or unscoped specifier", () => {
		expect(toPackageName("@scope/name/deep/file.js")).toBe("@scope/name");
		expect(toPackageName("@scope/name")).toBe("@scope/name");
		expect(toPackageName("name/deep")).toBe("name");
		expect(toPackageName("name")).toBe("name");
	});

	test("keeps a scope without a name as it is", () => {
		expect(toPackageName("@scope")).toBe("@scope");
	});
});

describe("repository scripts", () => {
	// Five scripts once derived the package name of a specifier for themselves.
	const REPO = path.join(import.meta.dir, "..", "..");
	const sources = ["scripts", "scripts/lib", "scripts/preloaded-player"]
		.flatMap((dir) =>
			readdirSync(path.join(REPO, dir))
				.filter((name) => /\.(?:mjs|ts)$/.test(name))
				.map((name) => `${dir}/${name}`),
		)
		.filter((file) => file !== "scripts/lib/package-specifier.mjs");

	test.each(sources)("%s derives no package name of its own", (file) => {
		expect(readFileSync(path.join(REPO, file), "utf8")).not.toMatch(
			/\b(?:const|function)\s+(?:toPackageName|packageNameOf|splitPackageSpecifier)\b/,
		);
	});
});
