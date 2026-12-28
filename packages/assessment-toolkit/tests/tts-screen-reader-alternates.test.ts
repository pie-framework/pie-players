import { GlobalRegistrator } from "@happy-dom/global-registrator";
import {
	afterAll,
	afterEach,
	beforeAll,
	describe,
	expect,
	test,
} from "bun:test";
import { createPieI18n } from "@pie-players/pie-players-shared/i18n";
import type { TTSSpeechSegment } from "@pie-players/pie-tts";
import { TTSService } from "../src/services/TTSService";
import {
	hasSpokenContent,
	type ToolContext,
} from "../src/services/tool-context";
import { collectMathAwareTextAndMap } from "../src/services/tts/math-aware-text-processing";
import {
	collectVisibleTextAndMap,
	isNodeHiddenForTTS,
	isScreenReaderAlternate,
	rangeShowingScreenReaderAlternates,
} from "../src/services/tts/text-processing";

beforeAll(() => {
	if (!GlobalRegistrator.isRegistered) GlobalRegistrator.register();
});

afterAll(() => {
	if (GlobalRegistrator.isRegistered) GlobalRegistrator.unregister();
});

// The usual `sr-only` utility. Its absolute positioning computes the display of
// an inline element as `block`, as a browser does, which is stated here so the
// tests do not depend on the DOM implementation blockifying it.
const SR_ONLY_CSS =
	".sr-only{position:absolute;display:block;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}";

const roots: Element[] = [];

const render = (markup: string): HTMLElement => {
	const style = document.createElement("style");
	style.textContent = SR_ONLY_CSS;
	const root = document.createElement("div");
	root.innerHTML = markup;
	document.body.append(style, root);
	roots.push(style, root);
	return root;
};

afterEach(() => {
	for (const element of roots.splice(0)) element.remove();
});

// A choice label as imported item-bank content carries it: the word shown, its
// spelling read.
const choice = (word: string) =>
	`<span class="lrn-qe-aria-label-widget"><span aria-hidden="true">${word}</span><span class="sr-only">${word.split("").join(" ")}</span></span>`;

const CHOICES = `<ul><li>${choice("fod")}</li><li>${choice("fed")}</li><li>${choice("led")}</li></ul>`;

const textOf = (root: Element): string => {
	const service = new TTSService();
	return collectVisibleTextAndMap(
		root,
		(service as any).getTextProcessingOptions("en-US"),
	).text;
};

// These suites place the pause an answer blank takes; naming the blank, the
// default, adds a word after it, which "naming answer blanks" reads.
const pausingAtBlanks = (): any => {
	const service = new TTSService() as any;
	service.ttsConfig = { answerBlanks: "pause" };
	return service;
};

const speechPlanOf = (
	root: Element,
	service: any = pausingAtBlanks(),
	language = "en-US",
): TTSSpeechSegment[] => {
	const text = textOf(root);
	return service.createSpeechPlan(root, text, 0, language);
};

