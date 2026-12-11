/**
 * A calculator resolver driven by item metadata.
 *
 * Content systems record whether an item allows a calculator, and which, as a
 * search metadata value: Star's `rli-kas:calcAvailable` tag or a `k12_tags`
 * entry. The host names the key and what each value means, and the resolver
 * answers on every item toolbar the calculator is placed on. It runs after
 * policy, so a district block, a test-administration withdrawal or a PNP
 * prohibition has already removed the calculator before metadata is read.
 */

import type { ToolParameterMap } from "@pie-players/pie-players-shared/types";
import type {
	ToolContextResolver,
	ToolContextResolverResult,
} from "@pie-players/pie-assessment-toolkit/tools/registration";

type CalculatorType = NonNullable<ToolParameterMap["calculator"]["type"]>;

/** What a metadata value means: a calculator type, or `none` for no calculator. */
export type CalculatorChoice = CalculatorType | "none";

export interface CalculatorMetadataOptions {
	/** Search metadata key, or keys, to read. */
	key: string | readonly string[];
	/**
	 * What each value means. When an item carries more than one, the first entry
	 * listed here that it carries decides.
	 */
	values: Readonly<Record<string, CalculatorChoice>>;
	/**
	 * For an item carrying none of the values. Omitted, the toolbar decides as it
	 * would with no resolver: the calculator's math-content check applies, and a
	 * PNP-granted calculator survives it.
	 */
	otherwise?: CalculatorChoice;
}

const METADATA_FIELDS = ["searchMetaData", "searchMetadata"] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Every string value under `keys`, read from the item and then its reference.
 * `searchMetaData` is the field PIE stores; `searchMetadata` is the casing some
 * hosts hand the player.
 */
function carriedValues(
	sources: readonly unknown[],
	keys: readonly string[],
): Set<string> {
	const carried = new Set<string>();
	for (const source of sources) {
		if (!isRecord(source)) continue;
		for (const field of METADATA_FIELDS) {
			const metadata = source[field];
			if (!isRecord(metadata)) continue;
			for (const key of keys) {
				for (const value of [metadata[key]].flat()) {
					if (typeof value === "string") carried.add(value);
				}
			}
		}
	}
	return carried;
}

function answer(
	choice: CalculatorChoice | undefined,
	matched: boolean,
): ToolContextResolverResult | null {
	if (choice === undefined) return null;
	if (choice === "none") {
		return {
			visible: false,
			reason: matched
				? "Item metadata allows no calculator."
				: "Item metadata names no calculator.",
		};
	}
	return { visible: true, params: { calculatorType: choice } };
}

/**
 * A `toolContextResolvers.calculator` entry that shows the calculator an item's
 * metadata names, hides it where the metadata says `none`, and leaves an item
 * without a matching value to the toolbar unless `otherwise` says what to do.
 *
 * ```ts
 * toolContextResolvers: {
 *   calculator: calculatorResolverFromMetadata({
 *     key: "STAR_rli-kas:calcavailable",
 *     values: {
 *       CALCAVA_SCIENTIFIC: "scientific",
 *       CALCAVA_STANDARD: "basic",
 *       CALCAVA_NOTAVAILABLE: "none",
 *     },
 *   }),
 * }
 * ```
 */
export function calculatorResolverFromMetadata(
	options: CalculatorMetadataOptions,
): ToolContextResolver {
	const keys = [options.key].flat();
	const entries = Object.entries(options.values);
	return ({ context }) => {
		const { item, itemRef } = context as { item?: unknown; itemRef?: unknown };
		const carried = carriedValues([item, itemRef], keys);
		const match = entries.find(([value]) => carried.has(value));
		return match ? answer(match[1], true) : answer(options.otherwise, false);
	};
}
