---
"@pie-players/tts-client-server": patch
"@pie-players/pie-tts": patch
"@pie-players/pie-assessment-toolkit": patch
---

Server read-aloud on the custom transport sends a read's speech-plan segments in one request and plays them as one clip, each structural pause an SSML `<break>` and `&` and `<` escaped. It used to request and play every segment separately, so a read with many blocks waited a synthesis round trip between them, and where every word is its own block it played word by word. A read is split under the transport's 3000-character limit, with a first request of at most 500 spoken characters so playback starts as soon as before, and the next request is fetched while one plays. The pie transport keeps one request per segment, since its servers apply rate and pitch to plain text only, and now fetches the next segment while one plays. A provider that speaks the plan itself now has each word highlighted where it reports it: every word after the first used to land as far past its place as the previous word's offset. `TTSPlaybackStart` gains an optional `planRange`, the plan offsets a playback voices, which the toolkit highlights when that playback has no speech marks.
