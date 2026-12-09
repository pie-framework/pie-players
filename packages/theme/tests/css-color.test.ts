import { describe, expect, test } from "bun:test";
import { parseOpaqueColor, parseStableColor } from "../src/css-color.js";

/**
 * The 148 CSS named colours, copied from the `color-name` package (1.1.4) so a
 * truncated table in the parser cannot pass against itself.
 */
const CSS_NAMED_COLORS: ReadonlyArray<readonly [string, string]> = `
	aliceblue f0f8ff antiquewhite faebd7 aqua 00ffff aquamarine 7fffd4
	azure f0ffff beige f5f5dc bisque ffe4c4 black 000000 blanchedalmond ffebcd
	blue 0000ff blueviolet 8a2be2 brown a52a2a burlywood deb887
	cadetblue 5f9ea0 chartreuse 7fff00 chocolate d2691e coral ff7f50
	cornflowerblue 6495ed cornsilk fff8dc crimson dc143c cyan 00ffff
	darkblue 00008b darkcyan 008b8b darkgoldenrod b8860b darkgray a9a9a9
	darkgreen 006400 darkgrey a9a9a9 darkkhaki bdb76b darkmagenta 8b008b
	darkolivegreen 556b2f darkorange ff8c00 darkorchid 9932cc darkred 8b0000
	darksalmon e9967a darkseagreen 8fbc8f darkslateblue 483d8b
	darkslategray 2f4f4f darkslategrey 2f4f4f darkturquoise 00ced1
	darkviolet 9400d3 deeppink ff1493 deepskyblue 00bfff dimgray 696969
	dimgrey 696969 dodgerblue 1e90ff firebrick b22222 floralwhite fffaf0
	forestgreen 228b22 fuchsia ff00ff gainsboro dcdcdc ghostwhite f8f8ff
	gold ffd700 goldenrod daa520 gray 808080 green 008000 greenyellow adff2f
	grey 808080 honeydew f0fff0 hotpink ff69b4 indianred cd5c5c indigo 4b0082
	ivory fffff0 khaki f0e68c lavender e6e6fa lavenderblush fff0f5
	lawngreen 7cfc00 lemonchiffon fffacd lightblue add8e6 lightcoral f08080
	lightcyan e0ffff lightgoldenrodyellow fafad2 lightgray d3d3d3
	lightgreen 90ee90 lightgrey d3d3d3 lightpink ffb6c1 lightsalmon ffa07a
	lightseagreen 20b2aa lightskyblue 87cefa lightslategray 778899
	lightslategrey 778899 lightsteelblue b0c4de lightyellow ffffe0 lime 00ff00
	limegreen 32cd32 linen faf0e6 magenta ff00ff maroon 800000
	mediumaquamarine 66cdaa mediumblue 0000cd mediumorchid ba55d3
	mediumpurple 9370db mediumseagreen 3cb371 mediumslateblue 7b68ee
	mediumspringgreen 00fa9a mediumturquoise 48d1cc mediumvioletred c71585
	midnightblue 191970 mintcream f5fffa mistyrose ffe4e1 moccasin ffe4b5
	navajowhite ffdead navy 000080 oldlace fdf5e6 olive 808000 olivedrab 6b8e23
	orange ffa500 orangered ff4500 orchid da70d6 palegoldenrod eee8aa
	palegreen 98fb98 paleturquoise afeeee palevioletred db7093
	papayawhip ffefd5 peachpuff ffdab9 peru cd853f pink ffc0cb plum dda0dd
	powderblue b0e0e6 purple 800080 rebeccapurple 663399 red ff0000
	rosybrown bc8f8f royalblue 4169e1 saddlebrown 8b4513 salmon fa8072
	sandybrown f4a460 seagreen 2e8b57 seashell fff5ee sienna a0522d
	silver c0c0c0 skyblue 87ceeb slateblue 6a5acd slategray 708090
	slategrey 708090 snow fffafa springgreen 00ff7f steelblue 4682b4 tan d2b48c
	teal 008080 thistle d8bfd8 tomato ff6347 turquoise 40e0d0 violet ee82ee
	wheat f5deb3 white ffffff whitesmoke f5f5f5 yellow ffff00
	yellowgreen 9acd32`
	.trim()
	.split(/\s+/)
	.flatMap((word, index, words) =>
		index % 2 === 0 ? [[word, words[index + 1] as string] as const] : [],
	);

function rgbOf(hex: string) {
	const numeric = Number.parseInt(hex, 16);
	return {
		r: (numeric >> 16) & 255,
		g: (numeric >> 8) & 255,
		b: numeric & 255,
	};
}

