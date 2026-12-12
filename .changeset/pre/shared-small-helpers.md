---
"@pie-players/pie-players-shared": patch
"@pie-players/pie-assessment-player": patch
---

`<pie-assessment-player-default>` no longer overflows the stack when a host assigns a `session` that refers to itself: the player resumes from it, and an echo of it is a no-op, as with any other session. The echo check also compares a `Date` or a `Map` in a session by identity, where it used to count any two as equal. `cloneDeep` in `@pie-players/pie-players-shared/object` now copies a value that contains itself with the same cycle; a value reached by two paths that are not a cycle is still copied once for each path.

`@pie-players/pie-players-shared` adds the helpers the packages had each copied: `structurallyEqual` (cycle-safe equality for plain data, with an option to tell a key holding `undefined` from an absent one) and `cloneSnapshot` (a copy that never throws) on `/object`, and `escapeMarkupText` and `escapeMarkupAttribute` on `/security` and the root. The assessment toolkit, the item list, the item player, the section player, the magnifier and the event and session debuggers use them in place of their own copies, without a change in behaviour.
