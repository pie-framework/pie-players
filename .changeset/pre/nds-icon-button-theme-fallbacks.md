---
"@pie-players/pie-players-shared": patch
---

The vendored `pie-nds-icon-button` now falls back to the theme when its host sets none of its colour hooks (PIE-1571). Each hook it reads (`--color-interactive-blue`, `--color-primary-white`, `--color-primary-black`, `--color-new-gray`, `--color-focus-blue`) falls back through `--pie-button-color`, `--pie-button-bg`, `--pie-text`, `--pie-background-dark` and `--pie-button-focus-outline` before upstream's fixed blue, white or black. The toolbar, TTS, scroll-hint and answer-eliminator buttons already set those hooks themselves, so they render as before. The danger variant's red is unchanged.
