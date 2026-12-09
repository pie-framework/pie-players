---
"@pie-players/pie-assessment-toolkit": patch
"@pie-players/pie-default-tool-loaders": patch
"@pie-players/pie-tool-tts-inline": patch
---

`ToolbarContext.ui.position` gives a tool the side its toolbar sits on. In a `right` item or passage toolbar the packaged text-to-speech registration opens its panel as `left-aligned`, beside the trigger, where the row and floating modes had covered the tools below it. The `left-aligned` panel opens toward the inline start: of the toolbar's direction when other tools share the trigger's row, and of the content's direction otherwise. A top bar under a right-to-left interface, and a rail over right-to-left content, now open it to the trigger's right, where it had covered tools or dropped below the trigger. When a layout change moves the panel to the trigger's other side, focus inside the tool returns to the trigger.
