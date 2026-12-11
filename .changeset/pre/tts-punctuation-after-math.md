---
"@pie-players/pie-assessment-toolkit": patch
---

Read-aloud no longer says "dot" for the period after an equation (PIE-1799). Punctuation straight after math, as in "is \(50 + 8\). Select", was sent to the voice on its own, and server voices read it aloud; it is now read with the equation. A read containing math also reaches a provider that takes a speech plan as one plan, so on the custom transport it plays as one clip with its pauses inside, as a read without math has since PIE-1779, instead of one request per text run, equation and answer choice. Reads with a recording, SSML or spelled-out letters keep one request per part.
