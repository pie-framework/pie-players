---
"@pie-players/pie-players-shared": patch
---

The ESM loader trims slashes from CDN base URLs and view subpaths with a loop instead of a regular expression that backtracked quadratically on long runs of `/`.
