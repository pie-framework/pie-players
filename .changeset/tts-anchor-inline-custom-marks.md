---
"@pie-players/tts-client-server": patch
---

The `custom` transport now anchors speech marks a server returns inline to the spoken text, as it already did for marks fetched from the `word` URL. Offsets counted in UTF-8 bytes moved the highlight later by a letter or two after each accented letter or dash, until the next request.
