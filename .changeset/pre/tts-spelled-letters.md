---
"@pie-players/pie-assessment-toolkit": patch
---

Read-aloud reads a word a screen-reader alternate spells out letter by letter, such as a choice's `<span class="sr-only">h a y</span>`, as letter names (PIE-1555). Speech engines read the spelling as words, so "a" came out as the article "uh" and short runs were slurred. In English the provider now gets the letters as initials, "H. A. Y.", and highlighting stays on the shown word. Text outside alternates, text in other languages, and runs made only of "a" and "I" read as written. Word highlighting on a provider given the read's segments, the browser voice in word mode, no longer drifts after the second word.
