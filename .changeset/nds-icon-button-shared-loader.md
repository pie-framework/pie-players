---
"@pie-players/pie-players-shared": patch
"@pie-players/pie-assessment-toolkit": patch
"@pie-players/pie-section-player": patch
"@pie-players/pie-tool-tts-inline": patch
"@pie-players/pie-tool-answer-eliminator": patch
---

Under `ndsIcons`, the calculator window's controls now follow a locale change. The window renamed a `<pie-nds-icon-button>` control only when it found the tag `nds-icon-button`, which the vendored button stopped registering when it became `pie-nds-icon-button`, so a screen reader kept the names of the locale the window opened in while the tooltips moved.

`<pie-nds-icon-button>` now loads through one helper, `loadNdsIconButton` in `@pie-players/pie-players-shared/ui/fontawesome`, for the toolbar, the calculator window, the read-aloud trigger, the answer eliminator's toggles and the items pane's scroll hint. A bundle that fails to load is imported once and reported by one warning, like a FontAwesome stylesheet that fails; each control used to retry the import, and most warned on their own. Every one of those controls is then a plain button. The scroll hint and the window's controls used to stay undefined elements, which draw no button at all: the scroll hint now waits for the tag as the toolbar does, and the window rebuilds its controls as plain buttons once the load fails. The module also exports `NDS_ICON_BUTTON_TAG`, `isNdsIconButton`, `isNdsIconButtonDefined` and `installNdsIconButtonAssets`, the FontAwesome setup a mounted button needs.

Host A, the one recorded host that sets `nds-icons`, passes no `locale`, so the label fix does not reach it. Its scroll hint is a plain button until the tag registers, then the NDS one, and a failed load now leaves it plain controls that work.
