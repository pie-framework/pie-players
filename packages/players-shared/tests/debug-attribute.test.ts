import { afterEach, describe, expect, test } from "bun:test";

import { applyDebugAttribute } from "../src/pie/logger.js";

type Page = { PIE_DEBUG?: boolean };

// Every test file shares one process, so the window another file registered
// comes back after each case.
const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");

const withPage = (page: Page | undefined) => {
	if (page === undefined) {
		delete (globalThis as { window?: unknown }).window;
		return;
	}
	Object.defineProperty(globalThis, "window", {
		value: page,
		configurable: true,
		writable: true,
	});
};

afterEach(() => {
	if (originalWindow)
		Object.defineProperty(globalThis, "window", originalWindow);
	else delete (globalThis as { window?: unknown }).window;
});

describe("applyDebugAttribute", () => {
	test("turns logging off for false, 0 and the empty string, and publishes it", () => {
		for (const value of ["false", "FALSE", "False", "0", "", false]) {
			const page: Page = { PIE_DEBUG: true };
			withPage(page);
			expect(applyDebugAttribute(value)).toBe(false);
			expect(page.PIE_DEBUG).toBe(false);
		}
	});

	test("turns it on for any other value, off included", () => {
		// Hosts already send this attribute, so its meaning is held as it is
		// rather than aligned with the boolean attribute coercion.
		for (const value of ["true", "1", "debug", "off", true]) {
			const page: Page = { PIE_DEBUG: false };
			withPage(page);
			expect(applyDebugAttribute(value)).toBe(true);
			expect(page.PIE_DEBUG).toBe(true);
		}
	});

	test("unset leaves the page's flag deciding", () => {
		const page: Page = { PIE_DEBUG: true };
		withPage(page);
		expect(applyDebugAttribute(undefined)).toBe(true);
		expect(applyDebugAttribute(null)).toBe(true);
		page.PIE_DEBUG = false;
		expect(applyDebugAttribute(undefined)).toBe(false);
		expect(page.PIE_DEBUG).toBe(false);
	});

	test("without a window it resolves the value alone", () => {
		withPage(undefined);
		expect(applyDebugAttribute("true")).toBe(true);
		expect(applyDebugAttribute("false")).toBe(false);
		expect(applyDebugAttribute(undefined)).toBe(false);
	});
});
