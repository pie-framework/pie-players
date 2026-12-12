import { describe, expect, test } from "bun:test";
import {
	clampRecordCap,
	haveSameRecordOrder,
	pruneRecordsNewestFirst,
	type RecordCapBounds,
	recordCapForGroup,
} from "../record-caps.js";

const BOUNDS: RecordCapBounds = { min: 10, max: 2000, defaultCap: 200 };

describe("clampRecordCap", () => {
	test("keeps a cap inside the bounds", () => {
		expect(clampRecordCap(120, 200, BOUNDS)).toBe(120);
	});

	test("raises a cap below the minimum and lowers one above the maximum", () => {
		expect(clampRecordCap(3, 200, BOUNDS)).toBe(10);
		expect(clampRecordCap(9000, 200, BOUNDS)).toBe(2000);
	});

	test("reads a numeric string, as an attribute value arrives", () => {
		expect(clampRecordCap("50", 200, BOUNDS)).toBe(50);
	});

	test("falls back when the cap is not a finite number, and clamps the fallback", () => {
		expect(clampRecordCap(undefined, 300, BOUNDS)).toBe(300);
		expect(clampRecordCap("many", 300, BOUNDS)).toBe(300);
		expect(clampRecordCap(Number.NaN, 5, BOUNDS)).toBe(10);
	});
});

describe("recordCapForGroup", () => {
	test("takes the group's own cap, then the panel-wide cap, then the default", () => {
		expect(recordCapForGroup({}, BOUNDS)).toBe(200);
		expect(recordCapForGroup({ panelCap: 80 }, BOUNDS)).toBe(80);
		expect(recordCapForGroup({ panelCap: 80, groupCap: 40 }, BOUNDS)).toBe(40);
	});

	test("reads a zero or empty panel-wide cap as unset", () => {
		expect(recordCapForGroup({ panelCap: 0 }, BOUNDS)).toBe(200);
		expect(recordCapForGroup({ panelCap: "" }, BOUNDS)).toBe(200);
	});

	test("clamps both caps to the bounds", () => {
		expect(recordCapForGroup({ panelCap: 1 }, BOUNDS)).toBe(10);
		expect(recordCapForGroup({ panelCap: 80, groupCap: 5000 }, BOUNDS)).toBe(
			2000,
		);
	});
});

type Row = { name: string; at: number; arrival: number; group: "a" | "b" };

function prune(rows: Row[], caps: Partial<Record<Row["group"], number>> = {}) {
	return pruneRecordsNewestFirst(rows, {
		timestampOf: (row) => row.at,
		arrivalOf: (row) => row.arrival,
		groupOf: (row) => row.group,
		capOf: (group) => caps[group] ?? Number.POSITIVE_INFINITY,
	}).map((row) => row.name);
}

describe("pruneRecordsNewestFirst", () => {
	test("orders newest first, and the later arrival first within a timestamp", () => {
		const rows: Row[] = [
			{ name: "old", at: 1, arrival: 1, group: "a" },
			{ name: "tie-first", at: 5, arrival: 2, group: "a" },
			{ name: "tie-second", at: 5, arrival: 3, group: "a" },
		];
		expect(prune(rows)).toEqual(["tie-second", "tie-first", "old"]);
	});

	test("keeps each group's newest records up to that group's cap", () => {
		const rows: Row[] = Array.from({ length: 6 }, (_, index) => ({
			name: `${index % 2 ? "b" : "a"}${index}`,
			at: index,
			arrival: index,
			group: index % 2 ? "b" : "a",
		}));
		expect(prune(rows, { a: 2, b: 1 })).toEqual(["b5", "a4", "a2"]);
	});

	test("leaves the list it is given unchanged", () => {
		const rows: Row[] = [
			{ name: "first", at: 1, arrival: 1, group: "a" },
			{ name: "second", at: 2, arrival: 2, group: "a" },
		];
		prune(rows, { a: 1 });
		expect(rows.map((row) => row.name)).toEqual(["first", "second"]);
	});
});

describe("haveSameRecordOrder", () => {
	const byName = (row: { name: string }) => row.name;

	test("compares the keys in order", () => {
		const rows = [{ name: "a" }, { name: "b" }];
		expect(
			haveSameRecordOrder(rows, [{ name: "a" }, { name: "b" }], byName),
		).toBe(true);
		expect(haveSameRecordOrder(rows, [...rows].reverse(), byName)).toBe(false);
	});

	test("reads a different length as a different order", () => {
		const rows = [{ name: "a" }, { name: "b" }];
		expect(haveSameRecordOrder(rows, rows.slice(1), byName)).toBe(false);
	});
});
