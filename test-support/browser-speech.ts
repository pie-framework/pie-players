import type { Page } from "@playwright/test";

/**
 * Silent browser speech for Playwright specs of read-aloud, and the switch that
 * puts a section demo's read-aloud on the browser engine.
 *
 * `installFakeSpeech` replaces `window.speechSynthesis` before the page's own
 * scripts run. Nothing is voiced: each utterance starts at once and ends
 * `utteranceMs` later, so a read runs to completion without sound, or, with
 * `"held"`, plays until `cancel()`, for a spec that asserts on the controls
 * mid-read. Every call the page makes is recorded; `speechCalls`,
 * `spokenUtterances` and `spokenTexts` read the record back.
 *
 * One utterance plays at a time, the way the toolkit's browser provider speaks.
 * A `speak()` while one plays replaces it, and the replaced one gets no further
 * events. `cancel()` interrupts the one playing with the `interrupted` error the
 * Web Speech API specifies. `pause()` and `resume()` only flip `paused`: the
 * utterance keeps its time.
 */

/** The parts of a voice the toolkit reads. */
export type FakeVoice = Pick<
	SpeechSynthesisVoice,
	"name" | "lang" | "default" | "localService" | "voiceURI"
>;

export type FakeSpeechOptions = {
	/**
	 * How long each utterance plays, in milliseconds, or `"held"` to play until
	 * `cancel()`. Default 50.
	 */
	utteranceMs?: number | "held";
	/**
	 * The voices `getVoices()` lists, in place of the browser's own. The page
	 * gets a plain `SpeechSynthesisUtterance` as well, because the real one
	 * refuses a voice the browser did not make.
	 */
	voices?: FakeVoice[];
	/** Fire one word boundary, at the first character, this long after start. */
	wordBoundaryMs?: number;
};

/** A call the page made on `speechSynthesis`, in order. */
export type SpeechCall =
	| {
			type: "speak";
			text: string;
			lang: string;
			rate: number;
			/** The name of the voice the utterance carried, if one was assigned. */
			voice: string | null;
	  }
	| { type: "cancel" | "pause" | "resume" };

export type SpokenUtterance = Omit<
	Extract<SpeechCall, { type: "speak" }>,
	"type"
>;

const RECORD = "__pieFakeSpeech";

export async function installFakeSpeech(
	page: Page,
	options: FakeSpeechOptions = {},
): Promise<void> {
	await page.addInitScript(
		({ record, utteranceMs, voices, wordBoundaryMs }) => {
			if (typeof window === "undefined" || !("speechSynthesis" in window)) {
				return;
			}
			const calls: SpeechCall[] = [];
			Object.defineProperty(window, record, {
				configurable: true,
				value: { calls },
			});
			const original = window.speechSynthesis;
			if (voices) {
				class FakeUtterance {
					text: string;
					lang = "";
					rate = 1;
					pitch = 1;
					volume = 1;
					voice: FakeVoice | null = null;
					onstart: ((event: unknown) => void) | null = null;
					onend: ((event: unknown) => void) | null = null;
					onerror: ((event: unknown) => void) | null = null;
					onboundary: ((event: unknown) => void) | null = null;
					onpause: ((event: unknown) => void) | null = null;
					onresume: ((event: unknown) => void) | null = null;
					onmark: ((event: unknown) => void) | null = null;
					constructor(text = "") {
						this.text = text;
					}
				}
				Object.defineProperty(window, "SpeechSynthesisUtterance", {
					configurable: true,
					value: FakeUtterance,
				});
			}

			let active: SpeechSynthesisUtterance | null = null;
			let timers: number[] = [];
			let paused = false;
			const stop = () => {
				for (const timer of timers) window.clearTimeout(timer);
				timers = [];
				active = null;
				paused = false;
			};
			const fake = {
				getVoices: () =>
					(voices as SpeechSynthesisVoice[] | null) ?? original.getVoices(),
				speak(utterance: SpeechSynthesisUtterance) {
					stop();
					calls.push({
						type: "speak",
						text: String(utterance.text ?? ""),
						lang: String(utterance.lang ?? ""),
						rate: Number(utterance.rate ?? 1),
						voice: utterance.voice?.name ?? null,
					});
					active = utterance;
					utterance.onstart?.(new Event("start") as SpeechSynthesisEvent);
					if (wordBoundaryMs !== null) {
						timers.push(
							window.setTimeout(() => {
								if (active !== utterance) return;
								utterance.onboundary?.({
									name: "word",
									charIndex: 0,
								} as unknown as SpeechSynthesisEvent);
							}, wordBoundaryMs),
						);
					}
					if (utteranceMs !== "held") {
						timers.push(
							window.setTimeout(() => {
								if (active !== utterance) return;
								stop();
								utterance.onend?.(new Event("end") as SpeechSynthesisEvent);
							}, utteranceMs),
						);
					}
				},
				cancel() {
					calls.push({ type: "cancel" });
					const utterance = active;
					stop();
					utterance?.onerror?.({
						error: "interrupted",
					} as SpeechSynthesisErrorEvent);
				},
				pause() {
					calls.push({ type: "pause" });
					if (active) paused = true;
				},
				resume() {
					calls.push({ type: "resume" });
					paused = false;
				},
				get speaking() {
					return active !== null;
				},
				get paused() {
					return paused;
				},
				get pending() {
					return false;
				},
				onvoiceschanged: null,
			};
			Object.defineProperty(window, "speechSynthesis", {
				configurable: true,
				value: fake,
			});
		},
		{
			record: RECORD,
			utteranceMs: options.utteranceMs ?? 50,
			voices: options.voices ?? null,
			wordBoundaryMs: options.wordBoundaryMs ?? null,
		},
	);
}

