import { describe, expect, test } from "bun:test";
import {
	cloneDeep,
	cloneSnapshot,
	isPlainRecord,
	mergeObjectsIgnoringNullUndefined,
	structurallyEqual,
} from "../src/object";

describe("mergeObjectsIgnoringNullUndefined", () => {
	test("merges objects, but does not overwrite with null/undefined", () => {
		const base = { a: 1, b: 2 };
		const overrideNull = { b: null as unknown as number, c: 3 };
		const overrideUndefined = { b: undefined as unknown as number, d: 4 };
		const overrideDefined = { b: 9 };

		const merged = mergeObjectsIgnoringNullUndefined(
			base,
			overrideNull,
			overrideUndefined,
			overrideDefined,
		);

		expect(merged as Record<string, unknown>).toEqual({ a: 1, b: 9, c: 3, d: 4 });
	});
});

describe("cloneDeep", () => {
	test("deep clones nested objects/arrays", () => {
		const input = {
			a: 1,
			b: { c: 2, d: [1, 2, { e: 3 }] },
		};

		const cloned = cloneDeep(input);

		expect(cloned).toEqual(input);
		expect(cloned).not.toBe(input);
		expect(cloned.b).not.toBe(input.b);
		expect(cloned.b.d).not.toBe(input.b.d);
		expect(cloned.b.d[2]).not.toBe(input.b.d[2]);

		(cloned.b.d[2] as any).e = 999;
		expect((input.b.d[2] as any).e).toBe(3);
	});

	test("carries class instances over by reference", () => {
		class ObjectIdLike {
			constructor(readonly bytes: Uint8Array) {}
			toHexString() {
				return Buffer.from(this.bytes).toString("hex");
			}
		}
		const id = new ObjectIdLike(new Uint8Array([0x69, 0xc7]));
		const createdAt = new Date("2026-10-20T00:00:00Z");
		const input = { _id: id, nested: { createdAt }, list: [id] };

		const cloned = cloneDeep(input);

		expect(cloned).not.toBe(input);
		expect(cloned.nested).not.toBe(input.nested);
		expect(cloned._id).toBe(id);
		expect(cloned._id.toHexString()).toBe("69c7");
		expect(cloned.nested.createdAt).toBe(createdAt);
		expect(cloned.list[0]).toBe(id);
	});

	test("deep clones objects with a null prototype", () => {
		const input = Object.assign(Object.create(null), { a: { b: 1 } });

		const cloned = cloneDeep(input);

		expect(cloned).toEqual({ a: { b: 1 } });
		expect(cloned.a).not.toBe(input.a);
	});

	test("copies a value that contains itself with the same cycle", () => {
		const input: Record<string, unknown> = { id: "a", list: [] as unknown[] };
		input.self = input;
		(input.list as unknown[]).push(input);

		const cloned = cloneDeep(input);

		expect(cloned).not.toBe(input);
		expect(cloned.self).toBe(cloned);
		expect((cloned.list as unknown[])[0]).toBe(cloned);
		expect(cloned.list).not.toBe(input.list);
	});

	test("copies a value reached by two paths once for each path", () => {
		const shared = { n: 1 };
		const cloned = cloneDeep({ a: shared, b: shared });

		expect(cloned.a).toEqual(shared);
		expect(cloned.a).not.toBe(shared);
		expect(cloned.b).not.toBe(cloned.a);
	});

	test("keeps an array's holes", () => {
		// biome-ignore lint/suspicious/noSparseArray: the hole is the case.
		const cloned = cloneDeep([1, , 3]);

		expect(cloned).toHaveLength(3);
		expect(1 in cloned).toBe(false);
		expect(cloned[2]).toBe(3);
	});
});

