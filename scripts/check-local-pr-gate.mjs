#!/usr/bin/env node

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import {
	LOCAL_GATE_E2E_SUITES,
	planLocalE2e,
} from "./lib/local-e2e-suites.mjs";
import { readJson } from "./lib/read-json.mjs";

const ROOT = process.cwd();
const requiredPreCommitCommands = [
	"check:changeset-patch-only",
	"check:local-pr-gate",
	"check:resolution-boundary",
	"check:deps",
	"check:lock-consistency",
	"check:package-metadata",
	// Only the inventory half of `check:docs`. The rest of that script builds
	// `apps/docs`, which is CI's job — but a new publishable package missing from
	// the inventory is a one-line edit found by a 50ms string comparison, and the
	// alternative is discovering it from CI after a six-minute push.
	"check:docs:publishable-packages",
	"check:svelte-runtime-deps",
	"check:custom-elements",
	"check:ce-define-safety",
	"check:speech-composition-purity",
	"check:source-exports",
	"check:api-report",
	"check:consumer-boundaries",
	"check:scripts",
	"lint:biome",
	"check",
];

const requiredCiLintTypecheckCommands = [
	"check:local-pr-gate",
	// A fresh CI checkout has nothing above it, so this always passes there. It is
	// listed for the pre-push run of this gate, which happens in local worktrees.
	"check:resolution-boundary",
	"check:deps",
	"check:lock-consistency",
	"check:package-metadata",
	"check:docs:publishable-packages",
	"check:svelte-runtime-deps",
	"check:custom-elements",
	"check:ce-define-safety",
	"check:speech-composition-purity",
	"check:api-report",
	"check:theme-tokens",
	"check:css-import-delivery",
	"check:scripts",
	"build",
	// Reads build output, so it must follow the build: ahead of it, it reads a
	// stale `dist` locally and none at all in a fresh CI checkout.
	"check:custom-elements:dist",
	"check:player-tool-boundaries",
	// Asserts the built bundle shape: toolkit custom elements stay minified and
	// code-split, speech-rule-engine stays external and dynamically imported, and
	// no sourcemaps reach published output. It runs `check:player-tool-boundaries`
	// itself, so that step above is redundant at runtime but kept explicit because
	// this list is the readable contract for what the gate covers.
	"check:bundle-safety",
	"check:portable-build-paths",
	"check:publint",
	"check:types-publish",
	"check:svelte-type-imports",
	"check:declaration-reachability",
	"check:pack-integrity",
	"check:node-consumer-imports",
	"check:ce-composition",
	"check:consumer-boundaries",
	"lint:all",
];

const requiredPrePushCommands = ["verify:local-pr"];

const requiredLocalPrCommands = [
	"check:changeset-patch-only",
	"verify:ci-lint-typecheck",
	"test:e2e:local-gate",
];

const LOCAL_GATE_E2E_COMMAND = "bun ./scripts/run-local-e2e.mjs";

/** Suites `test:e2e:local-gate` must run; scripts/lib/local-e2e-suites.mjs lists them. */
const requiredLocalE2eSuites = [
	"section-player:critical",
	"item-player:critical",
	"assessment-player",
];

const requiredCiE2eCommands = [
	"test:e2e:item-player:critical",
	"test:e2e:assessment-player",
];

/**
 * CI must run the whole section-player suite, not the critical subset, split
 * across every shard of its matrix. Matched on the full run line rather than by
 * substring, because `test:e2e:section-player` is a prefix of
 * `test:e2e:section-player:critical` and a substring check would accept the
 * subset it exists to forbid; a fixed `--shard=1/4` would run a quarter of it.
 *
 * The subset stays in `verify:local-pr` on purpose: CI is the safety net, and an
 * ordinary push should not pay ten minutes for it.
 */
const requiredCiSectionPlayerCommand =
	/run:\s*bun run test:e2e:section-player --shard=\$\{\{ matrix\.shard \}\}\/\$\{\{ strategy\.job-total \}\}\s*$/m;

