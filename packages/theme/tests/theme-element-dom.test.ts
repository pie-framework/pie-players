import { GlobalRegistrator } from "@happy-dom/global-registrator";
import {
	afterAll,
	afterEach,
	beforeAll,
	describe,
	expect,
	spyOn,
	test,
} from "bun:test";

import { registerPieColorSchemes } from "../src/color-schemes.js";
import {
	registerPieThemeProvider,
	type ThemeProviderAdapter,
	unregisterPieThemeProvider,
} from "../src/providers.js";
import type { PieThemeElement } from "../src/theme-element.js";

const ownsDom = typeof window === "undefined";
if (ownsDom) GlobalRegistrator.register();
const { definePieTheme } = await import("../src/theme-element.js");

const TEST_TAG = "pie-theme-dom-contract-test";
const TEST_PROVIDER_ID = "theme-dom-contract-provider";
const receipts: Array<{ unregister(): void }> = [];

type MutableMediaQueryList = MediaQueryList & { matches: boolean };

function pieThemeElement(
	attributes: Record<string, string> = {},
): PieThemeElement {
	const element = document.createElement(TEST_TAG) as PieThemeElement;
	for (const [name, value] of Object.entries(attributes)) {
		element.setAttribute(name, value);
	}
	return element;
}

function removePieThemeStyles(target: HTMLElement): void {
	const names = Array.from({ length: target.style.length }, (_, index) =>
		target.style.item(index),
	);
	for (const name of names) {
		if (name.startsWith("--pie-")) target.style.removeProperty(name);
	}
	target.removeAttribute("data-theme");
	target.removeAttribute("data-color-scheme");
	target.style.removeProperty("color-scheme");
}

function installDarkPreference(): () => void {
	const original = Object.getOwnPropertyDescriptor(window, "matchMedia");
	Object.defineProperty(window, "matchMedia", {
		configurable: true,
		value: (query: string) =>
			({
				matches: query === "(prefers-color-scheme: dark)",
				media: query,
				onchange: null,
				addEventListener() {},
				removeEventListener() {},
				addListener() {},
				removeListener() {},
				dispatchEvent: () => true,
			}) satisfies MediaQueryList,
	});
	return () => {
		if (original) Object.defineProperty(window, "matchMedia", original);
		else Reflect.deleteProperty(window, "matchMedia");
	};
}

beforeAll(() => {
	definePieTheme(TEST_TAG);
});

afterAll(() => {
	if (ownsDom && GlobalRegistrator.isRegistered) GlobalRegistrator.unregister();
});

afterEach(() => {
	for (const receipt of receipts.splice(0)) receipt.unregister();
	unregisterPieThemeProvider(TEST_PROVIDER_ID);
	document.body.replaceChildren();
	removePieThemeStyles(document.documentElement);
	document.documentElement.style.removeProperty("--host-contract-token");
});

