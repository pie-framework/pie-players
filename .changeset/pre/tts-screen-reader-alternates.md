---
"@pie-players/pie-assessment-toolkit": patch
"@pie-players/pie-tool-tts-inline": patch
---

Read-aloud reads what a screen reader reads, and offers itself only for content it can read (PIE-1555).

- Text hidden from sight only, by `sr-only`, `pie-sr-only`, `visually-hidden` or the clipped one-pixel box they draw, is read when it sits beside text hidden with `aria-hidden`: it is that text's spoken form. `<span aria-hidden="true">fed</span><span class="sr-only">f e d</span>` reads "f e d", as a screen reader does. Read-aloud skipped both halves, so a decoding item that spells each choice rather than say it read nothing. The alternate reads where its counterpart is shown, with no cut or pause around it, and its words highlight the counterpart. Other text hidden from sight, such as an element's instructions for screen-reader users or an icon's label, stays unread.
- The read-aloud button shows only when the content holds text read-aloud would speak, or a catalog idref. The check counted every string in the item's config, ids, settings and URLs included, so every item passed it, those that are only pictures too. It now leaves those out, and text hidden from assistive technology, and reads every string a model holds, however deep: an EBSR's prompts and choices sit in its parts, a rubric's traits in its scales. One word still counts where a model holds shown text, such as a choice's `label`. A student whose profile grants read-aloud keeps the button whatever the content, as before, since the check never withdraws a granted accommodation.
- A read that finds nothing says "Nothing to read aloud here" in the panel, on screen, until the button is pressed again or four seconds pass. The panel closed without a word on screen, so a press of Play seemed to do nothing.

Hosts A, R and C, which place read-aloud, see all three. The consumer pad records no host styling or querying the inline tool's panel, whose notice replaces its controls.
