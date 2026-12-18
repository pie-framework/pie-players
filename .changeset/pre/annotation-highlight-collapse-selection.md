---
"@pie-players/pie-tool-annotation-toolbar": patch
---

Highlighting a selection, removing a highlight or clearing them all now collapses the selection to its end, so the change shows at once; the browser painted the selection over the highlight, which looked as if it had failed until the learner clicked elsewhere. Selecting the same text again brings the strip back, to change the color just applied. An action that hands the selection to a panel it opens keeps the selection, as before.
