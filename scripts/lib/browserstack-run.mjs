/**
 * The tests a `playwright test --list --reporter=json` report names, counted
 * once each however many projects run them.
 *
 * @param {{ suites?: unknown[] }} report
 * @returns {number}
 */
export function countSpecs(report) {
	let count = 0;
	const visit = (suite) => {
		count += suite.specs?.length ?? 0;
		for (const child of suite.suites ?? []) visit(child);
	};
	for (const suite of report.suites ?? []) visit(suite);
	return count;
}

/**
 * The arguments for `browserstack-node-sdk playwright test` that give every
 * test its own worker, so its own BrowserStack session: iOS allows one context
 * per session and the SDK keeps one session per worker. Retries are off, since
 * a retry can land on a worker whose session another test already used.
 * Refuses more tests than `parallelsPerPlatform`, which may cap the SDK's
 * workers per platform, rather than let a worker run a second test.
 *
 * @param {{ config: string, specs: number, platforms: number, parallelsPerPlatform: number }} run
 * @returns {string[]}
 */
export function browserstackPlaywrightArgs({
	config,
	specs,
	platforms,
	parallelsPerPlatform,
}) {
	if (!Number.isInteger(specs) || specs < 1) {
		throw new Error(`No test tagged @real-device in ${config}.`);
	}
	if (!Number.isInteger(platforms) || platforms < 1) {
		throw new Error("browserstack.yml names no platform.");
	}
	if (specs > parallelsPerPlatform) {
		throw new Error(
			`${specs} tests tagged @real-device in ${config}, more than browserstack.yml's parallelsPerPlatform (${parallelsPerPlatform}); each test needs its own session.`,
		);
	}
	return [
		"playwright",
		"test",
		"--config",
		config,
		"--grep",
		"@real-device",
		// The device handshake, about 20s, runs inside each test's timeout.
		"--timeout",
		"120000",
		"--fully-parallel",
		"--workers",
		String(specs * platforms),
		"--retries",
		"0",
	];
}
