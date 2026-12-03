#!/usr/bin/env node

import { npmView } from "./lib/npm-registry.mjs";
import { planRetry, policyFromEnv } from "./lib/registry-propagation.mjs";

const readArgValue = (name) => {
	const idx = process.argv.indexOf(name);
	if (idx === -1) return undefined;
	return process.argv[idx + 1];
};

const rawPublished =
	readArgValue("--published-json") || process.env.PUBLISHED_PACKAGES_JSON || "";

if (!rawPublished) {
	console.log(
		"[check-published-closure] No published package payload provided, skipping.",
	);
	process.exit(0);
}

let publishedPackages;
try {
	publishedPackages = JSON.parse(rawPublished);
} catch (error) {
	console.error(
		"[check-published-closure] Failed to parse published package JSON payload.",
	);
	console.error(String(error));
	process.exit(1);
}

if (!Array.isArray(publishedPackages) || publishedPackages.length === 0) {
	console.log(
		"[check-published-closure] No published packages in payload, skipping.",
	);
	process.exit(0);
}

const propagationPolicy = policyFromEnv(process.env);
const startedAt = Date.now();

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// --prefer-online revalidates the packument instead of trusting npm's local cache. Without it a
// packument fetched earlier in this same run — before the publish, or before a later package went
// out — answers for a version that now exists.
const runNpmViewOnce = (specifier, field) => {
	const result = npmView(specifier, field ? [field] : [], {
		preferOnline: true,
	});
	if (result.status === "found") return result.value ?? null;
	// An "unpublished" answer throws as well: this soon after the publish it is usually
	// registry lag, which runNpmView retries.
	throw new Error(
		`npm view failed for ${specifier}${field ? ` ${field}` : ""}: ${result.detail}`,
	);
};

const runNpmView = async (specifier, field) => {
	for (let attempt = 1; ; attempt++) {
		try {
			return runNpmViewOnce(specifier, field);
		} catch (error) {
			const { retry, delayMs, reason } = planRetry({
				attempt,
				elapsedMs: Date.now() - startedAt,
				message: error.message,
				policy: propagationPolicy,
			});

			if (!retry) {
				if (attempt > 1) {
					error.message = `${error.message}\n  (${attempt} attempt(s) over ${Math.round((Date.now() - startedAt) / 1_000)}s; ${reason})`;
				}
				throw error;
			}

			console.warn(
				`[check-published-closure] ${specifier}${field ? ` ${field}` : ""} not on the registry yet (attempt ${attempt}, ${Math.round((Date.now() - startedAt) / 1_000)}s of ${Math.round(propagationPolicy.deadlineMs / 1_000)}s); retrying in ${delayMs / 1_000}s`,
			);
			await sleep(delayMs);
		}
	}
};

const failures = [];

for (const pkg of publishedPackages) {
	const name = pkg?.name;
	const version = pkg?.version;
	if (!name || !version) {
		failures.push(`Invalid published package entry: ${JSON.stringify(pkg)}`);
		continue;
	}

	let deps;
	try {
		deps = await runNpmView(`${name}@${version}`, "dependencies");
	} catch (error) {
		failures.push(String(error.message));
		continue;
	}

	if (!deps || typeof deps !== "object") continue;

	for (const [depName, depRange] of Object.entries(deps)) {
		if (!depName.startsWith("@pie-players/")) continue;
		if (typeof depRange !== "string" || depRange.length === 0) {
			failures.push(
				`${name}@${version} has invalid dependency range for ${depName}: ${String(depRange)}`,
			);
			continue;
		}
		if (depRange.startsWith("workspace:")) {
			failures.push(
				`${name}@${version} leaked workspace range for ${depName}: ${depRange}`,
			);
			continue;
		}

		try {
			const resolved = await runNpmView(`${depName}@${depRange}`, "version");
			if (!resolved || typeof resolved !== "string") {
				failures.push(
					`${name}@${version} -> ${depName}@${depRange} did not resolve to a concrete version`,
				);
			}
		} catch (error) {
			failures.push(
				`${name}@${version} has unresolved internal dependency ${depName}@${depRange}: ${error.message}`,
			);
		}
	}
}

if (failures.length > 0) {
	console.error(
		`[check-published-closure] Found ${failures.length} publish-closure issue(s):`,
	);
	for (const failure of failures) {
		console.error(`- ${failure}`);
	}
	process.exit(1);
}

console.log(
	`[check-published-closure] OK: validated internal dependency closure for ${publishedPackages.length} published package(s)`,
);
