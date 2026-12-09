---
"@pie-players/pie-assessment-toolkit": patch
---

Read-aloud pauses at an answer blank drawn as a line beside a screen-reader label, `<span aria-hidden="true">_____</span><span class="sr-only">(blank)</span>`, instead of saying the label, as it pauses at an empty answer blank (PIE-1778). Screen readers still say the label.
