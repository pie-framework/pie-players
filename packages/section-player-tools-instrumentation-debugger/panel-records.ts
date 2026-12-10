import {
	clampRecordCap,
	haveSameRecordOrder,
	pruneRecordsNewestFirst,
	type RecordCapBounds,
	recordCapForGroup,
} from "@pie-players/pie-section-player-tools-shared/record-caps";
import type { InstrumentationDebugRecord } from "./debug-record.js";

export type RecordKind = InstrumentationDebugRecord["kind"];
export type RecordLimitOverrides = Partial<Record<RecordKind, number>>;

export type RecordLimits = {
	maxRecords?: number;
	maxRecordsByKind?: RecordLimitOverrides;
};

/**
 * A record as held by the panel list.
 *
 * `id` is assigned by whoever emitted the record, and the panel reads records
 * off a window `CustomEvent` stream that anyone can dispatch into: hosts, demo
 * pages and tests inject synthetic records with hand-written ids that collide
 * with the ids the provider stream hands out, and a record can arrive with no
 * id at all. `panelKey` is assigned on ingest and is unique for the lifetime of
 * the panel, which is what a keyed `{#each}` requires — a duplicate key throws
 * `each_key_duplicate` and leaves the list frozen for the rest of the session.
 */
export type PanelRecord = InstrumentationDebugRecord & { panelKey: number };

export const DEFAULT_MAX_RECORDS = 250;

/** Records kept per kind, as the README documents. */
const RECORD_CAPS: RecordCapBounds = {
	min: 20,
	max: 2000,
	defaultCap: DEFAULT_MAX_RECORDS,
};

/**
 * Stamps ingested records with a monotonic per-panel key. Each panel instance
 * gets its own counter; keys never repeat, including across `clear`.
 */
export function createPanelRecordIngest(): (
	record: InstrumentationDebugRecord,
) => PanelRecord {
	let sequence = 0;
	return (record) => {
		sequence += 1;
		return { ...record, panelKey: sequence };
	};
}

export function resolveCap(rawCap: unknown, fallback: number): number {
	return clampRecordCap(rawCap, fallback, RECORD_CAPS);
}

export function getCapForKind(kind: RecordKind, limits: RecordLimits): number {
	return recordCapForGroup(
		{ panelCap: limits.maxRecords, groupCap: limits.maxRecordsByKind?.[kind] },
		RECORD_CAPS,
	);
}

function toTimestampValue(timestamp: string): number {
	const parsed = Date.parse(timestamp);
	return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * Newest first, then per-kind caps applied to the sorted list. Records that
 * share a timestamp fall back to ingest order rather than `id`, so injected
 * records with arbitrary ids cannot reorder the list.
 */
export function pruneAndSortRecords(
	nextRecords: PanelRecord[],
	limits: RecordLimits,
): PanelRecord[] {
	return pruneRecordsNewestFirst(nextRecords, {
		timestampOf: (record) => toTimestampValue(record.timestamp),
		arrivalOf: (record) => record.panelKey,
		groupOf: (record) => record.kind,
		capOf: (kind) => getCapForKind(kind, limits),
	});
}

export function haveSamePanelKeys(
	left: PanelRecord[],
	right: PanelRecord[],
): boolean {
	return haveSameRecordOrder(left, right, (record) => record.panelKey);
}
