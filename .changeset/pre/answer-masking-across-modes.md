---
"@pie-players/pie-tool-answer-eliminator": patch
"@pie-players/pie-default-tool-loaders": patch
"@pie-players/pie-theme": patch
---

The answer eliminator now shows and blocks the eliminations in its store when it mounts with the tool off, as on the learner's return to an item, where they used to stay hidden and selectable until the tool was turned on again. With the default toggle interaction, a struck choice stays struck on return, with the toggle that restores it. In the masking mode, a masked multiple-choice option can no longer be selected after the learner returns. Outside gather mode, where no choice can be eliminated, the masking mode is withheld: its toolbar button is disabled and a mode that is on ends, and masked choices show unmasked until the item is back in gather mode; the element reports this as `data-available` and `pie-answer-eliminator-availability-change`. The element contract gains two optional members: a choice's `setEliminatedText(text)`, which takes the "(masked)" or "(eliminated)" announcement for a choice named apart from its content, such as a drag tile, and an element's `pieSupportMode('answer-masking', active)`, told when the masking mode starts and ends. A focused Mask toggle keeps its focus ring under the pointer.
