/**
 * Words spelled out letter by letter, `h a y`, read as letter names.
 *
 * Content spells a word that way for screen readers, where saying the word would
 * give away the answer. A synthesizer reads such a run as words: English "a"
 * becomes the article "uh", and a short run is slurred into one rushed sound.
 * Written as initials, `H. A. Y.`, each letter is read by name with a pause after
 * it, at every rate and on every provider, since none of this needs SSML.
 *
 * English only, and only runs of two or more single letters that are not made of
 * its one-letter words alone: "am I a match" keeps its "I a". A language with
 * more one-letter words, such as Spanish "y" and "a", cannot tell a spelling from
 * prose this way, so its text is read as written.
 */

export interface SpelledLetterText {
	/** The text with every spelled run written as initials. */
	text: string;
	/** The index in the original text of the character at `index` in `text`. */
	sourceIndexOf(index: number): number;
}

// Two or more letters, each standing alone and separated by single spaces. A
// letter after a period belongs to initials already written as such.
const LETTER_RUN =
	/(?<![\p{L}\p{M}\p{N}'’.])\p{L}\p{M}*(?: \p{L}\p{M}*)+(?![\p{L}\p{M}\p{N}'’])/gu;

// English's one-letter words, which a run made of them alone may be prose.
const ENGLISH_WORD_LETTERS = /^[ai]$/i;

const isEnglish = (locale: string): boolean =>
	/^en(?:$|[-_])/i.test(locale.trim());

/**
 * `text` with its spelled-out words written as initials, or null when it holds
 * none or is not English.
 */
export const spellOutLetterRuns = (
	text: string,
	locale: string,
): SpelledLetterText | null => {
	if (!isEnglish(locale)) return null;
	let output = "";
	// The original index of every output character, and one past the end.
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
		copy(start);
		// A run that ends a sentence keeps the one period it already has.
		const endsAtPeriod = text[start + match[0].length] === ".";
		let position = start;
		letters.forEach((letter, index) => {
			if (index > 0) {
				output += " ";
				sourceIndex.push(position - 1);
			}
			const upper = letter.toLocaleUpperCase(locale.replace("_", "-"));
			for (const character of upper) {
				output += character;
				sourceIndex.push(position);
			}
			if (index < letters.length - 1 || !endsAtPeriod) {
				output += ".";
				sourceIndex.push(position + letter.length - 1);
			}
			position += letter.length + 1;
		});
		copied = start + match[0].length;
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
