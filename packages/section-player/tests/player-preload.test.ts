import { GlobalRegistrator } from "@happy-dom/global-registrator";
import {
	afterAll,
	afterEach,
	beforeAll,
	describe,
	expect,
	test,
} from "bun:test";
import {
	BundleType,
	DEFAULT_BUNDLE_HOST,
	registerPreloadedElements,
} from "@pie-players/pie-players-shared";

const { ensureItemPlayerMathRenderingReady } = await import(
	"./support/item-player-load.js"
);

// A DOM another file registered stays for that file to unregister.
let ownsDom = false;

beforeAll(() => {
	if (
		typeof (globalThis as unknown as { window?: unknown }).window ===
		"undefined"
	) {
		GlobalRegistrator.register();
		ownsDom = true;
	}
});

afterAll(() => {
	if (ownsDom && GlobalRegistrator.isRegistered) {
		GlobalRegistrator.unregister();
	}
});

let definedTagsForTest: string[] = [];

function definePreloadedTag(tag: string): void {
	if (!customElements.get(tag)) {
		customElements.define(tag, class extends HTMLElement {});
		definedTagsForTest.push(tag);
	}
}

afterEach(() => {
	// happy-dom does not expose a customElements.unregister API; tags
	// installed by tests stay defined for the lifetime of the suite.
	// Tests that need a clean registry must use unique tag names.
	definedTagsForTest = [];
});

async function loadPlayerPreloadModule() {
	return import("../src/components/shared/player-preload");
}