describe("parseStableColor", () => {
	// Expected values read back from a Chromium canvas.
	test.each([
		["oklch(0.62 0.19 259)", { r: 53, g: 129, b: 246 }],
		["oklab(0.7 0.1 -0.1)", { r: 191, g: 129, b: 218 }],
		["lab(54 80 67)", { r: 253, g: 6, b: 10 }],
		["lch(80% 30% 200grad)", { r: 73, g: 221, b: 197 }],
		["hsl(210, 50%, 40%)", { r: 51, g: 102, b: 153 }],
		["hwb(120 20% 30%)", { r: 51, g: 179, b: 51 }],
		["rgb(10% 50% 90%)", { r: 26, g: 128, b: 230 }],
		["color(display-p3 0.2 0.6 0.3)", { r: 0, g: 156, b: 66 }],
		["color(rec2020 0.3 0.6 0.2)", { r: 0, g: 170, b: 42 }],
		["color(xyz-d50 0.4 0.4 0.3)", { r: 181, g: 167, b: 161 }],
		["rebeccapurple", { r: 102, g: 51, b: 153 }],
		["#abc", { r: 170, g: 187, b: 204 }],
	])("reads %s", (value, expected) => {
		const parsed = parseStableColor(value);
		expect(parsed).not.toBeNull();
		for (const channel of ["r", "g", "b"] as const) {
			expect(
				Math.abs((parsed?.[channel] ?? -9) - expected[channel]),
			).toBeLessThanOrEqual(1);
		}
	});

	test("reads every one of the 148 CSS named colours, in any case", () => {
		expect(CSS_NAMED_COLORS).toHaveLength(148);
		for (const [name, hex] of CSS_NAMED_COLORS) {
			expect({ name, rgb: parseStableColor(name) }).toEqual({
				name,
				rgb: rgbOf(hex),
			});
			expect(parseStableColor(name.toUpperCase())).toEqual(rgbOf(hex));
			expect(parseOpaqueColor(name)).toEqual(rgbOf(hex));
		}
	});

	test.each([
		"hsl(0 0% 100% / 50%)",
		"rgb(63 81 181 / 100%)",
		"#ffffffff",
		"color-mix(in srgb, red, blue)",
		"var(--pie-text)",
		"transparent",
		"currentcolor",
		"currentColor",
		"rgb(1, 2%, 3)",
	])("rejects %s", (value) => {
		expect(parseStableColor(value)).toBeNull();
	});

	// `color()` spaces were once looked up on a plain object, so an inherited
	// member resolved to a non-converter and registration threw.
	test.each([
		"__proto__",
		"constructor",
		"toString",
		"valueOf",
		"hasOwnProperty",
		"isPrototypeOf",
		"propertyIsEnumerable",
		"toLocaleString",
		"__defineGetter__",
	])("rejects the unknown color() space %s without throwing", (space) => {
		for (const parse of [parseStableColor, parseOpaqueColor]) {
			expect(parse(`color(${space} 1 1 1)`)).toBeNull();
			expect(parse(`color(${space} 1 1 1 / 1)`)).toBeNull();
		}
	});
});

describe("parseOpaqueColor", () => {
	test.each([
		["rgba(17, 17, 17)", rgbOf("111111")],
		["rgba(241,241,241,1)", rgbOf("f1f1f1")],
		["rgba(241, 241, 241, 1.0)", rgbOf("f1f1f1")],
		["rgb(255, 255, 255, 1)", rgbOf("ffffff")],
		["rgb(20, 20, 20, 100%)", rgbOf("141414")],
		["rgba(10%, 50%, 90%, 1)", { r: 26, g: 128, b: 230 }],
		["rgb(255 255 255 / 100%)", rgbOf("ffffff")],
		["rgba(255 255 255 / 1)", rgbOf("ffffff")],
		["hsla(0deg, 0%, 100%, 1)", rgbOf("ffffff")],
		["hsla(210, 50%, 40%)", { r: 51, g: 102, b: 153 }],
		["hsl(210 50% 40% / 1)", { r: 51, g: 102, b: 153 }],
		["hwb(0 100% 0% / 100%)", rgbOf("ffffff")],
		["oklch(100% 0 0 / 1)", rgbOf("ffffff")],
		["color(srgb 1 1 1 / 1)", rgbOf("ffffff")],
		["#ffffffff", rgbOf("ffffff")],
		["#369f", rgbOf("336699")],
		["#336699FF", rgbOf("336699")],
		["#ffffff", rgbOf("ffffff")],
		["white", rgbOf("ffffff")],
	])("reads %s as opaque", (value, expected) => {
		expect(parseOpaqueColor(value)).toEqual(expected);
	});

	test.each([
		"rgba(0, 0, 0, 0.3)",
		"rgba(255, 255, 255, .999)",
		"rgba(255, 255, 255, 0)",
		"rgb(255 255 255 / 50%)",
		"hsla(0, 0%, 100%, 0.5)",
		"color(display-p3 1 1 1 / .999)",
		"#ffffff80",
		"#369e",
		"#fffff",
		"rgb(1, 2, 3 / 1)",
		"rgb(1 2 3 / 1 / 1)",
		"rgb(1 2 3 /)",
		"rgb(1, 2, 3, 1, 1)",
		"lab(50 0 0, 1)",
		"rgba(from #000 r g b)",
		"transparent",
		"currentcolor",
		"var(--pie-background)",
	])("leaves %s unmeasured", (value) => {
		expect(parseOpaqueColor(value)).toBeNull();
	});
});
