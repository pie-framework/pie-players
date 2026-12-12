import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import { TTSService } from "../src/services/TTSService";
import { speakableMathPartsOf } from "../src/services/tts/math-box-blanks";
import { resolveMathSpeechFromChunks } from "../src/services/tts/math-speech";
import { canonicalizeMathML } from "../src/services/tts/mathml-sanitization";

beforeAll(() => {
	if (!GlobalRegistrator.isRegistered) GlobalRegistrator.register();
});

afterAll(() => {
	if (GlobalRegistrator.isRegistered) GlobalRegistrator.unregister();
});

const roots: Element[] = [];

afterEach(() => {
	for (const element of roots.splice(0)) element.remove();
});

// Speaks an equation's tokens as written, and space as a speech engine does,
// "empty" or, in a language with no word for it, nothing, so a test reads
// which parts were spoken.
// Pauses at a blank, as these suites place it; naming it, the default, adds a
// word after the pause, which "naming answer blanks" reads.
const chunksOf = async (
	markup: string,
	{
		empty = "empty",
		answerBlanks = "pause",
		language = "en-US",
	}: { empty?: string; answerBlanks?: "say" | "pause"; language?: string } = {},
) => {
	const root = document.createElement("div");
	root.innerHTML = markup;
	document.body.append(root);
	roots.push(root);
	const service = new TTSService() as any;
	service.ttsConfig = { answerBlanks };
	service.generatedMathSpeechResolver = async (chunk: { mathml: string }) => {
		const math = new DOMParser().parseFromString(chunk.mathml, "application/xml");
		const tokens = Array.from(math.getElementsByTagName("*"))
			.filter((element) => element.children.length === 0)
			.map((element) =>
				element.localName === "mspace" ||
				(element.localName !== "mrow" && !element.textContent?.trim())
					? empty
					: element.textContent?.trim(),
			)
			.filter(Boolean);
		return {
			speechText: tokens.length ? tokens.join(" ") : empty,
			usedMathSpeech: true,
			usedFallback: false,
		};
	};
	const resolved = await service.resolveGeneratedSpeechContent(root, "", language);
	return resolved.speechChunks.map((chunk: any) => [
		chunk.speechText,
		chunk.pauseMsAfter ?? 0,
	]);
};

