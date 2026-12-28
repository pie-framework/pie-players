---
"@pie-players/pie-assessment-toolkit": patch
---

Read-aloud reads text hidden with `aria-hidden="true"` when the element carries `data-tts-read`, so an element can hide a label its control's `aria-label` already says and keep it read aloud. Content withheld with `data-tts-suppress` no longer counts as something to read when deciding whether to offer read-aloud.
