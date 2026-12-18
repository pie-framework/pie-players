/**
 * Speech marks utilities
 * @module @pie-players/pie-tts
 *
 * The word-timing wire format and its correction, shared by every provider and
 * transport that speaks it — the browser client parsing a server response and
 * the server providers producing one. They live in the contract package so the
 * correction is applied once rather than reimplemented per side, and so the
 * browser client does not have to import a package named "server-core" for
 * three pure text functions.
 */

/**
 * Speech mark representing a timing event in synthesized speech
 * Unified format across all TTS providers
 */
export interface SpeechMark {
	/** Milliseconds from start of audio */
	time: number;

	/** Type of speech mark */
	type: "word" | "sentence" | "ssml";

	/** UTF-16 index into the request text (inclusive) */
	start: number;

	/** UTF-16 index into the request text (exclusive) */
	end: number;

	/** The actual word or text */
	value: string;
}

// A mark as a wire format carries it, before `type` is narrowed.
type WireSpeechMark = Omit<SpeechMark, "type"> & { type: string };

const asFiniteNumber = (value: unknown): number | null => {
	const next = Number(value);
	return Number.isFinite(next) ? next : null;
};

const sortWordMarks = <Mark extends WireSpeechMark>(marks: Mark[]): Mark[] =>
	[...marks].sort((left, right) => {
		if (left.time !== right.time) return left.time - right.time;
		if (left.start !== right.start) return left.start - right.start;
		return left.end - right.end;
	});

/**
 * Parse a provider's JSONL word-mark wire format: one `{time, type, start,
 * end, value}` object per line. Rows missing a numeric `time` are dropped —
 * that anchor is load-bearing for the timing correction below — but rows
 * missing `start`/`end` still surface (estimated from the previous mark's
 * end) rather than being lost outright.
 */
const parseWordMarksJsonl = (raw: string): SpeechMark[] => {
	const marks: SpeechMark[] = [];
	let fallbackIndex = 0;
	for (const line of raw.split(/\r?\n/)) {
		const trimmed = line.trim();
		if (!trimmed) continue;
		try {
			const parsed = JSON.parse(trimmed) as Record<string, unknown>;
			if (parsed.type && parsed.type !== "word") continue;
			const time = asFiniteNumber(parsed.time);
			if (time === null) continue;
			const value = typeof parsed.value === "string" ? parsed.value : "";
			const start = asFiniteNumber(parsed.start) ?? fallbackIndex;
			const end =
				asFiniteNumber(parsed.end) ?? start + Math.max(1, value.length);
			fallbackIndex = Math.max(end + 1, fallbackIndex);
			marks.push({ time, type: "word", start, end, value });
		} catch {
			// Ignore malformed JSONL rows while preserving valid marks.
		}
	}
	return sortWordMarks(marks);
};

// Some services report mark times in seconds. A timeline too short or too
// tightly spaced to be milliseconds (max under 100 across more than 3 marks, or
// a median gap under 10) is read as seconds and scaled to ms.
const normalizeMarkTimeUnits = <Mark extends WireSpeechMark>(
	marks: Mark[],
): Mark[] => {
	if (marks.length < 2) return marks;
	const times = marks.map((mark) => mark.time).filter((time) => time >= 0);
	const maxTime = times.length ? Math.max(...times) : 0;
	const deltas: number[] = [];
	for (let index = 1; index < times.length; index += 1) {
		const delta = times[index] - times[index - 1];
		if (delta > 0 && Number.isFinite(delta)) deltas.push(delta);
	}
	const medianDelta =
		deltas.length > 0
			? [...deltas].sort((a, b) => a - b)[Math.floor(deltas.length / 2)]
			: 0;
	const shapeSuggestsSeconds =
		(maxTime > 0 && maxTime < 100 && marks.length > 3) ||
		(medianDelta > 0 && medianDelta < 10);
	if (!shapeSuggestsSeconds) return marks;
	return marks.map((mark) => ({ ...mark, time: mark.time * 1000 }));
};