/** Every call the page made on the fake, in order. Throws when it has none. */
export async function speechCalls(page: Page): Promise<SpeechCall[]> {
	return await page.evaluate((record) => {
		const recorded = (
			window as unknown as Record<string, { calls: SpeechCall[] } | undefined>
		)[record];
		if (!recorded) {
			throw new Error(
				"This page has no fake speech: call installFakeSpeech before it loads.",
			);
		}
		return recorded.calls;
	}, RECORD);
}

/** What each `speak()` was given, in order. */
export async function spokenUtterances(page: Page): Promise<SpokenUtterance[]> {
	return (await speechCalls(page)).flatMap((call) =>
		call.type === "speak"
			? [
					{
						text: call.text,
						lang: call.lang,
						rate: call.rate,
						voice: call.voice,
					},
				]
			: [],
	);
}

/** The text of each `speak()`, in order. */
export async function spokenTexts(page: Page): Promise<string[]> {
	return (await spokenUtterances(page)).map((utterance) => utterance.text);
}

type DemoCoordinator = {
	updateToolConfig(toolId: string, config: Record<string, unknown>): void;
	ensureTTSReady?: () => Promise<unknown>;
};

/**
 * Puts the demo's read-aloud on the browser's speech engine, the one
 * `installFakeSpeech` stands in for, and waits until it is ready.
 *
 * Reaches the toolkit coordinator through `window.__pieDemoToolkitCoordinator`,
 * which the chrome every section demo shares sets, and throws when the page
 * never sets it, rather than leaving read-aloud on its configured backend.
 * `defaultVoice` is cleared: a server voice such as Polly's means nothing to the
 * browser engine.
 */
export async function forceBrowserTtsRuntime(page: Page): Promise<void> {
	await page
		.waitForFunction(
			() =>
				typeof (
					window as unknown as {
						__pieDemoToolkitCoordinator?: Partial<DemoCoordinator>;
					}
				).__pieDemoToolkitCoordinator?.updateToolConfig === "function",
			undefined,
			{ timeout: 15_000 },
		)
		.catch((error: unknown) => {
			throw new Error(
				"The page never exposed window.__pieDemoToolkitCoordinator, so read-aloud could not be put on browser speech. Is it a section demo page?",
				{ cause: error },
			);
		});
	await page.evaluate(async () => {
		const coordinator = (
			window as unknown as { __pieDemoToolkitCoordinator: DemoCoordinator }
		).__pieDemoToolkitCoordinator;
		coordinator.updateToolConfig("textToSpeech", {
			enabled: true,
			backend: "browser",
			transportMode: "pie",
			defaultVoice: undefined,
		});
		await coordinator.ensureTTSReady?.();
	});
}
