import { isPlainObject } from "./plain-object.js";

/**
 * Merges objects left to right, skipping properties whose value is `null` or
 * `undefined`, so a later object's unset field never overrides an earlier
 * default the way object spread does.
 * @param objects The objects to merge.
 */
export const mergeObjectsIgnoringNullUndefined = <T extends object>(
	...objects: T[]
): T => {
	return objects.reduce((acc, obj) => {
		for (const key in obj) {
			if (
				Object.hasOwn(obj, key) &&
				(obj as any)[key] !== null &&
				(obj as any)[key] !== undefined
			) {
				(acc as any)[key] = (obj as any)[key];
			}
		}
		return acc;
	}, {} as T);
};

/**
 * Deep clone of arrays and plain objects. Any other object — a `Date`, a bson
 * `ObjectId`, a class instance — is carried over by reference: copying its own
 * keys onto a plain object would drop its prototype, and with it the methods
 * that identify and serialise it.
 *
 * A value that contains itself is copied with the same cycle instead of
 * recursing until the stack runs out. A value reached by two paths that do not
 * form a cycle is copied once for each path.
 */
export const cloneDeep = <T>(value: T): T => copyDeep(value, new Map()) as T;

// `ancestors` maps each array and object being copied, from the outermost one
// down to the current one, to its copy, so a reference back to one of them is a
// cycle and gets that copy.
function copyDeep(value: unknown, ancestors: Map<object, unknown>): unknown {
	if (value === null || typeof value !== "object") {
		return value;
	}
	if (ancestors.has(value)) {
		return ancestors.get(value);
	}
	if (Array.isArray(value)) {
		const copy: unknown[] = new Array(value.length);
		ancestors.set(value, copy);
		value.forEach((entry, index) => {
			copy[index] = copyDeep(entry, ancestors);
		});
		ancestors.delete(value);
		return copy;
	}
	if (!isPlainObject(value)) {
		return value;
	}
	const copy: Record<string, unknown> = {};
	ancestors.set(value, copy);
	for (const key in value) {
		if (Object.hasOwn(value, key)) {
			copy[key] = copyDeep(value[key], ancestors);
		}
	}
	ancestors.delete(value);
	return copy;
}

/**
 * A copy of `value` to hand out, made without throwing: a structured clone, or,
 * where structured cloning refuses the value because it holds a function, a DOM
 * node or a proxy such as Svelte's state, a JSON round trip, which leaves out
 * what JSON cannot hold. A value neither can copy, such as a cyclic one that
 * holds a function, comes back as it is.
 */
export const cloneSnapshot = <T>(value: T): T => {
	try {
		return structuredClone(value);
	} catch {
		try {
			return JSON.parse(JSON.stringify(value)) as T;
		} catch {
			return value;
		}
	}
};

/**
 * A non-null object that is not an array. The prototype is not checked, so
 * class instances pass.
 */
export const isPlainRecord = (
	value: unknown,
): value is Record<string, unknown> =>
	typeof value === "object" && value !== null && !Array.isArray(value);

/** How `structurallyEqual` treats a key that holds `undefined`. */
export interface StructuralEqualityOptions {
	/**
	 * Whether a key that holds `undefined` matches an absent key, as reading the
	 * key sees them. On by default. Off, `{ a: undefined }` and `{}` differ, as
	 * they do to `in`, to `Object.keys` and to object spread.
	 */
	undefinedMatchesAbsent?: boolean;
}

/**
 * Structural equality for plain data, such as host-supplied inputs and session
 * payloads.
 *
 * Plain objects compare by their own enumerable keys, in any order, and arrays
 * by position. Every other value compares with `Object.is`, so class instances,
 * functions, dates and maps are equal only to themselves. A pair already under
 * comparison counts as equal, which keeps a cyclic value from recursing
 * forever.
 */
export function structurallyEqual(
	a: unknown,
	b: unknown,
	options: StructuralEqualityOptions = {},
): boolean {
	return compareStructure(
		a,
		b,
		options.undefinedMatchesAbsent !== false,
		new WeakMap(),
	);
}

function compareStructure(
	a: unknown,
	b: unknown,
	undefinedMatchesAbsent: boolean,
	inProgress: WeakMap<object, Set<object>>,
): boolean {
	if (Object.is(a, b)) return true;
	const aIsArray = Array.isArray(a);
	if (aIsArray !== Array.isArray(b)) return false;
	if (!aIsArray && (!isPlainObject(a) || !isPlainObject(b))) return false;
	const left = a as Record<string, unknown>;
	const right = b as Record<string, unknown>;
	if (aIsArray && (a as unknown[]).length !== (b as unknown[]).length) {
		return false;
	}

	let partners = inProgress.get(left);
	if (partners?.has(right)) return true;
	if (!partners) {
		partners = new Set();
		inProgress.set(left, partners);
	}
	partners.add(right);

	const same = (key: string) =>
		compareStructure(
			ownValue(left, key),
			ownValue(right, key),
			undefinedMatchesAbsent,
			inProgress,
		);
	const leftKeys = Object.keys(left);
	const rightKeys = Object.keys(right);
	if (!undefinedMatchesAbsent) {
		return (
			leftKeys.length === rightKeys.length &&
			leftKeys.every((key) => Object.hasOwn(right, key) && same(key))
		);
	}
	for (const key of new Set([...leftKeys, ...rightKeys])) {
		if (!same(key)) return false;
	}
	return true;
}

// An absent key reads as `undefined`, never as an inherited member such as
// `toString`.
const ownValue = (record: Record<string, unknown>, key: string): unknown =>
	Object.hasOwn(record, key) ? record[key] : undefined;