describe("answer blanks math draws as boxes", () => {
	test("pauses at a box between an equation's terms, leaving its name unread", async () => {
		expect(
			await chunksOf(
				"<p>So <math><mn>7</mn><mo>+</mo><mi>▭</mi><mo>=</mo><mn>9</mn></math> holds.</p>",
			),
		).toEqual([
			["So", 0],
			["7 +", 600],
			["= 9", 0],
			["holds.", 0],
		]);
	});

	test("pauses before an equation that starts with a box", async () => {
		expect(
			await chunksOf(
				"<p>Find <math><mrow><mi>⬜</mi><mo>=</mo><mn>4</mn></mrow></math> now.</p>",
			),
		).toEqual([
			["Find", 600],
			["= 4", 0],
			["now.", 0],
		]);
	});

	test("pauses at a boxed question mark and at each of several boxes", async () => {
		expect(
			await chunksOf(
				'<p>Fill <math><mi>x</mi><mo>+</mo><mi>◻</mi><mo>=</mo><mn>7</mn><mo>+</mo><menclose notation="box"><mtext>?</mtext></menclose></math> in.</p>',
			),
		).toEqual([
			["Fill", 0],
			["x +", 600],
			["= 7 +", 600],
			["in.", 0],
		]);
	});

	test("reads a box inside a term as empty, unnamed and without a pause", async () => {
		expect(
			await chunksOf(
				"<p>So <math><mfrac><mi>□</mi><mn>4</mn></mfrac><mo>+</mo><mn>1</mn></math> holds.</p>",
			),
		).toEqual([
			["So", 0],
			["empty 4 + 1", 0],
			["holds.", 0],
		]);
	});

	test.each([
		["an exponent", "<msup><mn>10</mn><mi>□</mi></msup><mo>=</mo><mn>1000</mn>"],
		["a subscript", "<msub><mi>a</mi><mrow><mi>□</mi></mrow></msub><mo>=</mo><mn>5</mn>"],
	])("leaves a box in %s as drawn, which nothing can stand for", (_slot, body) => {
		expect(
			speakableMathPartsOf(
				`<math xmlns="http://www.w3.org/1998/Math/MathML">${body}</math>`,
			),
		).toBeNull();
	});

	test("reads a gap drawn in an exponent as a box", () => {
		const parts = speakableMathPartsOf(
			'<math xmlns="http://www.w3.org/1998/Math/MathML"><msup><mn>10</mn><mtext>___</mtext></msup><mo>=</mo><mn>1000</mn></math>',
		);
		expect(parts).toHaveLength(1);
		const [part] = parts ?? [];
		const mathml = part && "mathml" in part ? part.mathml : "";
		expect(mathml).toContain("<mn>10</mn><mi>□</mi></msup>");
		expect(mathml).not.toContain("___");
	});

	test("pauses at a line of several marks under space", async () => {
		expect(
			await chunksOf(
				"<p>So <math><mn>3</mn><mo>+</mo><munder><mrow></mrow><mo>___</mo></munder><mo>=</mo><mn>5</mn></math> holds.</p>",
			),
		).toEqual([
			["So", 0],
			["3 +", 600],
			["= 5", 0],
			["holds.", 0],
		]);
	});

	test("reads math holding only boxes inside a term", async () => {
		expect(
			await chunksOf(
				"<p>Write <math><mfrac><mi>□</mi><mi>□</mi></mfrac></math> in lowest terms.</p>",
			),
		).toEqual([
			["Write", 0],
			["empty empty", 0],
			["in lowest terms.", 0],
		]);
	});

	test("takes no pause after a box that ends the text", async () => {
		expect(
			await chunksOf("<p><math><mn>15</mn><mo>-</mo><mn>7</mn><mo>=</mo><mi>⬜</mi></math></p>"),
		).toEqual([["15 - 7 =", 0]]);
	});

	test.each([
		["displaystyle", "<mstyle displaystyle=\"true\">", "</mstyle>"],
		[
			"annotated",
			"<semantics><mrow>",
			'</mrow><annotation encoding="application/x-tex">3+\\square=5</annotation></semantics>',
		],
	])("pauses at a box in %s math", async (_form, open, close) => {
		expect(
			await chunksOf(
				`<p>So <math>${open}<mn>3</mn><mo>+</mo><mi>□</mi><mo>=</mo><mn>5</mn>${close}</math> holds.</p>`,
			),
		).toEqual([
			["So", 0],
			["3 +", 600],
			["= 5", 0],
			["holds.", 0],
		]);
	});

	test.each([
		["in braces", "<mrow><mi>□</mi></mrow>"],
		["in colour", '<mstyle mathcolor="red"><mrow><mi>□</mi></mrow></mstyle>'],
		["drawn as a line under space", '<munder><mspace width="2em"></mspace><mo>―</mo></munder>'],
	])("pauses at a blank %s", async (_form, blank) => {
		expect(
			await chunksOf(
				`<p>So <math><mn>3</mn><mo>+</mo>${blank}<mo>=</mo><mn>5</mn></math> holds.</p>`,
			),
		).toEqual([
			["So", 0],
			["3 +", 600],
			["= 5", 0],
			["holds.", 0],
		]);
	});

	test.each([
		["a line", "<mi intent='blank'>__</mi>"],
		["a question mark", "<mi intent='blank'>?</mi>"],
		["space", "<mspace intent='blank' width='3em'></mspace>"],
		["a box property", "<mo intent=':blank'>□</mo>"],
		["a concept in capitals", "<mtext intent='Blank'>x</mtext>"],
	])("pauses at %s MathML intent names a blank", async (_form, blank) => {
		expect(
			await chunksOf(
				`<p>So <math><mn>3</mn><mo>+</mo>${blank}<mo>=</mo><mn>5</mn></math> holds.</p>`,
			),
		).toEqual([
			["So", 0],
			["3 +", 600],
			["= 5", 0],
			["holds.", 0],
		]);
	});

	test("reads a box MathML intent names something else as drawn", () => {
		expect(
			speakableMathPartsOf(
				'<math xmlns="http://www.w3.org/1998/Math/MathML"><mi intent="square">□</mi><mi>A</mi><mi>B</mi><mi>C</mi><mi>D</mi></math>',
			),
		).toBeNull();
	});

	test("reads a blank MathML intent names inside a term as empty", async () => {
		expect(
			await chunksOf(
				"<p>So <math><mfrac><mi intent='blank'>?</mi><mn>4</mn></mfrac><mo>=</mo><mn>1</mn></math> holds.</p>",
			),
		).toEqual([
			["So", 0],
			["empty 4 = 1", 0],
			["holds.", 0],
		]);
	});

	test("pauses at a blank among a group's terms", async () => {
		expect(
			await chunksOf(
				"<p>So <math><mrow><mo>(</mo><mn>2</mn><mo>+</mo><mi>□</mi><mo>)</mo></mrow><mo>=</mo><mn>5</mn></math> holds.</p>",
			),
		).toEqual([
			["So", 0],
			["( 2 +", 600],
			[") = 5", 0],
			["holds.", 0],
		]);
	});

	test("reads a blank a sign follows in place, which a cut would read as the sign of what follows", async () => {
		expect(
			await chunksOf(
				"<p>So <math><mi>□</mi><mo>-</mo><mn>7</mn><mo>=</mo><mn>3</mn></math> and <math><mo>(</mo><mi>□</mi><mo>+</mo><mn>2</mn><mo>)</mo></math> hold.</p>",
			),
		).toEqual([
			["So", 0],
			["empty - 7 = 3", 0],
			["and", 0],
			["( empty + 2 )", 0],
			["hold.", 0],
		]);
	});

	test("reads a blank beside a division sign in place, which a cut would read as a noun", async () => {
		expect(
			await chunksOf(
				"<p>So <math><mn>42</mn><mo>÷</mo><mi>□</mi><mo>=</mo><mn>6</mn></math> and <math><mn>9</mn><mo>=</mo><mi>□</mi><mo>/</mo><mn>3</mn></math> hold.</p>",
			),
		).toEqual([
			["So", 0],
			["42 ÷ empty = 6", 0],
			["and", 0],
			["9 = empty / 3", 0],
			["hold.", 0],
		]);
	});

	test("pauses at underscores drawn one to a token", async () => {
		expect(
			await chunksOf(
				"<p>So <math><mn>27</mn><mo>+</mo><mi>_</mi><mi>_</mi><mi>_</mi><mi>_</mi><mo>=</mo><mn>50</mn></math> holds.</p>",
			),
		).toEqual([
			["So", 0],
			["27 +", 600],
			["= 50", 0],
			["holds.", 0],
		]);
	});

	test("pauses at annotated math that is only a box", async () => {
		expect(
			await chunksOf(
				'<p>Write <math><semantics><mi>□</mi><annotation encoding="application/x-tex">\\square</annotation></semantics></math> here.</p>',
			),
		).toEqual([
			["Write", 600],
			["here.", 0],
		]);
	});

	test("pauses at a gap math draws as text does", async () => {
		expect(
			await chunksOf(
				"<p>So <math><mn>3</mn><mo>+</mo><mtext>___</mtext><mo>=</mo><mn>5</mn></math> holds.</p>",
			),
		).toEqual([
			["So", 0],
			["3 +", 600],
			["= 5", 0],
			["holds.", 0],
		]);
	});

	test.each([
		["brackets around space", '<mo stretchy="false">(</mo><mspace width="1em"></mspace><mo stretchy="false">)</mo>'],
		["stretched brackets around space", '<mrow><mo>(</mo><mtext>&#xA0;</mtext><mtext>&#xA0;</mtext><mo>)</mo></mrow>'],
		["a line over space", '<mover><mrow><mspace width="2em"></mspace></mrow><mo accent="true">―</mo></mover>'],
		["a rule", '<mspace width="2em" height="0.4pt" mathbackground="black"></mspace>'],
		["a box around a phantom", '<menclose notation="box"><mphantom><mn>00</mn></mphantom></menclose>'],
	])("pauses at %s", async (_form, blank) => {
		expect(
			await chunksOf(
				`<p>So <math><mn>3</mn><mo>+</mo>${blank}<mo>=</mo><mn>5</mn></math> holds.</p>`,
			),
		).toEqual([
			["So", 0],
			["3 +", 600],
			["= 5", 0],
			["holds.", 0],
		]);
	});

	test("reads brackets around space inside a term as empty", async () => {
		expect(
			await chunksOf(
				'<p>So <math><mfrac><mn>3</mn><mrow><mo>(</mo><mspace width="1em"></mspace><mo>)</mo></mrow></mfrac><mo>=</mo><mn>1</mn></math> holds.</p>',
			),
		).toEqual([
			["So", 0],
			["3 empty = 1", 0],
			["holds.", 0],
		]);
	});

	test("reads a blank inside a term as a box where the engine has no word for empty", async () => {
		expect(
			await chunksOf(
				"<p>So <math><mfrac><mn>3</mn><mi>□</mi></mfrac><mo>=</mo><mn>1</mn></math> holds.</p>",
				{ empty: "" },
			),
		).toEqual([
			["So", 0],
			["3 □ = 1", 0],
			["holds.", 0],
		]);
	});

	test("reads a blank a sign follows as a box where the engine has no word for empty", async () => {
		expect(
			await chunksOf("<p>So <math><mi>□</mi><mo>+</mo><mn>3</mn><mo>=</mo><mn>5</mn></math> holds.</p>", {
				empty: "",
			}),
		).toEqual([
			["So", 0],
			["□ + 3 = 5", 0],
			["holds.", 0],
		]);
	});

	test("leaves empty brackets, braces around space, a rule of no width, spacing, signs and a token holding more than a gap as drawn", () => {
		for (const body of [
			"<mi>f</mi><mo>(</mo><mo>)</mo>",
			'<mi>A</mi><mo>=</mo><mo>{</mo><mspace width="1em"></mspace><mo>}</mo>',
			'<mspace width="0em" height="2ex" mathbackground="black"></mspace><mi>x</mi>',
			'<mi>x</mi><mspace width="1em"></mspace><mi>y</mi>',
			"<mn>5</mn><mo>-</mo><mo>-</mo><mn>3</mn>",
			"<mi>a</mi><mo>_</mo><mi>b</mi>",
			"<mn>8</mn><mo>(</mo><mi>n</mi><mo>−</mo><mn>5</mn><mo>) _____</mo>",
		]) {
			expect(
				speakableMathPartsOf(
					`<math xmlns="http://www.w3.org/1998/Math/MathML">${body}</math>`,
				),
			).toBeNull();
		}
	});

	test("leaves math without boxes whole", () => {
		expect(
			speakableMathPartsOf(
				'<math xmlns="http://www.w3.org/1998/Math/MathML"><mi>x</mi><mo>=</mo><menclose notation="longdiv"><mn>4</mn></menclose></math>',
			),
		).toBeNull();
	});
});

