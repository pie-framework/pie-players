import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { afterEach, expect, spyOn, test } from "bun:test";

const ownsDom = typeof window === "undefined";
if (ownsDom) GlobalRegistrator.register();

const { AccessibilityCatalogResolver, TTSService } = await import(
	"@pie-players/pie-assessment-toolkit"
);
await import("../tool-tts-inline.svelte");

type Service = InstanceType<typeof TTSService>;

const RUNTIME = Symbol.for("pie.assessmentToolkit.runtimeContext");
const SHELL = Symbol.for("pie.assessmentToolkit.shellContext");
const REGION = Symbol.for("pie.assessmentToolkit.regionScopeContext");

const settle = async (rounds = 4) => {
	for (let i = 0; i < rounds; i++) {
		await Promise.resolve();
		await new Promise((resolve) => setTimeout(resolve, 0));
	}
};

// Speaks until `finish()`, as a provider reading a long passage does.
class HeldImpl {
	speakCalls: string[] = [];
	private release: (() => void) | null = null;
	async speak(text: string): Promise<void> {
		this.speakCalls.push(text);
		await new Promise<void>((resolve) => {
			this.release = resolve;
		});
	}
	get speaking(): boolean {
		return this.release !== null;
	}
	finish(): void {
		this.release?.();
		this.release = null;
	}
	pause(): void {}
	resume(): void {}
	stop(): void {
		this.finish();
	}
	updateSettings(): void {}
}

function providerFor(impl: HeldImpl) {
	return {
		providerId: "held",
		initialize: async () => impl,
		getCapabilities: () => ({
			supportsWordBoundary: false,
		}),
		destroy() {},
	};
}

async function readyService(): Promise<{ service: Service; impl: HeldImpl }> {
	const impl = new HeldImpl();
	const service = new TTSService();
	await service.initialize(providerFor(impl) as never);
	return { service, impl };
}

function mount(
	service: Service,
	content: string,
	catalogId?: string,
	runtimeFields: Record<string, unknown> = {},
) {
	const wrapper = document.createElement("div");
	const scope = document.createElement("div");
	scope.innerHTML = content;
	wrapper.append(scope);
	const runtime = { ttsService: service, ...runtimeFields };
	const shell = {
		kind: "item",
		itemId: "item-1",
		canonicalItemId: "item-1-canonical",
		contentKind: "item",
		regionPolicy: "default",
		scopeElement: scope,
		item: {},
		contextVersion: 1,
	};
	const region = { scopeElement: scope };
	wrapper.addEventListener("context-request", (event: Event) => {
		const request = event as Event & {
			context: unknown;
			callback: (value: unknown) => void;
		};
		const value =
			request.context === RUNTIME
				? runtime
				: request.context === SHELL
					? shell
					: request.context === REGION
						? region
						: undefined;
		if (value === undefined) return;
		event.stopPropagation();
		request.callback(value);
	});
	const element = document.createElement("pie-tool-tts-inline");
	if (catalogId) element.setAttribute("catalog-id", catalogId);
	wrapper.append(element);
	document.body.append(wrapper);
	return element;
}

const trigger = (element: Element) =>
	element.shadowRoot?.querySelector(
		".pie-tool-tts-inline__trigger",
	) as HTMLElement;
const panelOpen = (element: Element) =>
	element.getAttribute("data-active") === "true";
const status = (element: Element) =>
	element.shadowRoot
		?.querySelector('[role="status"], [aria-live]')
		?.textContent?.trim();

async function play(element: Element): Promise<void> {
	await settle();
	trigger(element).click();
	await settle();
}

afterEach(async () => {
	document.body.replaceChildren();
	await settle();
});

