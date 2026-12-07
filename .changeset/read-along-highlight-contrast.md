---
"@pie-players/pie-theme": patch
"@pie-players/pie-assessment-toolkit": patch
"@pie-players/pie-section-player-tools-tts-settings": patch
---

The read-along highlights keep the text being read at 4.5:1 under every base theme and color scheme (WCAG 2.2 SC 1.4.3), where the word fell short under eleven of the twelve, down to 1.8:1 under Purple on light green (PIE-1695). Their accent is the new registered `--pie-tts-highlight-accent` in place of `--pie-missing`, the colour that marks a missing answer: both base themes and eight schemes set amber, and Black on rose and Black on violet a darker amber. The highlight coordinator measures what it paints, the sentence band over the page and the word over the band, and picks their opacities so the text keeps 4.5:1 against both and the band holds 1.25:1 against the page; a host theme that sets the accent gets the same search, and a colour set through `updateTTSHighlightStyle` keeps the same floors. The five `--pie-tts-*` tokens and their `!important` override are unchanged, so Host A keeps its own colours, and every other host that reads aloud sees amber where it saw red. The TTS settings panel previews the word in the colour the coordinator paints.
