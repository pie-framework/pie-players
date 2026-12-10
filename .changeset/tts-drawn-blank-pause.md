---
"@pie-players/pie-assessment-toolkit": patch
"@pie-players/pie-players-shared": patch
"@pie-players/pie-i18n-generated": patch
"@pie-players/pie-section-player-tools-tts-settings": patch
---

Read-aloud says "blank" between two pauses at an answer blank the content draws, instead of reading its marks or its screen-reader label (PIE-1778): a run of underscores or dashes, brackets around space in an equation or full-width ones, a box in an equation written as text, or a line under space, shown or hidden from assistive technology and across markup within a line. A gap alone on its line, such as a separator rule, and dashes set between words pause without the word. The word is the content language's, from the interface catalogs' new `tools.textToSpeech.spoken.answerBlank` key, with English and Spanish built in; any other language without the key pauses alone. `answerBlanks: "pause"` in the `textToSpeech` tool config pauses alone everywhere, and the TTS settings panel gains an Answer blanks field for it. An empty response slot marked `data-tts-blank` reads as a blank. In math, a box, an empty line, a rule, brackets around space, or an element MathML `intent` names a blank reads with the word in its place ("3 plus blank equals 5") instead of being named ("white medium square"). Read-aloud also reads an equation shown beside or inside an `aria-label` that speaks it for screen readers, and math holding a no-break space such as TeX's `\ `, both of which it skipped. Content that shows only answer blanks no longer offers read-aloud. Screen readers still say the label.
