---
"@pie-players/pie-section-player": patch
---

Two section players on one page no longer share element ids. A card's heading and its lead and docked-media regions, and the splitpane and tabbed layouts' panes, tabs and tab panels, now take ids that are unique on the page, where they were built from the item, passage or section id. A second player showing the same item or section repeated the first player's ids, so its media resize handle, passages divider and tabs named the first player's regions to assistive technology. The ids keep their prefixes and endings; classes and attributes are unchanged.
