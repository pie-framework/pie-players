---
"@pie-players/pie-players-shared": patch
---

A load error now says why each element failed to register. `ElementLoaderError` led with "Element registration failed; missing tags: …" and left the reason to `reasons` and the logs; its message now carries each distinct reason, then the tags, so the player's error state and its `player-error` and `framework-error` messages show it.

Under `strategy="esm"`, an element version whose package `exports` lack the `./browser/*` build its view needs fails with the new reason `no-browser-esm`, read from those exports: for example "@pie-element/multiple-choice@13.4.3 has no browser ESM build (its package exports publish no ./browser/* entry); load it with the IIFE or preloaded strategy, or use a version that publishes browser ESM". It was a `module-load-failed` reason naming a URL that was never requested.
