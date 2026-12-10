---
"@pie-players/pie-assessment-toolkit": patch
"@pie-players/pie-players-shared": patch
"@pie-players/pie-i18n-generated": patch
"@pie-players/pie-section-player-tools-tts-settings": patch
---

Read-aloud says "blank" between two pauses at an answer blank drawn in text, a run of underscores or dashes, empty brackets, a box in an equation written as text, or a line under space, shown or hidden from assistive technology and across markup within a line, instead of reading its marks or its screen-reader label (PIE-1778). The word is the content language's, from the interface catalogs' new `tools.textToSpeech.spoken.answerBlank` key looked up in that language, with Spanish built in; in a language no catalog serves, and when the `textToSpeech` tool config or the TTS settings panel sets `answerBlanks: "pause"`, read-aloud pauses alone, as at an empty answer blank. An empty response slot marked `data-tts-blank` reads the same way. A gap alone on its line, such as a separator rule, pauses without the word. Screen readers still say the label. Read-aloud also reads an equation shown beside or inside an `aria-label` that speaks it for screen readers, which it skipped, and reads a blank math draws the same way, a box, an empty line, a rule, brackets around space or an element MathML `intent` names a blank, instead of naming it ("white medium square"), except in a script such as an exponent. Content that shows only answer blanks no longer offers read-aloud. Read-aloud also reads math holding a no-break space, such as TeX's `\ ` spacing, which it skipped.
