import { describe, expect, test } from "bun:test";
import { caretMoveFor, isApplePlatform } from "../keyboard-selection.js";

describe("caretMoveFor", () => {
	test("arrows move by character, and extend with Shift", () => {
		expect(caretMoveFor({ key: "ArrowRight" }, false)).toEqual({
			alter: "move",
			direction: "right",
			granularity: "character",
		});
		expect(caretMoveFor({ key: "ArrowLeft", shiftKey: true }, false)).toEqual({
			alter: "extend",
			direction: "left",
			granularity: "character",
		});
	});

	test("up and down move by line, Home and End to the line's ends", () => {
		expect(caretMoveFor({ key: "ArrowDown", shiftKey: true }, false)).toEqual({
			alter: "extend",
			direction: "forward",
			granularity: "line",
		});
		expect(caretMoveFor({ key: "Home" }, false)).toEqual({
			alter: "move",
			direction: "backward",
			granularity: "lineboundary",
		});
	});

	test("Control moves by word off Apple platforms, and Option on them", () => {
		const word = {
			alter: "extend",
			direction: "right",
			granularity: "word",
		};
		expect(
			caretMoveFor({ key: "ArrowRight", shiftKey: true, ctrlKey: true }, false),
		).toEqual(word);
		expect(
			caretMoveFor({ key: "ArrowRight", shiftKey: true, altKey: true }, true),
		).toEqual(word);
	});

	test("Command moves to a line's ends on Apple platforms", () => {
		expect(caretMoveFor({ key: "ArrowLeft", metaKey: true }, true)).toEqual({
			alter: "move",
			direction: "left",
			granularity: "lineboundary",
		});
	});

	test("leaves the other platform's modifier and other keys alone", () => {
		expect(caretMoveFor({ key: "ArrowRight", ctrlKey: true }, true)).toBeNull();
		expect(caretMoveFor({ key: "ArrowRight", altKey: true }, false)).toBeNull();
		expect(caretMoveFor({ key: "ArrowUp", altKey: true }, true)).toBeNull();
		expect(caretMoveFor({ key: "a" }, false)).toBeNull();
		expect(caretMoveFor({ key: "Tab" }, false)).toBeNull();
	});
});

describe("isApplePlatform", () => {
	test("reads the client-hint platform first", () => {
		expect(
			isApplePlatform({ userAgentData: { platform: "macOS" }, platform: "" }),
		).toBe(true);
		expect(
			isApplePlatform({ userAgentData: { platform: "Windows" }, platform: "MacIntel" }),
		).toBe(false);
	});

	test("counts iPad and Mac, and nothing else", () => {
		expect(isApplePlatform({ platform: "iPad" })).toBe(true);
		expect(isApplePlatform({ platform: "MacIntel" })).toBe(true);
		expect(isApplePlatform({ platform: "Win32" })).toBe(false);
		expect(isApplePlatform({ platform: "Linux x86_64" })).toBe(false);
	});
});
