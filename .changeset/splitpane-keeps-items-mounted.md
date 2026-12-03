---
"@pie-players/pie-section-player": patch
---

`<pie-section-player-splitpane>` keeps its items mounted when it crosses its narrow breakpoint, so item audio no longer restarts or stops when a learner zooms past it (175% on a 1920px screen at the default 1100px) (PIE-1693). The split, tabbed and vertical modes now render the same pane nodes and switch classes and roles; entering the tabbed mode opens the tab that holds focus, and the items pane's scroll hint follows the scroller when the vertical mode moves it to the column. The pane wrappers are `<div>`s carrying the `main`, `complementary`, `tabpanel` or `region` role instead of `<main>`, `<aside>` and `<section>`; the pane classes are unchanged. `<pie-section-player-tabbed>` and `<pie-section-player-vertical>` share that component, so their manifests also list the other modes' classes, and the vertical one the tab tokens, which they do not render or paint.
