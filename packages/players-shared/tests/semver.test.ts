import { describe, expect, test } from "bun:test";
import * as reference from "semver";
import {
	compareSemver,
	semverMajor,
	semverMinor,
	validSemver,
} from "../src/loaders/semver.js";

// The loaders' semver functions replaced the `semver` package; these cases pin
// them to its strict-mode answers.
const VERSIONS = [
	"0.0.0",
	"0.1.0",
	"0.1.1",
	"1.0.0",
	"1.2.3",
	"10.20.30",
	"1.0.0-alpha",
	"1.0.0-alpha.1",
	"1.0.0-alpha.beta",
	"1.0.0-beta",
	"1.0.0-beta.2",
	"1.0.0-beta.11",
	"1.0.0-rc.1",
	"1.0.0-0",
	"1.0.0-1",
	"1.0.0-10",
	"1.0.0-0a",
	"1.0.0--",
	"1.0.0-x-y-z.--",
	"19.0.0-rc-66855b96-20241106",
	"19.0.0-rc-7b3c2a1f-20241107",
	"1.0.0+build.1",
	"1.0.0-alpha+001",
	"v1.2.3",
	" 1.2.3 ",
	`${Number.MAX_SAFE_INTEGER}.0.0`,
];

const INVALID = [
	"",
	"1",
	"1.2",
	"1.2.3.4",
	"01.2.3",
	"1.02.3",
	"1.2.03",
	"1.0.0-01",
	"1.0.0-",
	"1.0.0-alpha..1",
	"1.0.0+",
	"1.0.0-alpha_beta",
	"=1.2.3",
	"V1.2.3",
	"^1.2.3",
	"latest",
	"9007199254740992.0.0",
	`1.0.0-${"a".repeat(300)}`,
];

describe("validSemver", () => {
	test.each([...VERSIONS, ...INVALID])("%p matches semver.valid", (version) => {
		expect(validSemver(version)).toBe(reference.valid(version));
	});
});

describe("compareSemver", () => {
	test("orders every pair as semver.compare does", () => {
		for (const a of VERSIONS) {
			for (const b of VERSIONS) {
				expect([a, b, compareSemver(a, b)]).toEqual([
					a,
					b,
					reference.compare(a, b),
				]);
			}
		}
	});

	test("throws on an invalid version", () => {
		for (const version of INVALID) {
			expect(() => compareSemver(version, "1.0.0")).toThrow(TypeError);
			expect(() => compareSemver("1.0.0", version)).toThrow(TypeError);
		}
	});
});

describe("semverMajor and semverMinor", () => {
	test.each(VERSIONS)("%p matches semver.major and semver.minor", (version) => {
		expect(semverMajor(version)).toBe(reference.major(version));
		expect(semverMinor(version)).toBe(reference.minor(version));
	});

	test("throw on an invalid version", () => {
		for (const version of INVALID) {
			expect(() => semverMajor(version)).toThrow(TypeError);
			expect(() => semverMinor(version)).toThrow(TypeError);
		}
	});
});
