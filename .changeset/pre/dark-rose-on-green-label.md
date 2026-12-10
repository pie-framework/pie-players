---
"@pie-players/pie-theme": patch
---

The built-in `rose-on-green` color scheme is now labelled "Dark Rose on Green", where it was "Rose on Green". Its text color `#3d0022` is a rose hue at 12% lightness, which reads as near-black at text size, and the old label made it easy to expect the pale pink of "Black on Rose" (`#ffccdd`). Only the display `name` changes: the `rose-on-green` id, the `data-color-scheme` value and every color stay the same, so a host that stores or sets the id needs no change.
