---
"@pie-players/pie-theme": patch
---

The fallback keyboard focus ring in `components.css` holds 3:1 (SC 1.4.11) on both edges when a control sits on an image, or in a shaded authored fill under a colour scheme; on a white image it had fallen to 1.00:1 under one scheme. A 6px `box-shadow` in the page colour now surrounds the control, and is transparent with no theme. Editable text, controls inside an SVG, links, spans and other text-level elements get no band, so their ring can still fall below 3:1 there. A control's own unlayered `box-shadow` replaces the band, and the band replaces one set in a cascade layer. A control that insets or removes its outline sets `box-shadow: none` on `:focus-visible`; until it does, the band covers up to 6px of what surrounds it. In a theme scope nested in a scheme, a shaded authored fill now inverts to that theme's own colours. Hosts V and M get this when they refresh their copy of `components.css`.