test("a read carries the instance as owner, the selected rate and the catalog id", async () => {
	const { service, impl } = await readyService();
	const speak = service.speak.bind(service);
	const calls: Array<Record<string, unknown>> = [];
	service.speak = (target, options) => {
		calls.push({ ...options });
		return speak(target, options);
	};
	const element = mount(service, "<p>Read this passage aloud.</p>", "cat-1");

	await play(element);

	expect(calls).toHaveLength(1);
	expect(calls[0].catalogId).toBe("cat-1");
	expect(calls[0].rate).toBe(1);
	expect(typeof calls[0].ownerId).toBe("string");
	expect(service.getRunOwner()).toBe(calls[0].ownerId as string);
	expect(impl.speakCalls).toEqual(["Read this passage aloud."]);
	expect(panelOpen(element)).toBe(true);
	expect(status(element)).toBe("Reading started");
	impl.finish();
});

test("a read names the content language and the shell's catalog context", async () => {
	const { service, impl } = await readyService();
	const speak = service.speak.bind(service);
	const calls: Array<Record<string, unknown>> = [];
	service.speak = (target, options) => {
		calls.push({ ...options });
		return speak(target, options);
	};
	const element = mount(service, "<p>Read this passage aloud.</p>", undefined, {
		contentLanguage: "es-MX",
		assessmentId: "assessment-1",
		sectionId: "section-1",
	});

	await play(element);

	expect(calls).toHaveLength(1);
	expect(calls[0].language).toBe("es-MX");
	expect(calls[0].catalogContext).toEqual({
		ownerKind: "itemModel",
		assessmentId: "assessment-1",
		sectionId: "section-1",
		itemId: "item-1",
		canonicalItemId: "item-1-canonical",
	});
	impl.finish();
});

test("a read without a content language names none", async () => {
	const { service, impl } = await readyService();
	const speak = service.speak.bind(service);
	const calls: Array<Record<string, unknown>> = [];
	service.speak = (target, options) => {
		calls.push({ ...options });
		return speak(target, options);
	};
	const element = mount(service, "<p>Read this passage aloud.</p>");

	await play(element);

	expect(calls).toHaveLength(1);
	expect(calls[0].language).toBeUndefined();
	impl.finish();
});

test("activating the trigger again while a read starts starts no second read", async () => {
	const { service, impl } = await readyService();
	const speak = service.speak.bind(service);
	let speakCount = 0;
	service.speak = (target, options) => {
		speakCount += 1;
		return speak(target, options);
	};
	const element = mount(service, "<p>Read this passage aloud.</p>");
	await settle();

	trigger(element).click();
	trigger(element).click();
	trigger(element).click();
	await settle();

	expect(speakCount).toBe(1);
	expect(impl.speakCalls).toEqual(["Read this passage aloud."]);
	expect(service.getState()).toBe("playing");
	expect(panelOpen(element)).toBe(true);
	impl.finish();
});

test("a selection read closes the panel and drops the inline highlight resolver", async () => {
	const { service, impl } = await readyService();
	const providers: Array<{ disposed: boolean }> = [];
	const install = service.setHighlightTargetResolverProvider.bind(service);
	service.setHighlightTargetResolverProvider = (provider) => {
		const entry = { disposed: false };
		providers.push(entry);
		const dispose = install(provider);
		return () => {
			entry.disposed = true;
			dispose();
		};
	};
	const element = mount(service, "<p>Read this passage aloud.</p>");
	await play(element);
	expect(service.getState()).toBe("playing");

	const selection = document.createElement("p");
	selection.textContent = "Only the selected words.";
	document.body.append(selection);
	void service.speak(selection);
	await settle();

	expect(panelOpen(element)).toBe(false);
	expect(status(element)).toBe("Reading switched to another section");
	expect(providers.map((entry) => entry.disposed)).toEqual([true]);
	expect(impl.speakCalls.at(-1)).toBe("Only the selected words.");
	impl.finish();
});

test("starting one instance closes the other's panel", async () => {
	const { service, impl } = await readyService();
	const first = mount(service, "<p>The first passage here.</p>");
	const second = mount(service, "<p>The second passage here.</p>");
	await play(first);
	expect(panelOpen(first)).toBe(true);

	await play(second);

	expect(panelOpen(first)).toBe(false);
	expect(panelOpen(second)).toBe(true);
	expect(status(second)).toBe("Reading started");
	expect(impl.speakCalls.at(-1)).toBe("The second passage here.");
	impl.finish();
});

