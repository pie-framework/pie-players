---
"@pie-players/pie-players-shared": patch
"@pie-players/pie-item-player": patch
"@pie-players/pie-section-player": patch
---

A failed IIFE element bundle now reports why. When the bundle `<script>` fails, the loader requests the URL again to read the bundle host's answer: a client error or a failed compile ends the retries at once with the host's message, and other server errors are retried as before under that message. `bundle-retry-status` gains a `failed` state for the early end. The section player's load errors name each tag's failure, and its passages pane shows the load error where it stayed on "Loading passage content…".

Hosts A and S, which exit the session on `section-error`, now get it within one attempt on such a failure instead of after the two-minute retry window.
