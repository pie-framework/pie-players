---
"@pie-players/pie-assessment-toolkit": patch
---

Read-aloud pauses at an element with `data-tts-break-ms` that holds no spoken text, such as an empty answer blank, so `I am going to [blank] the car.` is no longer spoken as "I am going to the car" (PIE-1778). Punctuation right after the blank is spoken before the pause, and an inline-block box whose spoken text sits in one block, such as a filled answer blank, reads with the sentence around it. Content with math now takes these pauses and those at blocks and line breaks too, between the chunks it plays as, with a block's pause before its first equation.
