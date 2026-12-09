import { structurallyEqual } from "@pie-players/pie-players-shared/object";

/**
 * Structural equality over plain objects and arrays; anything else, functions and class instances
 * included, compares by identity. A host that re-sets an equal `config` or `loaderOptions` object
 * keeps the row's summary and player. A key that holds `undefined` is a change: the row hands
 * these objects on, and `in`, `Object.keys` and object spread tell it from an absent key.
 */
export function sameContent(a: unknown, b: unknown): boolean {
	return structurallyEqual(a, b, { undefinedMatchesAbsent: false });
}

/** `previous` when `next` has the same content, else `next`. */
export function keepEqual<T>(previous: T, next: T): T {
	return sameContent(previous, next) ? previous : next;
}
