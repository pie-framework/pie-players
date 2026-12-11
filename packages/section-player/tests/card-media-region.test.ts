/**
 * Media-region sizing.
 *
 * What fills the region, and whether it has anything to show, belongs to the
 * capability registered on the `content-media` surface — see
 * `@pie-players/pie-tool-sign-language` for the first one. Only the host's sizing
 * is decidable here.
 */

import { describe, expect, test } from "bun:test";

import {
	clampMediaRegionPercent,
	MEDIA_REGION_DEFAULT_PERCENT,
	MEDIA_REGION_MAX_PERCENT,
	MEDIA_REGION_MIN_PERCENT,
} from "../src/components/shared/card-media-region.js";

describe("media region sizing", () => {
	test("clamps to the region bounds", () => {
		expect(clampMediaRegionPercent(5)).toBe(MEDIA_REGION_MIN_PERCENT);
		expect(clampMediaRegionPercent(95)).toBe(MEDIA_REGION_MAX_PERCENT);
		expect(clampMediaRegionPercent(40)).toBe(40);
		expect(clampMediaRegionPercent(Number.NaN)).toBe(
			MEDIA_REGION_DEFAULT_PERCENT,
		);
	});
});