const requiredCiItemPlayerCommand =
	/run:\s*bun run test:e2e:item-player:critical --shard=\$\{\{ matrix\.shard \}\}\/\$\{\{ strategy\.job-total \}\}\s*$/m;

function collectMissingOrderedCommands({
	scripts,
	scriptName,
	required,
	failures,
}) {
	const script = scripts?.[scriptName];
	if (typeof script !== "string") {
		failures.push(`package.json is missing script "${scriptName}".`);
		return;
	}

	const commands = script
		.split("&&")
		.map((part) => part.trim())
		.filter(Boolean);
	let previousIndex = -1;
	for (const command of required) {
		const token = `bun run ${command}`;
		const index = commands.indexOf(token);
		if (index === -1) {
			failures.push(`${scriptName} is missing "${token}".`);
			continue;
		}
		if (index <= previousIndex) {
			failures.push(`${scriptName} runs "${token}" out of order.`);
		}
		previousIndex = index;
	}
}

export function collectGateFailures({
	packageJson,
	lefthook,
	ciWorkflow,
	prePushGate = "",
	prePushHookScript = "",
	localE2eSuites = LOCAL_GATE_E2E_SUITES,
}) {
	const failures = [];
	const scripts = packageJson.scripts;

	collectMissingOrderedCommands({
		scripts,
		scriptName: "verify:pre-commit",
		required: requiredPreCommitCommands,
		failures,
	});

	collectMissingOrderedCommands({
		scripts,
		scriptName: "verify:ci-lint-typecheck",
		required: requiredCiLintTypecheckCommands,
		failures,
	});

	collectMissingOrderedCommands({
		scripts,
		scriptName: "verify:pre-push",
		required: requiredPrePushCommands,
		failures,
	});

	collectMissingOrderedCommands({
		scripts,
		scriptName: "verify:local-pr",
		required: requiredLocalPrCommands,
		failures,
	});

	// `test:e2e:local-gate` runs the same build and `:prebuilt` scripts CI's
	// `test:e2e:<suite>` chains, reordered so the suites run concurrently.
	if (scripts?.["test:e2e:local-gate"] !== LOCAL_GATE_E2E_COMMAND) {
		failures.push(`test:e2e:local-gate must run "${LOCAL_GATE_E2E_COMMAND}".`);
	}
	for (const suite of requiredLocalE2eSuites) {
		if (!localE2eSuites.includes(suite)) {
			failures.push(`test:e2e:local-gate does not run "test:e2e:${suite}".`);
		}
	}
	failures.push(...planLocalE2e(scripts, localE2eSuites).failures);

	// Every suite in CI's e2e matrix also runs before push, so a failure there is
	// never the first anyone hears of it. A required suite is reported above.
	// The value may be quoted or followed by a comment, as YAML allows.
	const ciMatrixSuites = Array.from(
		ciWorkflow.matchAll(
			/^\s*(?:-\s+)?command:\s*(["']?)test:e2e:([\w:-]+)\1\s*(?:#.*)?$/gm,
		),
		(match) => match[2],
	);
	// Reading no suite at all means the matrix changed shape, not that it is empty;
	// passing then would compare the local gate with nothing.
	if (ciMatrixSuites.length === 0) {
		failures.push(
			"Found no `command: test:e2e:<suite>` entry in CI's e2e matrix to compare the local gate with.",
		);
	}
	for (const suite of ciMatrixSuites) {
		if (
			!localE2eSuites.includes(suite) &&
			!requiredLocalE2eSuites.includes(suite)
		) {
			failures.push(
				`test:e2e:local-gate does not run "test:e2e:${suite}", which CI's e2e matrix runs.`,
			);
		}
	}

	// The pre-push hook reaches verify:pre-push through scripts/pre-push-gate.mjs, which
	// skips the gate for pushes that carry no new commits. That indirection is only safe
	// while every link holds, so assert each one: the hook runs the wrapper as a script
	// job, the wrapper is fed the pushed refs, and the wrapper still delegates to the real
	// gate. Break any one of them and the hook either stops gating or gates nothing. A
	// `run:` command breaks the first: lefthook skips a pre-push command whose push-file
	// list is empty, and a push that only deletes files produces an empty one.
	if (!lefthook.includes("script: pre-push-gate.sh")) {
		failures.push(
			"lefthook pre-push must run pre-push-gate.sh as a script job.",
		);
	}

	if (/^\s*run:.*pre-push-gate/m.test(lefthook)) {
		failures.push(
			"lefthook pre-push must not run the gate as a `run:` command, which lefthook skips when a push only deletes files.",
		);
	}

	if (!prePushHookScript.includes("bun ./scripts/pre-push-gate.mjs")) {
		failures.push(
			".lefthook/pre-push/pre-push-gate.sh must run bun ./scripts/pre-push-gate.mjs.",
		);
	}

	if (!lefthook.includes("use_stdin: true")) {
		failures.push(
			"lefthook pre-push must set use_stdin: true so the gate can see the pushed refs.",
		);
	}

	if (!prePushGate.includes("verify:pre-push")) {
		failures.push(
			"scripts/pre-push-gate.mjs must delegate to bun run verify:pre-push.",
		);
	}

	if (!lefthook.includes("run: bun run verify:pre-commit")) {
		failures.push("lefthook pre-commit must run bun run verify:pre-commit.");
	}

	if (!ciWorkflow.includes("run: bun run verify:ci-lint-typecheck")) {
		failures.push(
			"CI Lint & Typecheck must run bun run verify:ci-lint-typecheck.",
		);
	}

	for (const command of requiredCiE2eCommands) {
		if (!ciWorkflow.includes(command)) {
			failures.push(`CI critical e2e matrix is missing "${command}".`);
		}
	}

	if (!requiredCiSectionPlayerCommand.test(ciWorkflow)) {
		failures.push(
			'CI must run the full section-player suite across its shards ("bun run test:e2e:section-player --shard=${{ matrix.shard }}/${{ strategy.job-total }}"), not a subset.',
		);
	}

	if (!requiredCiItemPlayerCommand.test(ciWorkflow)) {
		failures.push(
			"CI must run the complete critical item-player suite across every shard in its matrix.",
		);
	}

	return failures;
}

function main() {
	const packageJsonPath = path.join(ROOT, "package.json");
	const lefthookPath = path.join(ROOT, "lefthook.yml");
	const ciWorkflowPath = path.join(ROOT, ".github", "workflows", "ci.yml");

	const prePushGatePath = path.join(ROOT, "scripts", "pre-push-gate.mjs");
	const prePushHookScriptPath = path.join(
		ROOT,
		".lefthook",
		"pre-push",
		"pre-push-gate.sh",
	);

	const packageJson = readJson(packageJsonPath);
	const lefthook = readFileSync(lefthookPath, "utf8");
	const ciWorkflow = readFileSync(ciWorkflowPath, "utf8");
	const prePushGate = readFileSync(prePushGatePath, "utf8");
	const prePushHookScript = existsSync(prePushHookScriptPath)
		? readFileSync(prePushHookScriptPath, "utf8")
		: "";
	const failures = collectGateFailures({
		packageJson,
		lefthook,
		ciWorkflow,
		prePushGate,
		prePushHookScript,
	});

	if (failures.length > 0) {
		console.error("[check-local-pr-gate] Local PR gate is incomplete:");
		for (const failure of failures) {
			console.error(`- ${failure}`);
		}
		process.exit(1);
	}

	console.log(
		"[check-local-pr-gate] OK: early pre-commit, full pre-push, local PR, and CI gates are configured",
	);
}

if (import.meta.main) main();
