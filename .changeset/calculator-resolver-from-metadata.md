---
"@pie-players/pie-assessment-toolkit": patch
"@pie-players/pie-default-tool-loaders": patch
"@pie-players/pie-section-player": patch
"@pie-players/pie-players-shared": patch
---

A tool context resolver whose result leaves `visible` out, or that returns nothing, now leaves the tool to the item toolbar's relevance and applicability checks, where a PNP-granted tool survives relevance; it used to show the tool. Its `params` still reach the tool. `calculatorResolverFromMetadata({ key, values, otherwise })` builds the calculator's resolver from item search metadata such as Star's `rli-kas:calcAvailable` tag or `k12_tags`: a listed value shows that calculator type or, mapped to `none`, hides it. `sectionFromItem` takes a `searchMetaData` option and sets it on the item, where the helper reads it; Host S declares `sectionFromItem` locally, so it adds the option there before passing it. Hosts A and S answer `visible` in every calculator result, so their toolbars show what they did before (PIE-1805).