// The units a provider's offsets may count: Polly counts UTF-8 bytes of the
// SSML it was sent, JavaScript servers UTF-16 code units, Python servers code
// points. Ties prefer the first, so offsets that already index the text stay.
type OffsetUnit = "utf16" | "utf8" | "codepoint";
const OFFSET_UNITS: readonly OffsetUnit[] = ["utf16", "utf8", "codepoint"];

// The request text's offset, in each unit, at every UTF-16 index. The low half
// of a surrogate pair repeats its high half's offset.
interface TextOffsets {
	text: string;
	utf8: Int32Array;
	codepoint: Int32Array;
}

const utf8Width = (codePoint: number): number =>
	codePoint < 0x80 ? 1 : codePoint < 0x800 ? 2 : codePoint < 0x10000 ? 3 : 4;

const buildTextOffsets = (text: string): TextOffsets => {
	const utf8 = new Int32Array(text.length + 1);
	const codepoint = new Int32Array(text.length + 1);
	let bytes = 0;
	let points = 0;
	for (let index = 0; index < text.length; ) {
		const codePoint = text.codePointAt(index) ?? 0;
		const units = codePoint > 0xffff ? 2 : 1;
		for (let unit = 0; unit < units; unit += 1) {
			utf8[index + unit] = bytes;
			codepoint[index + unit] = points;
		}
		bytes += utf8Width(codePoint);
		points += 1;
		index += units;
	}
	utf8[text.length] = bytes;
	codepoint[text.length] = points;
	return { text, utf8, codepoint };
};

const isLowSurrogateAt = (text: string, index: number): boolean => {
	const code = text.charCodeAt(index);
	const previous = text.charCodeAt(index - 1);
	return (
		code >= 0xdc00 && code <= 0xdfff && previous >= 0xd800 && previous <= 0xdbff
	);
};

const toUnit = (offsets: TextOffsets, unit: OffsetUnit, index: number): number =>
	unit === "utf16" ? index : offsets[unit][index];

// The UTF-16 index at a provider offset: the last code point starting at or
// before it, within the text.
const fromUnit = (
	offsets: TextOffsets,
	unit: OffsetUnit,
	offset: number,
): number => {
	const length = offsets.text.length;
	let index: number;
	if (unit === "utf16") {
		index = Math.max(0, Math.min(length, Math.floor(offset)));
	} else {
		const table = offsets[unit];
		let low = 0;
		let high = length;
		while (low < high) {
			const middle = (low + high + 1) >> 1;
			if (table[middle] <= offset) low = middle;
			else high = middle - 1;
		}
		index = low;
	}
	return index > 0 && isLowSurrogateAt(offsets.text, index) ? index - 1 : index;
};

// Lower-cases each code point on its own, so the folded text keeps every
// index: İ, whose lower case is two units, folds to i, and final ς to σ.
const foldCodePoint = (char: string): string => {
	if (char === "İ") return "i";
	const lower = char.toLowerCase();
	if (lower === "ς") return "σ";
	return lower.length === char.length ? lower : char;
};

const foldText = (text: string): string => {
	let folded = "";
	for (const char of text) folded += foldCodePoint(char);
	return folded;
};

const XML_ESCAPES: Record<string, string> = {
	"&": "&amp;",
	"<": "&lt;",
	">": "&gt;",
	'"': "&quot;",
	"'": "&apos;",
};
const XML_UNESCAPES: Record<string, string> = Object.fromEntries(
	Object.entries(XML_ESCAPES).map(([char, entity]) => [entity, char]),
);

