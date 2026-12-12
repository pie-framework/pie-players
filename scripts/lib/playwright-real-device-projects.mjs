/**
 * The project a config runs on BrowserStack's real devices: one project, the
 * tests tagged `@real-device`, which `browserstack-node-sdk` runs once per
 * platform in the root `browserstack.yml`. The SDK owns the device list, so a
 * config names no device here.
 *
 * Opt-in through `PIE_E2E_BROWSERSTACK=1`, which the `test:e2e:browserstack:*`
 * scripts set. With it, a config's own projects are replaced, since the SDK
 * would otherwise run Chromium, Firefox and WebKit projects on every device;
 * without it, this returns null and the config keeps its projects, so the
 * required suites and the pre-push gate are unchanged.
 *
 * A test earns `@real-device` when what it checks depends on the device:
 * Safari and iPadOS rendering, real speech or audio, the system's fonts. It
 * must use only what BrowserStack drives on iOS: one context and one page, no
 * CDP session, taps rather than multi-touch drags.
 *
 * @returns {import("@playwright/test").Project[] | null}
 */
export function realDeviceProjects() {
	if (process.env.PIE_E2E_BROWSERSTACK !== "1") return null;
	return [{ name: "real-device", grep: /@real-device\b/ }];
}
