/**
 * The opaque CSS colours PIE reads without a DOM: hex, the named colours, and
 * the flat functional forms of CSS Color 4. Scheme previews keep a colour iff
 * `parseStableColor` reads it (no stated alpha). Scheme polarity and
 * registration contrast read `parseOpaqueColor`, which adds the `rgba()` and
 * `hsla()` aliases and an alpha of exactly 1, so a colour a preview accepts is
 * never unmeasurable.
 *
 * A flat body rules out relative colours, `color-mix()`, `calc()`, `var()`
 * and every other nested or host-dependent expression. Out-of-gamut values are
 * clipped to sRGB.
 */

export type Rgb = Readonly<{ r: number; g: number; b: number }>;

const NAMED_COLORS: ReadonlyMap<string, string> = new Map(
	`	aliceblue f0f8ff antiquewhite faebd7 aqua 00ffff aquamarine 7fffd4
	azure f0ffff beige f5f5dc bisque ffe4c4 black 000000
	blanchedalmond ffebcd blue 0000ff blueviolet 8a2be2 brown a52a2a
	burlywood deb887 cadetblue 5f9ea0 chartreuse 7fff00 chocolate d2691e
	coral ff7f50 cornflowerblue 6495ed cornsilk fff8dc crimson dc143c
	cyan 00ffff darkblue 00008b darkcyan 008b8b darkgoldenrod b8860b
	darkgray a9a9a9 darkgreen 006400 darkgrey a9a9a9 darkkhaki bdb76b
	darkmagenta 8b008b darkolivegreen 556b2f darkorange ff8c00 darkorchid 9932cc
	darkred 8b0000 darksalmon e9967a darkseagreen 8fbc8f darkslateblue 483d8b
	darkslategray 2f4f4f darkslategrey 2f4f4f darkturquoise 00ced1 darkviolet 9400d3
	deeppink ff1493 deepskyblue 00bfff dimgray 696969 dimgrey 696969
	dodgerblue 1e90ff firebrick b22222 floralwhite fffaf0 forestgreen 228b22
	fuchsia ff00ff gainsboro dcdcdc ghostwhite f8f8ff gold ffd700
	goldenrod daa520 gray 808080 green 008000 greenyellow adff2f
	grey 808080 honeydew f0fff0 hotpink ff69b4 indianred cd5c5c
	indigo 4b0082 ivory fffff0 khaki f0e68c lavender e6e6fa
	lavenderblush fff0f5 lawngreen 7cfc00 lemonchiffon fffacd lightblue add8e6
	lightcoral f08080 lightcyan e0ffff lightgoldenrodyellow fafad2 lightgray d3d3d3
	lightgreen 90ee90 lightgrey d3d3d3 lightpink ffb6c1 lightsalmon ffa07a
	lightseagreen 20b2aa lightskyblue 87cefa lightslategray 778899 lightslategrey 778899
	lightsteelblue b0c4de lightyellow ffffe0 lime 00ff00 limegreen 32cd32
	linen faf0e6 magenta ff00ff maroon 800000 mediumaquamarine 66cdaa
	mediumblue 0000cd mediumorchid ba55d3 mediumpurple 9370db mediumseagreen 3cb371
	mediumslateblue 7b68ee mediumspringgreen 00fa9a mediumturquoise 48d1cc mediumvioletred c71585
	midnightblue 191970 mintcream f5fffa mistyrose ffe4e1 moccasin ffe4b5
	navajowhite ffdead navy 000080 oldlace fdf5e6 olive 808000
	olivedrab 6b8e23 orange ffa500 orangered ff4500 orchid da70d6
	palegoldenrod eee8aa palegreen 98fb98 paleturquoise afeeee palevioletred db7093
	papayawhip ffefd5 peachpuff ffdab9 peru cd853f pink ffc0cb
	plum dda0dd powderblue b0e0e6 purple 800080 rebeccapurple 663399
	red ff0000 rosybrown bc8f8f royalblue 4169e1 saddlebrown 8b4513
	salmon fa8072 sandybrown f4a460 seagreen 2e8b57 seashell fff5ee
	sienna a0522d silver c0c0c0 skyblue 87ceeb slateblue 6a5acd
	slategray 708090 slategrey 708090 snow fffafa springgreen 00ff7f
	steelblue 4682b4 tan d2b48c teal 008080 thistle d8bfd8
	tomato ff6347 turquoise 40e0d0 violet ee82ee wheat f5deb3
	white ffffff whitesmoke f5f5f5 yellow ffff00 yellowgreen 9acd32`
		.trim()
		.split(/\s+/)
		.flatMap((word, index, words) =>
			index % 2 === 0 ? [[word, words[index + 1]] as [string, string]] : [],
		),
);