test("an image carrying only a spoken card is read", async () => {
	const { service, impl } = await readyService();
	service.setCatalogResolver(
		new AccessibilityCatalogResolver([
			{
				identifier: "diagram",
				cards: [
					{
						catalog: "spoken",
						language: "en-US",
						content: "A diagram of the water cycle.",
					},
				],
			},
		]),
	);
	const element = mount(
		service,
		`<img data-catalog-idref="diagram" src="cycle.png" alt="">`,
	);

	await play(element);

	expect(impl.speakCalls).toEqual(["A diagram of the water cycle."]);
	expect(panelOpen(element)).toBe(true);
	impl.finish();
});

const notice = (element: Element) =>
	element.shadowRoot
		?.querySelector(".pie-tool-tts-inline__notice")
		?.textContent?.trim();

test("content with nothing to read says so on screen, in place of the controls", async () => {
	const { service, impl } = await readyService();
	const element = mount(service, "<p>   </p>");

	await play(element);

	expect(impl.speakCalls).toEqual([]);
	expect(panelOpen(element)).toBe(true);
	expect(notice(element)).toBe("Nothing to read aloud here");
	expect(status(element)).toBe("Nothing to read aloud here");
	expect(
		element.shadowRoot?.querySelector("[data-pie-tts-control]"),
	).toBeNull();

	// The trigger closes the notice, and reads again when pressed once more.
	await play(element);
	expect(panelOpen(element)).toBe(false);
	expect(notice(element)).toBeUndefined();

	await play(element);
	expect(notice(element)).toBe("Nothing to read aloud here");
});

test("focus on a control the notice replaces moves to the trigger", async () => {
	const { service } = await readyService();
	const speak = service.speak.bind(service);
	let release: () => void = () => {};
	const held = new Promise<void>((resolve) => {
		release = resolve;
	});
	service.speak = async (target, options) => {
		await held;
		return speak(target, options);
	};
	const element = mount(service, "<p>   </p>");

	await play(element);
	const stop = element.shadowRoot?.querySelector<HTMLElement>(
		"[data-pie-tts-stop]",
	);
	expect(stop).toBeTruthy();
	stop?.focus();
	expect(element.shadowRoot?.activeElement).toBe(stop);

	release();
	await settle();

	expect(notice(element)).toBe("Nothing to read aloud here");
	const active = element.shadowRoot?.activeElement as Node | null;
	expect(active && trigger(element).contains(active)).toBe(true);
});

test("the nothing-to-read notice closes on its own", async () => {
	// Held rather than waited out: the notice's timer is the one of 4 seconds.
	const held: Array<() => void> = [];
	const realSetTimeout = globalThis.setTimeout;
	const timers = spyOn(globalThis, "setTimeout").mockImplementation(((
		handler: () => void,
		delay?: number,
		...rest: unknown[]
	) => {
		if (delay === 4000) {
			held.push(handler);
			return 0;
		}
		return realSetTimeout(handler, delay, ...rest);
	}) as unknown as typeof setTimeout);
	try {
		const { service } = await readyService();
		const element = mount(service, "<p>   </p>");
		await play(element);
		expect(notice(element)).toBe("Nothing to read aloud here");
		expect(held).toHaveLength(1);

		held[0]();
		await settle();

		expect(panelOpen(element)).toBe(false);
		expect(notice(element)).toBeUndefined();
	} finally {
		timers.mockRestore();
	}
});

test("a readiness failure announces that text-to-speech could not initialize", async () => {
	const service = new TTSService();
	service.setReadinessGate(() => Promise.reject(new Error("provider down")));
	const element = mount(service, "<p>Read this passage aloud.</p>");

	await play(element);

	expect(panelOpen(element)).toBe(false);
	expect(status(element)).toBe(
		"Unable to initialize text-to-speech. Try again.",
	);
	expect(service.getState()).toBe("idle");
});

