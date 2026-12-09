---
"@pie-players/pie-theme": patch
---

A registered custom scheme with a light page fills the tokens it leaves unset from the light Base Theme under `theme="dark"` too, the palette its registration receipt was measured over. Under the dark Base Theme it had taken that theme's dark controls and light inks. A page counts as light in any colour syntax a scheme preview keeps, and registration measures contrast in those syntaxes where it had reported `oklch()`, `hsl()` and most named colours unmeasurable.