describe("screen-reader alternates in read-aloud", () => {
	test("reads what a screen reader reads: the alternate, never its counterpart", () => {
		expect(textOf(render(CHOICES))).toBe("f o d f e d l e d");
	});

	test("cuts between choices, which are blocks of their own", () => {
		expect(speechPlanOf(render(CHOICES)).map((s) => s.text)).toEqual([
			"f o d",
			"f e d",
			"l e d",
		]);
	});

	test("reads an alternate in a sentence without cutting around it", () => {
		const root = render(
			'<p>The area is 9 <span aria-hidden="true">cm²</span><span class="sr-only">square centimeters</span> in all.</p>',
		);
		const alternate = root.querySelector(".sr-only") as Element;
		expect(getComputedStyle(alternate).display).toBe("block");

		expect(speechPlanOf(root).map((s) => s.text)).toEqual([
			"The area is 9 square centimeters in all.",
		]);
	});

	test("reads alternates in content with math", () => {
		const root = render(
			`<p>Is <math><mi>x</mi></math> the word ${choice("fed")}?</p>`,
		);
		expect(collectMathAwareTextAndMap(root).visibleText).toBe(
			"Is x the word f e d?",
		);
	});

	test("leaves out visually hidden text that stands in for nothing shown", () => {
		const root = render(
			'<fieldset><legend class="sr-only">Answer choices</legend><p class="sr-only">The answer you choose will appear on the blank line above.</p><p>Pick one.</p></fieldset>',
		);
		expect(textOf(root)).toBe("Pick one.");
	});

	test("leaves out an icon's label, whose counterpart holds no text", () => {
		const root = render(
			'<p>Pick one.</p><button><svg aria-hidden="true"><path d="M0 0h1"></path></svg><span class="sr-only">Close</span></button>',
		);
		expect(textOf(root)).toBe("Pick one.");
	});

	test("leaves out an alternate inside content hidden from everyone", () => {
		const root = render(
			`<p>Pick one.</p><div style="display:none">${choice("fed")}</div><div aria-hidden="true">${choice("led")}</div>`,
		);
		expect(textOf(root)).toBe("Pick one.");
	});

	test("leaves out an alternate that is hidden from everyone itself", () => {
		const root = render(
			'<p>Pick one.</p><span aria-hidden="true">fed</span><span class="sr-only" style="display:none">f e d</span>',
		);
		expect(textOf(root)).toBe("Pick one.");
	});

	test("leaves out an alternate in content suppressed for read-aloud", () => {
		const root = render(
			`<p>Pick one.</p><div data-tts-suppress="computer-read-aloud">${choice("fed")}</div>`,
		);
		expect(textOf(root)).toBe("Pick one.");
	});

	// Imported item-bank content draws an answer blank as a line, labelled for
	// screen readers.
	const drawnBlank = (line = "_____") =>
		`<span class="lrn-qe-aria-label-widget"><span aria-hidden="true">${line}</span><span class="sr-only">(blank)</span></span>`;

	test("pauses at an answer blank drawn as a line, saying neither the line nor its label", () => {
		const root = render(
			`<p>Yesterday, we ${drawnBlank()} up and down on the trampoline.</p>`,
		);
		expect(textOf(root)).toBe("Yesterday, we up and down on the trampoline.");
		const segments = speechPlanOf(root);
		expect(segments.map((segment) => segment.text)).toEqual([
			"Yesterday, we",
			"up and down on the trampoline.",
		]);
		expect(segments[0].pauseMsAfter).toBe(600);
	});

	test("pauses at a drawn blank in bold, of dashes, or before punctuation", () => {
		const root = render(
			`<p>Miss Smith ${drawnBlank("<strong>_____</strong>")} us. It is ${drawnBlank("——")}, I think ${drawnBlank()}.</p>`,
		);
		const segments = speechPlanOf(root);
		expect(segments.map((segment) => segment.text)).toEqual([
			"Miss Smith",
			"us. It is,",
			"I think.",
		]);
		expect(segments[0].pauseMsAfter).toBe(600);
		expect(segments[1].pauseMsAfter).toBe(600);
	});

	test("pauses at a drawn blank in content with math", () => {
		const root = render(
			`<p>Is <math><mi>x</mi></math> the ${drawnBlank()} one?</p>`,
		);
		expect(collectMathAwareTextAndMap(root).visibleText).toBe(
			"Is x the one?",
		);
	});

	test("takes no pause at a drawn blank hidden from everyone or suppressed", () => {
		const root = render(
			`<p>Pick <span hidden>${drawnBlank()}</span> one <span data-tts-suppress="computer-read-aloud">${drawnBlank()}</span> now.</p>`,
		);
		expect(speechPlanOf(root).map((segment) => segment.text)).toEqual([
			"Pick one now.",
		]);
	});

	// Item banks label and draw a blank in several ways; read-aloud goes by what
	// is shown.
	test.each([
		[
			"nested in a second hidden span",
			'<span aria-hidden="true"><span aria-hidden="true">___</span><span class="sr-only">(Blank) </span></span><span class="sr-only">(Blank) </span>',
		],
		[
			"labelled on an empty span",
			'<span aria-label="(blank)"></span><span aria-hidden="true"> _____</span>',
		],
		[
			"shown to a screen reader too",
			'<span role="text" aria-label=" blank"></span>_____',
		],
		["unlabelled", "________"],
		["of hyphens", "---"],
		["of spaced underscores", "_ _ _ _"],
		["of full-width marks", "＿＿＿"],
		["as brackets around a line", "( ___ )"],
		["as empty full-width brackets", "（　）"],
		["in its own element", "<u>_____</u>"],
		[
			"hidden with punctuation",
			'<span aria-label="(espacio en blanco)"></span><span aria-hidden="true">_____,</span>',
		],
	])("pauses at a blank drawn %s", (_form, blank) => {
		const root = render(`<p>I have a ${blank} of shoes.</p>`);
		expect(textOf(root)).toBe("I have a of shoes.");
		const segments = speechPlanOf(root);
		expect(segments.map((segment) => segment.text)).toEqual([
			"I have a",
			"of shoes.",
		]);
		expect(segments[0].pauseMsAfter).toBe(600);
	});

	test("pauses after punctuation that closes a drawn gap", () => {
		const root = render(
			"<p>Bees live in a ______&nbsp;. They make ______, and honey.</p>",
		);
		expect(speechPlanOf(root).map((segment) => segment.text)).toEqual([
			"Bees live in a.",
			"They make,",
			"and honey.",
		]);
	});

	test("reads one hyphen or dash as a word, which draws no gap", () => {
		const root = render("<p>A well-known rule: 3 - 2 is 1 — not 5.</p>");
		expect(textOf(root)).toBe("A well-known rule: 3 - 2 is 1 — not 5.");
		expect(speechPlanOf(root)).toHaveLength(1);
	});

	test("reads two dashes in a sentence, or brackets around one, as punctuation", () => {
		const text = "Find 5 - -3, which was--I think--8, with the (-) key. 他说——走吧。";
		const root = render(`<p>${text}</p>`);
		expect(textOf(root)).toBe(text);
		expect(speechPlanOf(root)).toHaveLength(1);
	});

	test("pauses at two underscores, which draw a gap", () => {
		const root = render("<p>I have a __ of shoes.</p>");
		expect(speechPlanOf(root).map((segment) => segment.text)).toEqual([
			"I have a",
			"of shoes.",
		]);
	});

	test("reads the alternate of a hidden hyphen or dash, which is a sign", () => {
		const root = render(
			'<p>Pages 10<span aria-hidden="true">–</span><span class="sr-only"> to </span>20; 6 <span aria-hidden="true">-</span><span class="sr-only">minus</span> 2</p>',
		);
		expect(textOf(root)).toBe("Pages 10 to 20; 6 minus 2");
		expect(speechPlanOf(root)).toHaveLength(1);
	});

	test("takes no pause at a drawn blank hidden from sight itself", () => {
		const root = render(
			'<p>Pick <span aria-hidden="true" style="display:none">____</span> one <span aria-hidden="true" hidden>___</span> now.</p>',
		);
		expect(speechPlanOf(root).map((segment) => segment.text)).toEqual([
			"Pick one now.",
		]);
	});

	test("pauses at a drawn gap between chunks of content with math", async () => {
		const service = pausingAtBlanks();
		service.generatedMathSpeechResolver = async () => ({
			speechText: "x",
			usedMathSpeech: true,
			usedFallback: false,
		});
		const root = render(
			"<p>Is <math><mi>x</mi></math> the _____ one? Or <math><mi>x</mi></math> is ___.</p>",
		);
		const resolved = await service.resolveGeneratedSpeechContent(
			root,
			"",
			"en-US",
		);
		expect(
			resolved.speechChunks.map((chunk: any) => [
				chunk.speechText,
				chunk.pauseMsAfter ?? 0,
			]),
		).toEqual([
			["Is", 0],
			["x", 0],
			["the", 600],
			["one?", 0],
			["Or", 0],
			["x", 0],
			["is.", 0],
		]);
	});

	// Item banks also write an equation shown to sight only, spoken in a label.
	test.each([
		[
			"labelled on an empty span",
			'<span aria-label="14 minus 7 equals blank"></span><span aria-hidden="true">14 − 7 = _____</span>',
		],
		[
			"labelled on the span holding it",
			'<span aria-label="14 minus 7 equals (blank)"><span aria-hidden="true">14 − 7 =&nbsp;___&nbsp;</span> </span>',
		],
	])("reads an equation %s as shown, pausing at its blank", (_form, equation) => {
		const root = render(`<p>So ${equation} now.</p>`);
		expect(textOf(root)).toBe("So 14 − 7 = now.");
		const segments = speechPlanOf(root);
		expect(segments.map((segment) => segment.text)).toEqual([
			"So 14 − 7 =",
			"now.",
		]);
		expect(segments[0].pauseMsAfter).toBe(600);
	});

	test("reads an equation as shown with the marks it hides once more inside", () => {
		const root = render(
			'<p>So <span aria-label="14 minus 7 equals blank"></span><span aria-hidden="true">14 <span aria-hidden="true">−</span> 7 = ___</span> now.</p>',
		);
		expect(textOf(root)).toBe("So 14 − 7 = now.");
	});

	test("reads a sign as shown, not its alternate, inside what a label speaks for", () => {
		const root = render(
			'<p>So <span aria-label="14 minus 7 equals blank"></span><span aria-hidden="true">14 <span aria-hidden="true">−</span><span class="sr-only">minus</span> 7 = ___</span> now.</p>',
		);
		expect(textOf(root)).toBe("So 14 − 7 = now.");
	});

	test("reads math that renders no text beside a drawn gap a label speaks for", () => {
		const root = render(
			'<p>So <span aria-label="14 minus 7 equals blank"></span><span aria-hidden="true"><mjx-container><mjx-math aria-hidden="true"></mjx-math><mjx-assistive-mml><math><mn>14</mn><mo>−</mo><mn>7</mn><mo>=</mo></math></mjx-assistive-mml></mjx-container> ___</span> now.</p>',
		);
		expect(collectMathAwareTextAndMap(root).visibleText).toBe("So 14 − 7 = now.");
	});

	test("reads a screen-reader alternate in place of what a label speaks for", () => {
		const root = render(
			'<p>Solve <span aria-label="12 minus 4"></span><span aria-hidden="true">12 − 4 = ___</span><span class="sr-only">twelve minus four equals blank</span>.</p>',
		);
		expect(textOf(root)).toBe("Solve twelve minus four equals blank.");
	});

	test("leaves out plain text a label speaks for, which may be kept from being said", () => {
		const root = render(
			'<p>Which word is <span aria-label="f e d"><span aria-hidden="true">fed</span></span>?</p>',
		);
		expect(textOf(root)).toBe("Which word is?");
	});

	test.each([
		[
			"beside a label",
			'<span aria-label="blank equals 20 minus 12"></span><math aria-hidden="true"><mi>n</mi><mo>=</mo><mn>20</mn><mo>-</mo><mn>12</mn></math>',
		],
		[
			"inside a label",
			'<span role="text" aria-label="blank equals 20 minus 12"><math aria-hidden="true"><mi>n</mi><mo>=</mo><mn>20</mn><mo>-</mo><mn>12</mn></math></span>',
		],
	])("reads math hidden itself %s as math", (_form, equation) => {
		const root = render(`<p>Solve ${equation}.</p>`);
		expect(collectMathAwareTextAndMap(root).visibleText).toBe(
			"Solve n=20-12.",
		);
	});

	test("reads math labelled for screen readers as math", () => {
		const root = render(
			'<p>Solve <span aria-label="blank equals 20 minus 12"></span><span aria-hidden="true"><math><mi>n</mi><mo>=</mo><mn>20</mn><mo>-</mo><mn>12</mn></math></span>.</p>',
		);
		expect(collectMathAwareTextAndMap(root).visibleText).toBe(
			"Solve n=20-12.",
		);
	});

	test("reads the alternate of math MathJax rendered, which shows no text", () => {
		const root = render(
			'<p>Solve <span aria-hidden="true"><mjx-container><mjx-math aria-hidden="true"></mjx-math><mjx-assistive-mml><math><mi>x</mi></math></mjx-assistive-mml></mjx-container></span><span class="sr-only">x</span>.</p>',
		);
		const alternate = root.querySelector(".sr-only") as Element;
		expect(isScreenReaderAlternate(alternate)).toBe(true);
	});

	test("leaves out what a control's label speaks for", () => {
		const root = render(
			'<p>Pick one.</p><button aria-label="Close"><span aria-hidden="true">×</span></button><span role="img" aria-label="star"><span aria-hidden="true">*</span></span>',
		);
		expect(textOf(root)).toBe("Pick one.");
	});

	test("leaves out hidden text beside a label on text of its own", () => {
		const root = render(
			'<p><span aria-label="Pick one">Pick <span aria-hidden="true">(sic)</span> one.</span></p>',
		);
		expect(textOf(root)).toBe("Pick one.");
	});

	test("still reads a label beside a symbol, which is no drawn line", () => {
		const root = render(
			'<p>6 <span aria-hidden="true">÷</span><span class="sr-only">divided by</span> 2</p>',
		);
		expect(textOf(root)).toBe("6 divided by 2");
	});

	test("still reports an alternate as hidden from sight, for highlight geometry", () => {
		const root = render(CHOICES);
		const alternate = root.querySelector(".sr-only") as Element;
		expect(isScreenReaderAlternate(alternate)).toBe(true);
		expect(isNodeHiddenForTTS(alternate.firstChild as Node)).toBe(true);
	});
});

