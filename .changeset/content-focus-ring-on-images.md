---
"@pie-players/pie-theme": patch
---

The fallback keyboard focus ring in `components.css` stays visible on an image whose colour differs from the page. A 2px band of `--pie-background` fills the gap inside the ring, so the ring has a 3:1 edge (SC 1.4.11) on any backdrop; a light scheme colour on a white image fell to 1.00:1, and a dark one on a dark image to 1.15:1. With no theme the gap stays clear. A control with a `box-shadow` of its own keeps it and gets no band. Hosts V and M, which ship their own copy of `components.css`, get the band when they refresh that copy.
