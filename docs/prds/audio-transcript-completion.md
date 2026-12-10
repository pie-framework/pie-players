# Audio Completion Under The Transcript Accommodation

Status: Draft, 2026-12-08

Owner: PIE Players maintainers

This PRD covers what remains for the audio transcript accommodation to serve
adaptive early-literacy delivery, the first program to need it on PIE. The
transcript itself is specified and shipped by the [Audio Accommodations
PRD](./audio-accommodations.md), which stays the authority for the card, its
resolution and its rendering. This PRD adds one contract: a learner granted
`transcript` is not held on an item until its prompt audio has played. It also
records, per layer, what already works for that program, so a host or content owner
can see what they still owe. It is for maintainers of the toolkit's feature policy
and the item player, and for host and content owners.

Related architecture:

- [Audio Accommodations](./audio-accommodations.md) — the `transcript` card,
  `visibility`, owner-scope resolution, the `content-lead` surface and print
- [Audio Autoplay Policy](./audio-autoplay-policy.md) — `autoplayAudio`, the first
  item feature; this PRD is the second
- [Item Feature Decisions](../architecture/item-feature-decisions.md) — the decide,
  publish, apply path this PRD reuses
- [ADR 0004](../adr/0004-screen-reader-use-is-a-profile-support-that-withholds-read-aloud.md) —
  `TOOLKIT_SUPPORT_CONFLICTS`, the table a profile support withholds a feature through
- [Sign Language (ASL) Support](./sign-language-asl-support.md) — the precedent for an
  item-level catalog alternate
