# PIE Players Domain Language

This context names concepts shared by PIE Players and its runtime hosts so
behavior and ownership can be discussed consistently.

## Core Language

**Runtime Host**:
The application that embeds PIE players and owns persistence, identity, policy and its own chrome.
_Avoid_: Client, wrapper, container

**Test Attempt Session**:
The toolkit's record of one learner's administration of one assessment, which the **Runtime Host** maps from and back to its backend's attempt payload.
_Avoid_: Attempt (unqualified), try

## Core Relationships

- A **Runtime Host** owns durable session storage. Without host persistence, the toolkit and the assessment player keep sessions in browser `localStorage`, and only for an attempt the host identified.
- A **Test Attempt Session** holds one item session per delivered item, and that item session's `attemptCount` counts how often the session was realized, never **Tries**.

## Loading Language

**Loading Strategy**:
Where the item player gets element code: `iife` from the **Bundle Host**, `esm` from **Browser Builds** on a CDN, `preloaded` from elements the **Runtime Host** registered itself.
_Avoid_: Player mode, bundle type

**Bundle Host**:
The PIE service that builds and serves IIFE bundles for any published element version, overridable through `loaderOptions.bundleHost`.
_Avoid_: Bundle service, proxy

**Browser Build**:
A package entry that runs in a browser without a bundler: an element's `./browser/*` entries, or a player's self-contained build.
_Avoid_: CDN build, UMD

## Loading Relationships

- An item player uses one **Loading Strategy** for every element in an item; `iife` is the default.
- The `esm` strategy needs a **Browser Build** of each element version, which only pie-elements-ng publishes.
- A **Browser Build** of a player bundles its runtime, so a page loading it needs no import map.

## Theme Language

**Theme Token**:
A `--pie-*` custom property whose meaning and ownership are recorded in the theme token registry.
_Avoid_: CSS variable, color variable

**Base Theme**:
The complete PIE light or dark token set selected by the `theme` setting, with `auto` selecting between them.
_Avoid_: Default palette, color scheme

**Theme Provider**:
A mapping from a runtime host's design-system values into PIE theme tokens.
_Avoid_: Theme, palette

**Built-in Color Scheme**:
A PIE-owned, complete accessibility palette that replaces every required participating color token. Optional component hooks continue to inherit from the provider when the built-in does not define them.
_Avoid_: Theme, partial overlay

**Registered Custom Scheme**:
A runtime-host-owned partial token overlay with registry metadata and picker discovery.
_Avoid_: Built-in scheme, CSS-only scheme

**CSS-only Scheme**:
A runtime-host-owned, best-effort scheme applied through `data-color-scheme` selectors without registration metadata or managed cascade precedence. It follows the normal cascade in a stylesheet-only integration; a selector competing with a mounted `<pie-theme>` needs `!important` to override its inline managed tokens.
_Avoid_: Registered custom scheme

**Default Scheme**:
The absence of a selected named color scheme, leaving the base theme and provider result in effect.
_Avoid_: Default color palette

**Requested Scheme**:
The color-scheme identifier selected by a runtime host or learner, retained even while no matching registered definition is available.
_Avoid_: Active palette, resolved scheme

**Resolved Scheme**:
The registered built-in or custom scheme currently supplying managed token values for a requested identifier.
_Avoid_: Requested scheme, CSS-only scheme

**Scheme Participation**:
A theme token's classification as required, optional, or excluded for built-in color schemes.
_Avoid_: Token support

**Scheme Preview**:
A picker swatch projected from a scheme resolved over PIE's canonical light Base Theme. It is catalog metadata, not a promise to mirror a host-specific provider or dark Base Theme.
_Avoid_: Authored preview colors, palette thumbnail metadata

**Explicit Theme Override**:
A runtime-host-supplied token value applied after the base theme, provider, and registered scheme.
_Avoid_: Provider value, scheme value

## Theme Relationships

