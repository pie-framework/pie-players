---
"@pie-players/pie-theme": patch
---

The colour-scheme definitions check their contrast pairs with the theme's own WCAG contrast maths instead of a second copy. No computed colour or ratio changes: the copy linearised a channel below 0.04045 where the maths uses WCAG's 0.03928, and no 8-bit channel falls between the two.
