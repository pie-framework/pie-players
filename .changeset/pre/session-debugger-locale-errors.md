---
"@pie-players/pie-item-player": patch
---

The item player's session debugger, `<pie-item-player-session-debugger>`, now follows the item player's rules for its `locale` and `i18n`: an interface-locale catalog that fails to load dispatches a recoverable `framework-error` (`kind: "i18n-locale-load"`) on the panel, where the failure was ignored, and a provider whose owner already asked for that locale is not asked again. The item player itself behaves as before.
