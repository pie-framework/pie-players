/**
 * The package a bare module specifier names, for the scripts that compare
 * imports with manifests. Plain Node, no Bun API.
 */

/**
 * `@scope/name/sub/path` as the package name `@scope/name` and the subpath
 * `./sub/path`, the key the package's `exports` map would hold for it. A
 * specifier that names only the package asks for `.`.
 */
export function splitPackageSpecifier(specifier) {
	const segments = specifier.split("/");
	const nameLength = specifier.startsWith("@") ? 2 : 1;
	const rest = segments.slice(nameLength).join("/");
	return {
		name: segments.slice(0, nameLength).join("/"),
		subpath: rest ? `./${rest}` : ".",
	};
}

/** The npm package a bare specifier names: `@scope/name/deep` is `@scope/name`. */
export const toPackageName = (specifier) =>
	splitPackageSpecifier(specifier).name;