test("stop during a read closes the panel and keeps the stop announcement", async () => {
	const { service, impl } = await readyService();
	const element = mount(service, "<p>Read this passage aloud.</p>");
	await play(element);

	const stop = element.shadowRoot?.querySelector(
		"[data-pie-tts-stop]",
	) as HTMLButtonElement;
	stop.click();
	await settle();

	expect(panelOpen(element)).toBe(false);
	expect(status(element)).toBe("Reading stopped");
	expect(service.getState()).toBe("idle");
	expect(impl.speaking).toBe(false);
});

const focusStopAndClick = async (element: Element) => {
	const stop = element.shadowRoot?.querySelector(
		"[data-pie-tts-stop]",
	) as HTMLButtonElement;
	stop.focus();
	expect(element.shadowRoot?.activeElement).toBe(stop);
	stop.click();
	await settle();
};
const triggerFocused = (element: Element) =>
	element.shadowRoot?.activeElement ===
	(trigger(element).querySelector("button") ?? trigger(element));

test("stop during a read hands focus from the panel back to the trigger", async () => {
	const { service, impl } = await readyService();
	const element = mount(service, "<p>Read this passage aloud.</p>");
	await play(element);

	await focusStopAndClick(element);

	expect(panelOpen(element)).toBe(false);
	expect(triggerFocused(element)).toBe(true);
	expect(impl.speaking).toBe(false);
});

test("stop after a read ended hands focus from the panel back to the trigger", async () => {
	const { service, impl } = await readyService();
	const element = mount(service, "<p>Read this passage aloud.</p>");
	await play(element);
	impl.finish();
	await settle();
	expect(panelOpen(element)).toBe(true);

	await focusStopAndClick(element);

	expect(panelOpen(element)).toBe(false);
	expect(triggerFocused(element)).toBe(true);
});

test("a provider failure announces that reading could not start", async () => {
	const { service, impl } = await readyService();
	impl.speak = async () => {
		throw new Error("synthesis failed");
	};
	const element = mount(service, "<p>Read this passage aloud.</p>");

	await play(element);

	expect(panelOpen(element)).toBe(false);
	expect(status(element)).toBe("Unable to start reading");
});

const failureRecorder = () => {
	const failures: Array<{ toolId: string; phase: string; error: unknown }> = [];
	const toolkitCoordinator = {
		reportToolFailure: (toolId: string, phase: string, error: unknown) => {
			failures.push({ toolId, phase, error });
		},
	};
	return { failures, toolkitCoordinator };
};

test("a provider failure is reported to the toolkit as the speech tool's", async () => {
	const { service, impl } = await readyService();
	impl.speak = async () => {
		throw new Error("synthesis failed");
	};
	const { failures, toolkitCoordinator } = failureRecorder();
	const element = mount(service, "<p>Read this passage aloud.</p>", undefined, {
		toolkitCoordinator,
	});

	await play(element);

	expect(failures.map(({ toolId, phase }) => [toolId, phase])).toEqual([
		["textToSpeech", "tool-playback"],
	]);
	expect(String(failures[0].error)).toContain("synthesis failed");
});

test("a start failure is left to the toolkit's start and logs nothing", async () => {
	const service = new TTSService();
	service.setReadinessGate(() => Promise.reject(new Error("provider down")));
	const { failures, toolkitCoordinator } = failureRecorder();
	const consoleError = spyOn(console, "error").mockImplementation(() => {});
	const consoleWarn = spyOn(console, "warn").mockImplementation(() => {});
	try {
		const element = mount(service, "<p>Read this passage aloud.</p>", undefined, {
			toolkitCoordinator,
		});

		await play(element);

		expect(status(element)).toBe(
			"Unable to initialize text-to-speech. Try again.",
		);
		expect(failures).toEqual([]);
		expect(consoleError).not.toHaveBeenCalled();
		expect(consoleWarn).not.toHaveBeenCalled();
	} finally {
		consoleError.mockRestore();
		consoleWarn.mockRestore();
	}
});