describe("player-preload: backend config", () => {
	test("iife backend picks clientPlayer bundle by default", async () => {
		const { buildBackendConfigFromProps } = await loadPlayerPreloadModule();
		const backend = buildBackendConfigFromProps({
			strategy: "iife",
			resolvedPlayerProps: {
				loaderOptions: { bundleHost: "https://proxy.pie-api.com/bundles" },
			},
		});
		expect(backend?.kind).toBe("iife");
		if (backend?.kind === "iife") {
			expect(backend.bundleHost).toBe("https://proxy.pie-api.com/bundles");
			expect(backend.bundleType).toBe(BundleType.clientPlayer);
		}
	});

	test("iife backend upgrades to player bundle when hosted=true", async () => {
		const { buildBackendConfigFromProps } = await loadPlayerPreloadModule();
		const backend = buildBackendConfigFromProps({
			strategy: "iife",
			resolvedPlayerProps: {
				hosted: true,
				loaderOptions: { bundleHost: "https://proxy.pie-api.com/bundles" },
			},
		});
		if (backend?.kind === "iife") {
			expect(backend.bundleType).toBe(BundleType.player);
		} else {
			throw new Error("expected iife backend");
		}
	});

	test("iife backend uses editor bundle in author mode", async () => {
		const { buildBackendConfigFromProps } = await loadPlayerPreloadModule();
		const backend = buildBackendConfigFromProps({
			strategy: "iife",
			resolvedPlayerProps: {
				mode: "author",
				loaderOptions: { bundleHost: "https://proxy.pie-api.com/bundles" },
			},
		});
		if (backend?.kind === "iife") {
			expect(backend.bundleType).toBe(BundleType.editor);
		} else {
			throw new Error("expected iife backend");
		}
	});

	test("iife backend skips controllers only for the hosted player bundle", async () => {
		const { buildBackendConfigFromProps } = await loadPlayerPreloadModule();
		const needsControllersFor = (resolvedPlayerProps: Record<string, unknown>) => {
			const backend = buildBackendConfigFromProps({
				strategy: "iife",
				resolvedPlayerProps,
			});
			if (backend?.kind !== "iife") throw new Error("expected iife backend");
			return backend?.needsControllers;
		};

		expect(needsControllersFor({ hosted: true })).toBe(false);
		expect(needsControllersFor({})).toBe(true);
		expect(needsControllersFor({ hosted: true, mode: "author" })).toBe(true);
	});

	test("iife backend defaults to the item players' bundle host", async () => {
		const { buildBackendConfigFromProps } = await loadPlayerPreloadModule();
		const backend = buildBackendConfigFromProps({
			strategy: "iife",
			resolvedPlayerProps: {},
		});
		expect(backend).toMatchObject({ kind: "iife", bundleHost: DEFAULT_BUNDLE_HOST });
	});

	test("preloaded strategy has no backend", async () => {
		const { buildBackendConfigFromProps } = await loadPlayerPreloadModule();
		expect(
			buildBackendConfigFromProps({ strategy: "preloaded", resolvedPlayerProps: {} }),
		).toBeNull();
	});

	test("esm backend reads loaderOptions.esmCdnUrl", async () => {
		const { buildBackendConfigFromProps } = await loadPlayerPreloadModule();
		const backend = buildBackendConfigFromProps({
			strategy: "esm",
			resolvedPlayerProps: {
				loaderOptions: { esmCdnUrl: "https://esm.sh" },
			},
		});
		expect(backend?.kind).toBe("esm");
		if (backend?.kind === "esm") {
			expect(backend.cdnBaseUrl).toBe("https://esm.sh");
			expect(backend.moduleResolution).toBe("url");
			expect(backend?.view).toBe("delivery");
		}
	});

	test("esm backend reads loaderOptions.esmCdnProvider", async () => {
		const { buildBackendConfigFromProps } = await loadPlayerPreloadModule();
		const backend = buildBackendConfigFromProps({
			strategy: "esm",
			resolvedPlayerProps: {
				loaderOptions: { esmCdnProvider: "pie-proxy" },
			},
		});
		expect(backend?.kind).toBe("esm");
		if (backend?.kind === "esm") {
			expect(backend.cdnProvider).toBe("pie-proxy");
		}
	});

	test("esm backend takes the view the item players render", async () => {
		const { buildBackendConfigFromProps } = await loadPlayerPreloadModule();
		const viewFor = (resolvedPlayerProps: Record<string, unknown>) => {
			const backend = buildBackendConfigFromProps({
				strategy: "esm",
				resolvedPlayerProps,
			});
			if (backend?.kind !== "esm") throw new Error("expected esm backend");
			return backend?.view;
		};

		expect(viewFor({ mode: "author" })).toBe("author");
		expect(viewFor({ loaderOptions: { view: "print" } })).toBe("print");
	});

	test("esm backend fetches controllers only for a player that is not hosted", async () => {
		const { buildBackendConfigFromProps } = await loadPlayerPreloadModule();
		const loadControllersFor = (
			resolvedPlayerProps: Record<string, unknown>,
		) => {
			const backend = buildBackendConfigFromProps({
				strategy: "esm",
				resolvedPlayerProps,
			});
			if (backend?.kind !== "esm") throw new Error("expected esm backend");
			return backend?.loadControllers;
		};

		expect(loadControllersFor({ hosted: true })).toBe(false);
		expect(loadControllersFor({})).toBe(true);
		expect(loadControllersFor({ hosted: true, mode: "author" })).toBe(true);
	});

	test("esm backend lets loaderOptions.loadControllers decide", async () => {
		const { buildBackendConfigFromProps } = await loadPlayerPreloadModule();
		const loadControllersFor = (
			resolvedPlayerProps: Record<string, unknown>,
		) => {
			const backend = buildBackendConfigFromProps({
				strategy: "esm",
				resolvedPlayerProps,
			});
			if (backend?.kind !== "esm") throw new Error("expected esm backend");
			return backend?.loadControllers;
		};

		expect(
			loadControllersFor({ loaderOptions: { loadControllers: false } }),
		).toBe(false);
		expect(
			loadControllersFor({
				hosted: true,
				loaderOptions: { loadControllers: true },
			}),
		).toBe(true);
	});

	test("esm backend honors import-map moduleResolution", async () => {
		const { buildBackendConfigFromProps } = await loadPlayerPreloadModule();
		const backend = buildBackendConfigFromProps({
			strategy: "esm",
			resolvedPlayerProps: {
				loaderOptions: { moduleResolution: "import-map" },
			},
		});
		if (backend?.kind === "esm") {
			expect(backend.moduleResolution).toBe("import-map");
		} else {
			throw new Error("expected esm backend");
		}
	});

	test("both backends carry the host's loaderConfig as the item players do", async () => {
		const { buildBackendConfigFromProps } = await loadPlayerPreloadModule();
		const instrumentationProvider = {
			providerId: "host",
			providerName: "Host",
			initialize: async () => {},
			trackEvent: () => {},
			trackError: () => {},
			isReady: () => true,
			destroy: () => {},
		};
		const iifeBundleRetry = { retryDelayMs: 25 };
		const resolvedPlayerProps = {
			loaderOptions: { bundleHost: "https://proxy.pie-api.com/bundles" },
			loaderConfig: {
				trackPageActions: true,
				instrumentationProvider,
				iifeBundleRetry,
			},
		};
		for (const strategy of ["iife", "esm"]) {
			const backend = buildBackendConfigFromProps({
				strategy,
				resolvedPlayerProps,
			});
			expect(backend?.trackPageActions).toBe(true);
			expect(backend?.instrumentationProvider).toBe(instrumentationProvider);
			if (backend?.kind === "iife") {
				expect(backend.bundleRetry).toBe(iifeBundleRetry);
			}
		}

		const quiet = buildBackendConfigFromProps({
			strategy: "iife",
			resolvedPlayerProps: {
				loaderOptions: { bundleHost: "https://proxy.pie-api.com/bundles" },
			},
		});
		expect(quiet?.trackPageActions).toBeUndefined();
		expect(quiet?.instrumentationProvider).toBeUndefined();
	});
});

