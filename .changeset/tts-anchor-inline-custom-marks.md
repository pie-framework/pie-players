---
"@pie-players/pie-tts": patch
"@pie-players/tts-client-server": patch
"@pie-players/tts-server-polly": patch
"@pie-players/tts-server-sc": patch
---

Read-aloud highlighting stays on the spoken word in every language. `anchorSpeechMarks` now detects whether a provider's offsets count UTF-8 bytes, UTF-16 code units or code points, and from what constant shift, and converts each mark exactly, searching only where the provider's text diverges from the request. Offsets in UTF-8 bytes used to move the highlight later after each accented letter, dash, curly quote or emoji until the next request, and to lose it entirely in Cyrillic, Greek, Arabic, Hindi, Chinese, Japanese and Thai text. Matching ignores case and Unicode normalization form, including Turkish İ, and accepts XML-escaped spellings; a short word after a dash is no longer placed inside the next word.

The `custom` transport now corrects marks a server returns inline (the time unit, the offsets and their bounds) as it already did for marks fetched from the `word` URL, through the new `normalizeParsedSpeechMarks`, which the `pie` transport uses too. An inline mark without a time is dropped, as in the JSONL format.
