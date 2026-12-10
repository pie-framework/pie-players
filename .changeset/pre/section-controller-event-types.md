---
"@pie-players/pie-assessment-toolkit": patch
---

`SectionControllerEvent` now types the `itemLabel` that `item-selected` carries, the destination item's `title` when it has one, and types `item-session-data-changed`'s `intent` as `ItemSessionUpdateIntent` (`replace-item-session`, `merge-element-session` or `metadata-only`) rather than `string`. The section controller already sent both: its own copy of these event types had them, and it now uses the toolkit's.
