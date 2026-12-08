---
"@pie-players/pie-assessment-toolkit": patch
"@pie-players/pie-default-tool-loaders": patch
"@pie-players/pie-tool-tts-inline": patch
---

`ToolbarContext.ui.position` gives a tool the side its toolbar sits on. In a `right` item or passage toolbar the packaged text-to-speech registration opens its panel as `left-aligned`, beside the trigger, where the row and floating modes had covered the tools below it. The `left-aligned` panel opens away from the toolbar's other tools beside the trigger, and with none beside it toward the inline start of the content's direction, so a rail in right-to-left content opens it to the trigger's right instead of below it, and a top bar under a right-to-left interface opens it to the trigger's right, where it had covered the toolbar's other tools. When a layout change moves the panel to the trigger's other side, focus inside the tool returns to the trigger.
