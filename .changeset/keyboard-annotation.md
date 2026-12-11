---
"@pie-players/pie-tool-annotation-toolbar": patch
"@pie-players/pie-default-tool-loaders": patch
"@pie-players/pie-assessment-toolkit": patch
"@pie-players/pie-players-shared": patch
"@pie-players/pie-i18n-generated": patch
---

The highlighter gains keyboard annotation. Placing `annotationToolbar` on an item or passage toolbar now renders its Annotate button there, which starts a mode in that content: the arrow keys move a visible caret, the platform's word modifier moves it by word, Shift extends a selection, Tab opens the annotation strip on the selection, and Escape or the button stops the mode with focus back on the button. Starting and stopping are announced, and the button reports its state through `aria-pressed`. A host composing its own toolbars gets the contract from `@pie-players/pie-assessment-toolkit/tools/registration`: `KEYBOARD_SELECTION_REQUEST_EVENT`, `KEYBOARD_SELECTION_CHANGE_EVENT`, `KEYBOARD_SELECTION_ATTRIBUTE` and `KeyboardSelectionDetail`, with `flatTreeParentElement` and `walkFlatTree` beside the other flat-tree helpers; a request no gateway claims is reported as a `tool-request-open` failure. Item toolbars now call a `selection-gateway` registration's `renderToolbar`, and `filterToolIdsByActivation` accepts several activations. In Safari, Shift+F10 no longer closes the strip as it takes focus, and Escape or an action in the strip returns focus to where it was, which it lost before.
