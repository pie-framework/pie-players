import { describe, expect, test } from "bun:test";

import {
	escapeMarkupAttribute,
	escapeMarkupText,
} from "../src/security/escape-markup.js";

describe("escapeMarkupText", () => {
	test("escapes the ampersand first, then the angle brackets", () => {
		expect(escapeMarkupText("1 < 2 && 3 > 2")).toBe(
			"1 &lt; 2 &amp;&amp; 3 &gt; 2",
		);
		expect(escapeMarkupText("&lt;")).toBe("&amp;lt;");
	});

	test("leaves quotes, which element content can hold", () => {
		expect(escapeMarkupText(`say "it's"`)).toBe(`say "it's"`);
	});
});

describe("escapeMarkupAttribute", () => {
	test("also escapes the double quote", () => {
		expect(escapeMarkupAttribute(`a "b" <c> & 'd'`)).toBe(
			"a &quot;b&quot; &lt;c&gt; &amp; 'd'",
		);
	});

	test("keeps a value from closing the attribute it sits in", () => {
		const escaped = escapeMarkupAttribute(`x" onload="alert(1)`);
		expect(escaped).toBe("x&quot; onload=&quot;alert(1)");
		expect(escaped).not.toContain('"');
	});
});
