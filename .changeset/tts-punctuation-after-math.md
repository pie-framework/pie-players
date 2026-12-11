---
"@pie-players/pie-assessment-toolkit": patch
---

Read-aloud no longer says "dot" for the period after an equation (PIE-1799). Punctuation straight after math, as in "is 50 + 8. Select", was sent to the voice on its own, and server voices read it aloud; it is now read with the equation, before any pause an answer blank there makes. A read spoken in parts, as one containing math, also reaches a provider that highlights words and takes a speech plan as one plan, so on the custom transport it is fetched in as few requests as a read without math since PIE-1779, instead of one request per text run, equation and answer choice. Reads with a recording, SSML or spelled-out letters, and providers that highlight sentences, keep one request per part.