[How theming works](docs/theming/how-theming-works.md#resolution-order) sets out the full resolution order.

- A **Base Theme** establishes the complete starting token set.
- A **Theme Provider** may replace tokens from the **Base Theme** with runtime-host design-system values.
- A selected **Built-in Color Scheme** replaces every required participating color token after provider resolution.
- A selected **Registered Custom Scheme** partially overlays the resolved tokens after provider resolution.
- An **Explicit Theme Override** has final precedence over the resolved registered theme values.
- A **CSS-only Scheme** remains available as a deliberate host CSS selector hook. It has normal cascade precedence in a stylesheet-only integration and needs `!important` when competing with a mounted `<pie-theme>`; a **Registered Custom Scheme** is the supported path for managed precedence and discovery.
- A built-in scheme identifier is reserved and cannot identify a **Registered Custom Scheme**.
- A **Requested Scheme** without a **Resolved Scheme** retains its identifier while managed rendering falls back to the base theme and provider result.
- A **Scheme Preview** is derived from the same canonical definitions that render the assessment and is never a separately authored palette.

## Theme Example dialogue

> **Dev:** "Does `default` select the light accessibility palette?"
> **Domain expert:** "No. The **Default Scheme** selects no named palette; the **Base Theme** still decides light or dark, then the **Theme Provider** may adapt it."

## Theme Flagged ambiguities

- "theme" previously referred to both light/dark selection and accessibility palettes — resolved: use **Base Theme** for light/dark and **Color Scheme** for a named accessibility palette.
- "custom scheme" previously covered both registered data and host CSS selectors — resolved: distinguish **Registered Custom Scheme** from **CSS-only Scheme**.
- "complete palette" does not mean every non-color token — completeness is defined by **Scheme Participation**.

## Item Session Control Language

**Try**:
One submitted-for-checking pass over a single item within a delivery session. `tryCount` counts them, `maxTries` bounds them.
_Avoid_: Attempt, submission, retry — "attempt" already names the **Test Attempt Session** and its item sessions' `attemptCount`.

**Try Outcome**:
The recorded result of one **Try**: a derived correctness value plus the aggregated points and denominator. Derived from element controller outcomes, never authored.
_Avoid_: Score, result

**Correctness**:
The four-valued outcome of a **Try** — correct, partial, incorrect, or unknown. `unknown` is the honest state for an item no loaded controller can score, such as one holding a rubric element.
_Avoid_: Correct/incorrect boolean, pass/fail

**Feedback Reveal**:
What a learner sees after a **Try**, expressed as the `env` PIE projects onto that one item: none, correctness (`mode: "evaluate"`, `role: "student"`, `revealCorrectResponse: false`), or solution (`role: "instructor"`, `revealCorrectResponse: true`). PIE selects the render mode; the element draws the feedback. Under correctness an element that honours `revealCorrectResponse` marks the learner's own response and shows nothing of the correct one; an element that does not shows its correct-answer view as under solution.
_Avoid_: Feedback UI, show answer

**Forced Reveal**:
A **Feedback Reveal** a runtime host imposed rather than the learner earned — a teacher-driven "show the answer". Spends no **Try**, ignores the **Try** budget, and states its own reveal level, which supersedes the **Item Session Control**'s until withdrawn.
_Avoid_: Override, unlock

**Item Session Control**:
The resolved per-item rule set — `enabled`, `maxTries`, `feedback`, `revealOn` — after built-in defaults, the section's `itemSessionControl`, and the item ref's override are merged in that order. Purpose-neutral: practice (formative) delivery is one use, post-test review and a multi-Try test are others.
_Avoid_: Formative policy, formative delivery, settings

**Mastery**:
The section-level rollup over **Try Outcomes**: how many items reached full credit and on which **Try**. Items whose **Correctness** is unknown are excluded from the denominator, not scored zero.
_Avoid_: Completion, progress, score

## Item Session Control Relationships

- An **Item Session Control** is resolved per item; the section supplies the default and the item ref overrides it field by field.
- A **Try** is item-scoped even when the item holds several interactions; there is no per-element **Try**.
- A **Try** produces exactly one **Try Outcome**, whose **Correctness** the section derives and never authors.
- A **Feedback Reveal** is withdrawn when a learner retries, returning the item to the section's own mode. A learner retry also clears a **Forced Reveal**, so the next earned reveal is back at the **Item Session Control**'s level.
- A **Forced Reveal** is bounded only by whether the item's **Item Session Control** is enabled at all; the **Try** budget constrains the learner, not the host that set it.
- **Mastery** is a rollup over **Try Outcomes** and is independent of item completion — an item can be complete and unmastered, or mastered and still editable.
- **Correctness** is the vocabulary a timed-media cue gate will be authored against; it is settled by item session control rather than by the cue contract.

## Timed Media Language

**Timed-Media Section**:
A section whose shared media timeline decides when its items are delivered. Named by `sectionType: "timed-media"`, which is a discriminator on data — the runtime host still picks the layout tag.
_Avoid_: Video section, video player, section variant, section flavor

**Media Stimulus**:
The passage whose PIE config mounts the media element, named by `timedMedia.stimulusRef`. A **Catalog Owner** like any passage, which is what keeps captions, transcripts and signed alternates on the accessibility-catalog rail.
_Avoid_: Media payload, video model — `timedMedia` carries no media of its own.

**Media Time Source**:
The `HTMLMediaElement`-shaped port through which a **Timed-Media Section** reaches media, and the only such route. A native media element satisfies it through a small adapter; a runtime host can supply its own implementation for a player PIE knows nothing about.
_Avoid_: Video API, player handle

**Media Capability**:
What a **Media Time Source** reports it can actually do — `canPause`, `canRestrictSeeking`. Declared by the adapter, never assumed by the section.
_Avoid_: Feature flag, player support

**Cue**:
A window on the media timeline that activates one or more of the section's item refs, spelled as a `MediaFragmentRange` beside the asset. A point cue omits `endSeconds`.
_Avoid_: Timestamp, marker, bookmark

**Cue Activation**:
What a **Cue** does when playback reaches it: `reveal` shows its items, `gate` also holds playback, `metadata` records state and shows nothing.
_Avoid_: Trigger, event

**Gate Condition**:
The condition over delivery state that releases a `gate` **Cue** — `responded`, or one of the **Correctness** values item session control settles. `responded` reads item completion rather than **Try** state.
_Avoid_: Unlock rule, pass condition

**Enforced Policy**:
A playback policy the attached **Media Time Source** has the **Media Capability** to carry out, so it really holds.
_Avoid_: Hard lock

**Advisory Policy**:
The same policy where the capability is missing: cues still fire and state is still recorded, the learner is asked rather than stopped, and the gap is reported as a recoverable framework warning.
_Avoid_: Soft lock, best effort — the point is that the degradation is *stated*, not that it is lenient.

**Aggregate Completion**:
The **Timed-Media Section**'s roll-up of three separate facts: every required **Cue** complete, every item complete, and — where the policy requires it — the media played to its end.
_Avoid_: Section complete, progress

## Timed Media Relationships

- A **Timed-Media Section** has exactly one **Media Stimulus**, and resolution of `stimulusRef` is validated rather than assumed: a section carrying cues with no resolvable stimulus is malformed, because the alternative is cues that silently never fire.
- A **Cue** names item refs of its own section; a cue timeline is never reusable across sections, while a **Media Stimulus** is, through `passageVId`.
- An item no **Cue** names is delivered normally. The timeline sequences what it names and nothing else.
- **Cue** visits and item reveals are monotonic: seeking backwards does not withdraw a question the learner has already seen, and a released **Gate Condition** stays released so a retry cannot re-trap a learner mid-playback.
- A **Gate Condition** over **Correctness** requires the items it names to enable item session control with unlimited **Tries**; anything else is a checkpoint a learner could become unable to pass.
- An **Advisory Policy** is a fact about the attached **Media Time Source**, not about the authoring. The same section is enforced on a native element and advisory behind an embed that only reports time.
- **Aggregate Completion** is independent of **Mastery**: a section can be complete with every answer wrong.

## Tool Surface Language

**Tool Surface**:
A host-owned, named slot that registered capabilities may fill outside a toolbar. The slot defines where content is rendered, not which capability renders there.
_Avoid_: Tool, capability region

**Tool Surface Host**:
The PIE-owned module that discovers capabilities registered for a **Tool Surface** and owns their eligibility resolution, catalog invalidation, lazy loading, mounting, synchronization, and teardown.
_Avoid_: Surface component, tool renderer

**Content Surface**:
A **Tool Surface** scoped to an item or passage. It can resolve a capability's authored-content dependency from that owner's immutable **Catalog Owner Snapshot**.
_Avoid_: Item-only surface

**Section Surface**:
A **Tool Surface** scoped to the section runtime. It has no item or passage catalog owner context, so it cannot resolve an authored-content dependency.
_Avoid_: Content surface

**Tool Surface Failure**:
A failure in one capability's resolution, loading, rendering, synchronization, or teardown. It is isolated to that capability and reported as a recoverable framework warning; it never changes assessment readiness or blocks other content.
_Avoid_: Runtime failure, assessment error

**Catalog Owner**:
One mounted item or passage whose entity-root, extracted, and model catalogs are registered as a single resolver-owned transaction.
_Avoid_: Catalog source, raw entity

**Catalog Owner View**:
The resolver-bound interface for one **Catalog Owner**. It supplies current immutable snapshots and owner-filtered change observation; it does not expose traversal or capability semantics.
_Avoid_: Scoped resolver

**Catalog Owner Snapshot**:
An immutable, deterministic sequence of the catalog cards visible to one **Catalog Owner** after resolver-owned traversal and precedence. Capabilities interpret their own card types from this snapshot.
_Avoid_: Catalog registry, entity catalogs

**Packaged Capability Composition**:
The PIE-owned composition module that binds each packaged registration to its
element delivery, lazy-loader bootstrap sets, placement and toolbar ordering,
and explicit universal-support policy, then projects the stable public
registries, maps and presets.
_Avoid_: Default tool list, loader catalog

## Tool Surface Relationships

- `content-lead` and `content-media` are **Content Surfaces** with different geometry.
- `section-overlay` is a **Section Surface**.
- The **Tool Surface Host** owns capability lifecycle behavior shared by all three surfaces.
- The catalog resolver owns entity traversal, owner scoping, registration precedence, and owner-filtered observation; capabilities receive only a **Catalog Owner Snapshot**.
- Lead, docked, and overlay geometry remain adapters over the **Tool Surface Host** interface.
- A surface name belongs to the host; a registered capability declares which surfaces it can fill.
- A **Tool Surface Failure** may omit or preserve one capability depending on lifecycle phase, but never blocks the assessment or another capability.
- The **Packaged Capability Composition** validates PIE-authored relationships
  strictly before release, while host selection remains fail-soft: unknown
  selected ids do not prevent known packaged capabilities from registering.
- Universal support membership is explicit program policy inside the
  **Packaged Capability Composition**; it is validated against registrations but
  never derived from registration membership.

## Tool Policy Language

**Support Id**:
The id a policy input names a capability by. It is the `toolId` of the registered tool it governs, camelCased from the AfA PNP 3.0 term where AfA names the capability.
_Avoid_: Feature name, AfA term

**Placement**:
The host's `tools.placement` list of the tools a toolbar level may show. Only placement puts a tool on a toolbar.
_Avoid_: Enablement, grant

**Grant**:
A policy input admitting a capability for the learner: a profile support, a **Requirement**, or a test-administration override set to `true`. On a toolbar it protects a placed tool from the registry's relevance filter.
_Avoid_: Enable, placement

**Activation At Start**:
A profile's `activateAtInit` entry: a **Grant** whose tool a toolbar turns on the first time it renders the tool's button in a scope. A block clears it.
_Avoid_: Autostart, default-on

**Requirement**:
A **Grant** that is a mandate, from an item's or the district's `requiredTools`. The entry carries `required`, and a host gate that keeps it off every toolbar raises `tool-policy.requiredToolBlocked`.
_Avoid_: Default tool, always-on

**Block**:
A policy input withdrawing a capability: a district block, a test-administration override set to `false`, an item restriction, or a profile prohibition. Among the policy inputs, only a block removes a placed tool.
_Avoid_: Hide, restriction (for the whole set)

**Tool Parameters**:
`toolParameters`, keyed by **Support Id**: the profile's entry, then the assessment's, then the item's on the item's own scope, merged key by key with the later layer winning. They reach a capability whatever the PNP verdict; a host denial drops them.
_Avoid_: Tool config, provider config

**PNP Enforcement**:
Whether a toolbar decision applies the policy inputs: `"on"`, `"off"`, or auto-mode, which turns it on where the bound assessment or the decision's item carries policy material. Feature decisions apply the inputs whatever the mode.
_Avoid_: PNP mode, strict mode

**Feature Decision**:
`decideFeaturePolicy`'s verdict on one **Support Id** for a capability that renders as its own surface. It reads no **Placement**; host `tools.policy` gates still apply.
_Avoid_: Tool decision, toolbar decision

## Tool Policy Relationships

- **Placement** decides which tools a toolbar can show; policy then removes **Blocks** and marks **Grants**. A **Grant** never adds an unplaced tool.
- Precedence, highest first: district block, `false` override, item restriction, profile prohibition, `true` override, item **Requirement**, district **Requirement**, profile support.
- Item settings reach only decisions scoped to that item: its own toolbar and the **Feature Decisions** its content asks with the item's scope.
- **Tool Parameters** reach every entry policy shows, whatever the PNP verdict and the **PNP Enforcement** mode.
