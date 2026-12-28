---
"@pie-players/pie-tool-line-reader": patch
---

The line reader's reading-window controls (the window grip, its tap buttons and the `+` and `-` keys) now change only the reading window, and the tool keeps its height: the bands above and below the window give up, or take back, the room. The window stops growing when the bands reach their 32px minimum; making the frame taller makes room for a taller window. The window grip now sits just below the window instead of at the bottom of the frame.
