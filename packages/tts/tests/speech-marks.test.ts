import { describe, expect, it } from "bun:test";
import {
	anchorSpeechMarks,
	normalizeParsedSpeechMarks,
	normalizeSpeechMarks,
} from "../src/speech-marks.js";
import type { SpeechMark } from "../src/speech-marks.js";

const SPANISH = "La canción está aquí, señor. Él comió más pan después.";
const encoder = new TextEncoder();
const bytes = (text: string) => encoder.encode(text).length;

// Word marks as Polly reports them: UTF-8 byte offsets into `sent`, which
// holds `text` after `prefix`.
const pollyMarks = (text: string, prefix = ""): SpeechMark[] =>
	[...text.matchAll(/[\p{L}]+/gu)].map((match, index) => {
		const start = bytes(prefix) + bytes(text.slice(0, match.index));
		return {
			time: index * 300,
			type: "word",
			start,
			end: start + bytes(match[0]),
			value: match[0],
		};
	});

const spans = (marks: SpeechMark[], text: string) =>
	marks.map((mark) => text.slice(mark.start, mark.end));

const words = (text: string) => [...text.matchAll(/[\p{L}]+/gu)].map((m) => m[0]);

describe("anchorSpeechMarks", () => {
	it("turns UTF-8 byte offsets into indexes of the request text", () => {
		const anchored = anchorSpeechMarks(pollyMarks(SPANISH), SPANISH);
		expect(spans(anchored, SPANISH)).toEqual(words(SPANISH));
	});

	it("removes the shift of an SSML envelope the request text lacks", () => {
		const prefix = '<speak><prosody rate="80%">';
		const anchored = anchorSpeechMarks(pollyMarks(SPANISH, prefix), SPANISH);
		expect(spans(anchored, SPANISH)).toEqual(words(SPANISH));
	});

	it("follows repeated words in order", () => {
		const text = "the cat and the dog and the bird";
		const anchored = anchorSpeechMarks(pollyMarks(text, "xxxxxxxxxx"), text);
		expect(anchored.map((mark) => mark.start)).toEqual([
			0, 4, 8, 12, 16, 20, 24, 28,
		]);
	});

	it("leaves offsets that already index the text unchanged", () => {
		const text = "Read the passage.";
		const marks: SpeechMark[] = [
			{ time: 0, type: "word", start: 0, end: 4, value: "Read" },
			{ time: 200, type: "word", start: 5, end: 8, value: "the" },
			{ time: 400, type: "word", start: 9, end: 16, value: "passage" },
		];
		expect(anchorSpeechMarks(marks, text)).toEqual(marks);
	});

	it("keeps the converted range of a mark whose value the text does not hold", () => {
		const text = "Read 2000 now";
		const marks: SpeechMark[] = [
			{ time: 0, type: "word", start: 7, end: 11, value: "Read" },
			{ time: 200, type: "word", start: 12, end: 16, value: "two thousand" },
			{ time: 400, type: "word", start: 17, end: 20, value: "now" },
		];
		expect(spans(anchorSpeechMarks(marks, text), text)).toEqual([
			"Read",
			"2000",
			"now",
		]);
	});
});

describe("normalizeSpeechMarks", () => {
	it("anchors JSONL marks carrying UTF-8 byte offsets", () => {
		const raw = pollyMarks(SPANISH)
			.map((mark) => JSON.stringify(mark))
			.join("\n");
		expect(spans(normalizeSpeechMarks(raw, SPANISH), SPANISH)).toEqual(
			words(SPANISH),
		);
	});
});

type Unit = "utf8" | "utf16" | "codepoint";
const measure: Record<Unit, (text: string) => number> = {
	utf8: bytes,
	utf16: (text) => text.length,
	codepoint: (text) => [...text].length,
};

// Word marks as a provider counting in `unit` reports them: one per word the
// language's segmenter finds, offset from the start of `sent`, which holds
// `text` after `prefix`.
const providerMarks = (
	text: string,
	language: string,
	unit: Unit,
	prefix = "",
): SpeechMark[] => {
	const segmenter = new Intl.Segmenter(language, { granularity: "word" });
	return [...segmenter.segment(text)]
		.filter((segment) => segment.isWordLike)
		.map((segment, index) => {
			const start =
				measure[unit](prefix) + measure[unit](text.slice(0, segment.index));
			return {
				time: index * 250,
				type: "word",
				start,
				end: start + measure[unit](segment.segment),
				value: segment.segment,
			};
		});
};

const CORPUS: Array<[string, string]> = [
	[
		"en",
		"Old façades — a city where Belén’s café sat. “It’s a cat,” she said… a man nodded – then left.",
	],
	["es", "¿Qué más? Él comió más pan y la niña bebió agua a las ocho, señor."],
	["fr", "À l’école, l’élève a été très ému ; il a vu à peine la mer."],
	["de", "Die Straße führt über die Brücke zum Schloss, sagte Jürgen."],
	["vi", "Tôi đang học tiếng Việt ở trường đại học và tôi rất thích nó."],
	["tr", "İzmir’de Ayşe ile Ömer buluştu. Çarşıda Şükrü ve İlknur vardı."],
	[
		"ru",
		"Москва является столицей России и крупнейшим городом страны по численности населения.",
	],
	["el", "Η αρχαιολογικός χώρος και ο ναός και η πόλη είναι πολύ παλιοί."],
	["ar", "ذهب الولد إلى المدرسة في الصباح و في المساء عاد إلى البيت القديم."],
	["he", "הילד הלך לבית הספר בבוקר וחזר הביתה בערב."],
	["hi", "विद्यालय में छात्र पढ़ते हैं और विद्यालय में शिक्षक भी हैं।"],
	["zh", "我的书和你的书都在桌子上，我的猫和你的猫都在床上。"],
	["ja", "コンピューターは便利です。インターネットも便利です。"],
	["th", "ฉันชอบกินข้าวผัดและฉันชอบดื่มชาเย็นมาก"],
	["ko", "나는 학교에 가서 친구를 만났고 우리는 함께 점심을 먹었다."],
	["emoji", "Great job 🎉🎉🎉 you did it 👍👍 a 🍕 a party, keep going."],
	["nfd", "Cafe\u0301 nai\u0308ve re\u0301sume\u0301 a a cafe\u0301 a."],
];

