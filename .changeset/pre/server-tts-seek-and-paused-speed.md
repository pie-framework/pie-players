---
"@pie-players/pie-assessment-toolkit": patch
---

Server read-aloud keeps a seek's target while the restarted audio loads. Since a server read is spoken as one plan, a second Fast-forward, or a speed change, made before that audio played counted from the start of the read, so it replayed the same paragraph or went back to the beginning. A speed change made while a server read is paused, also before it has sounded, now replays the current segment at the new speed when it resumes; the rest of the read used to keep the old speed, because its audio was already synthesized or requested.
