---
"@pie-players/pie-item-player": patch
"@pie-players/pie-theme": patch
---

The item player README documents how the player behaves inside a host's shadow root (PIE-1775): it adopts the content stylesheet into the root that holds it, leaves a root that already holds a copy alone, and leaves the styles elements inject at runtime (Emotion, MathJax, bundle CSS) in `document.head`. It also notes that `model-updated` can arrive before `load-complete` without an author edit. The `components.css` header no longer calls its confined selectors bare.