const CSS_NUMBER_SOURCE = String.raw`[+-]?(?:\d+|\d*\.\d+)(?:e[+-]?\d+)?`;
const CSS_NUMBER = new RegExp(`^${CSS_NUMBER_SOURCE}$`, "i");
const CSS_PERCENTAGE = new RegExp(`^${CSS_NUMBER_SOURCE}%$`, "i");
const CSS_NUMBER_OR_PERCENTAGE = new RegExp(`^${CSS_NUMBER_SOURCE}%?$`, "i");
const CSS_ANGLE = new RegExp(
	`^${CSS_NUMBER_SOURCE}(?:deg|grad|rad|turn)?$`,
	"i",
);
const CSS_WHITESPACE = /[ \t\n\f\r]+/;

type Vector = readonly [number, number, number];
type Matrix = readonly [Vector, Vector, Vector];

function multiply(matrix: Matrix, [x, y, z]: Vector): Vector {
	return matrix.map(
		(row) => row[0] * x + row[1] * y + row[2] * z,
	) as unknown as Vector;
}

// Conversion matrices from the CSS Color 4 sample code.
const XYZ_D65_TO_LINEAR_SRGB: Matrix = [
	[3.2409699419045226, -1.537383177570094, -0.4986107602930034],
	[-0.9692436362808796, 1.8759675015077202, 0.04155505740717559],
	[0.05563007969699366, -0.20397695888897652, 1.0569715142428786],
];
const D50_TO_D65: Matrix = [
	[0.955473421488075, -0.02309845494876471, 0.06325924320057072],
	[-0.0283697093338637, 1.0099953980813041, 0.021041441191917323],
	[0.012314014864481998, -0.020507649298898964, 1.330365926242124],
];
const LINEAR_P3_TO_XYZ_D65: Matrix = [
	[0.4865709486482162, 0.26566769316909306, 0.1982172852343625],
	[0.2289745640697488, 0.6917385218365064, 0.079286914093745],
	[0, 0.04511338185890264, 1.043944368900976],
];
const LINEAR_A98_TO_XYZ_D65: Matrix = [
	[0.5766690429101305, 0.1855582379065463, 0.1882286462349947],
	[0.29734497525053605, 0.6273635662554661, 0.07529145849399788],
	[0.02703136138641234, 0.07068885253582723, 0.9913375368376388],
];
const LINEAR_PROPHOTO_TO_XYZ_D50: Matrix = [
	[0.7977604896723027, 0.13518583717574031, 0.0313493495815248],
	[0.2880711282292934, 0.7118432178101014, 0.00008565396060525902],
	[0, 0, 0.8251046025104601],
];
const LINEAR_REC2020_TO_XYZ_D65: Matrix = [
	[0.6369580483012914, 0.14461690358620832, 0.1688809751641721],
	[0.2627002120112671, 0.6779980715188708, 0.05930171646986196],
	[0, 0.028072693049087428, 1.060985057710791],
];
const D50_WHITE: Vector = [0.3457 / 0.3585, 1, (1 - 0.3457 - 0.3585) / 0.3585];

const signed = (value: number, transfer: (magnitude: number) => number) =>
	Math.sign(value) * transfer(Math.abs(value));

const srgbToLinear = (value: number) =>
	signed(value, (c) =>
		c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
	);

const linearToSrgb = (value: number) =>
	signed(value, (c) =>
		c > 0.0031308 ? 1.055 * c ** (1 / 2.4) - 0.055 : 12.92 * c,
	);

const REC2020_ALPHA = 1.09929682680944;
const REC2020_BETA = 0.018053968510807;

type Transfer = (value: number) => number;

const linearizeA98: Transfer = (value) =>
	signed(value, (c) => c ** (563 / 256));
const linearizeProphoto: Transfer = (value) =>
	signed(value, (c) => (c <= 16 / 512 ? c / 16 : c ** 1.8));
const linearizeRec2020: Transfer = (value) =>
	signed(value, (c) =>
		c < REC2020_BETA * 4.5
			? c / 4.5
			: ((c + REC2020_ALPHA - 1) / REC2020_ALPHA) ** (1 / 0.45),
	);

const linearize = (transfer: Transfer, rgb: Vector): Vector =>
	rgb.map(transfer) as unknown as Vector;

