---
"@pie-players/pie-assessment-toolkit": patch
---

Read-aloud and student highlights now show on iPad and on Safari 26 and earlier when they cover text that sits directly in a flex or grid container or beside block content, such as a choice label laid out with `display: inline-flex` (PIE-1783). Those Safari versions do not paint CSS Custom Highlight API highlights on such text (WebKit bug 307455), so the spoken choice was not highlighted. When a highlight covers all of that element's text, the toolkit marks the element with `data-pie-tts-word-element`, `data-pie-tts-sentence-element` or `data-pie-annotation-element` and paints it with the same colours. A highlight that covers only part of such an element still relies on the range alone.