describe("cloneSnapshot", () => {
	test("makes a structured clone, dates and maps included", () => {
		const input = {
			at: new Date(0),
			tags: new Map([["a", 1]]),
			list: [{ n: 1 }],
		};

		const copy = cloneSnapshot(input);

		expect(copy).toEqual(input);
		expect(copy.at).not.toBe(input.at);
		expect(copy.at.getTime()).toBe(0);
		expect(copy.tags.get("a")).toBe(1);
		expect(copy.list[0]).not.toBe(input.list[0]);
	});

	test("falls back to a JSON copy where structured cloning refuses the value", () => {
		const input = { id: "a", onChange() {}, nested: { n: 1 } };
		const proxied = new Proxy({ id: "p", nested: { n: 2 } }, {});

		const copy = cloneSnapshot(input);

		expect(copy).toEqual({ id: "a", nested: { n: 1 } } as never);
		expect(copy.nested).not.toBe(input.nested);
		expect(cloneSnapshot(proxied)).toEqual({ id: "p", nested: { n: 2 } });
	});

	test("hands back a value neither copy can make", () => {
		const input: Record<string, unknown> = { onChange() {} };
		input.self = input;

		expect(cloneSnapshot(input)).toBe(input);
	});
});

describe("isPlainRecord", () => {
	test("accepts a non-null object that is not an array, class instances included", () => {
		expect(isPlainRecord({})).toBe(true);
		expect(isPlainRecord(Object.create(null))).toBe(true);
		expect(isPlainRecord(new Map())).toBe(true);
		expect(isPlainRecord([])).toBe(false);
		expect(isPlainRecord(null)).toBe(false);
		expect(isPlainRecord(undefined)).toBe(false);
		expect(isPlainRecord("text")).toBe(false);
		expect(isPlainRecord(() => {})).toBe(false);
	});
});

describe("structurallyEqual", () => {
	test("compares plain objects by content, in any key order", () => {
		expect(
			structurallyEqual(
				{ id: "a1", settings: { blocked: ["x"], mode: "test" } },
				{ settings: { mode: "test", blocked: ["x"] }, id: "a1" },
			),
		).toBe(true);
		expect(structurallyEqual({ list: ["x", "y"] }, { list: ["y", "x"] })).toBe(
			false,
		);
		expect(structurallyEqual([1, 2], [1, 2, 3])).toBe(false);
		expect(structurallyEqual([], {})).toBe(false);
		expect(structurallyEqual([1], { 0: 1 })).toBe(false);
	});

	test("matches a key holding undefined with an absent key, unless told not to", () => {
		expect(structurallyEqual({ a: undefined }, {})).toBe(true);
		expect(structurallyEqual({ a: 1 }, { a: 1, b: undefined })).toBe(true);
		const strict = { undefinedMatchesAbsent: false };
		expect(structurallyEqual({ a: undefined }, {}, strict)).toBe(false);
		expect(structurallyEqual({ a: 1 }, { a: 1, b: undefined }, strict)).toBe(
			false,
		);
		expect(
			structurallyEqual({ a: [1, { b: "x" }] }, { a: [1, { b: "x" }] }, strict),
		).toBe(true);
	});

	test("reads an absent key as undefined, never as an inherited member", () => {
		expect(structurallyEqual({}, { toString: undefined })).toBe(true);
		expect(
			structurallyEqual(
				{},
				{ toString: undefined },
				{ undefinedMatchesAbsent: false },
			),
		).toBe(false);
	});

	test("compares class instances, functions, dates and maps by identity", () => {
		expect(structurallyEqual(new Map([["a", 1]]), new Map([["a", 1]]))).toBe(
			false,
		);
		expect(structurallyEqual(new Date(0), new Date(0))).toBe(false);
		expect(structurallyEqual({ at: new Date(0) }, {})).toBe(false);
		const shared = new Date(0);
		expect(structurallyEqual({ at: shared }, { at: shared })).toBe(true);
		const fetcher = () => {};
		expect(structurallyEqual({ fetcher }, { fetcher })).toBe(true);
		expect(structurallyEqual({ fetcher }, { fetcher: () => {} })).toBe(false);
	});

	test("terminates on cyclic values", () => {
		const a: Record<string, unknown> = { id: "a" };
		a.self = a;
		const b: Record<string, unknown> = { id: "a" };
		b.self = b;
		expect(structurallyEqual(a, b)).toBe(true);
		expect(structurallyEqual(a, b, { undefinedMatchesAbsent: false })).toBe(
			true,
		);
		expect(structurallyEqual(a, { id: "b", self: a })).toBe(false);
	});
});