/**
 * CIE XYZ (D65) of each `color()` space's components. A `Map`, so an authored
 * space such as `__proto__` or `constructor` finds no inherited entry.
 */
const COLOR_SPACE_TO_XYZ_D65: ReadonlyMap<string, (rgb: Vector) => Vector> =
	new Map<string, (rgb: Vector) => Vector>([
		["srgb", (rgb) => linearSrgbToXyz(linearize(srgbToLinear, rgb))],
		["srgb-linear", (rgb) => linearSrgbToXyz(rgb)],
		[
			"display-p3",
			(rgb) => multiply(LINEAR_P3_TO_XYZ_D65, linearize(srgbToLinear, rgb)),
		],
		[
			"a98-rgb",
			(rgb) => multiply(LINEAR_A98_TO_XYZ_D65, linearize(linearizeA98, rgb)),
		],
		[
			"prophoto-rgb",
			(rgb) =>
				multiply(
					D50_TO_D65,
					multiply(
						LINEAR_PROPHOTO_TO_XYZ_D50,
						linearize(linearizeProphoto, rgb),
					),
				),
		],
		[
			"rec2020",
			(rgb) =>
				multiply(LINEAR_REC2020_TO_XYZ_D65, linearize(linearizeRec2020, rgb)),
		],
		["xyz", (xyz) => xyz],
		["xyz-d65", (xyz) => xyz],
		["xyz-d50", (xyz) => multiply(D50_TO_D65, xyz)],
	]);

function linearSrgbToXyz(rgb: Vector): Vector {
	// The inverse of XYZ_D65_TO_LINEAR_SRGB, so sRGB round-trips exactly.
	return multiply(
		[
			[0.41239079926595934, 0.357584339383878, 0.1804807884018343],
			[0.21263900587151027, 0.715168678767756, 0.07219231536073371],
			[0.01933081871559182, 0.11919477979462598, 0.9505321522496607],
		],
		rgb,
	);
}

function fromLinearSrgb(rgb: Vector): Rgb {
	const [r, g, b] = rgb.map((channel) =>
		Math.round(Math.min(1, Math.max(0, linearToSrgb(channel))) * 255),
	);
	return { r, g, b };
}

function fromSrgb(rgb: Vector): Rgb {
	return fromLinearSrgb(rgb.map(srgbToLinear) as unknown as Vector);
}

function fromXyzD65(xyz: Vector): Rgb {
	return fromLinearSrgb(multiply(XYZ_D65_TO_LINEAR_SRGB, xyz));
}

function labToXyzD65([lightness, a, b]: Vector): Vector {
	const kappa = 24389 / 27;
	const epsilon = 216 / 24389;
	const f1 = (lightness + 16) / 116;
	const f0 = a / 500 + f1;
	const f2 = f1 - b / 200;
	const xyz: Vector = [
		f0 ** 3 > epsilon ? f0 ** 3 : (116 * f0 - 16) / kappa,
		lightness > kappa * epsilon ? f1 ** 3 : lightness / kappa,
		f2 ** 3 > epsilon ? f2 ** 3 : (116 * f2 - 16) / kappa,
	];
	return multiply(
		D50_TO_D65,
		xyz.map(
			(value, index) => value * (D50_WHITE[index] as number),
		) as unknown as Vector,
	);
}

function oklabToLinearSrgb([lightness, a, b]: Vector): Vector {
	const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
	const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
	const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
	return [
		4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
		-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
		-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
	];
}

function polarToRectangular(
	chroma: number,
	hueDegrees: number,
): [number, number] {
	const radians = (hueDegrees * Math.PI) / 180;
	return [chroma * Math.cos(radians), chroma * Math.sin(radians)];
}

function hslToSrgb(hue: number, saturation: number, lightness: number): Vector {
	const channel = (offset: number) => {
		const k = (offset + hue / 30) % 12;
		const a = saturation * Math.min(lightness, 1 - lightness);
		return lightness - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
	};
	return [channel(0), channel(8), channel(4)];
}

function hwbToSrgb(hue: number, whiteness: number, blackness: number): Vector {
	if (whiteness + blackness >= 1) {
		const gray = whiteness / (whiteness + blackness);
		return [gray, gray, gray];
	}
	return hslToSrgb(hue, 1, 0.5).map(
		(channel) => channel * (1 - whiteness - blackness) + whiteness,
	) as unknown as Vector;
}

/** A number, or a percentage scaled so that 100% is `percentReference`. */
function numeric(component: string, percentReference: number): number {
	return component.endsWith("%")
		? (Number.parseFloat(component) / 100) * percentReference
		: Number.parseFloat(component);
}

