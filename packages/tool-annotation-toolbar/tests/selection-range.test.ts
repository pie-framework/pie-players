import { describe, expect, it } from "bun:test";
import { boundsOf, sameBounds } from "../selection-range.js";

const text = { nodeType: 3 } as unknown as Node;
const other = { nodeType: 3 } as unknown as Node;

function range(startContainer: Node, startOffset: number, endContainer: Node, endOffset: number): Range {
	return { startContainer, startOffset, endContainer, endOffset } as unknown as Range;
}

describe("sameBounds", () => {
	it("holds for a copy of the same boundary points", () => {
		expect(sameBounds(boundsOf(range(text, 2, text, 7))!, range(text, 2, text, 7))).toBe(true);
	});

	it("separates the same text at another place, and a selection grown by one character", () => {
		expect(sameBounds(boundsOf(range(text, 2, text, 7))!, range(other, 2, other, 7))).toBe(false);
		expect(sameBounds(boundsOf(range(text, 2, text, 7))!, range(text, 2, text, 8))).toBe(false);
	});

	it("reads no bounds from no range", () => {
		expect(boundsOf(null)).toBeNull();
	});
});
