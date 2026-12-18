---
"@pie-players/pie-assessment-toolkit": patch
---

Read-aloud no longer says "dot" for a period with a space before it (PIE-1821), as an answer blank leaves in `wild [blank] .`. The space before sentence and clause punctuation is left out of the text sent to the voice, so "wild ." reads as "wild."; a point before a digit, as in ".5", keeps its space.
