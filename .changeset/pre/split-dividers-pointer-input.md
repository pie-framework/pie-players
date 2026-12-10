---
"@pie-players/pie-section-player": patch
"@pie-players/pie-item-player": patch
---

The section player's passages and items divider now follows a pen or touch drag, where it answered only a mouse, and stays under the pointer at any width, where it moved 0.1% of the split per pixel. Under a right-to-left locale, where the passages pane sits on the right, its arrow keys and drag move it the way they point; the section card's media divider now does the same, as the item player's passage divider already did. All three dividers now share this behaviour: Escape during a drag puts the divider back wherever focus is, where it worked only on a focused divider and not at all on the passages divider, and Escape with no drag in progress is left alone. Their classes, attributes and keyboard bounds are unchanged.
