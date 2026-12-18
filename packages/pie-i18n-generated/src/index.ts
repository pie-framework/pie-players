/**
 * Generated interface catalogs for PIE Players — the optional locale tier.
 *
 * Every catalog here is machine-generated against the terminology brief named
 * in `catalog-manifest.json`, whose `reviewedBy` records the review pass each
 * had: an agent pass for all but `nl-NL`, which carries a native-speaker audit.
 * `@pie-players/pie-players-shared/i18n` bundles `en-US` alone; this package is
 * pure data a host opts into by installing it and wiring it into the provider
 * after the bundled loader:
 *
 * ```ts
 * import {
 * 	BUNDLED_LOCALES,
 * 	createPieI18n,
 * 	loadBundledCatalog,
 * } from "@pie-players/pie-players-shared/i18n";
 * import {
 * 	GENERATED_LOCALES,
 * 	loadGeneratedCatalog,
 * } from "@pie-players/pie-i18n-generated";
 *
 * // Built without `locale`: the factory names a tag without loading its
 * // catalog. The element's `locale` attribute drives the provider.
 * const i18n = createPieI18n({
 * 	availableLocales: [...BUNDLED_LOCALES, ...GENERATED_LOCALES],
 * 	// Bundled first: a reviewed catalog silently wins over a generated one
 * 	// for the same tag, which is what makes promotion from generated to
 * 	// reviewed a no-op for a wired host.
 * 	loadCatalog: (locale) =>
 * 		loadBundledCatalog(locale).catch(() => loadGeneratedCatalog(locale)),
 * });
 * // <pie-item-player locale="th-TH"> with `player.i18n = i18n`
 * ```
 *
 * Nothing here loads unless a host asks for a generated locale: the loaders
 * are never invoked for the default `en-US` (statically resident in
 * `players-shared`), and each locale stays its own lazy chunk because `tsc`
 * emits these `import()` calls verbatim — the same property
 * `players-shared`'s `catalogs.ts` relies on.
 *
 * Provenance per locale — source hash, brief, model, generation date — lives
 * in `catalog-manifest.json`. `scripts/check-catalogs.ts` fails when a catalog
 * drifts from the English source or from its brief's structural rules.
 *
 * @module @pie-players/pie-i18n-generated
 */

import type { MessageCatalog } from "./message-catalog.js";

type CatalogLoader = () => Promise<{ default: MessageCatalog }>;

/**
 * An explicit static map rather than a bundler macro, for the same reason
 * `catalogs.ts` gives: `tsc` emits the `import()` calls verbatim, so `dist`
 * evaluates under every ESM runtime, and every bundler keeps each locale its
 * own chunk. String-keyed: the generated set is open, and a host adding a
 * locale adds one line here alongside the file.
 */
