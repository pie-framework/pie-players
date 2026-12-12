# Item Session Control Contract

Status: Accepted, 2026-08-15. Renamed 2026-11-06 (PIE-1507): this contract
shipped as the formative delivery contract, and its names now follow the
mechanism rather than one purpose it serves.

Owner: PIE Players maintainers

Related architecture:

- [Formative delivery before timed media](../adr/0001-formative-delivery-before-timed-media.md) — the sequencing decision this PRD implements
- [Item session control language](../../CONTEXT.md#item-session-control-language) — the glossary for Try, Feedback Reveal, Forced Reveal and Mastery
- [Timed media section](../architecture/timed-media-section.md) — the first downstream consumer of Try state
- [P0 shared contracts](../architecture/shared-contracts-p0.md)
- [Score components and section outcomes](./shared-contracts/score-components-and-section-outcomes.md) — the wider projection this PRD partially satisfies
- [Timed media section contract](./timed-media-section-contract.md) — cue gate conditions compose with the state defined here

Integrator guide: [Item session control](../section-player/item-session-control.md)
in the section player README.

## Problem

Before this contract, PIE could score an item in the browser and could not
let a learner check an answer and try again. `scorePieItem(...)` in
`packages/players-shared/src/pie/scoring.ts` calls each element controller's
`outcome(model, session, env)` under `mode: "evaluate"`, and
`pie-item-player.provideScore()` exposes that imperatively. The delivery state
around it was missing, and all of it belongs to the section layer:

- **Try state.** `TestAttemptItemSession.attemptCount` counts distinct
  `pieSessionId` values, a session-realization counter. Nothing recorded that a
  learner submitted an answer for checking, or what came back.
- **A per-item mode.** `PieSectionPlayerBaseElement` derived one section-wide
  `env` and handed it to every card, so feedback could not be revealed on one
  item while its neighbors stayed editable.
- **A mastery rollup.** `SectionController` rolled up completion, which is
  distinct from correctness, and nothing rolled up correctness.

Every host that wanted check-answer delivery reimplemented try counting,
feedback gating and rollup against internal session shapes.

## Goals

- Define **Try** as PIE's unit of one submitted-for-checking pass over an item,
  distinct from the assessment-level attempt PIE already names.
- Define authored item session control policy on the section and per item ref, with
  item-over-section resolution.
- Define **Feedback Reveal** as a projection onto the item's `env`, so element
  feedback rendering stays element-owned.
- Define **Mastery** as a section rollup that keeps not-auto-scorable items out
  of the denominator instead of scoring them zero.
- Make the state persisted, versioned, and hydratable through the existing
  section session snapshot.
- Leave a state surface that a timed-media cue can gate on without extension.

## Non-Goals

- No branching or adaptive item selection. Making the next thing shown depend on
  correctness is [`branching-and-process-events`](./shared-contracts/branching-and-process-events.md)
  ground; Try state is its prerequisite and shipped first and alone.
- No new evaluation machinery. `provideScore()` and `scorePieItem(...)` are
  consumed unchanged; neither is replaced, wrapped, or re-implemented.
- No server-authoritative scoring, durable persistence, gradebook, or reporting.
- No manual scoring, rubric review, or scorer identity.
- No assessment-level mastery across sections; `assessment-player` is untouched.
  The cross-section rollup is listed, with the two denominator rules it
  inherits, in [framework-completing work](../architecture/framework-completing-work.md#classification).
- No per-element Try state. A Try is item-scoped even when an item holds several
  interactions.
- No feedback UI. PIE selects the render mode; what an element draws in that mode
  is the element's contract.
- No timed-media cue gating. The
  [timed media section contract](./timed-media-section-contract.md) builds its
  correctness gates on this state.
- No QTI conformance claim, and no adapter. The vocabulary is mapped to QTI 3
  below so [pie-qti](https://github.com/pie-framework/pie-qti) can consume it
  losslessly; that is not the same as conforming.

## Package And Export Ownership

- Owning package: `@pie-players/pie-players-shared` (source at
  `packages/players-shared/src/item-session-control`).
- Public export path: `@pie-players/pie-players-shared/item-session-control` for policy
  resolution, outcome aggregation, the Try-state reducer, the item view, and the
  mastery rollup. Authored policy fields reach `AssessmentSection` and
  `AssessmentItemRef` through `@pie-players/pie-players-shared/types`, which is
  where those interfaces already live.
- Runtime home: `SectionController` in `@pie-players/pie-section-player` owns the
  live state, because it already owns the equivalent aggregate — per-item
  completion keyed by canonical id, rolled up and emitted on change. Try
  state is the same shape with a different predicate, and splitting it from
  completion would put two rollups over one item set in two packages.
  `@pie-players/pie-assessment-toolkit` owns only the contract interface and the
  event route, matching how it already treats item sessions.
- Consuming packages or apps: `section-player`, including the timed-media cue
  gates; `assessment-toolkit`; `apps/section-demos`. A
  [pie-qti](https://github.com/pie-framework/pie-qti) adapter is the intended
  standards consumer.
- Runtime environment: the `item-session-control` module is pure and Node-safe — no DOM, no
  timers, no element registry. Everything that touches the DOM stays in
  `section-player`.

The pure module is what makes the contract testable without a browser and what a
QTI adapter can import without pulling in a player.

## Contract Shape

Terms follow the [item session control glossary](../../CONTEXT.md#item-session-control-language).

### Authored policy

```ts
export type TryLimit = number | "unlimited";
export type FeedbackReveal = "none" | "correctness" | "solution";
export type FeedbackRevealTiming = "on-try" | "on-final-try";

export interface ItemSessionControlPolicy {
  /** Absent or `false`: no control, no projection, no state. */
  enabled?: boolean;
  /** Default 1. `"unlimited"` for practice. */
  maxTries?: TryLimit;
  /** Default `"correctness"`. */
  feedback?: FeedbackReveal;
  /** Default `"on-try"`. */
  revealOn?: FeedbackRevealTiming;
}

export interface ResolvedItemSessionControlPolicy {
  enabled: boolean;
  maxTries: TryLimit;
  feedback: FeedbackReveal;
  revealOn: FeedbackRevealTiming;
}
```

`AssessmentSection.itemSessionControl` sets the section default;
`AssessmentItemRef.itemSessionControl` overrides it field by field. Resolution order is
built-in default → section → item ref, which is the order QTI 3 uses for
`qti-item-session-control` on `qti-assessment-section` and
`qti-assessment-item-ref`.

`revealOn: "on-final-try"` withholds feedback until the tries are spent. It has
no meaning under `maxTries: "unlimited"` — there is no final try — and resolves
to `"on-try"` there.

### Try state

```ts
export type TryCorrectness = "correct" | "partial" | "incorrect" | "unknown";

export interface TryOutcome {
  correctness: TryCorrectness;
  points?: number;
  max?: number;
  scoredElementCount: number;
  totalElementCount: number;
  /** The per-element outcomes the aggregate came from. */
  elementOutcomes?: ScoredElementOutcome[];
}

export interface ItemTryState {
  version: 1;
  itemIdentifier: string;
  tryCount: number;
  revealed: boolean;
  lastOutcome?: TryOutcome;
  /** The 1-based Try on which the item first scored full credit. */
  firstCorrectTry?: number;
  /** Reveal level a host forced, overriding the policy's for the env projection. */
  revealOverride?: FeedbackReveal;
}

export interface TrySectionSlice {
  version: 1;
  items: Record<string, ItemTryState>;
}
```

`revealed` is live delivery state, not a fact about the response: it is what
distinguishes "checked, feedback on screen, editing locked" from "editable
again after a retry". It persists so a reload restores the screen the learner
left.

### Correctness derivation

`aggregateTryOutcome(outcomes)` reduces the array `provideScore()` returns
to one `TryOutcome`, following the aggregation the persisted API path
already documents in [`../item-player/scoring-and-rubrics.md`](../item-player/scoring-and-rubrics.md):

- one scored outcome: `points = score`, `max = max ?? 1`;
- several: `points = sum(score / (max ?? 1)) / count`, `max = 1`;
- no scored outcome: `correctness: "unknown"`, no points.

`correctness` is `"correct"` at full credit, `"incorrect"` at zero, `"partial"`
between, `"unknown"` when nothing scored. An item holding a rubric element, or
any element whose controller has no `outcome`, lands on `"unknown"` — the same
condition the API path reports as "no manual score available". Correctness is
derived from element controllers, which own it, and never authored: no
`correctResponse` field exists anywhere in this contract.

Browser scoring needs an unhosted player. A hosted player (`hosted: true`, or an
enabled `backend.delivery` with `hosted` unset) loads no element controllers, so
`provideScore()` returns an empty slot for every model and every Try records
`"unknown"`.

`elementOutcomes` retains the per-element outcomes verbatim, for a host rendering
its own feedback rather than the element's evaluate-mode rendering. Empty slots
are dropped — every real entry identifies its own model, and a `null` hole in a
persisted array carries nothing a host could use — while `totalElementCount`
still counts them. A trade: these persist inside the session slice, so a snapshot
grows by whatever the elements put in their outcomes, and some include a scoring
trace. Validation stops at "an array of objects", because reaching further would
make this contract decide what an element's outcome may contain.

### Feedback Reveal as an env projection

```ts
export interface FeedbackEnvOverride {
  mode: "evaluate";
  role: "student" | "instructor";
  revealCorrectResponse?: boolean; // always set: false under "correctness", true under "solution"
}
```

While an item is `revealed`, the section projects this over the section env for
that item alone:

| `feedback` | projection | effect |
| --- | --- | --- |
| `"none"` | none | the Try is recorded, nothing is revealed |
| `"correctness"` | `mode: "evaluate"`, `role: "student"`, `revealCorrectResponse: false` | the element marks the learner's own response and shows nothing of the correct one |
| `"solution"` | `mode: "evaluate"`, `role: "instructor"`, `revealCorrectResponse: true` | the element additionally renders the authored correct response |

Every element releases its answer key in evaluate mode whatever the role, so
`role: "student"` alone does not keep the correct response from a learner: a
learner who checks a wrong answer could read it and copy it into the next Try.
`revealCorrectResponse: false` asks the element to withhold it, and is
opt-in because hosts outside item session control render evaluate mode for a
learner reviewing a finished test. An element that does not honour the field
ignores it, so the two releases need no order. pie-elements-ng's element
contract lists the elements that honour it.

The field is always projected, so a value the host set on its own env cannot
leak into a reveal. One exception: a section env whose own `role` is
`"instructor"` renders for a scorer or reviewer, so `"correctness"` leaves
`revealCorrectResponse` to the host's env there and the element shows its
correct-answer view as it did before the field existed.

The section env stays section-wide and the projection is per item, derived from
Try state at the one point item params are built. A per-item env in the
runtime config would make every layout carry an env-resolution order.

PIE guarantees the env it projects, not what a given element draws in it.
`env.role` has never been an authorization boundary — it selects a rendering —
and `revealCorrectResponse` is not one either: it is a rendering request, not
answer-key protection, and an unhosted player still ships the item model,
`choices[].correct` included, to the browser. The host decides whether a
learner may see solutions by setting the policy; PIE enforces that decision by
not projecting `"instructor"` otherwise.

`mode: "evaluate"` also makes elements read-only, which is the behavior a
revealed item wants. A retry clears `revealed`, the projection is withdrawn, and
the item is editable again at the section's own mode.

### Item view

`resolveItemTryView(policy, state)` derives what a card needs, so no
component reimplements the predicate:

```ts
export interface ItemTryView {
  enabled: boolean;
  tryCount: number;
  triesRemaining: number | "unlimited";
  canCheck: boolean;
  canRetry: boolean;
  revealed: boolean;
  envOverride?: FeedbackEnvOverride;
  lastOutcome?: TryOutcome;
}
```

The view carries no copy. Wording and announcements belong to the rendering
package, alongside the other card strings.

### Mastery rollup

```ts
export interface MasteryRollup {
  version: 1;
  totalItems: number;
  /** Total minus items whose last outcome was `"unknown"`; an untried item counts. */
  scorableItems: number;
  masteredItems: number;
  triedItems: number;
  /** Mean Try on which mastered items first scored full credit. */
  averageTriesToMastery?: number;
  complete: boolean;
}
```

`complete` is `masteredItems === scorableItems && scorableItems > 0`. An item
whose last outcome is `"unknown"` is excluded from the denominator rather than
counted wrong, because counting a rubric item as incorrect would report a false
negative to a gradebook. An untried item stays in the denominator, since nothing
yet says it cannot be scored, so one correct answer does not complete a section.
`scorableItems === 0` yields `complete: false`, never vacuous mastery.

### Controller surface

`SectionController` gains six methods, all optional on
`SectionControllerHandle` in keeping with the rest of that interface:

```ts
checkItem?(args: { itemId: string }): Promise<void>;
recordTry?(args: { itemId: string; outcomes?: unknown[] }): void;
retryItem?(args: { itemId: string }): void;
revealItemFeedback?(args: {
  itemId: string;
  feedback: "correctness" | "solution";
}): void;
hideItemFeedback?(args: { itemId: string }): void;
getTryProjection?(): TrySectionProjection | null;
```

`revealItemFeedback` / `hideItemFeedback` are host authority — a teacher-driven
"show the answer". They spend no Try and ignore the Try budget and `revealOn`,
because none of those bound a decision the host has already taken, and they work
on an item with no Try yet. `checkItem` scores the rendered item and records a Try, as the Check answer
button does, for a host that turns the button off with `policies.checkControl`.
`retryItem` is the learner action and stays
budget-respecting: an item with no Tries left keeps its feedback on screen.

`feedback` is stated rather than defaulted from the policy, because a reveal
under `feedback: "none"` would project nothing. It is recorded as
`ItemTryState.revealOverride` and governs the env projection until it is
withdrawn — including by a learner retry, so a forced solution does not silently
upgrade every later reveal on that item.

No new element surface. `getSectionController()` / `waitForSectionController()`
on every layout already return this handle, which is where `getSession`,
`applySession` and `updateItemSession` already live; forwarding six more methods
through layout → kernel → scaffold → base would be passthrough for nothing.

```ts
export interface TrySectionProjection {
  version: 1;
  enabled: boolean;
  policies: Record<string, ResolvedItemSessionControlPolicy>;
  states: Record<string, ItemTryState>;
  mastery: MasteryRollup;
}
```

The projection joins `SectionCompositionModel`, so it reaches layouts through
the `composition-changed` republish the runtime already performs on every
controller event. No new host-facing event channel is added.

The toolkit coalesces composition emits behind a revision key over section id,
current item, renderables and item sessions. Recording a Try changes none of
those, so Try state is part of the key. Without it the controller holds
correct state and the card never learns its feedback was revealed, a failure no
unit test observes; the browser coverage in the Test Plan pins it.

Three controller events join the existing union:

```ts
{ type: "item-try-recorded", itemId, canonicalItemId, tryCount, outcome, revealed, currentItemIndex, timestamp }
{ type: "item-feedback-reveal-changed", itemId, canonicalItemId, revealed, feedback?, tryCount, source: "learner" | "host", currentItemIndex, timestamp }
{ type: "section-mastery-changed", mastery, currentItemIndex, timestamp }
```

`item-feedback-reveal-changed` covers every reveal transition a Try did not cause — a
learner retry, a host reveal, a host withdrawal — with `source` naming which. A
Try that reveals reports through `item-try-recorded`, which carries its own
`revealed`.

`section-mastery-changed` emits on rollup change, matching how
`section-items-complete-changed` emits on completion change. A forced reveal never
emits it: showing an answer is not answering.

### Learner action route

The control lives in the item card. A toolkit capability cannot reach
`provideScore()` on the item player without a new bridge, and item session control
is delivery semantics rather than an accommodation or tool. The card owns the
control and the item player node, so it is the only place that can call
`provideScore()`. It reports the result rather than interpreting it:

```
card → pie-try-action (cross-boundary DOM event)
     → PieAssessmentToolkit listener
     → SectionControllerBinding
     → SectionController.recordTry / retryItem
     → controller change event → composition republish → card re-renders
```

`{ itemId, canonicalItemId?, action: "check" | "retry", outcomes?: unknown[] }`.
This is the route `pie-item-session-changed` and `pie-content-loaded` already
take; nothing new is invented for it.

## Compatibility

Additive over content without the policy. A section without `itemSessionControl`
delivers unchanged: the resolved policy is disabled, no projection is produced, no
control is rendered, and no env projection is applied. The 2026-11-06 rename
removed the `formative` names without aliases, so content authored with
`formative` delivers without the control and a session saved with a `formative`
slice restores with its Try state cleared, both silently.

This PRD does not change:

- PIE element runtime or controller contracts, beyond the optional
  `Env.revealCorrectResponse` an element may honour and may ignore;
- versioned `pie-*--version-*` tag names or any contract identifier;
- `pie-item-player` properties, events, or imperative methods — `env` forwards
  the new optional field like any other, and `provideScore()` is called, not
  modified, and keeps its `pie-item contract compatibility` exemption
  unchanged;
- existing section item-session propagation or completion behavior;
- `assessment-player` routing, submission, or rollup.

Existing persisted `SectionControllerSessionState` snapshots stay valid: the
`tries` slice is optional and its absence is indistinguishable from a
save made before Try state existed.

No compatibility shim is added. A `tries` slice with an unrecognized
`version` is rejected rather than normalized.

Every type member this adds is optional, `SectionCompositionModel.tries` and
the six `SectionControllerHandle` methods included, so anything else assembling a
composition model or supplying a controller — a host layout, an adapter, a test
double — omits what it does not use and absent reads as `null`. The one addition
no default covers is the widened `SectionControllerEvent` union: a host switching
exhaustively over `event.type` with no `default` gains three unhandled variants,
the ordinary cost of a producer adding events.

## Data Ownership And Host Responsibilities

PIE owns:

- the Try, Feedback Reveal, and Mastery vocabulary and its resolution order;
- correctness derivation from element outcomes, including the not-scorable case;
- the per-item env projection and its withdrawal on retry;
- the section-scoped state machine, its events, and its session slice;
- the control's rendering, keyboard behavior, and announcements.

Hosts own:

- whether item session control is enabled, and the policy values;
- durable persistence of the session snapshot;
- authorization — including whether a learner is permitted solutions;
- reporting, gradebooks, and any mapping of mastery into product records;
- authoring of the policy, which no PIE package supplies a UI for.

## Serialization And Versioning

`ItemTryState` and `TrySectionSlice` are persisted through
`SectionControllerSessionState.tries`.

- Version field: `version: 1` on both the slice and each item state.
- Validation owner: the `item-session-control` module in `players-shared`;
  `SectionController` calls it and never hand-parses.
- Unknown fields: dropped.
- Unknown item identifiers: dropped, matching how `normalizeApplySession`
  filters `itemSessions` against the section's canonical ids.
- Unknown version: the slice is rejected whole and delivery starts from a clean
  Try state. Item sessions in the same snapshot are unaffected — a
  Try slice version bump must not cost a learner their responses.
- Migration: none needed at version 1.

Round-trip fixtures cover: zero tries; one try with each of the four
correctness values; tries exhausted; revealed and then retried; `"unlimited"`
tries; a section mixing scorable and not-scorable items; and an unknown-version
slice beside valid item sessions.

## Accessibility

The control is the only new user-facing surface, and it must satisfy WCAG 2.2 AA:

- native `<button>`, in tab order, labeled with its action rather than the item;
- the outcome is announced through a polite live region that is present in the
  DOM before it has content, so the announcement is not lost (4.1.3);
- focus stays on the control across a check. Feedback appears above it and
  moving focus there would steal it mid-task; the live region carries the
  result instead. The control is therefore never disabled while a check is in
  flight: disabling the focused element moves focus to the document body, and a
  keyboard learner who pressed Enter would have to tab back to a control whose
  label had changed. `aria-busy` states the same thing without leaving the
  accessibility tree, and re-entry is dropped by the handler and by the reducer;
- correctness is never color alone — the announcement and the visible status
  both carry text (1.4.1);
- when tries are spent the control is removed rather than disabled, so no
  focusable element is left without an accessible explanation;
- the control is at least 24×24 CSS pixels (2.5.8) and paints only from `--pie-*`
  tokens, so it follows every base theme and color scheme;
- reveal changes the item to read-only through `mode: "evaluate"`. That is an
  element-owned rendering, and an element that leaves inputs enabled in evaluate
  mode is an element defect, not something the section compensates for.

## Standards Or Adapter Impact

The vocabulary is mappable onto QTI 3 so
[pie-qti](https://github.com/pie-framework/pie-qti) inherits it rather than
reinterpreting it:

| PIE | QTI 3 |
| --- | --- |
| `itemSessionControl.maxTries` | `qti-item-session-control@max-attempts` (`"unlimited"` ↔ `0`) |
| `itemSessionControl.feedback !== "none"` | `qti-item-session-control@show-feedback` |
| `itemSessionControl.feedback === "solution"` | `qti-item-session-control@show-solution` |
| `ItemTryState.tryCount` | item session `numAttempts` |
| `TryOutcome.correctness` | derived from `SCORE` / `MAX_SCORE`, not a QTI variable |
| (no field — revisiting a checked item is always available) | `qti-item-session-control@allow-review` |
| (no field — suspend/resume is always available) | `qti-item-session-control@allow-suspend` |

The authored policy takes QTI's name, `itemSessionControl`, because it carries
the same fields at the same two levels with the same resolution order. The
runtime keeps its own names because `attempt` is already taken at two levels in this
codebase — `TestAttemptSession` for the administration and
`TestAttemptItemSession.attemptCount` for session realization — and a third
`attempt` at the item level would be read as one of those. **Try** is
unambiguous and maps cleanly.

QTI's `allow-review` and `allow-suspend` get no PIE field because PIE makes
both unconditional. What locks editing after a check is the **Feedback
Reveal**, not a review gate, so a learner can revisit any item while the
session is open; and suspend/resume is what the section and assessment session
persistence layers do by default.

QTI's `allow-comment`, `allow-skipping`, and `validate-responses` are not
represented. There is no candidate-comment surface, no skip gate, and no
response-validation step to honor them with, and declaring fields PIE ignores
is worse than omitting them.

No conformance is claimed. The mapping table is for the adapter's benefit; the
adapter and its validation suite do not exist.

## Test Plan

- Policy resolution: defaults, section-only, item override per field, the
  `"on-final-try"` + `"unlimited"` coercion.
- Outcome aggregation: single scored, multiple scored averaging, partial credit,
  zero credit, no controller, mixed scored and unscored, `max` absent.
- Try-state reducer: first try, subsequent tries, exhaustion, retry clearing
  `revealed`, `firstCorrectTry` recorded once and not overwritten by a later
  incorrect try, `feedback: "none"` never revealing, `"on-final-try"` revealing
  only on the last try.
- Item view: `canCheck` / `canRetry` / `envOverride` across the state space.
- Mastery rollup: all mastered, none, partial, not-scorable excluded from the
  denominator, `scorableItems === 0` not complete, `averageTriesToMastery`.
- Session slice: round-trip fixtures above, unknown-id filtering,
  unknown-version rejection leaving item sessions intact.
- `SectionController`: try recorded and event emitted, mastery event on change
  only, projection present in the composition model, disabled sections producing
  no projection.
- View state: per-item env projection applied to the revealed item only, section
  env unchanged for its neighbors, projection withdrawn on retry;
  `revealCorrectResponse` `false` under `"correctness"` and `true` under
  `"solution"` whatever value the host's env set, except that `"correctness"`
  leaves it to an env whose `role` is `"instructor"`.
- Browser, against a real item player and the internal event route: the control
  renders only where the policy is enabled; a check reveals correctness on that
  item alone while its neighbors stay at the section env; a retry reopens it; a
  single-try item loses its control; `"correctness"` projects
  `revealCorrectResponse: false` and a retry withdraws it; `feedback:
  "solution"` projects the instructor role and `revealCorrectResponse: true`;
  `on-final-try` records a Try and reveals nothing until the
  last; the status region is polite and present before it has content; the
  control is operable by keyboard and keeps focus across a check; the mastery
  rollup reflects the Tries taken.

The pure module is covered by `packages/players-shared/tests/try-*.test.ts` and
`item-session-control-policy.test.ts`,
the controller and view state by `section-controller-tries.test.ts` and
`section-player-feedback-env.test.ts` in `packages/section-player/tests/`, and
the browser cases by `section-player-item-session-control.spec.ts` beside them.
What an element draws under each reveal is checked by
`local-esm-cdn/section-player-item-session-control-reveal.spec.ts`, which runs
outside CI against a built pie-elements-ng checkout that honours the field.
Run `bun run typecheck`, `bun run test` and the
[packaging](../../AGENTS.md#custom-element-import-and-packaging-boundaries) and
[toolkit boundary](../../AGENTS.md#monorepo-map) checks; Playwright-backed tests
run outside the sandbox
([Playwright and sandboxed execution](../../AGENTS.md#playwright-and-sandboxed-execution)).

## Rollout And Release Notes

Gated behind `itemSessionControl.enabled`, so content without the policy is
unaffected. Content authored with `formative` and sessions saved with a
`formative` slice move to `itemSessionControl` and `tries`. Integrator usage is in the section player's
[Item session control](../section-player/item-session-control.md).

## Open Questions

None.
