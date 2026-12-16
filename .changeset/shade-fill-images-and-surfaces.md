---
"@pie-players/pie-theme": patch
---

Under a light color scheme, an image inside an authored shade fill takes the white image backing, since the fill there is the scheme's dark ink, and black artwork on a transparent ground stays visible. The shade fill also swaps `--pie-background-dark` and `--pie-border-dark`, so a hover or pressed state inside it, such as a choice held over a drop target, sits a step off the fill's ink rather than on the page's light surface.
