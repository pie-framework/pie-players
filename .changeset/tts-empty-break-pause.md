---
"@pie-players/pie-assessment-toolkit": patch
---

Read-aloud pauses at an element with `data-tts-break-ms` that holds no spoken text, such as an empty answer blank, so `I am going to [blank] the car.` is no longer spoken as "I am going to the car" (PIE-1778). A block inside an inline-block box, such as a filled answer blank, now reads with the sentence around it.