const GENERATED_CATALOG_LOADERS: Record<string, CatalogLoader> = {
	"th-TH": () => import("./messages/th-TH.js"),
	"en-GB": () => import("./messages/en-GB.js"),
	"en-AU": () => import("./messages/en-AU.js"),
	// Bare tags on purpose: the provider's RFC 4647 lookup plus
	// primary-subtag widening lands `es-MX`, `es-419`, `fr-CA`, `pt-BR` and
	// `ar-SA` on these, and a host wanting a different national flavour
	// overrides per key through `customMessages`. `zh` is Simplified Chinese
	// and catches `zh-CN`/`zh-SG`; Traditional-Chinese hosts supply their own
	// messages.
	es: () => import("./messages/es.js"),
	fr: () => import("./messages/fr.js"),
	ar: () => import("./messages/ar.js"),
	pt: () => import("./messages/pt.js"),
	ko: () => import("./messages/ko.js"),
	ja: () => import("./messages/ja.js"),
	zh: () => import("./messages/zh.js"),
	// Bare tags: `cy-GB` widens to `cy`, `sv-SE`/`sv-FI` to `sv`, and
	// `ro-RO`/`ro-MD` to `ro`.
	cy: () => import("./messages/cy.js"),
	sv: () => import("./messages/sv.js"),
	ro: () => import("./messages/ro.js"),
	// Bare tag: `vi-VN` widens to `vi`.
	vi: () => import("./messages/vi.js"),
	// Regional on purpose, like en-GB/en-AU: the framework's audit language,
	// native-speaker-reviewed, carried over from players-shared's bundled set
	// on 2026-11-04. A bare `nl` widens onto it through the host's composed
	// availableLocales, and its absence from the bundled set means a host that
	// never wires this package never fetches it.
	"nl-NL": () => import("./messages/nl-NL.js"),
	// Bare tags: `de-AT`/`de-CH` widen to `de`, `tr` covers `tr-TR`, `el` covers
	// Greece and Cyprus, `uk` covers Ukrainian everywhere.
	de: () => import("./messages/de.js"),
	it: () => import("./messages/it.js"),
	pl: () => import("./messages/pl.js"),
	tr: () => import("./messages/tr.js"),
	uk: () => import("./messages/uk.js"),
	el: () => import("./messages/el.js"),
	// The big-US wave: `ru` carries the Slavic four-category set; `ht` is
	// Haitian Creole; `fil` is Filipino — one catalog. A host labeling delivery
	// Tagalog names `fil` (the modern stack name) or aliases `tl` in its own
	// composition; this package ships the single authored catalog.
	ru: () => import("./messages/ru.js"),
	fil: () => import("./messages/fil.js"),
	ht: () => import("./messages/ht.js"),
	// The second RTL wave: the framework's RTL layout contract is audited and
	// pinned by section-player's geometry spec (see the ar locale), so these
	// inherit a verified mirroring path. `he` carries a CLDR `two` category.
	ur: () => import("./messages/ur.js"),
	fa: () => import("./messages/fa.js"),
	he: () => import("./messages/he.js"),
	// Regional on purpose, like nl-NL: Taiwan-register Traditional Chinese.
	// Bare `zh` stays Simplified; `zh-TW`/`zh-HK` widen onto this.
	"zh-Hant": () => import("./messages/zh-Hant.js"),
	// The state/regional US wave: mostly one/other or other-only plurals, and
	// several non-Latin scripts (Khmer, Lao, Bengali, Gurmukhi, Ethiopic,
	// Devanagari; White Hmong in RPA Latin). Briefs flag where assessment
	// terminology is not standardized — native review strongly advised.
	so: () => import("./messages/so.js"),
	hmn: () => import("./messages/hmn.js"),
	km: () => import("./messages/km.js"),
	lo: () => import("./messages/lo.js"),
	bn: () => import("./messages/bn.js"),
	pa: () => import("./messages/pa.js"),
	ne: () => import("./messages/ne.js"),
	am: () => import("./messages/am.js"),
};

/**
 * Every locale tag this package ships a generated catalog for.
 *
 * `en-GB` and `en-AU` are regional on purpose: bare `en` must keep resolving
 * to the statically bundled English, never to a regional variant.
 */
export const GENERATED_LOCALES: readonly string[] = [
	"th-TH",
	"en-GB",
	"en-AU",
	"es",
	"fr",
	"ar",
	"pt",
	"ko",
	"ja",
	"zh",
	"cy",
	"sv",
	"ro",
	"vi",
	"nl-NL",
	"de",
	"it",
	"pl",
	"tr",
	"uk",
	"el",
	"ru",
	"fil",
	"ht",
	"ur",
	"fa",
	"he",
	"zh-Hant",
	"so",
	"hmn",
	"km",
	"lo",
	"bn",
	"pa",
	"ne",
	"am",
];

/**
 * Load one generated catalog.
 *
 * Throws for a locale with no generated catalog; the provider treats that as
 * "resolve through the fallback chain" rather than an error, mirroring
 * `loadBundledCatalog`.
 */
export async function loadGeneratedCatalog(
	locale: string,
): Promise<MessageCatalog> {
	const loader = GENERATED_CATALOG_LOADERS[locale];
	if (!loader) {
		throw new Error(`No generated i18n catalog for locale: ${locale}`);
	}
	const module = await loader();
	return module.default;
}
