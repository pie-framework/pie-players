---
"@pie-players/pie-tool-answer-eliminator": patch
"@pie-players/pie-default-tool-loaders": patch
"@pie-players/pie-players-shared": patch
"@pie-players/pie-theme": patch
"@pie-players/pie-assessment-toolkit": patch
"@pie-players/pie-i18n-generated": patch
---

The answer eliminator takes an opt-in masking mode for parity with Learnosity's Response Masking: `toolParameters.answerEliminator.interaction: "masking"` (`interaction="masking"` on the element) lays a toggle over each whole choice, or has an inline or `display: contents` choice pass its clicks to a visually hidden one, so clicking a choice eliminates or restores it, and blocks selecting any choice while the tool is on. Turning the tool off frees the other choices and keeps the eliminated ones blocked, restorable only with the tool on again. Its toolbar button is then named Answer Masking, with an eye-slash icon, and its toggles "Mask {choice}"; `always-on` keeps the toggle interaction. `strategy` gains `hatch`, a hatched box over the whole choice with its text greyed. The default stays `strikethrough` with a toggle beside each choice. A toggle whose element names the choice from its text, as select-text does, no longer ends its name with the choice's "(eliminated)" announcement after the item re-renders. A toggle on a choice holding math takes the speech the toolkit labels the math with, which arrives after the toggle is named, so legacy multiple choice no longer names it by the expression's digits run together ("Eliminate 12" for one half).
