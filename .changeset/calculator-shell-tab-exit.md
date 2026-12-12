---
"@pie-players/pie-assessment-toolkit": patch
"@pie-players/pie-players-shared": patch
---

Tab past an open calculator's last control now leaves the calculator. Focus used to stop on an invisible element at the calculator's end, where every further Tab did nothing, when the item's first control was hidden with `visibility: hidden`, as multiple-choice's "Show correct answer" toggle is. Focus now goes to the item's first control that takes focus, else the page's next stop after the calculator button, else that button. The calculator's focus guards no longer carry `aria-hidden`, which axe reported as `aria-hidden-focus`, and focus traps no longer count a `visibility: hidden` control as a stop. Host A and Host S, which open the calculator from the section player's item toolbar, get the fix.
