/**
 * Words spelled out letter by letter, `h a y`, read as letter names.
 *
 * Content spells a word that way in a screen-reader alternate, where saying the
 * word would give away the answer. A synthesizer reads such a run as words:
 * English "a" becomes the article "uh", and a short run is slurred into one
 * rushed sound. Written as initials, `H. A. Y.`, each letter reads by name with
 * a pause after it, and no provider needs SSML for that.
 *
 * Only letters the caller marks as spellings are rewritten: in prose, "a B" and
 * "D a day" are words, and in "I have a h a y" only "h a y" is spelled. English only, and only runs of two or more single letters
 * that are not made of its one-letter words alone: "am I a match" keeps its
 * "I a". A language with more one-letter words, such as Spanish "y" and "a",
 * cannot tell a spelling from prose this way, so its text is read as written.
 */

export interface SpelledLetterText {
	/** The text with every spelled run written as initials. */
	text: string;
	/** The index in the original text of the character at `index` in `text`. */
	sourceIndexOf(index: number): number;
}

/** Whether `text` from `start` to `end` is a spelling, such as a screen-reader alternate's. */
export type SpellingTest = (start: number, end: number) => boolean;

// Two or more letters, each standing alone and separated by single spaces. A
// letter after a period belongs to initials already written as such, and one
// joined by a hyphen, a following period or an apostrophe belongs to a word:
// "T-shirt", "U.S.", "don't".
const LETTER_RUN =
	/(?<![\p{L}\p{M}\p{N}.-])(?<![\p{L}\p{M}]['’])\p{L}\p{M}*(?: \p{L}\p{M}*)+(?![\p{L}\p{M}\p{N}-]|\.\p{L})/gu;

// English's one-letter words, which a run made of them alone may be prose.
const ENGLISH_WORD_LETTERS = /^[ai]$/i;

const isEnglish = (locale: string): boolean =>
	/^en(?:$|[-_])/i.test(locale.trim());

/**
 * `text` with the spelled-out words `isSpelling` accepts written as initials, or
 * null when it holds none or is not English.
 */
export const spellOutLetterRuns = (
	text: string,
	locale: string,
	isSpelling: SpellingTest,
): SpelledLetterText | null => {
	if (!isEnglish(locale)) return null;
	let output = "";
	// The original index of every output UTF-16 unit, and one past the end.
	const sourceIndex: number[] = [];
	let copied = 0;
	const copy = (end: number) => {
		for (let index = copied; index < end; index++) {
			output += text[index];
			sourceIndex.push(index);
		}
		copied = end;
	};
	const spell = (letters: string[], start: number, end: number) => {
		if (letters.length < 2) return;
		if (letters.every((letter) => ENGLISH_WORD_LETTERS.test(letter))) return;
		copy(start);
		// A run that ends a sentence keeps the one period it already has.
		const endsAtPeriod = text[end] === ".";
		let position = start;
		letters.forEach((letter, index) => {
			if (index > 0) {
				output += " ";
				sourceIndex.push(position - 1);
			}
			// English letters need no locale-aware casing.
			const upper = letter.toUpperCase();
			output += upper;
			for (let unit = 0; unit < upper.length; unit++) {
				sourceIndex.push(position + Math.min(unit, letter.length - 1));
			}
			if (index < letters.length - 1 || !endsAtPeriod) {
				output += ".";
				sourceIndex.push(position + letter.length - 1);
			}
			position += letter.length + 1;
		});
		copied = end;
	};
	for (const match of text.matchAll(LETTER_RUN)) {
		// A spelling can sit beside shown one-letter words, "a h a y", so the
		// letters the caller accepts are spelled apart from the rest of the run.
		let spelling: string[] = [];
		let spellingStart = 0;
		let position = match.index ?? 0;
		for (const letter of match[0].split(" ")) {
			const end = position + letter.length;
			if (isSpelling(position, end)) {
				if (spelling.length === 0) spellingStart = position;
				spelling.push(letter);
			} else {
				spell(spelling, spellingStart, position - 1);
				spelling = [];
			}
			position = end + 1;
		}
		spell(spelling, spellingStart, position - 1);
	}
	if (copied === 0) return null;
	copy(text.length);
	sourceIndex.push(text.length);
	return {
		text: output,
		sourceIndexOf: (index) =>
			sourceIndex[Math.max(0, Math.min(index, sourceIndex.length - 1))],
	};
};

/**
 * A word boundary the provider reports in `spelled`'s text, as the boundary in
 * `text` of the words it reads: `[word, position, length]`.
 */
export const spelledBoundary = (
	text: string,
	spelled: SpelledLetterText,
	word: string,
	position: number,
	length?: number,
): [string, number, number] => {
	const start = spelled.sourceIndexOf(position);
	const end = spelled.sourceIndexOf(position + (length || word.length) - 1) + 1;
	return [text.slice(start, end) || word, start, Math.max(1, end - start)];
};