function degrees(component: string): number {
	const value = Number.parseFloat(component);
	const unit = /[a-z]+$/i.exec(component)?.[0].toLowerCase();
	const turns =
		unit === "turn"
			? value
			: unit === "rad"
				? value / (2 * Math.PI)
				: unit === "grad"
					? value / 400
					: value / 360;
	return (((turns * 360) % 360) + 360) % 360;
}

function trimCssWhitespace(value: string): string {
	return value.replace(/^[ \t\n\f\r]+|[ \t\n\f\r]+$/g, "");
}

function isAscii(value: string): boolean {
	for (let index = 0; index < value.length; index += 1) {
		if (value.charCodeAt(index) > 0x7f) return false;
	}
	return true;
}

/** The body's components when they match `predicates` in order, else `null`. */
function components(
	body: string,
	predicates: readonly RegExp[],
	allowCommas = false,
): string[] | null {
	if (body.includes("/")) return null;
	const hasCommas = body.includes(",");
	if (hasCommas && !allowCommas) return null;
	const parts = (
		hasCommas ? body.split(",") : trimCssWhitespace(body).split(CSS_WHITESPACE)
	).map(trimCssWhitespace);
	return parts.length === predicates.length &&
		parts.every(
			(part, index) => part.length > 0 && predicates[index]?.test(part),
		)
		? parts
		: null;
}

const clampUnit = (value: number) => Math.min(1, Math.max(0, value));

function parseFunction(functionName: string, body: string): Rgb | null {
	switch (functionName) {
		case "rgb": {
			const parts = body.includes(",")
				? (components(body, [CSS_NUMBER, CSS_NUMBER, CSS_NUMBER], true) ??
					components(
						body,
						[CSS_PERCENTAGE, CSS_PERCENTAGE, CSS_PERCENTAGE],
						true,
					))
				: components(body, [
						CSS_NUMBER_OR_PERCENTAGE,
						CSS_NUMBER_OR_PERCENTAGE,
						CSS_NUMBER_OR_PERCENTAGE,
					]);
			if (!parts) return null;
			const [r, g, b] = parts.map((part) => {
				const value = numeric(part, 255);
				return Math.round(Math.min(255, Math.max(0, value)));
			});
			return { r, g, b };
		}
		case "hsl":
		case "hwb": {
			const parts = components(
				body,
				[CSS_ANGLE, CSS_PERCENTAGE, CSS_PERCENTAGE],
				functionName === "hsl",
			);
			if (!parts) return null;
			const hue = degrees(parts[0] as string);
			const [first, second] = parts
				.slice(1)
				.map((part) => clampUnit(numeric(part, 1)));
			return fromSrgb(
				functionName === "hsl"
					? hslToSrgb(hue, first as number, second as number)
					: hwbToSrgb(hue, first as number, second as number),
			);
		}
		case "lab":
		case "oklab": {
			const parts = components(body, [
				CSS_NUMBER_OR_PERCENTAGE,
				CSS_NUMBER_OR_PERCENTAGE,
				CSS_NUMBER_OR_PERCENTAGE,
			]);
			if (!parts) return null;
			const ok = functionName === "oklab";
			const lightness = Math.min(
				ok ? 1 : 100,
				Math.max(0, numeric(parts[0] as string, ok ? 1 : 100)),
			);
			const a = numeric(parts[1] as string, ok ? 0.4 : 125);
			const b = numeric(parts[2] as string, ok ? 0.4 : 125);
			return ok
				? fromLinearSrgb(oklabToLinearSrgb([lightness, a, b]))
				: fromXyzD65(labToXyzD65([lightness, a, b]));
		}
		case "lch":
		case "oklch": {
			const parts = components(body, [
				CSS_NUMBER_OR_PERCENTAGE,
				CSS_NUMBER_OR_PERCENTAGE,
				CSS_ANGLE,
			]);
			if (!parts) return null;
			const ok = functionName === "oklch";
			const lightness = Math.min(
				ok ? 1 : 100,
				Math.max(0, numeric(parts[0] as string, ok ? 1 : 100)),
			);
			const chroma = Math.max(0, numeric(parts[1] as string, ok ? 0.4 : 150));
			const [a, b] = polarToRectangular(chroma, degrees(parts[2] as string));
			return ok
				? fromLinearSrgb(oklabToLinearSrgb([lightness, a, b]))
				: fromXyzD65(labToXyzD65([lightness, a, b]));
		}
		case "color": {
			if (body.includes(",") || body.includes("/")) return null;
			const [space, ...parts] = trimCssWhitespace(body).split(CSS_WHITESPACE);
			const toXyz = space ? COLOR_SPACE_TO_XYZ_D65.get(space) : undefined;
			if (
				!toXyz ||
				parts.length !== 3 ||
				!parts.every((part) => CSS_NUMBER_OR_PERCENTAGE.test(part))
			) {
				return null;
			}
			const values = parts.map((part) => numeric(part, 1)) as unknown as Vector;
			return space === "srgb" ? fromSrgb(values) : fromXyzD65(toXyz(values));
		}
		default:
			return null;
	}
}