describe("naming answer blanks math draws", () => {
	const say = { answerBlanks: "say" as const };

	test("reads the equation whole with the word in the blank's place", async () => {
		expect(
			await chunksOf(
				"<p>So <math><mn>3</mn><mo>+</mo><mi>□</mi><mo>=</mo><mn>5</mn></math> holds.</p>",
				say,
			),
		).toEqual([
			["So", 0],
			["3 + blank = 5", 0],
			["holds.", 0],
		]);
	});

	test.each([
		["underscores are drawn one to a token", "<mn>27</mn><mo>+</mo><mi>_</mi><mi>_</mi><mi>_</mi><mo>=</mo><mn>50</mn>", "27 + blank = 50"],
		["a sign follows it", "<mi>□</mi><mo>-</mo><mn>7</mn><mo>=</mo><mn>3</mn>", "blank - 7 = 3"],
		["it ends the equation", "<mn>15</mn><mo>-</mo><mn>7</mn><mo>=</mo><mi>⬜</mi>", "15 - 7 = blank"],
		["it is an exponent", "<msup><mn>10</mn><mi>□</mi></msup><mo>=</mo><mn>1000</mn>", "10 blank = 1000"],
		["it is a numerator", "<mfrac><mi>□</mi><mn>4</mn></mfrac><mo>=</mo><mn>1</mn>", "blank 4 = 1"],
		["a box encloses it", '<menclose notation="box"><mtext>?</mtext></menclose><mo>+</mo><mn>2</mn>', "blank + 2"],
	])("says the word where %s", async (_where, math, spoken) => {
		expect(await chunksOf(`<p><math>${math}</math></p>`, say)).toEqual([
			[spoken, 0],
		]);
	});

	test("says the word in the content's language", async () => {
		expect(
			await chunksOf(
				'<p lang="es">Así <math><mn>3</mn><mo>+</mo><mi>□</mi><mo>=</mo><mn>5</mn></math>.</p>',
				{ ...say, language: "es-ES" },
			),
		).toContainEqual(["3 + espacio en blanco = 5.", 0]);
	});

	test("reads the period after a blank that follows an equation with the word", async () => {
		expect(
			await chunksOf(
				"<p>Is <math><mn>3</mn></math> <span data-tts-blank></span>. Select one.</p>",
				say,
			),
		).toEqual([
			["Is", 0],
			["3", 600],
			["blank.", 600],
			["Select one.", 0],
		]);
	});

	test("highlights the equation while it reads the word", async () => {
		const root = document.createElement("div");
		root.innerHTML =
			"<p>So <math><mn>3</mn><mo>+</mo><mi>□</mi><mo>=</mo><mn>5</mn></math> holds.</p>";
		document.body.append(root);
		roots.push(root);
		const service = new TTSService() as any;
		service.generatedMathSpeechResolver = async (chunk: { mathml: string }) => ({
			speechText: chunk.mathml.includes("blank") ? "3 plus blank equals 5" : "",
			usedMathSpeech: true,
			usedFallback: false,
		});
		const resolved = await service.resolveGeneratedSpeechContent(root, "", "en-US");
		const word = resolved.speechChunks.find(
			(chunk: any) => chunk.speechText === "3 plus blank equals 5",
		);
		expect(word?.regionElement).toBe(root.querySelector("math"));
	});
});