- [PNP Configuration Guide](../../packages/assessment-toolkit/docs/PNP_CONFIGURATION.md#precedence) —
  the eight-level precedence

## Problem

An audio transcript is a toolkit accommodation in the same way as ASL: the host
grants a support id in the learner's profile, and the content has to carry the
alternate. Everything between those two ends ships today. What does not is the
interaction with audio completion.

`completeAudioEnabled` makes an element report `complete: true` only after its
prompt audio has played to the end. On the PIE installation serving the early-
literacy program, 203 of the 223 items that carry a transcript card set it (latest
versions, read 2026-12-08). Host S shows its advance control only on `complete`. A
deaf learner granted the transcript reads the prompt and answers, then has to play
audio they cannot hear before they can move on.

The program's current Learnosity delivery does not do this: its play-before-advance
requirement is off for a learner with the transcript accommodation. PIE has no
equivalent, so moving the program to PIE regresses the accommodation.

`mc-populated-blank` has an `audioComplete` property a host can set to skip the
wait. It belongs to one element, so a host would have to know which elements carry
the gate and set each one, and the decision would stay outside policy, where the
PNP debugger cannot show it. That is the defect the Audio Accommodations PRD removed
for the transcript itself.

### Current Coverage

What an early-literacy deployment needs, layer by layer. "Works" is checked against
code or data on the date of this PRD.

| Layer | State | Authority |
| --- | --- | --- |
| Host configuration | Works in PIE: add `transcript` to `personalNeedsProfile.supports`. No placement, no toolbar button and no package import, because the capability ships in the packaged registry. Signing differs: its host also registers `@pie-players/pie-tool-sign-language`. Host S's profile mapping has no `transcript` row and its launch payload no flag for it, though the launch already knows the learner's transcript accommodation. | [Audio Accommodations](./audio-accommodations.md#contract-shape); [tool registry](../../packages/assessment-toolkit/docs/TOOL_REGISTRY.md) |
| PNP mapping | Works: AfA PNP 3.0 `transcript` is the PIE support id, no translation. The program's transcript accommodation maps onto it one to one. | [PNP Configuration](../../packages/assessment-toolkit/docs/PNP_CONFIGURATION.md) |
| Content model | Works: a `transcript` catalog card on the model, `visibility` `onGrant` for construct-sensitive layouts and `always` for `inline_sentence`. The Learnosity transform in the PIE API backend emits it from `audio_transcript` and from an inline audio player's `metadata.transcript`, and a backfill command converts stored items. | [Audio Accommodations](./audio-accommodations.md#contract-shape) |
| Content coverage | On the installation serving the program, 223 `mc-populated-blank` items carry a card at their latest version: 222 `onGrant`, 1 `always`. 34 more carry prompt audio and no transcript text at all. | Content owners; see [Open Questions](#open-questions) |
| Rendering | Works in the section player (item and passage cards) and the print player, as a labeled region on the `content-lead` surface above the card body. Host S renders each item as a one-item section in the splitpane layout, so it reaches this surface. Hosts mounting `pie-item-player` without a section player get no transcript. | [Audio Accommodations](./audio-accommodations.md#rendering-on-the-content-lead-surface) |
| Placement | Item-granular: above the item, before the element's own audio control. Adjacency to that control is an open question of the Audio Accommodations PRD and still needs the requirement owner's answer. | [Audio Accommodations](./audio-accommodations.md#open-questions) |
| Audio completion | Gap: this PRD. | [Contract Shape](#contract-shape) |
| Print | Outstanding in pie-elements-ng: `mc-populated-blank` print still renders the legacy `audioTranscript` field, which all 223 carded items there still carry, so a granted print shows the transcript twice. | [Audio Accommodations](./audio-accommodations.md) |
| Timed media | Separate: a video stimulus renders its own transcript from its media model, and a `transcript` card on a stimulus passage resolves like any passage card. The early-literacy program does not use timed media. | [Timed Media Section Contract](./timed-media-section-contract.md) |

## Goals

- A learner granted `transcript` completes an item on its response alone, in every
  host that delivers through `<pie-item-scope>`, section player or item player.
- The release is a policy decision, visible in the PNP debugger and subject to the
  same host gates and precedence as every feature.
- No element change: the release reaches every element version that reads
  `completeAudioEnabled`.

## Non-Goals

- Changing the transcript card, its resolution or its rendering.
- Holding autoplay for a transcript learner. A hard-of-hearing learner may still use
  the audio, and autoplay keeps its own policy.
- A force-listen gate, which the Audio Accommodations PRD places with section-player
  progression control.
- Requiring audio completion by policy. The feature only releases an authored gate.
- Host-side work: Host S's profile row, its launch passing the flag, and content
  production. [Data Ownership](#data-ownership-and-host-responsibilities) lists it.

## Package And Export Ownership

- Owning package: `@pie-players/pie-assessment-toolkit` for the feature id, its entry
  in `ITEM_PLAYER_FEATURE_IDS` and the `TOOLKIT_SUPPORT_CONFLICTS` row;
  `@pie-players/pie-item-player` for the applier in `ITEM_FEATURE_APPLIERS`.
- Public export path: none new. `itemFeatureDecisionsContext` and
  `feature-decision-applied` in `@pie-players/pie-context` carry the decision, and
  `tools.policy.allowed` and `tools.policy.blocked` accept the new id.
- Consuming packages: section-player and any host's item player under
  `<pie-item-scope>`; the PNP debugger shows the decision.
- Runtime environment: browser.

## Contract Shape

```ts
// Documentation sketch only.

// @pie-players/pie-assessment-toolkit, runtime/item-feature-decisions.ts
export const ITEM_PLAYER_FEATURE_IDS = ["autoplayAudio", "completeAudio"] as const;

// @pie-players/pie-assessment-toolkit, services/support-conflicts.ts
export const TOOLKIT_SUPPORT_CONFLICTS: readonly SupportConflict[] = [
  { support: "screenReader", withholds: ["textToSpeech", "autoplayAudio"] },
  { support: "transcript", withholds: ["completeAudio"] },
];
```

`completeAudio` is the feature carried by the model field `completeAudioEnabled`,
named after it as `autoplayAudio` is after `autoplayAudioEnabled`.

### Decision

`ToolPolicyEngine.decideFeature("completeAudio", scope)` runs the autoplay table
unchanged with the feature id substituted. Held means the gate is off: the item
completes on its response. A `transcript` support that resolves enabled holds the
feature at precedence 4 as `support-conflict`, so a test-administration, item or
district requirement at levels 5 to 7 cannot reimpose the gate on a transcript
learner. A block at levels 0 to 3 turns the gate off for every learner in its scope,
so `tools.policy.blocked: ["completeAudio"]` is how a host drops it everywhere.
Feature decisions ignore `pnpEnforcement`.

The release follows the grant, whatever the item carries. The program's Learnosity
delivery does the same, and a learner who cannot hear the audio gains nothing from playing an
item that has no transcript.

### Applier

The `completeAudio` applier writes only a hold:

- **Held.** Writes `completeAudioEnabled: false` on every model, and on every direct
  child object of a model that declares the field, so EBSR's parts receive it.
- **Enabled or no decision.** Writes nothing; the authored value applies.

Turning completion off is safe on every element version: the element completes as an
item authored without the gate does. So the hold writes the existing field, and no
`completeAudioHeld` field or element release is needed, unlike `autoplayAudioHeld`.

Everything else is the shared path: the write applies in `view` mode and never in
`author` mode, on initial load, on a decision change and after a backend model
refresh; the `loadConfig` no-op guard includes the effective value; the applier
declares no markup rule. The item player dispatches `feature-decision-applied` with
`featureId: "completeAudio"`, and `overrode: "authored"` when a model's authored value
was `true`.

A decision change mid-item re-enters the load, as for autoplay: sessions commit and
the item remounts. A grant arriving after the learner answered completes the item on
remount from the restored response.

## Compatibility

- **PIE element runtime contract.** No new field. The item player writes
  `completeAudioEnabled`, which elements already read.
- **`pie-item-player` events.** `feature-decision-applied` gains a `featureId` value.
  A host that switches on `featureId` and treats unknown ids as errors must accept it.
- **Host gates.** A host that sets a non-empty `tools.policy.allowed` and omits
  `completeAudio` holds the gate for every learner on upgrade, as the allowlist does
  for every feature. No recorded host sets an allowlist.
- **Section and assessment state.** `complete` is reported earlier for granted
  learners. Persisted session data is untouched.

Versioned tag names, contract attributes and `pie-item-player` properties are
untouched.

## Data Ownership And Host Responsibilities

PIE owns the feature id, the decision, the applier and the event.

Hosts own:

- **Granting `transcript`.** For Host S, a profile-mapping row that adds
  `transcript` to `personalNeedsProfile.supports` with no placement, and its launch
  sending the learner's transcript accommodation in the payload that feeds it. The PIE side needs nothing more from them: the packaged registry
  already renders the card.
- **Which learners have the accommodation**, and which programs offer it. The launch
  offers it for the early-literacy program only today; see
  [Open Questions](#open-questions).
- **Transcript text**, its review, and coverage of the item pool.

## Serialization And Versioning

No persisted or wire-facing data. The decision is runtime context; the model write
is per delivery and never saved.

## Accessibility

- **WCAG 2.2 SC 1.2.1 Audio-only (Level A).** The transcript is the text alternative
  for prerecorded audio. It is offered as an accommodation, since for
  construct-sensitive items the audio is the content measured; the Audio
  Accommodations PRD records that trade-off and its `visibility` split.
- **Operability for the accommodated learner.** A learner granted the alternative can
  finish the item without the medium it replaces. That is this PRD's contract.
- **Reading order, labeling and language** (SC 1.3.2, 2.4.6, 3.1.2) are met by the
  shipped region: a labeled `section` before the item, with the card's BCP 47 `lang`.
  Revealing it does not move focus.
- **Reflow and text spacing** (SC 1.4.10, 1.4.12): the region is in document flow at
  card width. The theming WCAG matrix records the `content-lead` surface.
- Nothing in this PRD adds a control or a focus change.

## Standards Or Adapter Impact

`transcript` is an AfA PNP 3.0 term. Audio completion has no standards token, as
autoplay has none. No adapter consumes the decision, and no conformance is claimed.

## Test Plan

- Toolkit: `decideFeature("completeAudio", ...)` holds under a `transcript` grant as
  `support-conflict`; precedence 0 to 3 blocks still hold; item `requiredTools` and
  `toolOverrides.completeAudio === true` do not override the hold; the allowlist
  omission holds; `<pie-item-scope>` publishes the id and omits it at `rule: "none"`.
- Item player: the applier writes `completeAudioEnabled: false` on top-level models and
  EBSR parts in `view` mode, nothing in `author` mode, nothing on an enabled decision,
  re-applies after a backend refresh, and dispatches `feature-decision-applied` with
  `overrode: "authored"`.
- Section player, Playwright: a granted learner on an `mc-populated-blank` item with
  `completeAudioEnabled: true` reaches `complete: true` after selecting an answer
  without playing audio, and sees the transcript region; an ungranted learner stays
  incomplete until the audio ends.

Commands:

```sh
bun run typecheck
bun run test
bun run check:source-exports
bun run check:consumer-boundaries
```

Playwright-backed tests run outside the sandbox.

## Rollout And Release Notes

- Changeset required: yes, patch under fixed lockstep versioning, for the toolkit and the item player.
- Migration notes: none for hosts without an allowlist. A host granting `transcript`
  gets the release with no further configuration.
- Documentation: the [item feature decisions](../architecture/item-feature-decisions.md)
  contract table, the PNP debugger's feature list, and the
  [audio autoplay PRD](./audio-autoplay-policy.md) precedence table generalized to name
  both features.
- Release risk: low. The failure direction is an item completing early for a learner
  wrongly granted `transcript`, which a wrong grant already causes by showing the text.

## Open Questions

- **Which programs offer it?** The state program also needs transcripts on its reading
  and math assessments, whose items are native Learnosity question types carrying the
  text on an inline audio player's `metadata.transcript`. The transform already reads
  that attribute; content tooling to write it is tracked separately. The launch offers
  the accommodation for the early-literacy program only, so it has to extend to those
  programs, and their items' `completeAudioEnabled` use decides whether this PRD's
  release matters there too. Product.
- **Does the release follow the grant or the card?** This PRD releases on the grant, as
  the Learnosity delivery does today. The alternative releases only where a transcript renders, which
  keeps the gate for a granted learner on an item with no transcript. Product.
- **Do the 34 uncarded audio items need transcripts?** 13 are
  `inline_sentence`, whose sentence is on screen; the rest are `token_sequence`,
  `audio_blank_only` and `stimulus_image_blank` items whose models carry no
  transcript text. Content.
- **Is item-granular placement acceptable?** Carried from the Audio Accommodations PRD
  and unanswered there; the state program's requirement owner decides.
- **Is `support-conflict` the right rule name?** The transcript grant releases a gate
  rather than conflicting with another support, and the toolkit raises
  `tool-policy.supportConflict` for each hold that overrode a setting, so a transcript
  learner in the early-literacy program would raise one per item. Either the diagnostic is
  accepted as the audit trail, or the row gains a rule of its own that raises none.
  Maintainers.
