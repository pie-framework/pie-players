# Architecture Decision Records

One file per decision that is hard to reverse, surprising without its context, or
a genuine trade-off between named alternatives. Everything else belongs in a PRD
(what to build), an architecture note (how a subsystem works), or a commit
message (why this change).

A decision earns a record when a reader who finds the code later would otherwise
ask "why not the obvious thing?" and have nowhere to look.

Records are edited in place rather than frozen: a record that reality or a later
decision corrects is updated to state the decision as it now stands. Numbering is
permanent, so a reference to a record never breaks. An edit keeps its provenance:
a partial correction gains a dated `Update` section, and a `Read with:` line under
the status names each update and what it changes, so a reader who stops early
still learns what moved. A record replaced by a different decision gains a
`Superseded by` line pointing at the replacement.

Numbering is sequential from `0001`. The filename is
`NNNN-<kebab-case-decision>.md`.

## Record shape

A record opens with a numbered title, a `Status: <word>, YYYY-MM-DD` line in the
[PRD status vocabulary](../prds/README.md#status-vocabulary), an `Owner:` line and
any `Read with:` line. The body sections, in order, are `Decision`, `Constraint`,
`Supporting reason` (or `Supporting reasons`), `Rejected alternatives`,
`Trade-off`, `Consequences`, a dated `History` or `Outcome` section once reality
reports back on the decision, and dated `Update` sections after that. A section
that carries nothing is dropped.

## What qualifies

The quoted decisions below illustrate each kind. They are examples, and most have
no record of their own.

- **Architectural shape.** "Hosts compose delivery from the section player and the
  assessment toolkit; the assessment player is a reference assembly over the same
  runtimes, not a separate copied runtime stack."
- **Integration patterns between contracts.** "Tool policy decisions flow
  through the assessment toolkit contract rather than direct tool-package
  imports."
- **Technology choices that carry lock-in.** Custom-element packaging strategy,
  Svelte runes patterns, persisted session shape, release tooling — the choices
  that are expensive to unwind.
- **Boundary and scope decisions.** "PIE owns runtime projections; hosts own
  durable persistence, identity, policy, reporting, and standards certification
  unless an adapter PRD says otherwise." The explicit no-s are as valuable as
  the yes-s.
- **Deliberate deviations from the obvious path.** "We keep versioned
  `pie-*--version-*` tags in authored markup because custom elements cannot be
  redefined." Anything a reasonable reader might otherwise simplify away.
- **Constraints not visible in the code.** "All publishable packages release in
  lockstep as patch bumps."
- **Rejected alternatives whose rejection is non-obvious.** Normalizing model
  IDs, importing package source from a consumer, splitting package versions
  independently — record why each lost.

## Records

- [`0001-formative-delivery-before-timed-media.md`](./0001-formative-delivery-before-timed-media.md) — item session control ships before timed media, so cue policy composes with Try state instead of inventing a weaker gate
- [`0002-provider-contracts-are-not-parameterized-by-config.md`](./0002-provider-contracts-are-not-parameterized-by-config.md) — a config type parameter in argument position is neutralized by method bivariance, so provider contracts take none and adapters narrow in their own method signatures
- [`0003-elements-read-accessibility-settings-from-a-host-neutral-context.md`](./0003-elements-read-accessibility-settings-from-a-host-neutral-context.md) — elements request the student's accessibility settings through a `context-request` context any host can provide, so no element depends on the toolkit
- [`0004-screen-reader-use-is-a-profile-support-that-withholds-read-aloud.md`](./0004-screen-reader-use-is-a-profile-support-that-withholds-read-aloud.md) — screen-reader use comes from the profile as `screenReader`, never from detection, and withholds PIE's read-aloud and self-starting audio while markup stays the same for every student
- [`0005-the-player-sets-the-idle-save-delay-through-a-host-neutral-context.md`](./0005-the-player-sets-the-idle-save-delay-through-a-host-neutral-context.md) — a response editor takes its idle-save delay from `sessionCommitContext`, which the player provides, so the delay is delivery policy the host sets once and the item model carries none
- [`0006-players-shared-supports-more-than-one-copy-per-page.md`](./0006-players-shared-supports-more-than-one-copy-per-page.md) — a page may carry several `players-shared` copies at different versions; state they must agree on is keyed on the page by `Symbol.for` or kept on the element, module state stays per copy, and no copy warns about another
- [`0007-item-and-passage-toolbars-render-inside-their-card.md`](./0007-item-and-passage-toolbars-render-inside-their-card.md) — a card's toolbar renders in its card, as a header bar or a trailing rail by `card-toolbar-position`; out-of-card rendering and merging into the section toolbar are rejected, so a one-item section shows two adjacent rails
