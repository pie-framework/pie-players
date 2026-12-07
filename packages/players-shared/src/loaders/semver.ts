/**
 * The SemVer 2.0.0 subset the loaders use: parse, precedence, major and minor.
 * Parsing matches the `semver` package's strict mode, which these functions
 * replaced: surrounding whitespace and one leading `v` are accepted, build
 * metadata is accepted and ignored by precedence, and a numeric part above
 * `Number.MAX_SAFE_INTEGER` or a string over 256 characters is invalid.
 */

const MAX_LENGTH = 256;
const NUMERIC = "0|[1-9]\\d*";
const PRERELEASE_IDENTIFIER = `(?:${NUMERIC}|\\d*[a-zA-Z-][a-zA-Z0-9-]*)`;
const BUILD_IDENTIFIER = "[a-zA-Z0-9-]+";
const VERSION = new RegExp(
	`^v?(${NUMERIC})\\.(${NUMERIC})\\.(${NUMERIC})` +
		`(?:-(${PRERELEASE_IDENTIFIER}(?:\\.${PRERELEASE_IDENTIFIER})*))?` +
		`(?:\\+${BUILD_IDENTIFIER}(?:\\.${BUILD_IDENTIFIER})*)?$`,
);
const NUMERIC_IDENTIFIER = /^\d+$/;

type ParsedVersion = {
	major: number;
	minor: number;
	patch: number;
	prerelease: string[];
};

function parse(version: string): ParsedVersion | null {
	if (typeof version !== "string" || version.length > MAX_LENGTH) return null;
	const match = VERSION.exec(version.trim());
	if (!match) return null;
	const [major, minor, patch] = [match[1], match[2], match[3]].map(Number);
	if (![major, minor, patch].every(Number.isSafeInteger)) return null;
	return {
		major,
		minor,
		patch,
		prerelease: match[4] === undefined ? [] : match[4].split("."),
	};
}

function parseOrThrow(version: string): ParsedVersion {
	const parsed = parse(version);
	if (!parsed) throw new TypeError(`Invalid Version: ${version}`);
	return parsed;
}

function compareIdentifiers(a: string, b: string): number {
	const aNumeric = NUMERIC_IDENTIFIER.test(a);
	const bNumeric = NUMERIC_IDENTIFIER.test(b);
	if (aNumeric && bNumeric) return Math.sign(Number(a) - Number(b));
	if (aNumeric) return -1;
	if (bNumeric) return 1;
	return a === b ? 0 : a < b ? -1 : 1;
}

/** The canonical `major.minor.patch[-prerelease]` form, or `null` when invalid. */
export function validSemver(version: string): string | null {
	const parsed = parse(version);
	if (!parsed) return null;
	const main = `${parsed.major}.${parsed.minor}.${parsed.patch}`;
	return parsed.prerelease.length > 0
		? `${main}-${parsed.prerelease.join(".")}`
		: main;
}

/** SemVer precedence: negative, zero or positive. Throws on an invalid version. */
export function compareSemver(a: string, b: string): -1 | 0 | 1 {
	const left = parseOrThrow(a);
	const right = parseOrThrow(b);
	for (const part of ["major", "minor", "patch"] as const) {
		if (left[part] !== right[part]) return left[part] < right[part] ? -1 : 1;
	}
	const leftPre = left.prerelease;
	const rightPre = right.prerelease;
	if (leftPre.length === 0 || rightPre.length === 0) {
		return leftPre.length === rightPre.length
			? 0
			: leftPre.length === 0
				? 1
				: -1;
	}
	for (let index = 0; ; index += 1) {
		if (index === leftPre.length && index === rightPre.length) return 0;
		if (index === leftPre.length) return -1;
		if (index === rightPre.length) return 1;
		const order = compareIdentifiers(leftPre[index], rightPre[index]);
		if (order !== 0) return order as -1 | 1;
	}
}

/** The major version. Throws on an invalid version. */
export function semverMajor(version: string): number {
	return parseOrThrow(version).major;
}

/** The minor version. Throws on an invalid version. */
export function semverMinor(version: string): number {
	return parseOrThrow(version).minor;
}