test("a host stop closes the open panel and announces the stop", async () => {
	const { service, impl } = await readyService();
	const element = mount(service, "<p>Read this passage aloud.</p>");
	await play(element);
	expect(panelOpen(element)).toBe(true);

	service.stop();
	await settle();

	expect(panelOpen(element)).toBe(false);
	expect(status(element)).toBe("Reading stopped");
	expect(service.getRunOwner()).toBeNull();
	expect(impl.speaking).toBe(false);
});

test("a read that ends on its own keeps the panel open for a replay", async () => {
	const { service, impl } = await readyService();
	const element = mount(service, "<p>Read this passage aloud.</p>");
	await play(element);
	const owner = service.getRunOwner();

	impl.finish();
	await settle();

	expect(service.getState()).toBe("idle");
	expect(service.getRunOwner()).toBe(owner);
	expect(panelOpen(element)).toBe(true);
});

// Reports playback start through `onPlaybackStart`, as audio-backed providers
// do; with `deferStart` the service holds LOADING until `start()`.
class StartAwareImpl extends HeldImpl {
	onPlaybackStart: (() => void) | undefined = undefined;
	deferStart = false;
	private pendingStart: (() => void) | null = null;
	override async speak(text: string): Promise<void> {
		if (this.deferStart) {
			this.pendingStart = () => this.onPlaybackStart?.();
		} else {
			this.onPlaybackStart?.();
		}
		return super.speak(text);
	}
	start(): void {
		this.pendingStart?.();
		this.pendingStart = null;
	}
}

// Seek steps between plan segments; one per sentence keeps them distinct.
const useThreeSentencePlan = (service: Service) => {
	(service as unknown as { createSpeechPlan: () => unknown }).createSpeechPlan =
		() => [
			{ text: "First.", startOffset: 0, pauseMsAfter: 0 },
			{ text: "Second.", startOffset: 7, pauseMsAfter: 0 },
			{ text: "Third.", startOffset: 15, pauseMsAfter: 0 },
		];
};

const seekButtons = (element: Element) =>
	Array.from(
		element.shadowRoot?.querySelectorAll<HTMLButtonElement>(
			"[data-pie-tts-seek]",
		) ?? [],
	);
// Compared by label: a failed element comparison prints the whole DOM node.
const focusedLabel = (element: Element) =>
	element.shadowRoot?.activeElement?.getAttribute("aria-label");

for (const [label, startAware] of [
	["a provider that starts at once", false],
	["a provider that loads before it starts", true],
] as const) {
	test(`a seek keeps focus on the pressed seek control, with ${label}`, async () => {
		const impl = startAware ? new StartAwareImpl() : new HeldImpl();
		const service = new TTSService();
		await service.initialize(providerFor(impl) as never);
		useThreeSentencePlan(service);
		const element = mount(service, "<p>First. Second. Third.</p>");
		await play(element);
		expect(service.getState()).toBe("playing");
		if (impl instanceof StartAwareImpl) impl.deferStart = true;

		const [rewind, fastForward] = seekButtons(element);
		for (const [button, spoken] of [
			[fastForward, "Second."],
			[fastForward, "Third."],
			[rewind, "Second."],
		] as const) {
			button.focus();
			button.click();
			await settle();
			expect(impl.speakCalls.at(-1)).toBe(spoken);
			expect(focusedLabel(element)).toBe(button.getAttribute("aria-label"));
			expect(button.disabled).toBe(false);
			if (impl instanceof StartAwareImpl) {
				expect(service.getState()).toBe("loading");
				impl.start();
				await settle();
			}
			expect(service.getState()).toBe("playing");
			expect(focusedLabel(element)).toBe(button.getAttribute("aria-label"));
		}
		service.stop();
		await settle();
	});
}

test("reading to the end still moves focus off a seek control to Stop", async () => {
	const { service, impl } = await readyService();
	const element = mount(service, "<p>Read this passage aloud.</p>");
	await play(element);
	const [, fastForward] = seekButtons(element);
	fastForward.focus();

	impl.finish();
	await settle();

	expect(service.getState()).toBe("idle");
	expect(focusedLabel(element)).toBe("Stop reading");
});
