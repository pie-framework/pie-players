import { afterEach, beforeEach, describe, expect, jest, test } from "bun:test";

import type * as Declared from "../overlay-placement-components.types.js";
import {
	createLiveAnnouncer,
	LIVE_ANNOUNCEMENT_MS,
} from "../src/components/overlay-placement/live-announcer.js";

// The tools check their calls against the alias's declarations, not this
// source, so the two have to agree.
const declared: typeof Declared.createLiveAnnouncer = createLiveAnnouncer;

function recorder() {
	const shown: string[] = [];
	const announcer = declared((text) => shown.push(text));
	return { shown, announcer };
}

describe("createLiveAnnouncer", () => {
	beforeEach(() => {
		jest.useFakeTimers();
	});

	afterEach(() => {
		jest.useRealTimers();
	});

	test("shows a message, then clears it a second later", () => {
		const { shown, announcer } = recorder();
		announcer.announce("Moved right");
		expect(shown).toEqual(["Moved right"]);
		jest.advanceTimersByTime(LIVE_ANNOUNCEMENT_MS - 1);
		expect(shown).toEqual(["Moved right"]);
		jest.advanceTimersByTime(1);
		expect(shown).toEqual(["Moved right", ""]);
	});

	test("an earlier announcement's clear does not blank a later one", () => {
		const { shown, announcer } = recorder();
		announcer.announce("Moved right");
		jest.advanceTimersByTime(600);
		announcer.announce("Moved down");
		jest.advanceTimersByTime(600);
		expect(shown).toEqual(["Moved right", "Moved down"]);
		jest.advanceTimersByTime(LIVE_ANNOUNCEMENT_MS - 600);
		expect(shown).toEqual(["Moved right", "Moved down", ""]);
	});

	test("dispose cancels the pending clear", () => {
		const { shown, announcer } = recorder();
		announcer.announce("Turned 15 degrees");
		announcer.dispose();
		jest.advanceTimersByTime(LIVE_ANNOUNCEMENT_MS * 2);
		expect(shown).toEqual(["Turned 15 degrees"]);
		expect(jest.getTimerCount()).toBe(0);
	});

	test("takes another delay", () => {
		const shown: string[] = [];
		const announcer = createLiveAnnouncer((text) => shown.push(text), 250);
		announcer.announce("Wider");
		jest.advanceTimersByTime(250);
		expect(shown).toEqual(["Wider", ""]);
	});
});
