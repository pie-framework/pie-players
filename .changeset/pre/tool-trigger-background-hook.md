---
"@pie-players/pie-assessment-toolkit": patch
"@pie-players/pie-section-player": patch
"@pie-players/pie-theme": patch
"@pie-players/pie-tool-answer-eliminator": patch
"@pie-players/pie-tool-calculator-shared": patch
"@pie-players/pie-tool-calculator-inline-desmos": patch
"@pie-players/pie-tool-tts-inline": patch
---

`--pie-tool-trigger-background` sets the resting fill of every tool button: the section, passage and item toolbars, the inline read-aloud, calculator and answer-eliminator triggers, and the NDS icon buttons the players render under `nds-icons`. It inherits, so one declaration on the player element reaches the section toolbar, which the player renders inside its own shadow root where no host selector reaches. Until now an NDS button's fill followed only `--pie-background-dark`, the token the section player also paints its backdrop from, so a host clearing that backdrop cleared the section toolbar's button fills with it. Unset, every button keeps the fill it has today.