describe("player-preload: error helpers", () => {
	test("formats stage-based element load errors like item-player", async () => {
		const { formatElementLoadError } = await loadPlayerPreloadModule();
		const message = formatElementLoadError(
			"iife-load",
			new Error("network down"),
		);
		expect(message).toBe("Error loading elements (iife-load): network down");
	});

	test("a loader error's message names why each tag failed to register", async () => {
		const { toErrorMessage } = await loadPlayerPreloadModule();
		const { ElementLoaderError } = await import("@pie-players/pie-players-shared");
		const tag = "pie-mc--version-1-0-0";
		const error = new ElementLoaderError(
			`Element registration failed; missing tags: ${tag}`,
			new Set([tag]),
			new Map([
				[
					tag,
					{
						kind: "bundle-load-failed",
						tag,
						url: "https://builder.test/bundle.js",
						cause: "HTTP 500: bundle compilation failed",
					},
				],
			]),
		);
		expect(toErrorMessage(error)).toBe(
			`Element registration failed; missing tags: ${tag} (${tag} (bundle-load-failed): https://builder.test/bundle.js failed to load: HTTP 500: bundle compilation failed)`,
		);
	});

	test("describeBundleType returns null for esm and preloaded backends", async () => {
		const { describeBundleType } = await loadPlayerPreloadModule();
		expect(describeBundleType(null)).toBeNull();
		expect(
			describeBundleType({
				kind: "esm",
				cdnBaseUrl: "https://cdn.jsdelivr.net/npm",
			}),
		).toBeNull();
		expect(
			describeBundleType({
				kind: "iife",
				bundleHost: "https://proxy",
				bundleType: BundleType.clientPlayer,
			}),
		).toBe(String(BundleType.clientPlayer));
	});

	test("describeBundleHost returns '' for esm and preloaded backends", async () => {
		const { describeBundleHost } = await loadPlayerPreloadModule();
		expect(describeBundleHost(null)).toBe("");
		expect(
			describeBundleHost({
				kind: "esm",
				cdnBaseUrl: "https://cdn.jsdelivr.net/npm",
			}),
		).toBe("");
		expect(
			describeBundleHost({
				kind: "iife",
				bundleHost: "https://proxy",
			}),
		).toBe("https://proxy");
	});
});

