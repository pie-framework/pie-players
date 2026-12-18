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

const AVAILABILITY: CalculatorMetadataOptions = {
	key: "calculator-availability",
	values: {
		SCIENTIFIC: "scientific",
		BASIC: "basic",
		NONE: "none",
	},
};

const SUBJECT_TAGS: CalculatorMetadataOptions = {
	key: "subject_tags",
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
			resolve(AVAILABILITY, {
				item: { searchMetaData: { [AVAILABILITY.key as string]: "BASIC" } },
			}),
		).toEqual({ visible: true, params: { calculatorType: "basic" } });
	});

	test("hides the calculator where a value means none", () => {
		expect(
			resolve(AVAILABILITY, {
				item: { searchMetaData: { [AVAILABILITY.key as string]: ["NONE"] } },
			}),
		).toMatchObject({ visible: false });
	});

	test("leaves an item without a listed value to the toolbar", () => {
		expect(resolve(AVAILABILITY, { item: { id: "untagged" } })).toBeNull();
		expect(
			resolve(AVAILABILITY, {
				item: {
					searchMetaData: { [AVAILABILITY.key as string]: ["OTHER", 3] },
				},
			}),
		).toBeNull();
	});

	test("answers an item without a listed value with otherwise", () => {
		expect(
			resolve({ ...AVAILABILITY, otherwise: "none" }, { item: {} }),
		).toMatchObject({
			visible: false,
		});
		expect(
			resolve({ ...AVAILABILITY, otherwise: "basic" }, { item: {} }),
		).toEqual({
			visible: true,
			params: { calculatorType: "basic" },
		});
	});

	test("takes the first listed value an item carries", () => {
		expect(
			resolve(SUBJECT_TAGS, {
				item: {
					searchMetaData: {
						subject_tags: ["Basic Calculator", "Math", "Scientific Calculator"],
					},
				},
			}),
		).toEqual({ visible: true, params: { calculatorType: "scientific" } });
	});

	test("reads the item reference and the searchMetadata casing", () => {
		expect(
			resolve(SUBJECT_TAGS, {
				itemRef: { searchMetadata: { subject_tags: "Basic Calculator" } },
			}),
		).toEqual({ visible: true, params: { calculatorType: "basic" } });
	});

	test("reads every key it is given", () => {
		const both: CalculatorMetadataOptions = {
			key: [AVAILABILITY.key as string, SUBJECT_TAGS.key as string],
			values: { ...AVAILABILITY.values, ...SUBJECT_TAGS.values },
		};
		expect(
			resolve(both, {
				item: { searchMetaData: { subject_tags: ["Scientific Calculator"] } },
			}),
		).toEqual({ visible: true, params: { calculatorType: "scientific" } });
	});
});
