---
"@pie-players/pie-tool-annotation-toolbar": patch
---

Remove this annotation now takes off the highlight under the selection when the highlight was made in the first two seconds after the annotation toolbar mounted. Restoring saved annotations at that point gave each annotation a new id, and Remove kept the old one and did nothing.
