---
"@pie-players/pie-section-player": patch
---

The section player layouts and `<pie-section-player-kernel-host>` take `card-toolbar-position`: `top` keeps each item and passage card's toolbar in its header row, as before, and `right` lays it out as a rail along the card's trailing edge, which flips under a right-to-left direction. On a card narrower than 480px the rail shows at the top. Keyboard order, open tools and the tool overlay frame are the same in both positions, and each card's frame reports the position it shows in `data-pie-card-toolbar-position`.