describe("math the speech engine cannot read", () => {
	test("reads an equation with a box once, from what it shows", async () => {
		const root = document.createElement("div");
		root.innerHTML =
			"<p>So <math><mn>3</mn><mo>+</mo><mi>□</mi><mo>=</mo><mn>5</mn></math> holds.</p>";
		document.body.append(root);
		roots.push(root);
		const service = new TTSService() as any;
		service.generatedMathSpeechResolver = async (chunk: {
			fallbackText: string;
		}) => ({
			speechText: chunk.fallbackText,
			usedMathSpeech: false,
			usedFallback: true,
		});
		const resolved = await service.resolveGeneratedSpeechContent(
			root,
			"",
			"en-US",
		);
		const spoken = resolved.speechChunks.map((chunk: any) => chunk.speechText);
		expect(spoken).toHaveLength(3);
		expect(spoken[0]).toBe("So");
		expect(spoken[2]).toBe("holds.");
	});
});

describe("math read from an HTML page", () => {
	test("reads math holding HTML's character references, such as TeX's spaces", async () => {
		expect(
			await chunksOf(
				"<p>Add <math><mn>2</mn><mtext>&nbsp;</mtext><mo>+</mo><mtext>&nbsp;</mtext><mi>□</mi></math> now.</p>",
			),
		).toEqual([
			["Add", 0],
			["2 +", 600],
			["now.", 0],
		]);
	});

	test("leaves space in any token unspoken, which a speech engine reads as empty", async () => {
		expect(
			await chunksOf(
				"<p>Find <math><mn>16</mn><mo>&nbsp;</mo><mo>÷</mo><mi>&nbsp;</mi><mn>2</mn></math> now.</p>",
			),
		).toEqual([
			["Find", 0],
			["16 ÷ 2", 0],
			["now.", 0],
		]);
	});

	test("leaves TeX's spaces unspoken, which a speech engine reads as empty", async () => {
		expect(
			await chunksOf(
				"<p>Add <math><mn>2</mn><mtext>&nbsp;</mtext><mo>+</mo><mtext>&nbsp;</mtext><mn>3</mn></math> now.</p>",
			),
		).toEqual([
			["Add", 0],
			["2 + 3", 0],
			["now.", 0],
		]);
	});
});