describe("whether an item has anything to read aloud", () => {
	const itemWith = (labels: string[]): ToolContext => ({
		level: "item",
		assessment: {} as any,
		itemRef: {} as any,
		item: {
			config: {
				markup: '<choice-element id="m1"></choice-element>',
				elements: { "choice-element": "@pie-element/choice@latest" },
				models: [
					{
						id: "m1",
						element: "choice-element",
						prompt: "",
						choices: labels.map((labelHtml, index) => ({
							id: `c${index}`,
							labelHtml,
						})),
					},
				],
			},
		} as any,
	});

	test("reads the alternates of words hidden from assistive technology", () => {
		expect(hasSpokenContent(itemWith(["fod", "fed", "led"].map(choice)))).toBe(
			true,
		);
	});

	test("finds nothing when the text shown is all hidden from assistive technology", () => {
		expect(
			hasSpokenContent(
				itemWith([
					'<span aria-hidden="true">fod</span>',
					'<span aria-hidden="true">fed</span>',
					'<span aria-hidden="true">led</span>',
				]),
			),
		).toBe(false);
	});

	test("reads hidden text marked to be read", () => {
		expect(
			hasSpokenContent(
				itemWith(['<span aria-hidden="true" data-tts-read>fod</span>']),
			),
		).toBe(true);
	});

	test.each([
		["computer-read-aloud", false],
		["all", false],
		["screen-reader", true],
	])("honours data-tts-suppress=%s", (value, spoken) => {
		const suppress = `data-tts-suppress="${value}"`;
		for (const label of [
			`<span ${suppress}>fod</span>`,
			`<span aria-hidden="true" data-tts-read ${suppress}>fod</span>`,
			`<span ${suppress}><span aria-hidden="true" data-tts-read>fod</span></span>`,
		]) {
			expect(hasSpokenContent(itemWith([label]))).toBe(spoken);
		}
	});

	test("reads an equation a label speaks for", () => {
		expect(
			hasSpokenContent(
				itemWith([
					'<span aria-label="12 minus 4 equals blank"></span><span aria-hidden="true">12 − 4 = ___</span>',
				]),
			),
		).toBe(true);
	});

	test("reads an equation a label speaks for before it is typeset", () => {
		expect(
			hasSpokenContent(
				itemWith([
					'<span aria-label="7 plus 3"></span><span aria-hidden="true">\\(7+3\\)</span>',
				]),
			),
		).toBe(true);
	});

	test("finds nothing in text hidden from sight that stands in for nothing", () => {
		expect(
			hasSpokenContent(
				itemWith([
					'<img src="cat.png" alt=""><span class="sr-only">Choice one, a picture</span>',
				]),
			),
		).toBe(false);
	});
});

