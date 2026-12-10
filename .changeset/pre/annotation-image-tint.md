---
"@pie-players/pie-assessment-toolkit": patch
---

An image inside a highlighted selection now shows a light tint of the highlight colour instead of disappearing behind it (PIE-1781). Since the highlight colours became opaque in 1.0.0-beta.12, Chrome, Edge and Safari painted the colour over an image in the selection, so the image looked gone, and Firefox washed it out. An image, video, canvas or embedded frame inside an annotation now takes 35% of the colour, the same in every browser: enough to show that it is highlighted, while black on white inside it keeps 7:1. The highlighted text keeps its full colour, and printing is unchanged.
