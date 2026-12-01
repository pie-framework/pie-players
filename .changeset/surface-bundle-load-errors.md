---
"@pie-players/pie-players-shared": patch
"@pie-players/pie-item-player": patch
"@pie-players/pie-section-player": patch
---

A failed IIFE element bundle now reports why. When the bundle `<script>` fails, the loader requests the URL again to read the bundle host's answer: a client error or a failed compile ends the retries at once with the host's message, and other server errors are retried as before under that message. A 401 or 403 is retried too, since that request cannot carry the cookies a `<script>` sends to another origin. `bundle-retry-status` gains a `failed` state for the early end. The section player's passages pane shows the load error where it stayed on "Loading passage content…".

The loader's outer deadline now defaults to the IIFE retry window plus one attempt, so a bundle that never builds fails with the host's last answer instead of a generic "not defined within 120000 ms", and an `iifeBundleRetry.timeoutMs` above two minutes is honoured. Retry delays spread over ±20%, the request for the host's answer gives up after 10 seconds, and with an integrity hash it is the same request that checks the bytes.

Host A, which exits the session on `section-error`, now gets it within one attempt on such a failure instead of after the two-minute retry window.
