/**
 * Escaping for text that code writes into HTML or XML markup as a string, as
 * the read-aloud SSML and MathML builders and the magnifier's copy of the page
 * do. Markup built through the DOM needs neither function.
 */

/** `text` as element content: `&`, `<` and `>` become entities. */
export const escapeMarkupText = (text: string): string =>
	text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * `value` inside a double-quoted attribute: what `escapeMarkupText` escapes,
 * and `"`. A single-quoted attribute would also need `'` escaped, which this
 * leaves as it is.
 */
export const escapeMarkupAttribute = (value: string): string =>
	escapeMarkupText(value).replace(/"/g, "&quot;");
