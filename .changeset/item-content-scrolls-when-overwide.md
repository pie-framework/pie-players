---
"@pie-players/pie-players-shared": patch
"@pie-players/pie-i18n-generated": patch
"@pie-players/pie-item-player": patch
"@pie-players/pie-section-player": patch
---

Item and passage content wider than its column now scrolls sideways inside the player instead of being cut off by the section player's panes or spilling out of the item player (WCAG 1.4.10 Reflow at 400% zoom). The item player makes its item and passage containers a focusable region named "Scrollable content" (new interface-locale key `player.scrollableContentA11y`, translated in every generated catalog) only while in-flow content or text overflows them: an authored `min-width`, preformatted text, a long URL, a fixed-width element layout. Tables and images keep their own scroll wrappers, and a container that fits stays a plain block. A container that scrolls also clips vertically, so a popup an element positions inside the item and opens past its bottom is cut off while it scrolls; positioning the popup `fixed` avoids that, as for the table wrapper.
