---
"@pie-players/pie-players-shared": patch
"@pie-players/tts-server-sc": patch
"@pie-players/pie-section-player-tools-tts-settings": patch
---

The IIFE loader, math rendering, the SchoolCity TTS provider and the TTS settings panel trim trailing slashes with a loop instead of a regular expression that backtracked quadratically on long runs of `/`.
