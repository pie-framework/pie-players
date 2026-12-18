---
"@pie-players/pie-players-shared": patch
---

Tighten inline style and SVG attribute filtering in the item markup and tool icon sanitizers. An inline style now keeps a `url(#id)` that names an element in the same document, as an SVG gradient, mask or clip path does, which it used to drop.
