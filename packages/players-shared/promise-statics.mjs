/**
 * Rewrites `Promise.allSettled` in published bundles to an equivalent built on
 * `Promise.all`, so third-party code loads on host pages whose `Promise` lacks
 * the static.
 *
 * A host page can replace the global `Promise` with an implementation that
 * predates `allSettled`; zone.js 0.9.1, which Angular hosts load, does. Our own
 * code calls `settleAll` from `@pie-players/pie-players-shared/promise`, but a
 * bundled library calls the static itself: the Compute Engine's kernel pool
 * does. Every Vite build that bundles such a library lists
 * `settleAllInOutput()`, and `check:bundle-safety` fails any published `dist`
 * that still calls a `Promise` static beyond `all`, `race`, `resolve` and
 * `reject`.
 *
 * The replacement settles like `settleAll` and is written out inline, so a
 * chunk needs no import to carry it. Lives at the package root beside
 * `source-map-comment-text.mjs`, outside `src/`, so it never lands in `dist`.
 */

/** `Promise.allSettled` read as a member, minified or not. */
const ALL_SETTLED_MEMBER = /\bPromise\.allSettled\b/g;

/** An `allSettled` built on `Promise.all` and `then` alone, as one expression. */
export const SETTLE_ALL_EXPRESSION =
	'(v=>Promise.all(Array.from(v,x=>Promise.resolve(x).then(value=>({status:"fulfilled",value}),reason=>({status:"rejected",reason})))))';

/** `code` with every `Promise.allSettled` replaced by `SETTLE_ALL_EXPRESSION`. */
export function replaceAllSettled(code) {
	return code.replace(ALL_SETTLED_MEMBER, SETTLE_ALL_EXPRESSION);
}

/** Vite plugin applying `replaceAllSettled` to every output chunk. */
export function settleAllInOutput() {
	return {
		name: "settle-all-in-output",
		generateBundle(_options, bundle) {
			for (const output of Object.values(bundle)) {
				if (output.type === "chunk") {
					output.code = replaceAllSettled(output.code);
				}
			}
		},
	};
}