describe("pie-theme DOM contract", () => {
	test("does not mutate document scope until connected", () => {
		const element = pieThemeElement({
			scope: "document",
			theme: "dark",
			provider: "none",
		});

		expect(document.documentElement.hasAttribute("data-theme")).toBe(false);
		expect(
			document.documentElement.style.getPropertyValue("--pie-primary"),
		).toBe("");

		document.body.append(element);
		expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
		expect(
			document.documentElement.style.getPropertyValue("--pie-primary"),
		).toBe("#ffff00");
	});

	test("a light scope nested in a dark theme or a scheme resets their choice states", () => {
		const outer = pieThemeElement({
			theme: "dark",
			scheme: "yellow-on-blue",
			provider: "none",
		});
		const inner = pieThemeElement({
			scope: "self",
			theme: "light",
			provider: "none",
		});
		outer.append(inner);
		document.body.append(outer);
		expect(outer.style.getPropertyValue("--pie-choice-selected-bg")).toBe(
			"var(--pie-text)",
		);
		for (const token of [
			"--pie-choice-hover-bg",
			"--pie-choice-hover-color",
			"--pie-choice-hover-outline",
			"--pie-choice-selected-bg",
			"--pie-choice-selected-color",
			"--pie-choice-selected-outline",
		]) {
			expect(inner.style.getPropertyValue(token)).toBe("initial");
		}

		inner.palette = { "--pie-choice-selected-bg": "#fcfcd3" };
		expect(inner.style.getPropertyValue("--pie-choice-selected-bg")).toBe(
			"#fcfcd3",
		);
		expect(inner.style.getPropertyValue("--pie-choice-hover-bg")).toBe(
			"initial",
		);

		inner.setAttribute("scheme", "black-on-white");
		expect(inner.style.getPropertyValue("--pie-choice-hover-bg")).toBe(
			"var(--pie-background)",
		);

		// The dark Base Theme sets none either, so a dark scope resets them too
		// and an item's authored state colours show (PIE-1664).
		inner.setAttribute("theme", "dark");
		inner.removeAttribute("scheme");
		inner.palette = {};
		expect(inner.style.getPropertyValue("--pie-choice-hover-bg")).toBe(
			"initial",
		);

		inner.setAttribute("theme", "light");
		inner.remove();
		expect(inner.style.getPropertyValue("--pie-choice-hover-bg")).toBe("");
	});

	test("a document-scoped light theme leaves the choice states to the host", () => {
		document.body.append(
			pieThemeElement({ scope: "document", theme: "light", provider: "none" }),
		);
		expect(
			document.documentElement.style.getPropertyValue(
				"--pie-choice-selected-bg",
			),
		).toBe("");
	});

	test("applies its palette below a color scheme and its variables above one", () => {
		const element = pieThemeElement({
			theme: "light",
			provider: "none",
			palette: '{"--pie-choice-hover-bg":"#f2f2f2"}',
		});
		document.body.append(element);
		expect(element.style.getPropertyValue("--pie-choice-hover-bg")).toBe(
			"#f2f2f2",
		);

		element.palette = { "--pie-choice-selected-bg": "#fcfcd3" };
		expect(element.getAttribute("palette")).toBe(
			'{"--pie-choice-selected-bg":"#fcfcd3"}',
		);
		expect(element.style.getPropertyValue("--pie-choice-hover-bg")).toBe(
			"initial",
		);
		expect(element.style.getPropertyValue("--pie-choice-selected-bg")).toBe(
			"#fcfcd3",
		);

		element.setAttribute("scheme", "black-on-white");
		expect(element.style.getPropertyValue("--pie-choice-selected-bg")).toBe(
			"var(--pie-text)",
		);

		element.variables = { "--pie-choice-selected-bg": "#fcfcd3" };
		expect(element.style.getPropertyValue("--pie-choice-selected-bg")).toBe(
			"#fcfcd3",
		);
	});

	test("keeps an explicit light theme when the operating-system preference is dark", () => {
		const restoreMatchMedia = installDarkPreference();
		try {
			const element = pieThemeElement({ theme: "light", provider: "none" });
			document.body.append(element);

			expect(element.getAttribute("data-theme")).toBe("light");
			expect(element.style.getPropertyValue("--pie-primary")).toBe("#3f51b5");
			expect(element.style.getPropertyValue("--pie-background")).toBe(
				"#ffffff",
			);
		} finally {
			restoreMatchMedia();
		}
	});

	test("retains an unavailable scheme request and applies a late registration", () => {
		const warn = spyOn(console, "warn").mockImplementation(() => {});
		try {
			const element = pieThemeElement({ scheme: "late-host-scheme" });
			document.body.append(element);

			expect(element.getAttribute("data-color-scheme")).toBe(
				"late-host-scheme",
			);
			expect(element.style.getPropertyValue("--pie-primary")).toBe("#3f51b5");
			expect(element.style.getPropertyPriority("--pie-primary")).toBe("");

			const receipt = registerPieColorSchemes([
				{
					id: "late-host-scheme",
					name: "Late host scheme",
					variables: { "--pie-primary": "#123456" },
				},
			]);
			receipts.push(receipt);

			expect(element.style.getPropertyValue("--pie-primary")).toBe("#123456");
			expect(element.getAttribute("data-color-scheme")).toBe(
				"late-host-scheme",
			);

			receipt.unregister();
			expect(element.style.getPropertyValue("--pie-primary")).toBe("#3f51b5");
			expect(element.getAttribute("data-color-scheme")).toBe(
				"late-host-scheme",
			);
		} finally {
			warn.mockRestore();
		}
	});

	test("re-resolves connected elements when a named provider is added or removed", () => {
		const element = pieThemeElement({ provider: TEST_PROVIDER_ID });
		document.body.append(element);
		expect(element.style.getPropertyValue("--pie-primary")).toBe("#3f51b5");

		const provider: ThemeProviderAdapter = {
			id: TEST_PROVIDER_ID,
			canRead: (target) => target === element,
			read: () => ({ "--pie-primary": "#654321" }),
		};
		registerPieThemeProvider(provider);
		expect(element.style.getPropertyValue("--pie-primary")).toBe("#654321");

		unregisterPieThemeProvider(TEST_PROVIDER_ID);
		expect(element.style.getPropertyValue("--pie-primary")).toBe("#3f51b5");
	});

	test("cleans the old target when scope changes and cleans the document on disconnect", () => {
		const element = pieThemeElement({
			theme: "dark",
			scheme: "white-on-black",
		});
		document.body.append(element);

		expect(element.getAttribute("data-theme")).toBe("dark");
		expect(element.getAttribute("data-color-scheme")).toBe("white-on-black");
		expect(element.style.getPropertyValue("--pie-primary")).toBe("#ffff00");

		element.setAttribute("scope", "document");
		expect(element.hasAttribute("data-theme")).toBe(false);
		expect(element.hasAttribute("data-color-scheme")).toBe(false);
		expect(element.style.getPropertyValue("--pie-primary")).toBe("");
		expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
		expect(document.documentElement.getAttribute("data-color-scheme")).toBe(
			"white-on-black",
		);
		expect(
			document.documentElement.style.getPropertyValue("--pie-primary"),
		).toBe("#ffff00");

		element.remove();
		expect(document.documentElement.hasAttribute("data-theme")).toBe(false);
		expect(document.documentElement.hasAttribute("data-color-scheme")).toBe(
			false,
		);
		expect(
			document.documentElement.style.getPropertyValue("--pie-primary"),
		).toBe("");
	});

	test("resolves provider variables from the theme being applied", () => {
		const palette: Record<string, string> = {
			light: "#ffffff",
			dark: "#111111",
			cupcake: "#faf7f5",
		};
		const observed: string[] = [];
		registerPieThemeProvider({
			id: TEST_PROVIDER_ID,
			canRead: () => true,
			read: (target) => {
				const dataTheme = target.getAttribute("data-theme") ?? "";
				observed.push(dataTheme);
				return { "--pie-background": palette[dataTheme] ?? "#000000" };
			},
		});

		const element = pieThemeElement({
			scope: "document",
			provider: TEST_PROVIDER_ID,
			theme: "light",
		});
		document.body.append(element);
		const background = () =>
			document.documentElement.style.getPropertyValue("--pie-background");
		expect(background()).toBe("#ffffff");

		// The adapter reads the target, so a stale read here is a full theme
		// behind the selection and nothing re-resolves it.
		element.setAttribute("theme", "dark");
		expect(background()).toBe("#111111");
		element.setAttribute("theme", "cupcake");
		expect(background()).toBe("#faf7f5");

		expect(new Set(observed)).toEqual(new Set(["light", "dark", "cupcake"]));
		expect(document.documentElement.getAttribute("data-theme")).toBe("cupcake");
	});

	test("leaves no probe residue on a document target it does not own", () => {
		document.documentElement.setAttribute("data-theme", "host-theme");
		const observed: string[] = [];
		registerPieThemeProvider({
			id: TEST_PROVIDER_ID,
			canRead: () => true,
			read: (target) => {
				observed.push(target.getAttribute("data-theme") ?? "");
				return { "--pie-background": "#abcdef" };
			},
		});

		const owner = pieThemeElement({
			scope: "document",
			theme: "dark",
			provider: TEST_PROVIDER_ID,
		});
		document.body.append(owner);
		expect(document.documentElement.getAttribute("data-theme")).toBe("dark");

		// A later element that is not the active owner still resolves, so it still
		// probes; the target must come back out of that read unchanged.
		const bystander = pieThemeElement({
			scope: "document",
			theme: "cupcake",
			provider: TEST_PROVIDER_ID,
		});
		document.body.append(bystander);
		owner.setAttribute("scheme", "black-on-white");
		expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
		expect(observed).toContain("cupcake");

		bystander.remove();
		owner.remove();
		expect(document.documentElement.getAttribute("data-theme")).toBe(
			"host-theme",
		);
	});

	test("stamps color-scheme for a dark scheme and hands it back on disconnect", () => {
		document.documentElement.style.setProperty("color-scheme", "light");
		const element = pieThemeElement({
			scope: "document",
			theme: "light",
			provider: "none",
		});
		document.body.append(element);
		// Without this, UA-styled controls keep the host theme's polarity and render
		// dark-on-dark under the accommodation.
		expect(
			document.documentElement.style.getPropertyValue("color-scheme"),
		).toBe("light");

		element.setAttribute("scheme", "yellow-on-blue");
		expect(
			document.documentElement.style.getPropertyValue("color-scheme"),
		).toBe("dark");

		element.setAttribute("scheme", "black-on-white");
		expect(
			document.documentElement.style.getPropertyValue("color-scheme"),
		).toBe("light");

		// Back to no scheme: the host's own declaration is the thing to return to,
		// not the absence of one.
		element.setAttribute("scheme", "default");
		element.remove();
		expect(
			document.documentElement.style.getPropertyValue("color-scheme"),
		).toBe("light");
		document.documentElement.style.removeProperty("color-scheme");
	});

	test("leaves color-scheme alone when the host never declared one", () => {
		const element = pieThemeElement({
			scope: "document",
			theme: "light",
			provider: "none",
		});
		document.body.append(element);
		expect(
			document.documentElement.style.getPropertyValue("color-scheme"),
		).toBe("");

		element.setAttribute("theme", "dark");
		expect(
			document.documentElement.style.getPropertyValue("color-scheme"),
		).toBe("dark");
		element.setAttribute("theme", "light");
		expect(
			document.documentElement.style.getPropertyValue("color-scheme"),
		).toBe("");

		element.setAttribute("scheme", "white-on-black");
		expect(
			document.documentElement.style.getPropertyValue("color-scheme"),
		).toBe("dark");

		element.remove();
		expect(
			document.documentElement.style.getPropertyValue("color-scheme"),
		).toBe("");
	});

	test("restores the surviving document owner and then the host baseline", () => {
		document.documentElement.setAttribute("data-theme", "host-theme");
		document.documentElement.setAttribute("data-color-scheme", "host-scheme");
		document.documentElement.style.setProperty("--pie-primary", "host-primary");
		document.documentElement.style.setProperty(
			"--host-contract-token",
			"host-token",
			"important",
		);

		const first = pieThemeElement({
			scope: "document",
			theme: "light",
			provider: "none",
		});
		const second = pieThemeElement({
			scope: "document",
			theme: "dark",
			provider: "none",
			variables: '{"--host-contract-token":"second-token"}',
		});
		document.body.append(first, second);
		expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
		expect(
			document.documentElement.style.getPropertyValue("--pie-primary"),
		).toBe("#ffff00");
		expect(
			document.documentElement.style.getPropertyValue("--host-contract-token"),
		).toBe("second-token");

		first.setAttribute("scheme", "black-on-white");
		expect(document.documentElement.getAttribute("data-theme")).toBe("light");
		expect(document.documentElement.getAttribute("data-color-scheme")).toBe(
			"black-on-white",
		);

		const unrelatedReceipt = registerPieColorSchemes([
			{
				id: "unrelated-owner-order-scheme",
				variables: { "--pie-primary": "#123456" },
			},
		]);
		receipts.push(unrelatedReceipt);
		expect(document.documentElement.getAttribute("data-theme")).toBe("light");
		expect(document.documentElement.getAttribute("data-color-scheme")).toBe(
			"black-on-white",
		);

		first.remove();
		expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
		expect(document.documentElement.hasAttribute("data-color-scheme")).toBe(
			false,
		);
		expect(
			document.documentElement.style.getPropertyValue("--host-contract-token"),
		).toBe("second-token");

		second.remove();
		expect(document.documentElement.getAttribute("data-theme")).toBe(
			"host-theme",
		);
		expect(document.documentElement.getAttribute("data-color-scheme")).toBe(
			"host-scheme",
		);
		expect(
			document.documentElement.style.getPropertyValue("--pie-primary"),
		).toBe("host-primary");
		expect(
			document.documentElement.style.getPropertyValue("--host-contract-token"),
		).toBe("host-token");
		expect(
			document.documentElement.style.getPropertyPriority(
				"--host-contract-token",
			),
		).toBe("important");
	});

	test("reconnects media observation and removes it with its owned styles", () => {
		const original = Object.getOwnPropertyDescriptor(window, "matchMedia");
		const listeners = new Set<(event: MediaQueryListEvent) => void>();
		const media = {
			matches: true,
			media: "(prefers-color-scheme: dark)",
			onchange: null,
			addEventListener: (
				_type: string,
				listener: EventListenerOrEventListenerObject,
			) => {
				listeners.add(listener as (event: MediaQueryListEvent) => void);
			},
			removeEventListener: (
				_type: string,
				listener: EventListenerOrEventListenerObject,
			) => {
				listeners.delete(listener as (event: MediaQueryListEvent) => void);
			},
			addListener() {},
			removeListener() {},
			dispatchEvent: () => true,
		} as MutableMediaQueryList;
		Object.defineProperty(window, "matchMedia", {
			configurable: true,
			value: (query: string) =>
				query === media.media
					? media
					: {
							...media,
							matches: false,
							media: query,
							addEventListener() {},
							removeEventListener() {},
						},
		});

		try {
			const element = pieThemeElement({ theme: "auto", provider: "none" });
			document.body.append(element);
			expect(element.getAttribute("data-theme")).toBe("dark");
			expect(listeners.size).toBe(1);

			media.matches = false;
			for (const listener of listeners) {
				listener({ matches: false, media: media.media } as MediaQueryListEvent);
			}
			expect(element.getAttribute("data-theme")).toBe("light");

			element.remove();
			expect(listeners.size).toBe(0);
			expect(element.hasAttribute("data-theme")).toBe(false);
			expect(element.style.getPropertyValue("--pie-primary")).toBe("");

			document.body.append(element);
			expect(listeners.size).toBe(1);
			expect(element.getAttribute("data-theme")).toBe("light");
		} finally {
			if (original) Object.defineProperty(window, "matchMedia", original);
			else Reflect.deleteProperty(window, "matchMedia");
		}
	});
});
