---
"@pie-players/pie-theme": patch
"@pie-players/pie-section-player": patch
"@pie-players/pie-players-shared": patch
"@pie-players/pie-tool-calculator-shared": patch
"@pie-players/pie-tool-graph": patch
---

Surfaces that mean "page" read `--pie-background` in place of `--pie-white`: the section split-divider grip, the spinner and content loading scrims, the legacy table cell borders and the calculator backing, so a host that sets only `--pie-background` gets its page colour on them. The section scroll-hint fade ends in `--pie-background-dark`, the pane it sits over, and its fallback button takes the `--pie-button-*` pair. The graph tool's toolbar sits on `--pie-surface` with its labels in `--pie-text`, and the pressed tool is `--pie-background` on `--pie-text`, which holds 4.5:1 in every theme. The DaisyUI mapping takes `--pie-black` from `base-content`, so shadows mixed from it darken on a light DaisyUI page (PIE-1570).
