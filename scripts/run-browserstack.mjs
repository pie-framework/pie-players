#!/usr/bin/env bun
/**
 * Runs a Playwright config's `@real-device` tests on the platforms in the root
 * `browserstack.yml`, one worker per test and platform.
 *
 * Usage: bun ./scripts/run-browserstack.mjs <playwright config>
 */
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import {
	browserstackPlaywrightArgs,
	countSpecs,
} from "./lib/browserstack-run.mjs";

const SDK = "browserstack-node-sdk@1.81.7";

const config = process.argv[2];
if (!config) {
	console.error("usage: bun ./scripts/run-browserstack.mjs <playwright config>");
	process.exit(2);
}

const listed = spawnSync(
	"bunx",
	["playwright", "test", "--config", config, "--grep", "@real-device", "--list", "--reporter=json"],
	{ encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
);
if (listed.status !== 0) {
	process.stderr.write(listed.stderr);
	process.exit(listed.status ?? 1);
}

const specs = countSpecs(JSON.parse(listed.stdout));
const { platforms, parallelsPerPlatform } = Bun.YAML.parse(
	readFileSync("browserstack.yml", "utf8"),
);
const args = browserstackPlaywrightArgs({
	config,
	specs,
	platforms: platforms?.length ?? 0,
	parallelsPerPlatform: Number(parallelsPerPlatform ?? 1),
});

console.log(`[browserstack] ${specs} tests × ${platforms.length} platforms`);
const run = spawnSync("bunx", [SDK, ...args], { stdio: "inherit" });
process.exit(run.status ?? 1);