describe("highlighting a screen-reader alternate", () => {
	test("widens a range in an alternate over its visible counterpart", () => {
		const root = render(CHOICES);
		const alternate = root.querySelectorAll(".sr-only")[1] as Element;
		const text = alternate.firstChild as Text;
		const range = document.createRange();
		range.setStart(text, 2);
		range.setEnd(text, 3);

		const widened = rangeShowingScreenReaderAlternates(range);
		expect(widened.toString()).toBe("fedf e d");
		expect(range.toString()).toBe("e");
	});

	test("returns any other range as it is", () => {
		const root = render("<p>Pick one.</p>");
		const range = document.createRange();
		range.selectNodeContents(root.querySelector("p") as Element);
		expect(rangeShowingScreenReaderAlternates(range)).toBe(range);
	});
});

describe("answer blanks drawn in text", () => {
	const segmentsOf = (markup: string) =>
		speechPlanOf(render(markup)).map((segment) => segment.text);

	test.each([
		["markup within it", "<p>I have a __<b>_</b> of shoes.</p>"],
		["marks each in its own element", "<p>I have a <u>_</u><u>_</u><u>_</u> of shoes.</p>"],
	])("pauses once at a gap split by %s, its marks unread", (_form, markup) => {
		expect(segmentsOf(markup)).toEqual(["I have a", "of shoes."]);
	});

	test("pauses once at underlined space in brackets, which it reads", () => {
		expect(segmentsOf("<p>I have a (<u>&nbsp;&nbsp;</u>) of shoes.</p>")).toEqual([
			"I have a ()",
			"of shoes.",
		]);
	});

	test.each([
		["code", "<p>Call turnLeft( ); then stop.</p>"],
		["code, after a type", "<p>Declare int[ ] a.</p>"],
		["prose naming them", "<p>Use parentheses ( ) here.</p>"],
	])("reads brackets around space in %s as written", (_where, markup) => {
		expect(segmentsOf(markup)).toEqual([textOf(render(markup))]);
	});

	test.each([
		["after a math sign", "<p>3 + ( ) = 5</p>", ["3 +", "= 5"]],
		["before a math sign", "<p>( ) + 3 = 5</p>", ["+ 3 = 5"]],
		["full-width, in prose", "<p>我有（　）本书。</p>", ["我有", "本书。"]],
	])("pauses at brackets around space %s", (_where, markup, segments) => {
		expect(segmentsOf(markup)).toEqual(segments);
	});

	test.each([
		["set apart", "<p>12 - ____ = 7</p>"],
		["touching", "<p>12 -____ = 7</p>"],
	])("reads a minus %s from a blank", (_how, markup) => {
		expect(segmentsOf(markup)).toEqual(["12 -", "= 7"]);
	});

	test("reads a hyphen before a blank", () => {
		expect(segmentsOf("<p>Add pre-____ to it.</p>")).toEqual(["Add pre-", "to it."]);
	});

	test("leaves two dashes split by markup as punctuation", () => {
		expect(segmentsOf("<p>So 5 -<b>-3</b> is 8.</p>")).toEqual(["So 5 --3 is 8."]);
	});

	test("ends a gap at an image beside it", () => {
		expect(segmentsOf('<p>It is _<img alt="">__ now.</p>')).toEqual([
			"It is _",
			"now.",
		]);
	});

	test("pauses at a box in an equation written as text", () => {
		expect(segmentsOf("<p>Find the number: 3 + □ = 5.</p>")).toEqual([
			"Find the number: 3 +",
			"= 5.",
		]);
	});

	test("pauses at a box marked up apart from its equation", () => {
		expect(segmentsOf("<p>Solve 12 ÷ <b>☐</b> = 4 now.</p>")).toEqual([
			"Solve 12 ÷",
			"= 4 now.",
		]);
	});

	test("reads a box beside words as a shape", () => {
		expect(segmentsOf("<p>Count each □ in the row.</p>")).toEqual([
			"Count each □ in the row.",
		]);
	});

	test.each([
		["an underline", "<p>I have a <u>&nbsp;&nbsp;&nbsp;&nbsp;</u> of shoes.</p>"],
		["an underline around markup", "<p>I have a <u><b>&nbsp;&nbsp;</b></u> of shoes.</p>"],
		[
			"a styled underline around markup",
			'<p>I have a <span style="text-decoration:underline"><span>&nbsp;&nbsp;&nbsp;</span></span> of shoes.</p>',
		],
		[
			"a bottom border",
			'<p>I have a <span style="display:inline-block;width:4em;border-bottom:1px solid"></span> of shoes.</p>',
		],
	])("pauses at a blank drawn as %s under space", (_form, markup) => {
		expect(segmentsOf(markup)).toEqual(["I have a", "of shoes."]);
	});

	test("takes no pause at underlined words or a bordered block", () => {
		expect(
			segmentsOf(
				'<p>A <u>big</u> dog.</p><div style="border-bottom:1px solid"></div>',
			),
		).toEqual(["A big dog."]);
	});
});

