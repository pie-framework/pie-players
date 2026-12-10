---
"@pie-players/pie-players-shared": patch
---

`applyDebugAttribute` in `@pie-players/pie-players-shared` reads a player's `debug` attribute, and the item, section and assessment players now share it where each kept its own copy. The meaning is unchanged: `"false"` in any case, `"0"` and `""` turn logging off, any other value turns it on, and a player given a value writes it to `window.PIE_DEBUG`.
