/**
 * An object that an object literal, `Object.create(null)` or `JSON.parse` makes:
 * its prototype is `Object.prototype` or `null`. Arrays, class instances, dates,
 * maps and the other built-in objects are not plain.
 */
export function isPlainObject(
	value: unknown,
): value is Record<string, unknown> {
	if (value === null || typeof value !== "object") return false;
	const prototype = Object.getPrototypeOf(value);
	return prototype === Object.prototype || prototype === null;
}
