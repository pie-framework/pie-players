---
"@pie-players/pie-theme": patch
"@pie-players/pie-assessment-toolkit": patch
---

`@pie-players/pie-theme/contrast-ratio` exports the WCAG maths the theme checks its own colour pairs with: `contrastRatio`, `relativeLuminance` and the `Srgb` type. Unlike the package root, which registers `<pie-theme>`, the entry has no side effects. Both functions take 8-bit sRGB channels and ignore alpha, so composite a translucent colour over its backdrop first.

The theme's colour-scheme definitions and the assessment toolkit's TTS highlight styling now use it instead of their own copies. No computed colour or ratio changes: the copies differed only in linearising a channel below 0.04045 or 0.03928, and no 8-bit channel falls between the two.
