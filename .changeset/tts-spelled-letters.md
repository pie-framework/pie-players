---
"@pie-players/pie-assessment-toolkit": patch
---

Read-aloud reads a word spelled out letter by letter, such as a choice's screen-reader spelling "h a y", as letter names (PIE-1555). Speech engines read the run as words, so "a" came out as the article "uh" and short runs were slurred. The provider now gets English spellings as initials, "H. A. Y.", and word highlighting still lands on the letters shown. Text in other languages, and English runs made only of "a" and "I", read as written.
