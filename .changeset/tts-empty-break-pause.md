---
"@pie-players/pie-assessment-toolkit": patch
---

Read-aloud pauses at an element with `data-tts-break-ms` that holds no spoken text, such as an empty answer blank, for the authored time. It used to read straight through it, so `I am going to [blank] the car.` was spoken as "I am going to the car" (PIE-1778).
