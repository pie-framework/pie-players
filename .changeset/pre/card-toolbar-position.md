---
"@pie-players/pie-section-player": patch
---

The section player layouts and `<pie-section-player-kernel-host>` take `card-toolbar-position`: `top` keeps each item and passage card's toolbar in its header row, as before, and `right` lays it out as a rail along the card's trailing edge, which flips under a right-to-left direction. On a card narrower than 480px the rail shows at the top, and it returns once the card would be 544px wide in the rail. Each card's frame reports the position it shows in `data-pie-card-toolbar-position`. While the rail shows, the card header is `display: contents`, so host rules written against `.pie-section-player-content-card-header`'s own box (its background, border or padding) stop applying; style the heading and the rail through `--pie-section-player-card-header-background` instead.