const ENVELOPE = '<speak><prosody rate="medium">';

describe("anchorSpeechMarks across locales and offset units", () => {
	for (const [language, text] of CORPUS) {
		for (const unit of ["utf8", "utf16", "codepoint"] as const) {
			for (const prefix of ["", ENVELOPE]) {
				it(`places every ${language} word, offsets in ${unit}${prefix ? " after an envelope" : ""}`, () => {
					const marks = providerMarks(text, language, unit, prefix);
					expect(spans(anchorSpeechMarks(marks, text), text)).toEqual(
						marks.map((mark) => mark.value),
					);
				});
			}
		}
	}

	it("is idempotent", () => {
		for (const [language, text] of CORPUS) {
			const once = anchorSpeechMarks(
				providerMarks(text, language, "utf8", ENVELOPE),
				text,
			);
			expect(anchorSpeechMarks(once, text)).toEqual(once);
		}
	});
});

describe("anchorSpeechMarks with offsets that disagree with the text", () => {
	it("places a short word after a dash on itself, not inside the next word", () => {
		const text = "The city — a lake town — was quiet.";
		const marks = providerMarks(text, "en", "utf8");
		expect(spans(anchorSpeechMarks(marks, text), text)).toEqual(words(text));
	});

	it("matches values in another case or normalization form", () => {
		const text = "İstanbul’da Café naïve résumé.";
		const decomposed = text.normalize("NFD");
		const marks = providerMarks(text, "tr", "utf8").map((mark) => ({
			...mark,
			value: mark.value.toLowerCase().normalize("NFD"),
		}));
		expect(spans(anchorSpeechMarks(marks, text), text)).toEqual(
			providerMarks(text, "tr", "utf8").map((mark) => mark.value),
		);
		const nfcMarks = providerMarks(decomposed, "fr", "utf8").map((mark) => ({
			...mark,
			value: mark.value.normalize("NFC"),
		}));
		expect(
			spans(anchorSpeechMarks(nfcMarks, decomposed), decomposed).map((span) =>
				span.normalize("NFC"),
			),
		).toEqual(nfcMarks.map((mark) => mark.value));
	});

	it("follows a provider that counted escaped quotes", () => {
		// Polly counts the SSML it was sent, where `'` is `&apos;`.
		const text = "It's a cat and it's a hat.";
		const sent = text.replace(/'/g, "&apos;");
		let from = 0;
		const marks: SpeechMark[] = [...text.matchAll(/[\p{L}']+/gu)].map(
			(match, index) => {
				const escaped = match[0].replace(/'/g, "&apos;");
				const at = sent.indexOf(escaped, from);
				from = at + escaped.length;
				const start = bytes(sent.slice(0, at));
				return {
					time: index * 250,
					type: "word",
					start,
					end: start + bytes(escaped),
					value: match[0],
				};
			},
		);
		expect(spans(anchorSpeechMarks(marks, text), text)).toEqual(
			marks.map((mark) => mark.value),
		);
	});

	it("re-synchronises after a provider dropped markup the request held", () => {
		const text =
			'Pick the fruit. <break time="280ms"/> apple <break time="180ms"/> pear and a plum';
		const spoken = text.replace(/ <break[^>]*\/>/g, "");
		const marks = providerMarks(spoken, "en", "utf8");
		expect(spans(anchorSpeechMarks(marks, text), text)).toEqual(
			marks.map((mark) => mark.value),
		);
	});

	it("survives a constant shift applied over byte offsets", () => {
		// A server rebasing by one median shift leaves the byte drift, and
		// clamps the words it moved before the start to 0.
		const text = "Москва является столицей России и крупнейшим городом страны.";
		const raw = providerMarks(text, "ru", "utf8", ENVELOPE);
		const shift = raw[3].start - text.indexOf(raw[3].value);
		const rebased = raw.map((mark) => ({
			...mark,
			start: Math.max(0, mark.start - shift),
			end: Math.max(1, mark.end - shift),
		}));
		expect(spans(anchorSpeechMarks(rebased, text), text)).toEqual(
			raw.map((mark) => mark.value),
		);
	});
});

describe("normalizeParsedSpeechMarks", () => {
	it("scales second timelines, anchors and clamps inline marks", () => {
		const text = "Él comió más pan.";
		const marks = providerMarks(text, "es", "utf8", ENVELOPE).map(
			(mark, index) => ({ ...mark, time: index * 0.25 }),
		);
		const corrected = normalizeParsedSpeechMarks(
			[...marks, { time: 1.5, type: "word" as const, start: 400, end: 410, value: "x" }],
			text,
		);
		expect(corrected.map((mark) => mark.time)).toEqual([0, 250, 500, 750, 1500]);
		expect(spans(corrected, text).slice(0, 4)).toEqual(words(text));
		for (const mark of corrected) {
			expect(mark.start).toBeGreaterThanOrEqual(0);
			expect(mark.end).toBeLessThanOrEqual(text.length);
			expect(mark.end).toBeGreaterThan(mark.start);
		}
	});
});
