/**
 * The record capping the debug panels share. A panel keeps its newest records,
 * at most a cap's worth in each group: the event debugger groups by level, the
 * instrumentation debugger by kind. A host sets a panel-wide cap and per-group
 * overrides, and each panel brings the bounds its README documents.
 */

export type RecordCapBounds = {
	/** The fewest records a group keeps, whatever cap a host sets. */
	min: number;
	/** The most records a group keeps. */
	max: number;
	/** The panel-wide cap when a host sets none. */
	defaultCap: number;
};

/** A host-supplied cap within the bounds; `fallback` when it is not a finite number. */
export function clampRecordCap(
	rawCap: unknown,
	fallback: number,
	bounds: RecordCapBounds,
): number {
	const parsed = Number(rawCap);
	const cap = Number.isFinite(parsed) ? parsed : fallback;
	return Math.max(bounds.min, Math.min(bounds.max, cap));
}

/** One group's cap: its own override, else the panel-wide cap, else the default. */
export function recordCapForGroup(
	limits: { panelCap?: unknown; groupCap?: unknown },
	bounds: RecordCapBounds,
): number {
	const panelCap = clampRecordCap(
		limits.panelCap || bounds.defaultCap,
		bounds.defaultCap,
		bounds,
	);
	return clampRecordCap(limits.groupCap, panelCap, bounds);
}

export type RecordPruneOptions<T, G> = {
	/** When the record happened, in milliseconds. */
	timestampOf: (record: T) => number;
	/** The order the panel received records in, which breaks a timestamp tie. */
	arrivalOf: (record: T) => number;
	groupOf: (record: T) => G;
	capOf: (group: G) => number;
};

/**
 * Newest first, with records that share a timestamp in reverse arrival order,
 * then each group cut to its cap.
 */
export function pruneRecordsNewestFirst<T, G>(
	records: readonly T[],
	options: RecordPruneOptions<T, G>,
): T[] {
	const sorted = [...records].sort((left, right) => {
		const leftTimestamp = options.timestampOf(left);
		const rightTimestamp = options.timestampOf(right);
		if (leftTimestamp === rightTimestamp) {
			return options.arrivalOf(right) - options.arrivalOf(left);
		}
		return rightTimestamp - leftTimestamp;
	});
	const capByGroup = new Map<G, number>();
	const countByGroup = new Map<G, number>();
	const kept: T[] = [];
	for (const record of sorted) {
		const group = options.groupOf(record);
		let cap = capByGroup.get(group);
		if (cap === undefined) {
			cap = options.capOf(group);
			capByGroup.set(group, cap);
		}
		const count = countByGroup.get(group) ?? 0;
		if (count >= cap) continue;
		kept.push(record);
		countByGroup.set(group, count + 1);
	}
	return kept;
}

/** Whether two lists hold the same records in the same order, by `keyOf`. */
export function haveSameRecordOrder<T>(
	left: readonly T[],
	right: readonly T[],
	keyOf: (record: T) => unknown,
): boolean {
	if (left.length !== right.length) return false;
	for (let index = 0; index < left.length; index += 1) {
		const leftRecord = left[index];
		const rightRecord = right[index];
		if (leftRecord === undefined || rightRecord === undefined) return false;
		if (keyOf(leftRecord) !== keyOf(rightRecord)) return false;
	}
	return true;
}