describe("whether content that is only answer blanks has anything to read", () => {
	const itemPrompting = (prompt: string): ToolContext => ({
		level: "item",
		assessment: {} as any,
		itemRef: {} as any,
		item: {
			config: {
				markup: '<text-element id="m1"></text-element>',
				elements: { "text-element": "@pie-element/text@latest" },
				models: [{ id: "m1", element: "text-element", prompt }],
			},
		} as any,
	});

	test.each([
		["drawn gaps", "<p>____ ____.</p>"],
		["a gap split by markup", "<p>__<b>_</b></p>"],
		["brackets around space", "<p>（　）</p>"],
	])("finds nothing in %s alone", (_form, prompt) => {
		expect(hasSpokenContent(itemPrompting(prompt))).toBe(false);
	});

	test("reads words beside a gap", () => {
		expect(hasSpokenContent(itemPrompting("<p>I have a ____.</p>"))).toBe(true);
	});
});

describe("naming answer blanks", () => {
	const naming = (): any => new TTSService() as any;
	const planOf = (markup: string, language = "en-US") =>
		speechPlanOf(render(markup), naming(), language).map((segment) => [
			segment.text,
			segment.pauseMsAfter ?? 0,
		]);

	test("says blank between two pauses, as read-aloud guidelines read one", () => {
		expect(planOf("<p>I have a ___ of shoes.</p>")).toEqual([
			["I have a", 600],
			["blank", 600],
			["of shoes.", 0],
		]);
	});

	test.each([
		["hidden beside its label", `<p>I have a <span aria-hidden="true">____</span><span class="sr-only">(Blank)</span> of shoes.</p>`],
		["as a line under space", "<p>I have a <u>&nbsp;&nbsp;&nbsp;</u> of shoes.</p>"],
		["split by markup", "<p>I have a __<b>_</b> of shoes.</p>"],
		["ending a text node", "<p>I have a <i>red ___</i> of shoes.</p>"],
	])("says blank once for a blank drawn %s", (_form, markup) => {
		expect(
			planOf(markup)
				.map(([text]) => text)
				.filter((text) => text === "blank"),
		).toEqual(["blank"]);
	});

	test("says the punctuation closing a blank with its word", () => {
		expect(planOf("<p>She went ___. Then home.</p>")).toEqual([
			["She went", 600],
			["blank.", 600],
			["Then home.", 0],
		]);
	});

	test("says a blank that starts or ends the text", () => {
		expect(planOf("<p>___ is red.</p>")).toEqual([
			["blank", 600],
			["is red.", 0],
		]);
		expect(planOf("<p>The answer is ___</p>")).toEqual([
			["The answer is", 600],
			["blank", 0],
		]);
	});

	test("says each of several blanks", () => {
		expect(planOf("<p>A ___, ___ and ___.</p>").map(([text]) => text)).toEqual([
			"A",
			"blank,",
			"blank",
			"and",
			"blank.",
		]);
	});

	test("says the word in the content's language, and pauses alone in one it has none for", () => {
		expect(planOf("<p>Tengo un ___ de zapatos.</p>", "es-ES")).toEqual([
			["Tengo un", 600],
			["espacio en blanco", 600],
			["de zapatos.", 0],
		]);
		expect(planOf("<p>J'ai une ___ de chaussures.</p>", "fr-FR")).toEqual([
			["J'ai une", 600],
			["de chaussures.", 0],
		]);
	});

	const blankWordIn = (word: string) => ({
		tools: { textToSpeech: { spoken: { answerBlank: word } } },
	});

	test("takes the word from the catalog for the content's language", () => {
		const service = naming();
		service.setSpokenWordCatalogs(
			createPieI18n({ customMessages: { fr: blankWordIn("espace vide") } }),
		);
		expect(
			speechPlanOf(render("<p>J'ai une ___ de chaussures.</p>"), service, "fr-FR").map(
				(segment) => segment.text,
			),
		).toEqual(["J'ai une", "espace vide", "de chaussures."]);
	});

	test("loads the content language's catalog before reading", async () => {
		const service = naming();
		service.setSpokenWordCatalogs(
			createPieI18n({
				availableLocales: ["en-US", "de"],
				loadCatalog: async () => blankWordIn("Lücke"),
			}),
		);
		await service.loadSpokenWords("de-DE");
		expect(
			speechPlanOf(render("<p>Ich habe ein ___ Schuhe.</p>"), service, "de-DE").map(
				(segment) => segment.text,
			),
		).toEqual(["Ich habe ein", "Lücke", "Schuhe."]);
	});

	test("says no English word for a language whose catalog lacks the key", () => {
		const service = naming();
		service.setSpokenWordCatalogs(
			createPieI18n({
				customMessages: {
					fr: { tools: { textToSpeech: { pauseA11y: "Mettre en pause" } } },
					es: { tools: { textToSpeech: { pauseA11y: "Pausar" } } },
				},
			}),
		);
		const wordsOf = (markup: string, language: string) =>
			speechPlanOf(render(markup), service, language).map((segment) => segment.text);
		expect(wordsOf("<p>J'ai une ___ de chaussures.</p>", "fr-FR")).toEqual([
			"J'ai une",
			"de chaussures.",
		]);
		expect(wordsOf("<p>Tengo un ___ de zapatos.</p>", "es-ES")).toEqual([
			"Tengo un",
			"espacio en blanco",
			"de zapatos.",
		]);
	});

	test("reads the word in the content's language whatever the interface locale", () => {
		const service = naming();
		service.setSpokenWordCatalogs(
			createPieI18n({ locale: "es", customMessages: { es: blankWordIn("hueco") } }),
		);
		expect(
			speechPlanOf(render("<p>I have a ___ of shoes.</p>"), service).map(
				(segment) => segment.text,
			),
		).toEqual(["I have a", "blank", "of shoes."]);
	});

	test("says blank at an empty response slot marked as an answer blank", () => {
		expect(
			planOf(
				'<p>Go <span data-tts-blank data-tts-break-ms="600" aria-label="Blank 1"></span> now.</p>',
			),
		).toEqual([
			["Go", 600],
			["blank", 600],
			["now.", 0],
		]);
		expect(
			planOf('<p>Go <span data-tts-blank><span>filled</span></span> now.</p>'),
		).toEqual([["Go filled now.", 0]]);
	});

	test.each([
		["a separator rule", "<p>See the note.</p><p>__________</p><p>1. A note.</p>"],
		["a write-on answer line", "<p>Explain why.</p><p>____________________</p>"],
		["an underlined space on its own line", "<p>Explain why.</p><p><u>&nbsp;&nbsp;&nbsp;&nbsp;</u></p>"],
		["a rule hidden from assistive technology", '<p>Explain why.</p><p aria-hidden="true">________</p>'],
		["a write-on line in a list item", "<ul><li><p>Explain why.</p><p>__________</p></li></ul>"],
	])("names no blank at %s, alone on its line", (_form, markup) => {
		expect(planOf(markup).map(([text]) => text)).not.toContain("blank");
	});

	test("names no blank at separator rules between lines of a block, as footnotes are set off", () => {
		// The shape of production item ce31ca39: rules between `<br>`s, each beside
		// an empty label, in a passage whose text runs on in a table.
		const plan = planOf(
			'<div><table><tbody><tr><td>30</td><td>Will come when it will come.</td></tr></tbody></table><span><span role="text" aria-label=" blank"></span>______________________</span><br aria-hidden="true"><small><strong>1. stood on ceremonies:</strong> paid attention to</small><br aria-hidden="true"><span><span role="text" aria-label=" blank"></span>______________________</span><br aria-hidden="true"><small>from <em>The Tragedy of Julius Caesar</em></small></div>',
		).map(([text]) => text);
		expect(plan).not.toContain("blank");
		expect(plan.join(" ")).toContain("1. stood on ceremonies: paid attention to");
		expect(
			planOf("<p>Explain why.<br>____________<br>____________</p>").map(([text]) => text),
		).toEqual(["Explain why."]);
	});

	test.each([
		["a list item", "<ul><li>2</li><li>____</li><li>6</li></ul>"],
		[
			"a table cell",
			'<table><tbody><tr><td style="display:table-cell">y</td><td style="display:table-cell">______</td><td style="display:table-cell">8</td></tr></tbody></table>',
		],
		["a paragraph in a table cell", "<table><tbody><tr><td>x</td><td><p>___</p></td></tr></tbody></table>"],
		["a block in a list item", "<ul><li>2</li><li><div>___</div></li></ul>"],
	])("names a blank alone in %s, which holds an answer", (_where, markup) => {
		expect(planOf(markup).map(([text]) => text)).toContain("blank");
	});

	test.each([
		["an underline", "<p>The answer is <u>&nbsp;&nbsp;&nbsp;</u></p>"],
		["hidden marks", '<p>The answer is <span aria-hidden="true">____</span></p>'],
		["a response slot", '<p>The answer is <span data-tts-blank data-tts-break-ms="600"></span></p>'],
	])("says a blank drawn by %s that ends the text", (_form, markup) => {
		expect(planOf(markup)).toEqual([
			["The answer is", 600],
			["blank", 0],
		]);
	});

	test("says blank for each gap one hidden element draws", () => {
		expect(
			planOf(
				'<p>51, <span aria-hidden="true">___, ___</span><span class="sr-only">(blank, blank)</span>, 63</p>',
			).map(([text]) => text),
		).toEqual(["51,", "blank", "blank,", "63"]);
	});

	test.each([
		["one underlined space beside an underlined word", "<p>the word <u>unable</u><u> </u>means</p>", "the word unable means"],
		["one underlined space between words", "<p>Which <u>WAS</u><u>&nbsp;</u>NOT a cause?</p>", "Which WAS NOT a cause?"],
		["an arrow drawn with dashes", "<p>grass ---&gt; rabbit &lt;--- fox</p>", "grass ---> rabbit <--- fox"],
		["a dash typed between words", "<p>the dress---jus' a dress</p>", "the dress---jus' a dress"],
		["braces around space", "<p>The empty set is { }.</p>", "The empty set is { }."],
		[
			"braces hidden from assistive technology",
			'<p>The set <span aria-hidden="true">{ }</span> is empty.</p>',
			"The set is empty.",
		],
	])("names no blank at %s", (_form, markup, read) => {
		expect(planOf(markup)).toEqual([[read, 0]]);
	});

	test("pauses at dashes set between words, naming no blank", () => {
		expect(planOf("<p>Fashion --- Foster</p>")).toEqual([
			["Fashion", 600],
			["Foster", 0],
		]);
		expect(planOf("<p>The answer is ---.</p>")).toEqual([
			["The answer is", 600],
			["blank.", 0],
		]);
	});

	test("says blank at four or more dashes set between words", () => {
		expect(
			planOf("<p>Suzy has the ---------------------- horrse I have ever seen.</p>").map(
				([text]) => text,
			),
		).toEqual(["Suzy has the", "blank", "horrse I have ever seen."]);
	});

	test("reads a single underscore beside a line as part of it", () => {
		expect(planOf("<p>Yo ________ _(tener) frío.</p>").map(([text]) => text)).toEqual([
			"Yo",
			"blank",
			"(tener) frío.",
		]);
	});

	test("reads a dash past a line as drawn with it unless a number or math sign stands past", () => {
		expect(
			planOf("<p>________- a push or a pull.</p>").map(([text]) => text),
		).toEqual(["blank", "a push or a pull."]);
		expect(planOf("<p>So -57 ____-65 holds.</p>").map(([text]) => text)).toEqual([
			"So -57",
			"blank",
			"-65 holds.",
		]);
	});

	test("says blank for each line a single dash parts", () => {
		expect(
			planOf("<p>Write ________-________=________</p>").map(([text]) => text),
		).toEqual(["Write", "blank", "-", "blank", "=", "blank"]);
	});

	test("says blank once at a numbered blank, then its number", () => {
		for (const markup of [
			"<p>The girl always _____1______ the rules.</p>",
			"<p>The girl always ____(1)____ the rules.</p>",
		]) {
			expect(planOf(markup).map(([text]) => text)).toEqual([
				"The girl always",
				"blank",
				expect.stringMatching(/^\(?1\)?$/),
				"the rules.",
			]);
		}
	});

	test("says blank for each of two lines set side by side", () => {
		expect(
			planOf("<p>the tadpoles ________ _________ out</p>").map(([text]) => text),
		).toEqual(["the tadpoles", "blank", "blank", "out"]);
	});

	test("says blank at a response slot hidden from assistive technology", () => {
		expect(
			planOf(
				'<p>Go <span aria-hidden="true" data-tts-blank>____</span><span class="sr-only">blank</span> now.</p>',
			),
		).toEqual([
			["Go", 600],
			["blank", 600],
			["now.", 0],
		]);
	});

	test("says no blank outside a selection", () => {
		const service = naming();
		const root = render("<p>Go ___ now. Then bed.</p>");
		const text = textOf(root);
		for (const from of [text.indexOf("now"), text.indexOf("Then")]) {
			expect(
				service
					.createSpeechPlan(root, text.slice(from), from, "en-US")
					.map((segment: TTSSpeechSegment) => segment.text),
			).not.toContain("blank");
		}
	});

	test.each([
		[
			"before the next paragraph",
			"<p>Solve <math><mi>x</mi></math> now.</p><p>Write your answer here: ________</p>",
			(root: Element) => root.querySelector("p"),
		],
		[
			"past the paragraph before",
			"<p>Answer: ____</p><p>Then solve <math><mi>x</mi></math> now.</p>",
			(root: Element) => root.querySelectorAll("p")[1],
		],
		[
			"past a blank drawn alone in the paragraph before",
			"<p>Answer: <u>____</u></p><p>Then solve <math><mi>x</mi></math> now.</p>",
			(root: Element) => root.querySelectorAll("p")[1],
		],
	])("says no blank outside a selection in content with math, %s", async (_where, markup, selected) => {
		const service = naming();
		service.generatedMathSpeechResolver = async () => ({
			speechText: "x",
			usedMathSpeech: true,
			usedFallback: false,
		});
		const root = render(markup);
		const range = document.createRange();
		range.selectNodeContents(selected(root) as Element);
		const resolved = await service.resolveGeneratedSpeechContent(
			root,
			"",
			"en-US",
			range,
		);
		const spoken = resolved.speechChunks.map((chunk: any) => chunk.speechText);
		expect(spoken).toContain("x");
		expect(spoken).not.toContain("blank");
	});

	test("says no blank before a selection that starts in the text after it, in content with math", async () => {
		const service = naming();
		service.generatedMathSpeechResolver = async () => ({
			speechText: "x",
			usedMathSpeech: true,
			usedFallback: false,
		});
		const root = render(
			"<p>Write ___ first. Then solve for <math><mi>x</mi></math> now.</p>",
		);
		const first = root.querySelector("p")?.firstChild as Text;
		const range = document.createRange();
		range.setStart(first, (first.textContent ?? "").indexOf("Then"));
		range.setEndAfter(root.querySelector("p") as Element);
		const resolved = await service.resolveGeneratedSpeechContent(
			root,
			"",
			"en-US",
			range,
		);
		const spoken = resolved.speechChunks.map((chunk: any) => chunk.speechText);
		expect(spoken).toContain("x");
		expect(spoken).not.toContain("blank");
	});

	test("says a blank drawn alone in its node inside a selection, in content with math", async () => {
		const service = naming();
		service.generatedMathSpeechResolver = async () => ({
			speechText: "x",
			usedMathSpeech: true,
			usedFallback: false,
		});
		const root = render(
			"<p>Skip.</p><p>So <math><mi>x</mi></math> is <u>____</u> here.</p>",
		);
		const range = document.createRange();
		range.selectNodeContents(root.querySelectorAll("p")[1]);
		const resolved = await service.resolveGeneratedSpeechContent(
			root,
			"",
			"en-US",
			range,
		);
		expect(
			resolved.speechChunks.map((chunk: any) => chunk.speechText),
		).toEqual(["So", "x", "is", "blank", "here."]);
	});

	test("names a blank that shares its line with a label", () => {
		expect(planOf("<p>Explain why.</p><p>Answer: ______</p>").map(([text]) => text)).toEqual([
			"Explain why.",
			"Answer:",
			"blank",
		]);
	});

	test("names no authored pause", () => {
		expect(
			planOf('<p>Go <span data-tts-break-ms="600"></span> now.</p>'),
		).toEqual([
			["Go", 600],
			["now.", 0],
		]);
	});

	test("pauses alone when the host chooses pauses", () => {
		expect(
			speechPlanOf(render("<p>I have a ___ of shoes.</p>")).map(
				(segment) => segment.text,
			),
		).toEqual(["I have a", "of shoes."]);
	});

	test("highlights nothing while the word plays, and the text around it as before", () => {
		const service = naming();
		const root = render("<p>I have a ___ of shoes.</p>");
		const spoken = service.spellOutSegments(speechPlanOf(root, service));
		const [before, word, after] = spoken.segments;
		expect(word.text).toBe("blank");
		// Each segment's offsets are its own, the word's in none of the text's.
		expect(word.startOffset).toBeGreaterThanOrEqual(before.text.length);
		expect(after.startOffset).toBe(word.startOffset + "blank".length);
		expect(spoken.boundary("blank", word.startOffset, 5)).toBeNull();
		expect(spoken.boundary("shoes", after.startOffset + 3, 5)).toEqual([
			"shoes",
			textOf(root).indexOf("shoes"),
			5,
		]);
	});

	test("says blank between pauses in content with math", async () => {
		const service = naming();
		service.generatedMathSpeechResolver = async () => ({
			speechText: "x",
			usedMathSpeech: true,
			usedFallback: false,
		});
		const resolved = await service.resolveGeneratedSpeechContent(
			render("<p>Is <math><mi>x</mi></math> the _____ one? Or is it ___.</p>"),
			"",
			"en-US",
		);
		expect(
			resolved.speechChunks.map((chunk: any) => [
				chunk.speechText,
				chunk.pauseMsAfter ?? 0,
			]),
		).toEqual([
			["Is", 0],
			["x", 0],
			["the", 600],
			["blank", 600],
			["one?", 0],
			["Or is it", 600],
			["blank.", 0],
		]);
	});
});

