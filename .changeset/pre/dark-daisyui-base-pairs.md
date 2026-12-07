---
"@pie-players/pie-theme": patch
---

On a dark DaisyUI theme, `--pie-annotation-underline`, `--pie-tool-annotation-toolbar-border` and `--pie-disabled-text` take the dark Base Theme's value, held to 3:1, 3:1 and 4.5:1 against the page. They had kept the light Base Theme's white-page values, the underline at 1.63:1 on `dracula`. Host R sees this on its dark DaisyUI themes. `--pie-disabled-text` also moves on DaisyUI's `dark` and `retro`, only as far as 4.5:1.
