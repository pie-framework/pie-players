---
"@pie-players/pie-section-player": patch
---

`<pie-section-player-splitpane>` keeps its items mounted when it crosses its narrow breakpoint, so item audio no longer restarts or stops when a learner zooms past it (175% on a 1920px screen at the default 1100px) (PIE-1693). The split, tabbed and vertical modes now render the same pane nodes and switch classes and roles. The pane wrappers are `<div>`s carrying the `main` and `complementary` roles instead of `<main>` and `<aside>`; the pane classes are unchanged. `<pie-section-player-vertical>` now lists the tab tokens in its manifest, which it ships with the shared pane component and does not paint.