// The spellings a mark's value may take in the request text: either Unicode
// normalization form, and XML-escaped or not, since composed requests escape
// `&` and `<` and Polly escapes quotes in the SSML it counts.
const tokenForms = (token: string): string[] => {
	const forms = new Set<string>();
	// A lower-cased İ is i and a combining dot, which the folded text lacks.
	const dotless = token.normalize("NFC").replace(/i\u0307/g, "\u0130");
	for (const form of [
		token,
		token.normalize("NFC"),
		token.normalize("NFD"),
		dotless,
	]) {
		forms.add(form);
		forms.add(form.replace(/[&<>"']/g, (char) => XML_ESCAPES[char] ?? char));
		forms.add(
			form.replace(/&(?:amp|lt|gt|quot|apos);/g, (entity) => {
				return XML_UNESCAPES[entity] ?? entity;
			}),
		);
	}
	return [...forms].filter((form) => form.length > 0).map(foldText);
};

// Indexes inside SSML tags, where no spoken word can match.
const SSML_TAG =
	/<\/?[A-Za-z][\w:.-]*(?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*\s*\/?>/g;
const markupMask = (text: string): Uint8Array => {
	const mask = new Uint8Array(text.length);
	for (const tag of text.matchAll(SSML_TAG)) {
		mask.fill(1, tag.index, tag.index + tag[0].length);
	}
	return mask;
};

const WORD_CHAR = /[\p{L}\p{N}\p{M}]/u;
// Scripts written without spaces between words, where a word may abut another.
const UNSPACED_CHAR =
	/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}\p{Script=Tibetan}]/u;
const joins = (left: string, right: string): boolean =>
	WORD_CHAR.test(left) &&
	WORD_CHAR.test(right) &&
	!UNSPACED_CHAR.test(left) &&
	!UNSPACED_CHAR.test(right);

interface MarkMatch {
	start: number;
	length: number;
}

interface MatchContext {
	text: string;
	haystack: string;
	markup: Uint8Array;
	offsets: TextOffsets;
}

const codePointBefore = (text: string, index: number): string =>
	index <= 0
		? ""
		: String.fromCodePoint(
				text.codePointAt(isLowSurrogateAt(text, index - 1) ? index - 2 : index - 1) ??
					0,
			);
const codePointFrom = (text: string, index: number): string =>
	index >= text.length ? "" : String.fromCodePoint(text.codePointAt(index) ?? 0);

// Whether a match stands as a whole word, not inside a longer one.
const atWordBoundary = (context: MatchContext, match: MarkMatch): boolean => {
	const { text } = context;
	const end = match.start + match.length;
	return (
		!joins(codePointBefore(text, match.start), codePointFrom(text, match.start)) &&
		!joins(codePointBefore(text, end), codePointFrom(text, end))
	);
};

const matchAt = (
	context: MatchContext,
	forms: string[],
	index: number,
): MarkMatch | null => {
	for (const form of forms) {
		if (context.markup[index] && form[0] !== "<") continue;
		if (context.haystack.startsWith(form, index)) {
			return { start: index, length: form.length };
		}
	}
	return null;
};

const occurrencesOf = (
	context: MatchContext,
	forms: string[],
	from: number,
	to: number,
	limit: number,
): MarkMatch[] => {
	const found = new Map<number, MarkMatch>();
	for (const form of forms) {
		for (
			let index = context.haystack.indexOf(form, from);
			index >= 0 && index <= to && found.size < limit;
			index = context.haystack.indexOf(form, index + 1)
		) {
			if (context.markup[index] && form[0] !== "<") continue;
			const known = found.get(index);
			if (!known || known.length < form.length) {
				found.set(index, { start: index, length: form.length });
			}
		}
	}
	return [...found.values()].sort((left, right) => left.start - right.start);
};

interface PreparedMark<Mark> {
	mark: Mark;
	forms: string[];
}

// How far from its predicted index a mark is searched for, when the provider's
// text and the request text diverge (a tag added or dropped, an entity
// unescaped).
const RESYNC_WINDOW = 64;
const VOTE_OCCURRENCES = 32;
const LOOKAHEAD_MARKS = 3;

// The unit and constant offset that place the most marks on their values: the
// constant absorbs an SSML envelope or a shift a server already applied.
const voteOffsetModel = <Mark extends WireSpeechMark>(
	context: MatchContext,
	prepared: PreparedMark<Mark>[],
): { unit: OffsetUnit; constant: number } => {
	const votes = new Map<string, number>();
	for (const { mark, forms } of prepared) {
		if (!forms.length) continue;
		const keys = new Set<string>();
		for (const occurrence of occurrencesOf(
			context,
			forms,
			0,
			context.text.length,
			VOTE_OCCURRENCES,
		)) {
			for (const unit of OFFSET_UNITS) {
				const constant = mark.start - toUnit(context.offsets, unit, occurrence.start);
				keys.add(`${unit}|${constant}`);
			}
		}
		for (const key of keys) votes.set(key, (votes.get(key) ?? 0) + 1);
	}
	let best = { unit: "utf16" as OffsetUnit, constant: 0, count: 0 };
	for (const [key, count] of votes) {
		const [unitName, constantText] = key.split("|");
		const unit = unitName as OffsetUnit;
		const constant = Number(constantText);
		const better =
			count > best.count ||
			(count === best.count &&
				(OFFSET_UNITS.indexOf(unit) < OFFSET_UNITS.indexOf(best.unit) ||
					(unit === best.unit &&
						Math.abs(constant) < Math.abs(best.constant))));
		if (better) best = { unit, constant, count };
	}
	return { unit: best.unit, constant: best.constant };
};

const anchorMarksOfType = <Mark extends WireSpeechMark>(
	context: MatchContext,
	marks: Mark[],
): Mark[] => {
	const prepared = [...marks]
		.sort((left, right) => left.start - right.start || left.time - right.time)
		.map((mark) => {
			const token = mark.value.trim();
			return { mark, forms: token ? tokenForms(token) : [] };
		});
	const { unit, constant } = voteOffsetModel(context, prepared);
	const { offsets } = context;
	const convert = (index: number, delta: number) =>
		fromUnit(offsets, unit, toUnit(offsets, unit, index) + delta);
	// A value standing as a whole word at an index. A match inside a longer
	// word counts only where the search below finds the following marks agree.
	const wholeAt = (forms: string[], index: number) => {
		const found = forms.length ? matchAt(context, forms, index) : null;
		return found && atWordBoundary(context, found) ? found : null;
	};
	// The last mark found where the offsets predict it, or re-synchronised on
	// with the following marks agreeing: later marks are predicted from it, and
	// none is placed before it.
	let anchor: { index: number; start: number } | null = null;
	// The end of the last mark placed.
	let cursor = 0;
	const predict = (mark: Mark) =>
		anchor
			? convert(anchor.index, mark.start - anchor.start)
			: fromUnit(offsets, unit, mark.start - constant);
	return prepared.map(({ mark, forms }, position) => {
		const relative = predict(mark);
		const global = fromUnit(offsets, unit, mark.start - constant);
		const floor = anchor?.index ?? 0;
		const exactAt = (index: number) =>
			index >= floor ? wholeAt(forms, index) : null;
		let match = exactAt(relative) ?? exactAt(global);
		let confirmed = match !== null;
		if (!match && forms.length) {
			// The provider's text and the request text diverge here, or this
			// mark's offset is wrong. Re-synchronise on an occurrence only when
			// it explains more of the following marks than the current offsets
			// do; otherwise place the mark on a whole-word occurrence between its
			// neighbours, nearest first, and keep predicting as before.
			const following = prepared
				.slice(position + 1)
				.filter((next) => next.forms.length > 0)
				.slice(0, LOOKAHEAD_MARKS);
			const needed = Math.min(2, following.length);
			const explainedAt = following
				.map((next) => wholeAt(next.forms, predict(next.mark)))
				.filter((found): found is MarkMatch => found !== null);
			const explained = explainedAt.length;
			// A guess belongs between the last mark placed and the next one the
			// offsets place.
			const before = explainedAt[0]?.start ?? Number.POSITIVE_INFINITY;
			const best = occurrencesOf(
				context,
				forms,
				Math.max(floor, relative - RESYNC_WINDOW),
				relative + RESYNC_WINDOW,
				Number.POSITIVE_INFINITY,
			)
				.map((candidate) => {
					const confirmations = following.filter(
						(next) =>
							wholeAt(
								next.forms,
								convert(candidate.start, next.mark.start - mark.start),
							) !== null,
					).length;
					return {
						candidate,
						resyncs:
							needed > 0 && confirmations >= needed && confirmations > explained,
						whole: atWordBoundary(context, candidate),
						between:
							candidate.start >= cursor &&
							candidate.start + candidate.length <= before,
						distance: Math.abs(candidate.start - relative),
					};
				})
				.sort(
					(left, right) =>
						Number(right.resyncs) - Number(left.resyncs) ||
						Number(right.whole) - Number(left.whole) ||
						Number(right.between) - Number(left.between) ||
						left.distance - right.distance,
				)[0];
			match = best?.candidate ?? null;
			confirmed = best?.resyncs ?? false;
		}
		if (match) {
			if (confirmed) anchor = { index: match.start, start: mark.start };
			cursor = match.start + match.length;
			return { ...mark, start: match.start, end: match.start + match.length };
		}
		// A value the text does not hold, such as a number read out, keeps the
		// range its offsets give under the unit the other marks use.
		const end = convert(relative, Math.max(0, mark.end - mark.start));
		return { ...mark, start: relative, end: Math.max(relative, end) };
	});
};

/**
 * Re-derive each mark's `start`/`end` so offsets index the request text in
 * UTF-16 code units. Providers count offsets in UTF-8 bytes (Polly, of the
 * SSML it was sent), UTF-16 code units or code points, often from a constant
 * envelope before the text. The unit and constant are chosen by which places
 * the most marks on their values; each mark is then converted from the last
 * one matched, kept where its value stands, and otherwise searched for nearby,
 * so a divergence between the provider's text and the request text costs at
 * most the marks inside it. Matching ignores case and Unicode normalization
 * form and accepts XML-escaped spellings; a value the text does not hold keeps
 * its converted range. Each mark type is anchored on its own. Idempotent on
 * offsets that already index the text.
 */
export function anchorSpeechMarks<Mark extends WireSpeechMark>(
	marks: Mark[],
	requestText: string,
): Mark[] {
	if (!marks.length || !requestText.length) return marks;
	const context: MatchContext = {
		text: requestText,
		haystack: foldText(requestText),
		markup: markupMask(requestText),
		offsets: buildTextOffsets(requestText),
	};
	const byType = new Map<string, Mark[]>();
	for (const mark of marks) {
		const group = byType.get(mark.type) ?? [];
		group.push(mark);
		byType.set(mark.type, group);
	}
	return sortWordMarks(
		[...byType.values()].flatMap((group) => anchorMarksOfType(context, group)),
	);
}

const clampMarkRanges = <Mark extends WireSpeechMark>(
	marks: Mark[],
	requestText: string,
): Mark[] => {
	if (!requestText.length) return marks;
	const textLength = requestText.length;
	return sortWordMarks(
		marks.map((mark) => {
			const start = Math.max(0, Math.min(textLength - 1, Math.floor(mark.start)));
			const end = Math.max(
				start + 1,
				Math.min(textLength, Math.floor(mark.end)),
			);
			return { ...mark, start, end };
		}),
	);
};

/**
 * Correct parsed speech marks against the text that was actually requested:
 * normalizes second-vs-millisecond time units, anchors offsets to the request
 * text (`anchorSpeechMarks`), and clamps ranges to its bounds. Every transport
 * applies this one correction to the marks it receives, inline or fetched.
 */
export function normalizeParsedSpeechMarks<Mark extends WireSpeechMark>(
	marks: Mark[],
	requestText: string,
): Mark[] {
	const withTimes = normalizeMarkTimeUnits(marks);
	const anchored = anchorSpeechMarks(withTimes, requestText);
	return clampMarkRanges(anchored, requestText);
}

/**
 * Parse a provider's JSONL word-mark response and correct it against the
 * request text (`normalizeParsedSpeechMarks`).
 */
export function normalizeSpeechMarks(
	raw: string,
	requestText: string,
): SpeechMark[] {
	return normalizeParsedSpeechMarks(parseWordMarksJsonl(raw), requestText);
}
