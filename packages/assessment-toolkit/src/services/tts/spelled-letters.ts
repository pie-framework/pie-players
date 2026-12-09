/**
 * Words spelled out letter by letter, `h a y`, read as letter names.
 *
 * Content spells a word that way in a screen-reader alternate, where saying the
 * word would give away the answer. A synthesizer reads such a run as words:
 * English "a" becomes the article "uh", and a short run is slurred into one
 * rushed sound. Written as initials, `H. A. Y.`, each letter reads by name with
 * a pause after it, and no provider needs SSML for that.
 *
 * Only runs the caller marks as spellings are rewritten: in prose, "a B" and
 * "D a day" are words. English only, and only runs of two or more single letters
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
	for (const match of text.matchAll(LETTER_RUN)) {
		const letters = match[0].split(" ");
		if (letters.every((letter) => ENGLISH_WORD_LETTERS.test(letter))) continue;
		const start = match.index ?? 0;
		const end = start + match[0].length;
		if (!isSpelling(start, end)) continue;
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
