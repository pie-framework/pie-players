import { describe, expect, test } from "bun:test";

import {
	browserstackPlaywrightArgs,
	countSpecs,
} from "../lib/browserstack-run.mjs";

describe("countSpecs", () => {
	test("counts each test once across nested suites, whatever its projects", () => {
		const report = {
			suites: [
				{
					specs: [{ tests: [{ projectName: "chromium" }, { projectName: "webkit" }] }],
					suites: [{ specs: [{ tests: [] }, { tests: [] }], suites: [{ specs: [{ tests: [] }] }] }],
				},
				{ suites: [] },
			],
		};
		expect(countSpecs(report)).toBe(4);
	});

	test("counts nothing in an empty report", () => {
		expect(countSpecs({})).toBe(0);
	});

	test("refuses more tests than parallelsPerPlatform", () => {
		expect(() =>
			browserstackPlaywrightArgs({ config: "packages/x", specs: 6, platforms: 1, parallelsPerPlatform: 5 }),
		).toThrow(/more than browserstack.yml's parallelsPerPlatform/);
	});
});

describe("browserstackPlaywrightArgs", () => {
	test("gives every test on every platform its own worker, without retries", () => {
		const args = browserstackPlaywrightArgs({ config: "packages/x", specs: 3, platforms: 2, parallelsPerPlatform: 5 });
		expect(args.slice(args.indexOf("--workers"), args.indexOf("--workers") + 2)).toEqual(["--workers", "6"]);
		expect(args).toContain("--fully-parallel");
		expect(args.slice(args.indexOf("--retries"), args.indexOf("--retries") + 2)).toEqual(["--retries", "0"]);
		expect(args.slice(args.indexOf("--grep"), args.indexOf("--grep") + 2)).toEqual(["--grep", "@real-device"]);
	});

	test("refuses a run with no tagged test or no platform", () => {
		expect(() => browserstackPlaywrightArgs({ config: "packages/x", specs: 0, platforms: 1, parallelsPerPlatform: 5 })).toThrow(/No test tagged/);
		expect(() => browserstackPlaywrightArgs({ config: "packages/x", specs: 1, platforms: 0, parallelsPerPlatform: 5 })).toThrow(/no platform/);
	});

	test("refuses more tests than parallelsPerPlatform", () => {
		expect(() =>
			browserstackPlaywrightArgs({ config: "packages/x", specs: 6, platforms: 1, parallelsPerPlatform: 5 }),
		).toThrow(/more than browserstack.yml's parallelsPerPlatform/);
	});
});
