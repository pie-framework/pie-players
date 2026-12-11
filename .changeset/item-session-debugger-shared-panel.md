---
"@pie-players/pie-item-player": patch
---

`<pie-item-player-session-debugger>` now renders in the floating panel the section debug panels use, in place of its own copy of it. Pressing its header brings it in front of the other debug panels, where it used to stay under them at a fixed z-index, and its minimize and maximize buttons take their labels from the interface locale, where they were English only. Its props, its `close` event, its sizing and its `lang` and `dir` stamp are unchanged.

A stylesheet aimed at the panel's window keeps `pie-item-player-session-debugger` on the panel, `__header` on its header and `__content` on the scrolling content. The panel is now a `section` element, its header a `header` element, and the area around the content gains `__body`. The panel also carries `pie-shared-floating-panel`, so a rule aimed at the section panels' window now reaches it too. The title, the window buttons and the resize grip carry the shared panel's classes (`pie-shared-floating-panel__title`, `pie-window-controls__button` and `pie-window-controls__icon`, `pie-panel-resize-handle` and `pie-panel-resize-icon`), and the item panel's own `__title`, `__header-title`, `__header-actions`, `__window-button`, `__window-icon`, `__content-shell`, `__resize-handle` and `__resize-icon` classes are gone.
