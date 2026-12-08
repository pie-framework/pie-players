---
"@pie-players/pie-assessment-toolkit": patch
"@pie-players/pie-default-tool-loaders": patch
"@pie-players/pie-tool-tts-inline": patch
---

`ToolbarContext.ui.position` gives a tool the side its toolbar sits on. In a `left` or `right` toolbar the packaged text-to-speech registration opens its panel as `left-aligned`, beside the trigger, where the row and floating modes had covered the tools below it. The `left-aligned` panel opens toward the inline start, so under a right-to-left direction it opens to the trigger's right instead of falling back below it, and focus on the trigger stays there when a layout change moves the panel to its other side.
