import { describe, expect, test } from "bun:test";
import type {
	ToolbarContext,
	ToolContext,
	ToolContextResolverContext,
} from "@pie-players/pie-assessment-toolkit/tools/registration";
import {
	type CalculatorMetadataOptions,
	calculatorResolverFromMetadata,
} from "../src/registrations/calculator-resolver.js";

const STAR: CalculatorMetadataOptions = {
	key: "STAR_rli-kas:calcavailable",
	values: {
		CALCAVA_SCIENTIFIC: "scientific",
		CALCAVA_STANDARD: "basic",
		CALCAVA_NOTAVAILABLE: "none",
	},
};

const K12: CalculatorMetadataOptions = {
	key: "k12_tags",
	values: {
		"Scientific Calculator": "scientific",
		"Basic Calculator": "basic",
	},
};

function resolve(
	options: CalculatorMetadataOptions,
	sources: { item?: unknown; itemRef?: unknown },
) {
	const context = {
		level: "item",
		assessment: {},
		...sources,
	} as unknown as ToolContext;
	return calculatorResolverFromMetadata(options)({
		toolId: "calculator",
		context,
		toolbarContext: {} as ToolbarContext,
	} satisfies ToolContextResolverContext);
}

describe("calculatorResolverFromMetadata", () => {
	test("shows the type a metadata value names", () => {
		expect(
			resolve(STAR, {
				item: { searchMetaData: { [STAR.key as string]: "CALCAVA_STANDARD" } },
			}),
		).toEqual({ visible: true, params: { calculatorType: "basic" } });
	});

	test("hides the calculator where a value means none", () => {
		expect(
			resolve(STAR, {
				item: { searchMetaData: { [STAR.key as string]: ["CALCAVA_NOTAVAILABLE"] } },
			}),
		).toMatchObject({ visible: false });
	});

	test("leaves an item without a listed value to the toolbar", () => {
		expect(resolve(STAR, { item: { id: "untagged" } })).toBeNull();
		expect(
			resolve(STAR, {
				item: { searchMetaData: { [STAR.key as string]: ["CALCAVA_OTHER", 3] } },
			}),
		).toBeNull();
	});

	test("answers an item without a listed value with otherwise", () => {
		expect(resolve({ ...STAR, otherwise: "none" }, { item: {} })).toMatchObject({
			visible: false,
		});
		expect(resolve({ ...STAR, otherwise: "basic" }, { item: {} })).toEqual({
			visible: true,
			params: { calculatorType: "basic" },
		});
	});

	test("takes the first listed value an item carries", () => {
		expect(
			resolve(K12, {
				item: {
					searchMetaData: {
						k12_tags: ["Basic Calculator", "Math", "Scientific Calculator"],
					},
				},
			}),
		).toEqual({ visible: true, params: { calculatorType: "scientific" } });
	});

	test("reads the item reference and the searchMetadata casing", () => {
		expect(
			resolve(K12, {
				itemRef: { searchMetadata: { k12_tags: "Basic Calculator" } },
			}),
		).toEqual({ visible: true, params: { calculatorType: "basic" } });
	});

	test("reads every key it is given", () => {
		const both: CalculatorMetadataOptions = {
			key: [STAR.key as string, K12.key as string],
			values: { ...STAR.values, ...K12.values },
		};
		expect(
			resolve(both, {
				item: { searchMetaData: { k12_tags: ["Scientific Calculator"] } },
			}),
		).toEqual({ visible: true, params: { calculatorType: "scientific" } });
	});
});
