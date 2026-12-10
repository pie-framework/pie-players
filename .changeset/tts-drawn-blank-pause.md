---
"@pie-players/pie-assessment-toolkit": patch
---

Read-aloud pauses at an answer blank drawn in text, a run of underscores or dashes or empty brackets, shown or hidden from assistive technology, instead of reading its marks or its screen-reader label, as it pauses at an empty answer blank (PIE-1778). Screen readers still say the label. Read-aloud also reads an equation shown beside or inside an `aria-label` that speaks it for screen readers, which it skipped, and pauses at a box math draws a blank with instead of naming it ("white medium square"), except in a script such as an exponent. Read-aloud also reads math holding a no-break space, such as TeX's `\ ` spacing, which it skipped.