describe("answer blanks read by the speech engine", () => {
	const NS = 'xmlns="http://www.w3.org/1998/Math/MathML"';
	const spoken = async (mathml: string, language: string) =>
		(
			await resolveMathSpeechFromChunks(
				[{ type: "math", mathml, fallbackText: "" }],
				{ language },
			)
		).speechText;
	const withWord = (body: string, word: string) => {
		const [part] = speakableMathPartsOf(
			canonicalizeMathML(`<math ${NS}>${body}</math>`) ?? "",
			word,
		) ?? [];
		return part && "mathml" in part ? part.mathml : "";
	};

	test.each([
		["en-US", "blank", "<mn>32</mn><mo>=</mo><mn>4</mn><mo>×</mo><mi>□</mi>", "32 equals 4 times blank"],
		["en-US", "blank", "<mn>42</mn><mo>÷</mo><mi>□</mi><mo>=</mo><mn>6</mn>", "42 divided by blank equals 6"],
		["es-ES", "espacio en blanco", "<mn>32</mn><mo>=</mo><mn>4</mn><mo>×</mo><mi>□</mi>", "32 igual 4 por espacio en blanco"],
		["es-ES", "espacio en blanco", "<mn>3</mn><mo>+</mo><mi>□</mi><mo>=</mo><mn>5</mn>", "3 más espacio en blanco igual 5"],
	])("in %s says the word as a term, keeping the operator before it", async (language, word, body, expected) => {
		expect(await spoken(withWord(body, word), language)).toBe(expected);
	});

	test("says nothing for a token that shows only space", async () => {
		expect(
			await spoken(
				canonicalizeMathML(
					`<math ${NS}><mn>16</mn><mo>&#xA0;</mo><mo>÷</mo><mo>&#xA0;</mo><mn>2</mn></math>`,
				) ?? "",
				"en-US",
			),
		).toBe("16 divided by 2");
	});
});
