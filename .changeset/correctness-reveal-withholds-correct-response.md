---
"@pie-players/pie-players-shared": patch
"@pie-players/pie-section-player": patch
---

Item session control's `feedback: "correctness"` now asks an element to withhold the correct response: a revealed item's env carries `revealCorrectResponse: false` beside `mode: "evaluate"` and `role: "student"`. Only an element that honours the field acts on it, marking the learner's own response and offering no Show correct answer toggle, so a learner who checks a wrong answer cannot read the key and copy it into the next Try. pie-elements-ng's element contract lists the elements that do, from their next release; any other element, and an earlier release of one, ignores the field and renders as before. The field is a rendering request, not answer-key protection: an unhosted player still ships the item model, `choices[].correct` included, to the browser. `feedback: "solution"` still projects `role: "instructor"` and now sets `revealCorrectResponse: true`, so a value the host set on its own env cannot leak into it. Under `"correctness"`, a section env whose own `role` is `"instructor"` keeps its correct-answer view. `Env` and `FeedbackEnvOverride` gain the optional field.
