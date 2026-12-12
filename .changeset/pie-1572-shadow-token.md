---
"@pie-players/pie-theme": patch
"@pie-players/pie-item-player": patch
"@pie-players/pie-tool-annotation-toolbar": patch
"@pie-players/pie-tool-calculator-shared": patch
"@pie-players/pie-tool-theme": patch
"@pie-players/pie-tool-tts-inline": patch
"@pie-players/pie-section-player-tools-shared": patch
"@pie-players/pie-section-player-tools-session-debugger": patch
"@pie-players/pie-section-player-tools-pnp-debugger": patch
"@pie-players/pie-section-player-tools-tts-settings": patch
---

Register `--pie-shadow`, the canonical colour of elevation shadows, set to `#000000` in both base themes and every color scheme, so a host sets the colour of every shadow once. The shadows that were a fixed black now mix from it at their own strength: the item session debugger, the annotation toolbar and its swatch hover, the calculator's inline trigger, the color scheme dropdown, the inline TTS menu's default, the section player's debug panels and the TTS settings dialog. Under the built-in themes they render as before (PIE-1572).
