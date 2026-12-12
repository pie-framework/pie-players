import { afterEach, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import {
	forceBrowserTtsRuntime,
	installFakeSpeech,
	speechCalls,
	spokenTexts,
	spokenUtterances,
} from "../../test-support/browser-speech.ts";

const REPO_ROOT = path.resolve(import.meta.dir, "../..");

/** The one spec that keeps a speech mock of its own, and says why in it. */
const OWN_MOCK =
	"packages/section-player/tests/section-player-tts-browser-voice.spec.ts";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * A stand-in for a Playwright page: init scripts and evaluations run here, on a
 * `window` whose speech synthesis lists one native voice.
 */
function fakePage(extra = {}) {
	globalThis.window = {
		speechSynthesis: { getVoices: () => [{ name: "Native voice" }] },
		setTimeout: (...args) => setTimeout(...args),
		clearTimeout: (timer) => clearTimeout(timer),
		...extra,
	};
	return {
		addInitScript: async (script, arg) => script(arg),
		evaluate: async (script, arg) => script(arg),
		waitForFunction: async (predicate) => {
			if (!predicate()) throw new Error("Timeout 15000ms exceeded.");
		},
	};
}

/** An utterance that logs the events it receives. */
function utterance(text, fields = {}) {
	const events = [];
	const target = fields.make
		? fields.make(text)
		: { text, lang: "", rate: 1, voice: null };
	Object.assign(target, fields.set ?? {});
	target.onstart = () => events.push("start");
	target.onend = () => events.push("end");
	target.onerror = (event) => events.push(`error:${event.error}`);
	target.onboundary = (event) =>
		events.push(`boundary:${event.name}@${event.charIndex}`);
	return { utterance: target, events };
}

afterEach(() => {
	// Stop what is still playing, or its timer fires after `window` is gone.
	globalThis.window?.speechSynthesis?.cancel?.();
	delete globalThis.window;
});

describe("installFakeSpeech", () => {
	test("plays each utterance for utteranceMs, then ends it, recording what it was given", async () => {
		const page = fakePage();
		await installFakeSpeech(page, { utteranceMs: 20 });
		const { utterance: hello, events } = utterance("Hola", {
			set: { lang: "es-MX", rate: 1.25 },
		});

		window.speechSynthesis.speak(hello);
		expect(events).toEqual(["start"]);
		expect(window.speechSynthesis.speaking).toBe(true);
		await wait(60);
		expect(events).toEqual(["start", "end"]);
		expect(window.speechSynthesis.speaking).toBe(false);

		expect(await speechCalls(page)).toEqual([
			{ type: "speak", text: "Hola", lang: "es-MX", rate: 1.25, voice: null },
		]);
		expect(await spokenUtterances(page)).toEqual([
			{ text: "Hola", lang: "es-MX", rate: 1.25, voice: null },
		]);
		expect(await spokenTexts(page)).toEqual(["Hola"]);
	});

	test("ends utterances after 50 ms unless told otherwise", async () => {
		await installFakeSpeech(fakePage());
		const { utterance: read, events } = utterance("Read");
		window.speechSynthesis.speak(read);
		await wait(20);
		expect(events).toEqual(["start"]);
		await wait(80);
		expect(events).toEqual(["start", "end"]);
	});

	test("holds an utterance until cancel, which interrupts it", async () => {
		const page = fakePage();
		await installFakeSpeech(page, { utteranceMs: "held" });
		const { utterance: read, events } = utterance("Held");

		window.speechSynthesis.speak(read);
		await wait(80);
		expect(window.speechSynthesis.speaking).toBe(true);
		window.speechSynthesis.cancel();
		expect(events).toEqual(["start", "error:interrupted"]);
		expect(window.speechSynthesis.speaking).toBe(false);
		expect((await speechCalls(page)).map((call) => call.type)).toEqual([
			"speak",
			"cancel",
		]);
	});

	test("replaces the utterance playing, which hears nothing more", async () => {
		await installFakeSpeech(fakePage(), { utteranceMs: 20 });
		const first = utterance("First");
		const second = utterance("Second");

		window.speechSynthesis.speak(first.utterance);
		window.speechSynthesis.speak(second.utterance);
		await wait(60);
		expect(first.events).toEqual(["start"]);
		expect(second.events).toEqual(["start", "end"]);
	});

	test("lets the next utterance start from an end handler", async () => {
		await installFakeSpeech(fakePage(), { utteranceMs: 10 });
		const next = utterance("Next");
		const first = utterance("First");
		first.utterance.onend = () => window.speechSynthesis.speak(next.utterance);

		window.speechSynthesis.speak(first.utterance);
		await wait(60);
		expect(next.events).toEqual(["start", "end"]);
	});

	test("fires one word boundary at the first character before the end", async () => {
		await installFakeSpeech(fakePage(), { utteranceMs: 40, wordBoundaryMs: 5 });
		const { utterance: read, events } = utterance("Word by word");
		window.speechSynthesis.speak(read);
		await wait(90);
		expect(events).toEqual(["start", "boundary:word@0", "end"]);
	});

	test("pause and resume flip paused and are recorded", async () => {
		const page = fakePage();
		await installFakeSpeech(page, { utteranceMs: "held" });
		window.speechSynthesis.pause();
		expect(window.speechSynthesis.paused).toBe(false);
		window.speechSynthesis.speak(utterance("Read").utterance);
		window.speechSynthesis.pause();
		expect(window.speechSynthesis.paused).toBe(true);
		expect(window.speechSynthesis.speaking).toBe(true);
		window.speechSynthesis.resume();
		expect(window.speechSynthesis.paused).toBe(false);
		expect((await speechCalls(page)).map((call) => call.type)).toEqual([
			"pause",
			"speak",
			"pause",
			"resume",
		]);
	});

	test("keeps the browser's voices and utterance class unless voices are given", async () => {
		const RealUtterance = class {};
		await installFakeSpeech(
			fakePage({ SpeechSynthesisUtterance: RealUtterance }),
		);
		expect(window.speechSynthesis.getVoices()).toEqual([
			{ name: "Native voice" },
		]);
		expect(window.SpeechSynthesisUtterance).toBe(RealUtterance);
	});

	test("lists the given voices, with an utterance class that takes one", async () => {
		const voice = {
			name: "Test Voice",
			lang: "en-US",
			default: false,
			localService: true,
			voiceURI: "test-voice",
		};
		const page = fakePage({ SpeechSynthesisUtterance: class {} });
		await installFakeSpeech(page, { voices: [voice] });
		expect(window.speechSynthesis.getVoices()).toEqual([voice]);

		const { utterance: read } = utterance("Voiced", {
			make: (text) => new window.SpeechSynthesisUtterance(text),
		});
		expect([read.text, read.lang, read.rate, read.voice]).toEqual([
			"Voiced",
			"",
			1,
			null,
		]);
		read.voice = voice;
		window.speechSynthesis.speak(read);
		expect((await spokenUtterances(page))[0].voice).toBe("Test Voice");
	});

	test("reading the record fails on a page that has no fake", async () => {
		const page = fakePage();
		await expect(speechCalls(page)).rejects.toThrow("installFakeSpeech");
	});
});

describe("forceBrowserTtsRuntime", () => {
	test("puts read-aloud on browser speech and waits for it to be ready", async () => {
		const updates = [];
		let ready = false;
		const page = fakePage({
			__pieDemoToolkitCoordinator: {
				updateToolConfig: (toolId, config) => updates.push([toolId, config]),
				ensureTTSReady: async () => {
					await wait(5);
					ready = true;
				},
			},
		});
		await forceBrowserTtsRuntime(page);
		expect(updates).toEqual([
			[
				"textToSpeech",
				{
					enabled: true,
					backend: "browser",
					transportMode: "pie",
					defaultVoice: undefined,
				},
			],
		]);
		expect("defaultVoice" in updates[0][1]).toBe(true);
		expect(ready).toBe(true);
	});

	test("fails when the page never exposes the demo coordinator", async () => {
		await expect(forceBrowserTtsRuntime(fakePage())).rejects.toThrow(
			"window.__pieDemoToolkitCoordinator",
		);
	});
});

describe("Playwright specs share one speech fake", () => {
	test("no spec replaces speechSynthesis or switches the runtime on its own", () => {
		const listed = spawnSync("git", ["ls-files", "-z", "--", "*.spec.ts"], {
			cwd: REPO_ROOT,
			encoding: "utf8",
		});
		expect(listed.status, listed.stderr).toBe(0);
		const specs = listed.stdout.split("\0").filter(Boolean);
		expect(specs).toContain(OWN_MOCK);

		const offenders = [];
		for (const spec of specs) {
			const file = path.join(REPO_ROOT, spec);
			if (!existsSync(file)) continue;
			const source = readFileSync(file, "utf8");
			if (
				spec !== OWN_MOCK &&
				/defineProperty\(\s*window\s*,\s*["']speechSynthesis["']/.test(source)
			) {
				offenders.push(`${spec}: replaces speechSynthesis`);
			}
			if (/(?:function|const)\s+forceBrowserTtsRuntime\b/.test(source)) {
				offenders.push(`${spec}: defines forceBrowserTtsRuntime`);
			}
		}
		expect(
			offenders,
			"Use installFakeSpeech and forceBrowserTtsRuntime from test-support/browser-speech.ts",
		).toEqual([]);
	});
});
