---
"@pie-players/pie-players-shared": patch
"@pie-players/pie-item-player": patch
"@pie-players/pie-section-player": patch
---

Item and passage content wider than its column now scrolls sideways inside the player instead of being cut off by the section player's panes or spilling out of the item player (WCAG 1.4.10 Reflow at 400% zoom). The item player makes its item and passage containers a named, focusable region only while in-flow content overflows them, such as an authored `min-width` or a fixed-width element layout. Tables and images keep their own scroll wrappers, and a container that fits stays a plain block, so element popups are not clipped.