/** `rgba()` and `hsla()` are CSS Color 4 aliases of `rgb()` and `hsl()`. */
const LEGACY_ALIASES: ReadonlyMap<string, string> = new Map([
	["rgba", "rgb"],
	["hsla", "hsl"],
]);

/**
 * The body without an alpha of exactly 1 (`, 1`, `/ 1`, `/ 100%`), the body
 * unchanged when it states no alpha, or `null` for any other alpha.
 */
function withoutOpaqueAlpha(body: string): string | null {
	let color = body;
	let alpha: string | undefined;
	if (body.includes("/")) {
		const parts = body.split("/");
		if (parts.length !== 2 || body.includes(",")) return null;
		[color, alpha] = parts as [string, string];
	} else if (body.includes(",")) {
		const parts = body.split(",");
		if (parts.length === 4) {
			alpha = parts.pop();
			color = parts.join(",");
		}
	}
	if (alpha === undefined) return body;
	const trimmed = trimCssWhitespace(alpha);
	return CSS_NUMBER_OR_PERCENTAGE.test(trimmed) && numeric(trimmed, 1) === 1
		? color
		: null;
}

/** Three or six digits; with `readsAlpha`, also four or eight at full alpha. */
function opaqueHexDigits(
	digits: string,
	readsAlpha: boolean,
): string | undefined {
	if (digits.length === 3 || digits.length === 6) return digits;
	if (!readsAlpha) return undefined;
	if (digits.length === 4 && digits.endsWith("f")) return digits.slice(0, 3);
	if (digits.length === 8 && digits.endsWith("ff")) return digits.slice(0, 6);
	return undefined;
}

function parseColor(
	value: string | undefined,
	readsAlpha: boolean,
): Rgb | null {
	// The set is ASCII. Rejecting other code points also keeps JavaScript's
	// broader whitespace and Unicode case folding from accepting strings that
	// CSS tokenization rejects.
	if (!value || !isAscii(value)) return null;
	const normalized = trimCssWhitespace(value).toLowerCase();
	if (!normalized) return null;
	const hexDigits = /^#([\da-f]+)$/.exec(normalized)?.[1];
	const hex = hexDigits
		? opaqueHexDigits(hexDigits, readsAlpha)
		: NAMED_COLORS.get(normalized);
	if (hex) {
		const expanded =
			hex.length === 3
				? [...hex].map((digit) => digit.repeat(2)).join("")
				: hex;
		const numeric = Number.parseInt(expanded, 16);
		return {
			r: (numeric >> 16) & 255,
			g: (numeric >> 8) & 255,
			b: numeric & 255,
		};
	}
	const functionMatch = /^([a-z-]+)\(([^()]*)\)$/.exec(normalized);
	if (!functionMatch) return null;
	const [, name, body] = functionMatch;
	if (!name || body === undefined) return null;
	if (!readsAlpha) return parseFunction(name, body);
	const opaqueBody = withoutOpaqueAlpha(body);
	return opaqueBody === null
		? null
		: parseFunction(LEGACY_ALIASES.get(name) ?? name, opaqueBody);
}

/**
 * The colour as 8-bit sRGB, or `null` outside the stable opaque set: the
 * colours a scheme preview keeps, none of which states an alpha.
 */
export function parseStableColor(value: string | undefined): Rgb | null {
	return parseColor(value, false);
}

/**
 * The colour as 8-bit sRGB when it is certainly opaque, else `null`: the stable
 * set, the `rgba()` and `hsla()` aliases, and any of them stating an alpha of
 * exactly 1 (`rgba(241, 241, 241, 1)`, `rgb(255 255 255 / 100%)`, `#ffff`,
 * `#ffffffff`). Contrast and polarity are measured over this set, a superset
 * of what a preview keeps; any other alpha leaves the colour unmeasured.
 */
export function parseOpaqueColor(value: string | undefined): Rgb | null {
	return parseColor(value, true);
}
