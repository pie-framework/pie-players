---
"@pie-players/pie-calculator-cortex": patch
---

The Cortex calculator runs on Compute Engine 0.219.0. Its `Promise.allSettled` calls are rewritten at build time, so the calculator still loads on pages whose `Promise` lacks it, as zone.js 0.9.1's replacement does.