// A control named with `aria-label` hides its shown label from screen readers,
// which would otherwise read it a second time, and marks it to stay read aloud.
describe("text marked to be read though hidden from screen readers", () => {
	const marked = (content: string, attributes = "") =>
		`<span aria-hidden="true" data-tts-read ${attributes}>${content}</span>`;

	test("reads the marked text", () => {
		const root = render(`<p>Pick one.</p><ul><li>${marked("fed")}</li></ul>`);
		const unmarked = render("<p>Pick one.</p><ul><li>fed</li></ul>");
		expect(textOf(root)).toBe(textOf(unmarked));
		expect(speechPlanOf(root).map((segment) => segment.text)).toEqual([
			"Pick one.",
			"fed",
		]);
		expect(isNodeHiddenForTTS(root.querySelector("[data-tts-read]")!)).toBe(
			false,
		);
	});

	test("reads an alternate inside it in place of the shown word", () => {
		const root = render(`<p>Pick one.</p><p>${marked(choice("fed"))}</p>`);
		expect(speechPlanOf(root).map((segment) => segment.text)).toEqual([
			"Pick one.",
			"f e d",
		]);
		expect(isScreenReaderAlternate(root.querySelector(".sr-only")!)).toBe(true);
	});

	test("leaves out what is hidden inside it", () => {
		const root = render(
			`<p>${marked('one <span aria-hidden="true">two</span> <span hidden>three</span> four')}</p>`,
		);
		expect(textOf(root)).toBe("one four");
	});

	test("reads it as text of its own, never as the counterpart of an alternate", () => {
		const root = render(
			`<p>${marked("fed")}<span class="sr-only">Selected</span></p>`,
		);
		expect(textOf(root)).toBe("fed");
	});

	test.each([
		["hidden above", `<div aria-hidden="true">${marked("fed")}</div>`],
		["hidden from sight", marked("fed", "hidden")],
		["inert", marked("fed", "inert")],
		[
			"suppressed",
			marked("fed", 'data-tts-suppress="computer-read-aloud"'),
		],
	])("leaves out marked text %s", (_case, markup) => {
		expect(textOf(render(`<p>Pick one.</p>${markup}`))).toBe("Pick one.");
	});

	test("reads marked text at the top of a shadow root", () => {
		const root = render("<p>Pick one.</p><div></div>");
		const shadow = root.querySelector("div")!.attachShadow({ mode: "open" });
		shadow.innerHTML = marked("fed");
		expect(speechPlanOf(root).map((segment) => segment.text)).toEqual([
			"Pick one.",
			"fed",
		]);
	});

	test("pauses at a gap drawn in it", () => {
		const root = render(`<p>${marked("A drawn gap ____ here")}</p>`);
		expect(speechPlanOf(root).map((segment) => segment.text)).toEqual([
			"A drawn gap",
			"here",
		]);
	});
});