describe("warmupSectionElements", () => {
	test("preloaded strategy enforces an opt-in package policy", async () => {
		const { warmupSectionElements, PreloadStageError } =
			await loadPlayerPreloadModule();
		const tagName = "pie-policy-preloaded-pa--version-1-0-0";
		definePreloadedTag(tagName);

		let caught: unknown;
		try {
			await warmupSectionElements({
				strategy: "preloaded",
				renderables: [
					{
						id: "item-policy",
						config: {
							markup:
								'<pie-policy-preloaded-pa id="m1"></pie-policy-preloaded-pa>',
							elements: {
								"pie-policy-preloaded-pa": "attacker-controlled-package@1.0.0",
							},
							models: [{ id: "m1", element: "pie-policy-preloaded-pa" }],
						},
					} as any,
				],
				resolvedPlayerProps: {
					loaderOptions: {
						elementPackagePolicy: {
							allowedPackages: ["@pie-element/multiple-choice"],
						},
					},
				},
			});
		} catch (error) {
			caught = error;
		}

		expect(caught).toBeInstanceOf(PreloadStageError);
		const stageError = caught as InstanceType<typeof PreloadStageError>;
		expect(stageError.stage).toBe("preloaded-assert");
		expect((stageError.cause as Error).name).toBe(
			"ElementPackagePolicyError",
		);
	});

	test("preloaded strategy with all aggregate tags registered resolves", async () => {
		const { warmupSectionElements } = await loadPlayerPreloadModule();
		definePreloadedTag("pie-mc-pa--version-1-0-0");
		await expect(
			warmupSectionElements({
				strategy: "preloaded",
				renderables: [
					{
						id: "item-1",
						config: {
							markup: '<pie-mc-pa id="m1"></pie-mc-pa>',
							elements: { "pie-mc-pa": "@pie-element/multiple-choice@1.0.0" },
							models: [{ id: "m1", element: "pie-mc-pa" }],
						},
					} as any,
				],
				resolvedPlayerProps: {},
			}),
		).resolves.toBeUndefined();
	});

	test("preloaded strategy in author mode asserts the editor tags", async () => {
		const { warmupSectionElements, PreloadStageError } =
			await loadPlayerPreloadModule();
		const renderables = [
			{
				id: "item-author",
				config: {
					markup: '<pie-mc-author id="m1"></pie-mc-author>',
					elements: { "pie-mc-author": "@pie-element/mc-author@1.0.0" },
					models: [{ id: "m1", element: "pie-mc-author" }],
				},
			} as any,
		];
		const warmup = () =>
			warmupSectionElements({
				strategy: "preloaded",
				renderables,
				resolvedPlayerProps: { mode: "author" },
			});

		definePreloadedTag("pie-mc-author--version-1-0-0");
		await expect(warmup()).rejects.toBeInstanceOf(PreloadStageError);
		definePreloadedTag("pie-mc-author--version-1-0-0-config");
		await warmup();
	});

	test("preloaded strategy asserts the page's registered version of an authored package", async () => {
		const { warmupSectionElements } = await loadPlayerPreloadModule();
		definePreloadedTag("pie-mc-drift--version-2-0-1");
		const host = window as unknown as {
			PIE_PRELOADED_ELEMENTS?: Record<string, string>;
		};
		host.PIE_PRELOADED_ELEMENTS = {
			"@pie-element/mc-drift": "@pie-element/mc-drift@2.0.1",
		};
		const renderable = {
			id: "item-drift",
			config: {
				markup: '<pie-mc-drift id="m1"></pie-mc-drift>',
				elements: { "pie-mc-drift": "@pie-element/mc-drift@2.0.0" },
				models: [{ id: "m1", element: "pie-mc-drift" }],
			},
		};
		try {
			await warmupSectionElements({
				strategy: "preloaded",
				renderables: [renderable as any],
				resolvedPlayerProps: {},
			});
		} finally {
			host.PIE_PRELOADED_ELEMENTS = undefined;
		}
		expect(renderable.config.elements["pie-mc-drift"]).toBe(
			"@pie-element/mc-drift@2.0.0",
		);
	});

	test("preloaded strategy defines the tag an item names for a package registered under another base tag", async () => {
		const { warmupSectionElements } = await loadPlayerPreloadModule();
		const Element = class extends HTMLElement {};
		registerPreloadedElements([
			{
				tag: "pie-element-mc-authored",
				package: "@pie-element/mc-authored",
				version: "13.4.0",
				element: Element,
			},
		]);
		const item = (id: string, tag: string) =>
			({
				id,
				config: {
					markup: `<${tag} id="m1"></${tag}>`,
					elements: { [tag]: "@pie-element/mc-authored@13.3.0" },
					models: [{ id: "m1", element: tag }],
				},
			}) as any;
		const host = window as unknown as {
			PIE_PRELOADED_ELEMENTS?: Record<string, string>;
		};
		try {
			await warmupSectionElements({
				strategy: "preloaded",
				renderables: [
					item("item-registered-tag", "pie-element-mc-authored"),
					item("item-other-tag", "mc-authored"),
				],
				resolvedPlayerProps: { hosted: true },
			});
		} finally {
			host.PIE_PRELOADED_ELEMENTS = undefined;
		}
		expect(
			document.createElement("mc-authored--version-13-4-0"),
		).toBeInstanceOf(Element);
		expect(
			(window as unknown as { PIE_REGISTRY: Record<string, any> }).PIE_REGISTRY[
				"mc-authored--version-13-4-0"
			]?.package,
		).toBe("@pie-element/mc-authored@13.4.0");
	});

	test("preloaded strategy with missing aggregate tags throws diagnostic-rich PreloadStageError(stage=preloaded-assert)", async () => {
		const { warmupSectionElements, PreloadStageError } =
			await loadPlayerPreloadModule();
		let caught: Error | undefined;
		try {
			await warmupSectionElements({
				strategy: "preloaded",
				renderables: [
					{
						id: "item-1",
						config: {
							markup: '<pie-pa-missing id="m1"></pie-pa-missing>',
							elements: {
								"pie-pa-missing": "@pie-element/missing@1.2.3",
							},
							models: [{ id: "m1", element: "pie-pa-missing" }],
						},
					} as any,
				],
				resolvedPlayerProps: {},
			});
		} catch (err) {
			caught = err as Error;
		}
		expect(caught).toBeInstanceOf(PreloadStageError);
		if (caught instanceof PreloadStageError) {
			expect(caught.stage).toBe("preloaded-assert");
			const cause = caught.cause as { name?: string; message?: string };
			expect(cause?.name).toBe("ElementAssertionError");
			expect(String(cause?.message)).toContain("pie-pa-missing");
		}
	});

	test("no-op for preloaded strategy with empty renderables", async () => {
		const { warmupSectionElements } = await loadPlayerPreloadModule();
		await expect(
			warmupSectionElements({
				strategy: "preloaded",
				renderables: [],
				resolvedPlayerProps: {},
			}),
		).resolves.toBeUndefined();
	});

	test("no-op for empty renderables", async () => {
		const { warmupSectionElements } = await loadPlayerPreloadModule();
		await expect(
			warmupSectionElements({
				strategy: "iife",
				renderables: [],
				resolvedPlayerProps: {
					loaderOptions: { bundleHost: "https://proxy.pie-api.com/bundles" },
				},
			}),
		).resolves.toBeUndefined();
	});

	test("esm strategy does not install the math renderer", async () => {
		const { warmupSectionElements } = await loadPlayerPreloadModule();
		definePreloadedTag("pie-mc-esm--version-1-0-0");
		ensureItemPlayerMathRenderingReady.mockClear();
		await warmupSectionElements({
			strategy: "esm",
			renderables: [
				{
					id: "item-1",
					config: {
						markup: '<pie-mc-esm id="m1"></pie-mc-esm>',
						elements: { "pie-mc-esm": "@pie-element/multiple-choice@1.0.0" },
						models: [{ id: "m1", element: "pie-mc-esm" }],
					},
				} as any,
			],
			resolvedPlayerProps: { loaderOptions: { esmCdnUrl: "https://esm.sh" } },
		});
		expect(ensureItemPlayerMathRenderingReady).not.toHaveBeenCalled();
	});

	test("preloaded strategy does not install the math renderer", async () => {
		const { warmupSectionElements } = await loadPlayerPreloadModule();
		definePreloadedTag("pie-mc-preloaded-math--version-1-0-0");
		ensureItemPlayerMathRenderingReady.mockClear();
		await warmupSectionElements({
			strategy: "preloaded",
			renderables: [
				{
					id: "item-1",
					config: {
						markup: '<pie-mc-preloaded-math id="m1"></pie-mc-preloaded-math>',
						elements: {
							"pie-mc-preloaded-math": "@pie-element/multiple-choice@1.0.0",
						},
						models: [{ id: "m1", element: "pie-mc-preloaded-math" }],
					},
				} as any,
			],
			resolvedPlayerProps: {},
		});
		expect(ensureItemPlayerMathRenderingReady).not.toHaveBeenCalled();
	});

	test("iife strategy installs the math renderer", async () => {
		const { warmupSectionElements } = await loadPlayerPreloadModule();
		definePreloadedTag("pie-mc-iife--version-1-0-0");
		ensureItemPlayerMathRenderingReady.mockClear();
		await warmupSectionElements({
			strategy: "iife",
			renderables: [
				{
					id: "item-1",
					config: {
						markup: '<pie-mc-iife id="m1"></pie-mc-iife>',
						elements: { "pie-mc-iife": "@pie-element/multiple-choice@1.0.0" },
						models: [{ id: "m1", element: "pie-mc-iife" }],
					},
				} as any,
			],
			resolvedPlayerProps: {
				loaderOptions: { bundleHost: "https://proxy.pie-api.com/bundles" },
			},
		});
		expect(ensureItemPlayerMathRenderingReady).toHaveBeenCalledTimes(1);
	});

	test("iife strategy in author mode registers the editor tags the item players expect", async () => {
		const { warmupSectionElements } = await loadPlayerPreloadModule();
		definePreloadedTag("pie-mc-iife-author--version-1-0-0-config");
		await warmupSectionElements({
			strategy: "iife",
			renderables: [
				{
					id: "item-1",
					config: {
						markup: '<pie-mc-iife-author id="m1"></pie-mc-iife-author>',
						elements: {
							"pie-mc-iife-author": "@pie-element/multiple-choice@1.0.0",
						},
						models: [{ id: "m1", element: "pie-mc-iife-author" }],
					},
				} as any,
			],
			resolvedPlayerProps: { mode: "author" },
		});
	});

	test("wraps a load failure in the strategy's load stage", async () => {
		const { warmupSectionElements, PreloadStageError } =
			await loadPlayerPreloadModule();
		ensureItemPlayerMathRenderingReady.mockImplementationOnce(async () => {
			throw new Error("math down");
		});
		const failure = await warmupSectionElements({
			strategy: "iife",
			renderables: [
				{
					id: "item-1",
					config: {
						markup: '<pie-mc-iife-fail id="m1"></pie-mc-iife-fail>',
						elements: {
							"pie-mc-iife-fail": "@pie-element/multiple-choice@1.0.0",
						},
						models: [{ id: "m1", element: "pie-mc-iife-fail" }],
					},
				} as any,
			],
			resolvedPlayerProps: {},
		}).catch((error: unknown) => error);
		expect(failure).toBeInstanceOf(PreloadStageError);
		expect((failure as InstanceType<typeof PreloadStageError>).stage).toBe("iife-load");
	});

	test("rejects on invalid PIE config contract before touching the loader", async () => {
		const { warmupSectionElements } = await loadPlayerPreloadModule();
		await expect(
			warmupSectionElements({
				strategy: "iife",
				renderables: [
					{
						id: "broken-item",
						config: {
							markup: '<pie-mc id="m1"></pie-mc>',
							elements: { "pie-mc": "@pie-element/multiple-choice@1.0.0" },
							models: [{ id: "m1", element: "pie-missing" }],
						},
					} as any,
				],
				resolvedPlayerProps: {
					loaderOptions: { bundleHost: "https://proxy.pie-api.com/bundles" },
				},
			}),
		).rejects.toThrow(/Invalid PIE config contract|broken-item/);
	});
});
