# Consumer API dependencies

A scratch pad of which `@pie-players` surfaces downstream hosts actually touch,
so a proposed change can be checked against real usage before it ships. It
answers one question: *if I change this, who breaks?*

This is not a contract. The contract is the code and the files cited per row.
The pad records observed usage at a point in time and goes stale; refresh it as
described at the end.

Consumers are identified by integration shape, not by repository, product, or
ticket. This repository is public and the hosts are not, so nothing here names
them, quotes their code, or records their endpoints, config keys, tenants, or
business logic. Keep it that way when editing. The label-to-checkout mapping
lives per-machine in the gitignored `.claude/consumer-checkouts.local.json`; the
`consumer-dependency-audit` skill reads it, and asks for anything missing.

Last verified against consumer checkouts and this repo's `develop` line:
**2026-09-26** for every row of all four hosts, re-derived from each checkout
and checked against `origin/develop` the same day. Host P's rows come from the
branch of that checkout that carries its `@pie-players` dependency; its main
line still runs the predecessor player with the same listeners. The dated
assessments below record when each change was first checked; the rows they
touch now carry this date.

Host M was added on **2026-10-02**, derived from its checkout and checked against
`origin/develop` the same day; its rows carry that date. Its checkout is
uncommitted work on its default branch.

Host B was added on **2026-10-13**, derived from its checkout the same day. It
depends on no `@pie-players` package yet. Its profile records the legacy PIE
surface it renders through, so a design aimed at it can be checked for fit
before it migrates.

Host C was added on **2026-10-13**, derived from its checkout and checked against
`origin/develop` the same day; its rows carry that date. It is the first host on
the `1.0.0-beta` line.

Host S was added on **2026-10-16**, derived from its checkout and checked against
`origin/develop` the same day; its rows carry that date. They come from the
feature branch of that checkout that carries its `@pie-players` dependency; its
main line still renders through the predecessor player. It is the first
client-facing host on the section player's `preloaded` strategy, and the first
to put the section player and a preloaded build on one page.

The theme-token rows were re-derived on their own once before, on 2026-08-28,
when the light Base Theme's `--pie-background` became opaque; that sweep found
the Host A token set one entry shorter than recorded.

The 2026-09-05 `--pie-surface` admission was checked against the recorded theme
rows and the current in-repo resolver, registry, stylesheet, and TTS consumers.
It adds a canonical required token; it removes or renames no recorded host hook.
Neither Host V nor Host A's recorded overrides includes this name, so answer
pools that read it and inline TTS panels now inherit a palette value in place of
their fallback. Host R's stylesheet/managed-theme integration gains the registry
entry and resolved values. Existing `variables` and stylesheet-only override
precedence is covered by local browser tests. This is an impact assessment, not
a downstream refresh: those checkouts remain unavailable and all row
verification dates above remain unchanged.

The 2026-11-17 "raised surface link text" relationship (`--pie-tertiary` on
`--pie-surface`, 4.5:1) was checked against the recorded theme rows. It adds,
removes or renames no token; it moves one value in two built-in schemes, Black
on Rose (`#990044` to `#82003a`) and Black on Violet (`#4a1259` to `#330d3f`).
Host R's `[data-color-scheme]` rule maps `--pie-tertiary` onto its own palette
(see theme tokens below), so that slot of its chrome repaints darker under those
two schemes. No other recorded host sets or reads the name directly. Both values only
darken against light pages and surfaces, so every recorded pair gains contrast.
This is an impact assessment, not a downstream refresh: all row verification
dates above remain unchanged.

The 2026-10-02 scoping of `components.css` to `[data-pie-content]`, the root each
player renders content into, was checked against all four checkouts. Host V's
`@scope` root is an ancestor of `pie-item-player`, so its copy still matches and
still keeps the player's copy out. Hosts A and P render authored content only
through players. Host R renders authored item and passage markup in its own
components, outside any player; those got content styles only on a page where a
player had installed the sheet globally, and get none until the host marks their
containers with `data-pie-content`. Host R's own `.table` markup stops picking up
the sheet's rules. The same day `player-error` gained `recoverable`; Host P exits
on every `player-error`, and can now stay on the three recoverable codes without a
change being required. The pie-theme provider registry became page-wide; each
host loads one copy, so none sees a difference. Row verification dates are
unchanged.

On 2026-10-05 the rules whose selector requires a KDS class, MathJax output or a
legacy content class went back to applying document-wide, so authored markup an
element portals to `<body>`, such as inline-dropdown choices, keeps them. Hosts A
and P get those rules on portaled menus again. Host R's own authored-markup
components get them again on any page where a player has installed the sheet,
with or without `data-pie-content`; its `.table` and heading markup stays
outside the sheet. Hosts V and M are unchanged: their copies sit inside `@scope`,
which still bounds every rule to the scope root. Row verification dates are
unchanged.

On 2026-11-08 the legacy content classes that are common words (`.abs`,
`.variable`, `.whole`, `.noprint`, `.passage-title`, `.numbered-paragraph` and the
rest of the list in `packages/theme/tests/content-styles-confinement.test.ts`)
went back inside `[data-pie-content]`; only `kds-*`, `Kds*`, `mjx-*`, `TEX-*` and
`.frac` match page-wide. Authored markup an element portals to `<body>` keeps the
KDS, MathJax and fraction rules and loses the others, which reaches Hosts A and P
only for a portaled menu whose choices carry one of those classes. Hosts V and M
are unchanged under `@scope`. Host R's own authored-markup components lose the
same rules unless their container carries `data-pie-content`. `pie-item-summary`
marks its prompt, options, answers, stem and figures with it, so the item list's
summaries keep them. The item player and
the print player now adopt the stylesheet into a host's ShadowRoot, so content a
host mounts there is styled where it was not; a root that supplies its own copy,
and a document with `data-pie-content-styles="host"`, are left alone. The CSS
highlight names the toolkit registers became `pie-tts-word`, `pie-tts-sentence`
and `pie-annotation-<colour>`; no checkout names one in a rule or in
`CSS.highlights`, and Host A and Host P set only the `--pie-tts-*` properties,
which are unchanged. The NDS icon button loads on first use under `ndsIcons`, so
Host A, the one host that sets `nds-icons`, gets its toolbar, inline TTS and
scroll-hint buttons one import later than before: plain buttons render until the
tag registers, then the NDS buttons replace them. Row verification dates are
unchanged.

On 2026-10-06 MathJax's fonts and speech, from
`@pie-element/shared-math-rendering-mathjax` 0.1.3, load from the file URLs or the
asset root `registerPreloadedElements` takes as `math.assetUrls` and
`math.assetRoot`, checked against the recorded rows and every host's checkout,
none of which reads `mathjax/load.js`, `startMathRendering` or the asset options.
Hosts V and A run the `iife` strategy, where the legacy renderer typesets and the
item player's own MathJax never loads. Host P and Host R's preloaded-package view
load a generated package whose `index.js` lists every file under its
`mathjax/npm/` in `math.assetUrls`. The generator no longer ships `mathjax/load.js`
or the page MathJax it started, and refuses elements on an adapter before 0.1.3,
so a set config pinning such elements stops building until it moves; packages
already published are unchanged. Host R's `esm` branch gives the player's MathJax
the element CDN's npm root. Host M registers neither, so the player's own markup
math renders without web fonts or speech once it takes the release; its element
is on an earlier adapter and keeps loading from jsDelivr. Row verification dates
are unchanged.

On 2026-10-06 the `.table` family stopped applying to layout tables, those
carrying `.table-no-border` or `role="presentation"`, and `.table.lrn_width_auto`
went back to `width: auto`. Host P renders migrated content whose layout tables
it showed bare under the legacy player; it now shows them bare again, with no
rule above the first row and no cell padding pushing tiles apart. Bordered data
tables keep the grid. Hosts V and M see the same once their copies come from a
release carrying the change; Host A gets it through the player's copy. A host
whose content carries none of these classes sees no difference. The same day the
`.pie-image-scroll` wrapper went from `display: block` to `inline-block`: every
host rendering content through a player had each image on a line of its own,
which stacked rows of images into columns and added a line to every image
choice, and gets them back in the line. An image laid out as a block, by an
element or by a host stylesheet resetting `img` to `display: block`, gets a
block wrapper, carrying `pie-image-scroll-block`, so no gap opens below it.
Row verification dates are unchanged.

On 2026-10-07 read-aloud, its highlighting and the annotation toolbar started
reaching content rendered into open shadow roots, and read-aloud started speaking
in the content language: the nearest `lang` inside the shell, else the new
`content-language` input, else `en-US`. Checked against the recorded rows and
the checkouts of Hosts A and R, the two that render the toolkit. The annotation
toolbar now opens only for a selection inside a card's content region, so Host R,
the one host placing `annotationToolbar`, no longer gets it for a selection in a
card's header, lead surfaces or media region. Host A reads aloud through the
server backend, whose request language stays the one its provider config names.
The browser voice, which only Host R reaches, speaks the content language: en-US
unless content markup or a host names another, where before it followed the
browser's language. Math control names take the same content language, where
before they took the nearest `lang` up to the page's. Row verification dates are
unchanged.

On 2026-10-08 an item's policy settings (`requiredTools`, `restrictedTools`,
`toolParameters`) started reaching section delivery. They arrive on
`<pie-item-scope>` `settings`, which the section player fills from each item ref,
and govern only that item's own toolbar; a tool placed on a section or assessment
toolbar ignores them, and the toolkit raises `tool-policy.itemSettingNotApplied`
for it. Before, nothing set the toolkit's `currentItemRef`, so Host A, which
delivers through the section player, applied no item settings; it now applies any
its items carry. `currentItemRef` and `updateCurrentItemRef` are removed. The same
change applies `toolOverrides` as documented, withholds a tool whose module fails
to load and reports `tool-module-load`, and has the PNP debugger edit only the
bound assessment's profile. Checked against the checkouts of Hosts A, M, P, R and
V: none names `currentItemRef`, `updateCurrentItemRef` or `toolOverrides`, and
Host R's `decideFeaturePolicy(id)` and `onPolicyChange` calls keep working under
the optional scope and the new `"item-settings"` change reason. A section's own
`personalNeedsProfile` stays unread by policy, now as documented. Row
verification dates are unchanged.

On 2026-10-08 the section-player layout elements gained an optional `assessment`
property, forwarded to the coordinator the toolkit builds, and a section carrying
`personalNeedsProfile` now logs one warning per element saying policy reads the
profile from the assessment. The toolkit coordinator logs `unknownSupportId` and
`requiredToolBlocked` once per code and tool, feature decisions carry
`diagnostics`, `unknownSupportId` covers every policy list, and the PNP
debugger shows the decisions' diagnostics and the coordinator's enforcement
override. `AssessmentSettings` and `ItemSettings` lose their index signatures and
`toolConfigs.textToSpeech` its typed shape. Checked against the checkouts of Hosts
A, M, P, R and V, each scan reaching `@pie-players` imports: none names
`AssessmentSettings`, `ItemSettings`, `toolConfigs`, `pnpEnforcement` or the
render context's `granted`. Host R alone puts a profile on the section, on its
section preview, playground and demo routes; those profiles granted nothing before
and now log the warning, and its playground keeps binding the assessment through
`updateAssessment`. Host R's PNP debugger mount keeps its props. A `true`
`toolOverrides` entry now ranks below an item's `restrictedTools` and the
profile's `prohibitedSupports`, which raise `tool-policy.overrideBlocked` when
they withdraw it, and a prohibition outranks item and district requirements; no
checkout names `toolOverrides` or `prohibitedSupports`. Row verification dates
are unchanged.

On 2026-10-08 the annotation toolbar's read-aloud started reading spoken cards: a
`data-catalog-idref` node the selection holds whole reads its card, from the
cards the selection's shell registered and then the assessment's, as tts-inline
reads it. A selection holding part of a node still reads the selected text.
Host R, the one host placing `annotationToolbar`, hears authored cards for such
selections where it heard their visible text. The same change keeps the read
button focused while it reads: since v0.3.68 it disabled itself, which moved
focus out of the strip and dismissed it, stopping the read a frame after it
started, so Host R's annotation read-aloud is heard in full again. Checked
against the recorded rows and the checkouts of Hosts A and R; neither calls
`speakRange` or passes the internal `ignoreCatalogs` speak option, which is
removed. Row verification dates are unchanged.

Also on 2026-10-08 the toolkit's TTS service took one read-aloud entry,
`speak(target, options)`, which reads a DOM range or element; `speak(text)` and
`speakRange` are removed, and `dispose()` is added, which the coordinator's own
dispose calls. Checked against the checkouts of Hosts A, M, P, R and V: Host A
calls only `ttsService.stop()`, and no host calls `speak` or `speakRange` or
imports `SpeakOptions`. The server backend now sends the language a read names,
except that a `lang_id` the host sets wins on the custom transport; Hosts A and
R both read aloud over that transport with `lang_id` set, so their requests are
unchanged. Row verification dates are unchanged.

Also on 2026-10-08 a pause or stop issued while a read loads started holding:
before, the read began once its audio arrived. Media started during loading now
pauses the read, as it pauses one already sounding. A word spanning several
text nodes highlights whole, through the one word-highlight path:
`HighlightCoordinator.highlightTTSWord` takes the word's ranges, where it took a
text node and offsets. `ITTSProviderImplementation.updateSettings` is required.
The TTS settings panel picks its automatic, recommended and preview browser
voices for the runtime context's content language, as the reader does, else the
browser's language; Host R, the one host mounting the panel, names no content
language, so its panel offers the voices it did. Read-aloud's providers, tool
provider and settings panel log only under `PIE_TTS_DEBUG`. The server backend's
backend-call telemetry names the tool `textToSpeech`, as the toolkit's does,
where it named it `tts`. Checked against the checkouts of Hosts A, M, P, R and
V: none implements a TTS provider, constructs `TTSToolProvider`, whose features
are now its speech provider's, calls `updateSettings`, `highlightTTSWord` or
`pauseTtsForMediaAudio`, or reads backend-call telemetry, and Host A calls only
`ttsService.stop()`, which still ends a loading read. Row verification dates are
unchanged.

Also on 2026-10-08 each section-player input took one tier. `nds-icons`,
`locale` and `tool-config-strictness` are layout attributes only; `assessmentId`,
the three callbacks and tool config are `runtime` keys only, so the layouts no
longer take `assessment-id` or the callback properties, and the toolkit reads PNP
enforcement from `tools.pnpEnforcement` alone. The layouts lost
`selectComposition`, `selectNavigation` and `selectReadiness` and the
readiness-phase types; `getSnapshot()` and `pie-stage-change` stay. The section
player keeps the root, `./browser`, the splitpane subpath and its contract,
policies and item-section entries; the vertical, tabbed and inner component
subpaths go, with the layout-contract constants and `SECTION_PLAYER_PUBLIC_EVENTS`.
`ToolkitCoordinatorApi` lost `getServiceBundle`, `getInitStatus`, `isToolEnabled`
and the resolver-registration methods, and requires `onReadyChange`. Read-aloud
names a server provider as `backend: "server"` with `serverProvider`, and the
`settings` nesting is no longer read. Checked against the checkouts of Hosts A,
M, P, R and V: Host A already carries its assessment id in `runtime`, passes
`nds-icons` as an attribute, imports the splitpane subpath and reads aloud
through `backend: "server"` with `serverProvider: "custom"`, so it is unaffected.
Host R's `assessment-id` mounts and vertical-subpath import were moved to
`runtime.assessmentId` and the root entry in its repository the same day. No host
names any other removed surface. Row verification dates are unchanged.

On 2026-10-09 `TTSService.stop()` started closing an open `<pie-tool-tts-inline>`
panel: a stop releases the read's owner, and the inline tool closes when its read
loses its owner. A read that ends on its own keeps the owner and the panel.
`requestControlHandoff` and its handoff event are removed. The TTS contracts lost
the surfaces nothing reads: provider `isPlaying`, `isPaused`, `providerName` and
`version`; the `TTSProviderCapabilities` fields other than
`supportsWordBoundary`, `defaultHighlightMode`, `supportsSSML` and
`maxTextLength`; `ToolProviderApi.getCapabilities` and
`ToolProviderCapabilities`; `StandardTTSConfig` and `TTSConfigExtensions`, folded
into `TTSConfig`; the `TtsServiceApi` state getters and wiring methods;
`HighlightCoordinatorApi.highlightRange`, `isSupported` and `clearHighlights`,
replaced by `clearTTSWord`; and the `ensureTTSReady` argument.
`mathTokenHighlighting` moved from `TTSConfig` to the toolkit's TTS config.
Checked against the checkouts of Hosts A, M, P, R and V, each scan reaching
`@pie-players` imports: no host names a removed surface or implements a TTS
provider. Host A calls `ttsService.stop()` before navigation and when hiding the
section player, so an inline panel open at that point now closes. Row
verification dates are unchanged.

Also on 2026-10-09 `validateEndpoint` left the TTS settings and the server
provider's config: `endpointValidationMode` alone picks the probe, `none` when
unset on the provider and `voices` on a toolkit `server` backend, so a host
setting neither probes as before. `resolveTTSRuntimeSettings` resolves
`layoutMode`, which removes `resolveTTSLayoutMode` and `normalizeTTSLayoutMode`,
and `TTSHostToolbarLayout` lost its constant `mount`. `speedRate` is typed by
`SpeedRateBucket` from `pie-tts`, the custom transport's `providerOptions` keys
are typed under an index signature, and `TOOL_ACTIVE_CHANGE_EVENT` names the
tool active-change event on `tools/registration`. Checked against the checkouts
of Hosts A, M, P, R and V, each scan reaching `@pie-players` imports, and Host
A's and Host P's feature branches: no host names a removed surface. Hosts A and R
set `endpointValidationMode: "none"` and `speedRate: "medium"`, both still valid,
and Host R's `providerOptions` still type-check. Row verification dates are
unchanged.

Also on 2026-10-09 the TTS settings panel dropped its `adapters` prop and its
component-mode provider tabs, with their `apply-request` and `preview-request`
events. Custom provider entries lost `mode`, the apply result lost `message`, the
preview result lost `note`, and the provider context lost `toolkitCoordinator`.
The entry shape ships as `CustomProviderDescriptor` and its member types, and the
panel's `.d.ts` imports nothing from the toolkit. Apply now awaits the
coordinator's `ensureTTSReady()` and keeps the panel open with an error when the
backend fails to start. The Google voice-type and gender filters stay in panel
storage and leave the applied config, and the Polly `engine`, `sampleRate` and
`format` apply at the config's top level alone. Checked against the checkouts of
Hosts A, M, P, R and V, each scan reaching `@pie-players` imports, and Host A's
and Host P's feature branches: only Host R mounts the panel. Its SC entry
still sets `mode` and an apply `message`, which the panel ignores, and builds the
entry untyped, so nothing fails to compile; importing the type would make both
excess properties. Row verification dates are unchanged.

Also on 2026-10-09 `tool-policy.unknownSupportId` moved off the toolbar and
feature decisions onto the policy engine's resolved inputs
(`getPolicyInputs().diagnostics`). It is computed once per change to the
assessment, an item's settings or the registry's tools, whatever the PNP
enforcement, and the coordinator reports it through `onPolicyDiagnostic` at that
change, so registering a tool the profile names clears it and emits an
`"inputs"` change. The resolved inputs gained `assessmentExpected`, which the
PNP debugger reads with the placement in place of the coordinator's config.
`PnpPolicyResult.unmappedSupportIds` is removed. Checked against the checkouts of
Hosts A, M, P, R and V, each scan reaching `@pie-players` imports, and Host A's
and Host P's feature branches: no host reads a decision's diagnostics, the
resolved inputs or the policy-engine subpath. Host R re-reads its feature
decisions on every `onPolicyChange`, which now also fires on such a registration,
and its PNP debugger mount keeps its props. Row verification dates are unchanged.

Also on 2026-10-09 a provider's `onPlaybackStart` takes an optional
`TTSPlaybackStart` from `pie-tts`, saying whether the audio that started carries
word boundaries, and a server response without speech marks highlights by
sentence. `<pie-tool-tts-inline>` lost its `language` property and speaks the
runtime context's content language, as the annotation toolbar's read-aloud does.
`PollyServerProvider` and `GoogleCloudTTSProvider` gained a protected
`createClient`. Checked against the checkouts of Hosts A, M, P, R and V, each
scan reaching `@pie-players` imports, and Host P's feature branches: no host
implements a TTS provider, sets `language` on the inline tool or a toolbar, or
subclasses a server provider. Host A declares `tts-server-polly` and imports
nothing from it, and Host R's inline-tool mounts set no language. Row
verification dates are unchanged.

Also on 2026-10-09 the section-player layouts' `element-preload-retry` and
`element-preload-error` events started bubbling and crossing shadow boundaries,
as the player's other events do; they were dispatched on the layout element
alone, with the same detail. The toolkit keys a section's controller by
`section-id`, else the section's `identifier`, else an id named after its
`assessment-id`, which is what the layout's stage chain keys by; it used to fall
back to its coordinator's id, which for a coordinator the toolkit builds without
an `assessment-id` is generated. A toolkit that unmounts on a coordinator the
host passes, or an outer toolkit lends, disposes the controller of every section
it bound; it used to dispose only the current section's. Checked against the
checkouts of Hosts A, M, P, R and V, each scan reaching `@pie-players` imports,
and Host P's feature branch: no host listens for either preload event or passes
its own coordinator, and Host A's sections carry identifiers. The
section-controller reads above were corrected the same day. Row verification
dates are unchanged.

Also on 2026-10-09 the toolbar and the inline read-aloud tool stopped linking
Google Fonts' Roboto. The NDS button links `ui.renaissance.com`'s Roboto when the
page links no stylesheet whose URL contains `Roboto`, and its link was in place
first on every page that renders one, so the Google link was never added; that
CDN serves the font files to Renaissance origins only. `toolkit-ready` firing
for every section the toolkit initializes, ahead of `section-ready`, is now
documented as the contract. Checked against the checkouts of Hosts A, M, P, R and
V, each scan reaching `@pie-players` imports, and Host P's feature branch: Host A
alone sets `nds-icons`, links no Roboto or Font Awesome stylesheet and serves from
a Renaissance origin, so its buttons keep the Roboto and Font Awesome Free they
load today. Row verification dates are unchanged.

On 2026-12-08 `ServerTTSProvider` gained `speakSegments`, so a word-mode read
reaches the server in as few requests as its transport allows. On the custom
transport a read's segments share a request of up to 3000 characters, the first
up to 500 spoken ones, with each structural pause a `<break time="…ms"/>` and
`&` and `<` escaped; the pie transport still requests each segment, fetching the
next while one plays, because its servers apply rate and pitch to plain text
only. `TTSPlaybackStart` gained an optional `planRange`, the plan offsets a
playback voices, which the toolkit highlights when that playback has no speech
marks. Checked against the checkouts of Hosts A, C, P, R and V and Host S's story
branch, each scan reaching `@pie-players` imports; Host M's checkout holds no
source on its current branch. No host implements a TTS provider or reads a
playback start. Hosts A, R and S set the custom transport, so their requests now
carry break tags and escaped text: Host R's endpoint hands the text to
`tts-server-sc`, whose 3000-character limit the requests stay within, and Host
A's and Host S's hand it through their own backend to the same service. Row
verification dates are unchanged.

The 2026-09-17 session-commit change was checked against the
recorded rows rather than re-derived from the checkouts. It renames and removes
nothing: `pie-item-player` gains one opt-in property, `session-snapshot`, one
event, `session-snapshot-available`, and two methods,
`commitPendingElementSessions()` and `getPendingSessionSnapshot()`, none of which
appears in any recorded host's property, event or method set; the section-player
layout and item-shell custom elements keep their tag names, attribute names, and
prop types unchanged. `SectionControllerHandle` gains one optional method,
`setPendingSessionCommit`, which a host-built controller may leave
unimplemented.

What every recorded `session-changed` consumer does see is one additional event
at a commit boundary — a player being rebuilt, a section swap, item navigation,
`persist()`, and the page going hidden — carrying the response an element had
coalesced and not yet announced. `pie-item-player`'s own `session-changed` marks
it with `detail.sessionCommitReason`. Since 2026-09-27 the section player's
channels carry the same marker: the item shell's `item-session-changed`, the
toolkit's `session-changed`, and the coordinator's `item-session-data-changed`
and `item-session-meta-changed`, which also carry `sectionId`. Until then none
of them marked a commit. Hosts that persist off that event fire-and-forget,
Host R among them, therefore save data they previously lost silently. The
marker and the section id are additive fields, and nothing is announced that
the host has already been told. This is an impact assessment, not a downstream
refresh: all row verification dates above remain unchanged.

Three consumer-side requirements follow, none of which any recorded row
currently satisfies:

- A host that **re-pushes `config` or re-renders in response to
  `session-changed`** now receives that event at boundaries where it did not
  before. During implementation this fed back through the demo host and
  discarded an item that was mid-load. Such a host should ignore an event
  carrying `detail.sessionCommitReason`: the commit reports a response the host
  is about to lose, it does not ask for a reload.
- A host supplying its own `backend.delivery.client` receives
  `context.requestOptions.keepalive` on the unload-path save and has to forward
  it to `fetch`. Unforwarded, that save is an ordinary request the browser may
  drop as the document goes away, which is the case the flag exists for.
- A host that **moves its navigation state on `item-session-data-changed`**
  gets the response for the item being left before its own navigation runs,
  when that navigation follows focus leaving the player: a click on or a key
  press in the host's own controls. The item player delivers every pending
  announcement on `focusout`, ahead of the click or key, as an ordinary event
  with no `sessionCommitReason`, and the section switch that follows then
  commits nothing for that item. Host A's handler moves its current item to the
  event's item, which is why the order matters to it. A navigation that does
  not move focus - a timer, or a shortcut handled while the editor keeps focus -
  still receives the commit afterwards: such a handler should leave navigation
  state alone for an event carrying `sessionCommitReason`, or call `persist()`
  before dispatching its own navigation. `sectionId` names the section the item
  belongs to. For a section switch Host A already does the latter: it persists
  the outgoing section before it hands the player the next one, so the switch's
  own commit finds nothing pending. Without that persist the outgoing item would
  arrive after Host A has moved to the next section, where its handler does not
  find it.

A host **migrating off `<pie-player>`** keeps its session read. On
`<pie-player>` the `session` property was live: `findOrAddSession` pushed each
element's entry into the host's own `session.data` array and the element
mutated that entry in place. `<pie-item-player>` owns its session in
`ItemController`, so it projects onto the host's container instead — an entry
per model at `load-complete`, then each change written into that entry before
the event — which holds the same read. The array and the entry objects keep
their identity, and entries this player did not produce are left alone, so a
section-level container stays intact. `detail.session` remains the
authoritative payload. The divergence was observed on a delivery host's item
wrapper during its move to `@pie-players/pie-preloaded-player`, on plain
`multiple-choice`, before the projection existed.

A host that **unmounts `<pie-item-player>` itself** and persists from a
`document`-level listener gets nothing from the player's own destroy: a custom
element only learns it was removed once detached, so the event reaches the
player element and the player's own save, and no further. Those hosts call
`commitPendingElementSessions()` before unmounting. No recorded host unmounts
the player this way; Host R replaces `config` instead, which is covered.

The Host R refresh replaced rows that had passed from unverified to wrong. Its
theme fork is gone: it declares no `--pie-*` value, imports `tokens.css`, and
drives one document-scoped `<pie-theme>` whose resolver supplies every scheme
token. So is its registry `override` chain, its diagnostic-code branch, and the
`listPieColorSchemes()` migration debt. `disposeSectionController`,
`pie-stage-change`, `ToolRegistry.getAllTools`, `decideFeaturePolicy`, a
ten-property `pie-item-player` surface, five debugger custom-element prop sets
and a host-served dictionary wire contract are new. Each section below carries
its own detail.

A duplication sweep checked four public surfaces — the toolkit's
`DesmosCalculatorProvider`, the two TTS config shapes, `AuthoringValidationResult`,
and the `highlighter` capability id — against all three checkouts on 2026-08-18,
and recorded them below. That was a targeted lookup rather than a re-derivation, so
it does not advance the verification date; every other row still carries its
earlier one.

Content stylesheet delivery was re-checked against all three checkouts on
2026-08-19: the installing code shipped in the `0.3.61` tarball even though its
changelog entry sits under `0.3.62`, so `0.3.61` is the threshold a host is
above or below; Host A has since dropped its build-config `components.css`
entry and its dead `pie-theme-daisyui` dependency, moving it out of the
duplicate-load state into the healthy one; and Host A and Host R both now
resolve `^0.3.68` rather than
the ranges previously recorded. This was a targeted correction of that one
surface, not a full re-derivation, so it does not advance the verification
date either.

The Tool Surface Host refactor updated the in-repo contract notes without a new
consumer-checkout refresh at the time. It preserves the client-facing
section-player tag hierarchy and CSS hooks recorded below. The additive
`ToolRegistry.onRegistryChange` method and `FrameworkErrorKind: "tool-surface"`
member are called by no host — re-derived for Host R on 2026-08-19, and still
absent there. `register` keeps its signature and Host R is now its only caller;
`override` and unregister have no caller in any checkout.

The owner-aware catalog refactor was assessed against the recorded rows rather
than a checkout. Host A's inline TTS still uses the same `data-catalog-idref`
lookup, scoped context, direct resolver path, and fallback behavior. No recorded
host imports the removed catalog-collection helper or constructs
`ToolContentDependencyContext`; those are capability authoring surfaces. Root
`ToolkitCoordinator`, resolver, registry, runtime, and custom-element signatures
observed below remain unchanged.

The theming pass that routed the content stylesheet, the vendored NDS button
palette and the remaining tool chrome through canonical tokens was assessed
against the recorded rows, not against a fresh consumer-checkout refresh, and
does not advance the verification date. It changes values behind existing token
names; no token name, selector, `dist` filename, custom-element tag, attribute
or prop type changed, and content-style delivery is untouched. Host A keeps
owning the tool-shell header through
`--pie-section-player-card-header-background`, which the change only reads as
before. The surfaces it newly makes theme-sensitive — `--pie-text`,
`--pie-white`, `--pie-background-dark`, `--pie-primary`, `--pie-border`,
`--pie-border-dark`, `--pie-button-active-bg`, `--pie-button-focus-outline` —
are not in Host A's set list, so they resolve from the active theme there. See
the two sections below for what a host sees.

Three fixes assessed against the recorded rows rather than a fresh checkout
refresh, and none advances the verification date. `tools.policy.blocked` now
decides feature-scoped capabilities as well as placed ones, which is additive: no
recorded host lists a capability there, and it is what a host writes to decline
the default-granted audio transcript without adopting the composition package —
the alternative was constructing a registry, which only Host R does. The card
title selector moves from `h2` to `:is(h1, h2, h3, h4, h5, h6)` at identical
specificity, so a host rule that overrides the title still wins; the default DOM
is unchanged, and the fix only shows for a host that drives
`base-heading-level`, which none does today. The eliminated-choice dim moves from
`.pie-answer-eliminator-eliminated-fallback` to
`[data-pie-answer-eliminated="true"]`, so it reaches the CSS Highlight API path
too. Hosts A and V both load `components.css`; neither styles those hooks and the
answer eliminator is placed in neither delivery.

The answer eliminator's toggle rework was assessed on 2026-11-17 against Host S's
branch and the Host A, P, R and V checkouts, and does not advance the
verification date. It removes `button-alignment` (`buttonAlignment`), the
`--pie-answer-eliminator-toggle-color` token and the `aria-disabled` an
eliminated choice's container carried, moves the dim from the container to the
content, and adds `cross` to `strategy`. No host source sets the attribute, the
token or a strategy, or styles an eliminator hook. Host S places the eliminator
through the toolbar, which set `button-alignment="inline"`: the in-flow placement
every toggle now takes. Its learners see the restyled toggle. It reads the
`--pie-button-*` tokens through the same chain as the inline tool triggers, so
Host S's colour-scheme reset of `--pie-button-bg`, `--pie-button-color`,
`--pie-button-border` and `--pie-button-background-color` reaches it, and
`--pie-tool-trigger-active-*`, which Host S does not set. That reset does not
hand back `--pie-primary` or `--pie-white`, so a pressed toggle keeps the Base
Theme's colours there, legible but off-scheme. The rework also draws the
`strikethrough` strike as SVG marks in the container, in place of the CSS
highlight, the `.pie-answer-eliminator-eliminated-fallback` class, the
`span.pie-answer-eliminator-image-strike` wrapper and the math-strike classes;
those names appear only in the player builds Hosts A, P and S vendor. Host A's
tools branch is the one checkout that places the eliminator with `nds-icons`. Its
reset hands back `--pie-button-bg` and `--pie-button-color`, which the NDS
toggle's fill and glyph take through the palette bridge. Host C places no
eliminator, and Host M's checkout holds only a build.

The answer eliminator's opt-in masking mode was assessed on 2026-12-10 against
every recorded checkout, Hosts P and S on their preloaded-player branches, and
does not advance the verification date. It adds `hatch` to `strategy`, an
`interaction` attribute (`toggle` by default, `masking` for the masking mode), the
`interaction` key and the `hatch` value on `ToolParameterMap.answerEliminator`, and
`components.css` rules that match only the new `pie-answer-eliminator-hatched`
classes, the `pie-answer-eliminator-hatch` layer, the
`pie-answer-eliminator-toggle--cover` toggle and the
`data-pie-answer-eliminator-cover` container attribute. No host source sets
`strategy`, `interaction` or eliminator tool parameters, reads
`ToolParameterMap`, or styles an eliminator hook. Hosts R and S place the
eliminator and keep the default strikethrough toggle unchanged.

The answer eliminator's tracking with the tool off and its withheld masking mode
were assessed on 2026-12-14 against every recorded checkout, Hosts P and S on their
preloaded-player branches, and do not advance the verification date. A tool that
mounts off now restores and blocks its item's stored eliminations, so a learner
returning to an item finds them still struck: Hosts R and S place the eliminator
through the toolbar with the default toggle interaction, and their learners now see
struck choices kept, each with the toggle that restores it. The element adds a
reflected `data-available` attribute and a non-bubbling
`pie-answer-eliminator-availability-change` event, the choice contract gains an
optional `setEliminatedText` and the element contract an optional
`pieSupportMode`, and the masking cover's hover rule in `components.css` no longer
matches a focused cover. No host source reads the new names, supplies eliminator
choices or styles an eliminator hook.

Keyboard annotation was assessed on 2026-12-10 against every recorded checkout,
Hosts P and S on their preloaded-player branches, and does not advance the
verification date. Item toolbars now render a `selection-gateway` tool's button,
and `annotationToolbar`'s button starts keyboard annotation in its toolbar's
content region, so Hosts R and S, the two placing `annotationToolbar`, gain an
Annotate button on each item and passage toolbar the tool is placed on. Both
render through the section player, which mounts the gateway the button needs. The
toolkit adds `KEYBOARD_SELECTION_REQUEST_EVENT`, `KEYBOARD_SELECTION_CHANGE_EVENT`,
`KEYBOARD_SELECTION_ATTRIBUTE`, the `KeyboardSelectionDetail` type and the
`flatTreeParentElement` and `walkFlatTree` exports, and `filterToolIdsByActivation`
accepts a list of activations. No host source registers a selection gateway of its
own, calls `renderToolbar` or `filterToolIdsByActivation`, or names the new events
or attribute. In Safari the strip no longer closes when Shift+F10 moves focus into
it. The same change has an item toolbar button take focus when a pointer presses
it, as WebKit does not, so on Hosts A, C, R and S in Safari closing a tool's window
returns focus to its button, where it went to the page before. No host source
reads which element holds focus after a toolbar press. Their section players' scroll
hint also no longer covers a control that keyboard focus scrolls to the bottom of
the items pane: the pane scrolls it clear, which moves the pane on that focus
change. The
reading panel of `<pie-tool-tts-inline>`, when the space beside its button is too
narrow for it, now opens above the button where below would leave the viewport,
and pins to the viewport's bottom over the button where neither holds it. That
reaches Hosts A, C and R, which place `textToSpeech`, on narrow or magnified
cards, and Host R more often, as the Annotate button narrows that space.

On 2026-11-17 the section player's `./browser` build began exporting
`SECTION_PLAYER_PREFERRED_TOOL_PLACEMENT` and
`createUniversalPersonalNeedsProfile`, and `pie-theme` began exporting
`PIE_THEME_CONTRAST_RELATIONSHIPS` with its `ThemeContrastRelationship` type.
All three are additions, checked against every checkout the same day as a
targeted lookup, so it does not advance the verification date. Host R is the one
host that reads their equivalents: it builds its tool registry from the
`./browser` build it loads by version, takes the universal profile from its npm
install of the loaders, and keeps local copies of the placement preset and of the
contrast pairs. Each now has an export in the release it loads; see Consumer-side
defects.

The dictionary capabilities and the selection door onto them reach one consumer,
found on the Host R re-derivation: that host serves a dictionary endpoint in the
shape `pie-tool-dictionary` reads, so the lookup wire contract is API to it. See
**Host-served endpoint contracts** below. Neither client-facing checkout mentions
either capability.

Host V depends on the item player and the theme only, neither of which the change
touches. Host A places one capability at item scope plus read-aloud when its
profile asks; it supplies no section-level placement, and core's placement default
is empty, so the two new capabilities cannot appear there — and it does not depend
on the selection gateway package at all, so the gateway's new host-supplied action
list and its post-action dismissal latch are unreachable for it. The four additive
`ToolkitCoordinator` request methods and the three new type exports are called by
no recorded host; Host R holds a coordinator instance rather than implementing the
interface, so widening it is not a break there either.

A review pass over the same work narrowed the coordinator surface and changed three
defaults, none of which reaches a recorded host. The four request methods became
optional on the coordinator interface, which only widens what a host-supplied
coordinator may be. Request resolution now falls back off section scope to any
level hosting the capability, which can only find a target where none was found
before; no recorded host places either new capability, and the fallback cannot
redirect a request that already resolved. Endpoint lookups now carry the session
cookie instead of omitting credentials, and refuse plain `http:` picture URLs — both
inside the two new packages, which no recorded host depends on. The shared
term-lookup module those packages now use is a new subpath on
`pie-players-shared`; existing entry points are untouched.

Desmos calculator configuration ownership moved to the adapter package, checked
against all three checkouts as a targeted lookup rather than a re-derivation, so
it does not advance the verification date. `DesmosCalculatorConfig` left
`@pie-players/pie-calculator` and the toolkit's `./tools/client` subpath, the
`desmos` field left the base `CalculatorProviderConfig`, and all of it now lives
on `@pie-players/pie-calculator-desmos` alongside a new
`DesmosCalculatorProviderConfig`. `CalculatorProvider` stays un-parameterized and
its `initialize` gained an optional `CalculatorProviderInit`, matching
`ITTSProvider` in `pie-tts`. No checkout imports any
calculator type: both hosts that show a calculator declare their own
`CalculatorType` union, and the two offering Desmos pass it an auth fetcher and
nothing else.

The `desmos` option bag and the `apiKey`/`proxyEndpoint` fields on
`DesmosCalculatorSettings` (then `DesmosCalculatorConfig`) have since been
deleted, re-checked against all three
checkouts on 2026-08-27 as a targeted lookup. Vendor options are `settings` only,
and `DesmosCalculatorProviderConfig` is now `CalculatorProviderConfig` with
`settings` narrowed to `DesmosCalculatorSettings`. No checkout passes `desmos`,
names either type, or sets a credential in a config bag, so all three removals
are source breaks with no source to break. Host A configures Desmos through
`provider.runtime.authFetcher` alone. Host R passes it the same way, on its playground and
section-preview mounts.

The open-source Cortex calculator is additive and was assessed against the
recorded calculator rows rather than a fresh consumer-checkout refresh, so it
does not advance the verification date. It adds three packages, the
`calculator-cortex` selection id, `CortexToolProvider`, and two provider-specific
custom-element tags. Its concrete provider configuration additionally exposes
package-owned message overrides, direction control, and six graph-series theme
hooks; these are additive surfaces on the same new package. No recorded host
names that id or imports those packages.
The existing generic `pie-tool-calculator` tag, `calculator` tool id, attributes,
properties, provider-neutral calculator contracts, and no-config Desmos default
remain unchanged. Ownership of the generic tag's registration moves from the
Desmos-named package to the shared calculator package; the Desmos package keeps a
compatibility entry that imports that same guarded registration, so the runtime
surface observed by Host A and Host R does not change.

`pie-default-tool-loaders` has since dropped its dependency on the Desmos
package, which it stopped importing with that move. Checked against all four
checkouts on 2026-09-25 as a targeted lookup, so it does not advance the
verification date: Hosts A and R both declare the package directly, so neither
install changes. Host R imports it for the registration side effect; Host A
imports it nowhere and takes the element from the section player's packaged
loaders. Hosts V and P neither name it nor install the loaders.

The three calculator engines have since moved from optional peers of the toolkit
to dependencies of `pie-default-tool-loaders`, whose calculator adapters now hold
the only import of each. `CortexToolProvider`, `DesmosToolProvider` and
`GeoGebraToolProvider` left the toolkit's `./tools/internal` subpath with them.
Checked against all four checkouts on 2026-09-25 as a targeted lookup, so it does
not advance the verification date: no checkout imports an adapter or that
subpath. Host A installs all three engines and aliases the Cortex one to a local
stub by package name, so its installs are now redundant and the alias still keeps
the engine out; a scratch build with its configuration came out the same size.
Host R declares only the Desmos engine and selects no other provider, so its Vite
build replaced the other two with modules that throw when loaded. After its next
install they are real lazy chunks it never fetches, and its install grows by the
Cortex engine. The Cortex package ships MathLive and the Compute Engine as chunks
of their own, because Host R's SvelteKit build on Vite 7 tests every module
against `/new\s+URL.+import\.meta\.url/s`, which on Node 26, in a build of its
size, overflows V8's regexp stack once about 4M characters follow a module's
first `new URL`; `check:bundle-safety` holds every dist module to 2M. Found by
building Host R's committed checkout on 2026-09-26, so it does not advance the
verification date. Hosts V and P install neither the loaders nor the toolkit.

On 2026-10-14 the Cortex engine left `pie-default-tool-loaders`. The packaged
calculator registration offers `calculator-desmos` and `calculator-geogebra`, and
a host that selects `calculator-cortex` composes it in through
`createCalculatorToolRegistration`, which the section player's `./browser` build
also exports. The three provider classes became one `LazyCalculatorToolProvider`;
none was ever on the package's exports. Checked against all eight checkouts on
2026-10-14 as a targeted lookup, so it does not advance the verification date: no
checkout selects `calculator-cortex` or names a provider class. Host A's Cortex
install and stub alias now cover an import nothing it bundles makes. Hosts A, C and
R stop installing the engine through the loaders.

The server TTS adapter `tts-client-server` has since moved the same way, from an
optional peer of the toolkit to a dependency of `pie-default-tool-loaders`,
whose TTS registration holds its only import and passes it to `TTSToolProvider`
as a loader. `TTSToolProvider` stays on `./tools/registration` and takes that loader
as an optional second constructor argument; without it, a server backend fails
to initialize and speech falls back to the browser. Checked against all four
checkouts on 2026-09-28 as a targeted lookup, so it does not advance the
verification date: no checkout constructs `TTSToolProvider` or imports the
adapter. Hosts A and R both declare the adapter, so their installs are now
redundant. Hosts V and P install neither the loaders nor the toolkit.

Each tool package's root type entry now describes what its root runtime entry
provides. `insertTypesEntry` derives that entry from the bundle entry — a
`.svelte` component — and overwrites the `index.d.ts` emitted from `index.ts`, so
every package whose bundle entry is a component published a root entry that
ignored its own `index.ts`. Where `index.ts` re-exported types they now ship:
`pie-tool-dictionary`, `pie-tool-picture-dictionary` and
`pie-tool-calculator-desmos`. The dictionary pair carries the host-served lookup
contract recorded above, which is why one host declares that shape locally and
another declares a narrower `CalculatorType` than PIE defines. Additive there: no
name changed and nothing could have imported these before, since they were never
in a published tarball. Where `index.ts` re-exported a *value* the re-export came
out instead — `pie-tool-answer-eliminator` named `AdapterRegistry` at its root,
which the bundle does not export, so shipping that type would have type-checked
and then been undefined at run time. Its `./adapters/adapter-registry` subpath is
unchanged and no consumer reaches either route.

One residual difference is worth a manual check rather than a claim. Focusable
collection for a trapped floating panel now descends into open shadow roots and
now excludes `tabindex="-1"`, which the flat selector previously matched through
its `button` clause. Host A's one shell-hosted capability renders in light DOM, so
the shadow half is a no-op for it; the `tabindex="-1"` half depends on the
third-party DOM inside that panel, which this repository stubs in tests and which
was not measured against the real vendor bundle. If that DOM carries such
controls, the panel's internal tab cycle drops those stops — matching what the
browser does with them anyway. One tab-through of that panel before release
settles it.

Chrome i18n adoption **was** checked against all three checkouts, and advances the
verification date below. It reaches consumers three ways, all additive: a new
optional `locale` attribute and prop on `pie-item-player` and the four
section-player layout elements; new optional `nameKey` / `descriptionKey` on
`ToolRegistration` alongside the still-required `name` / `description`; and new
optional `i18n` / `locale` members on the toolkit runtime context, `ToolbarContext`
and `ToolSurfaceServices`. Nothing was renamed, retyped, or removed from those
surfaces, and the graceful default is `en-US` rather than the browser's locale, so
a host that passes no `locale` keeps English. The adoption commit also held every
English value byte-identical, so that a text change would be visible as a text
change rather than arriving inside the refactor.

That hold was released by a follow-up, and it is the only part of this work that
changes what a host renders today: sixteen strings were reworded and all nine
toolbar button accessible names were re-formed against WCAG 2.5.3, so English
output is no longer byte-identical with no `locale` supplied. Both `nl-NL` values
moved with them. **Host A** is the only affected consumer — it drives live
delivery with the toolbar placed — and **Host R** renders the same buttons.
Grepping all three checkouts for the retired strings returns nothing outside
`node_modules` and build caches: no host asserts, styles or otherwise depends on
any of them, and none selects a tool button by accessible name. The exposure is
therefore screen-reader output only, and it improves. Assessed against the changed
strings rather than a full re-derivation, so it does not advance the verification
date.

The one non-additive change is `@pie-players/pie-players-shared/i18n`, whose
`SimpleI18n` gained `plural()` in place of `tn()` and lost
`BUNDLED_TRANSLATIONS` / `loadTranslations` and two Svelte composables. A grep of
all three checkouts for that specifier, for `SimpleI18n`, `I18nService`,
`useI18nStandalone`, `ToolRegistration` and `nameKey` returns nothing outside
build caches and a vendored third-party calculator bundle: the layer was
published with no call sites anywhere, which is what made replacing it rather
than versioning it the right move. No host passes `locale` to a `pie-*` element
either.

The interface-locale provider seam landed on 2026-10-18 as three additive
surfaces: an optional `i18n` key on the section-player `runtime` object
(Hosts A, R, C and S build one; none carries the key), an optional `i18n` JS
property on `pie-assessment-toolkit` and `pie-item-player` (no host mounts the
toolkit element — Host A declares that package but its source imports only the
splitpane layout — and the item-player property names of Hosts V, P, M and R do
not collide with it), and the interface-locale provider a section now forwards
to the item players it mounts. A host that supplies none renders what it
rendered before: the toolkit, the players and the reference assembly build the
provider they always did, and a provider that arrives with no `locale` set is
left at the locale its owner gave it. The one rendering change needs a `locale`
on the section element, which no host passes: inside one, the item players'
five own chrome strings (`player.configurationError`, `player.playerError`,
`player.authoringBackendError`, and the `player.passageWidthA11y` /
`player.resizePassageAndQuestionA11y` labels) follow the section's locale
instead of staying English. The contract is the [host-supplied interface locale
provider PRD](../prds/interface-i18n-host-provider.md).

On 2026-10-19 failed interface-locale catalog loads became observable:
`pie-item-player` and the reference `pie-assessment-player` dispatch a
`framework-error` event (bubbles, composed; detail `kind:
"i18n-locale-load"`, `recoverable: true`, same shape the toolkit's bus and the
section player already report) on their host when a requested catalog fails to
load, where the item player previously swallowed the rejection. Additive: a
host listening for the toolkit's event sees the same shape; a host that never
listens sees nothing. Failed loads are not cached, so a later change of
`locale` back to that locale retries. `@pie-players/pie-players-shared/i18n` gained
`reportInterfaceLocaleLoadError` and the `InterfaceLocaleLoadErrorModel` type,
additive.

On 2026-10-24 content that declares no language stopped inheriting the
interface locale's `lang` and `dir` when a host opts in: `pie-item-player`
gained an optional `content-language` attribute and `contentLanguage`
property, the toolkit runtime context an optional `contentLanguageDefault`
member, and the item player stamps `lang=""` with `dir="auto"` on undeclared
content once `locale` is set, or the named language once `content-language`
(on a section, `runtime.contentLanguage`) is. Read-aloud's `lang` climb ends at
that empty `lang`. A host that sets neither renders what it did before. A grep
of every recorded checkout's source, outside vendored player bundles and build
output, finds no `locale`, `content-language` or `contentLanguage` passed to a
`pie-*` element or a section `runtime`, and none of the item-player property
names of Hosts V, P, M and R collides with `contentLanguage`. The item player
also logs one `console.warn` when undeclared content's script contradicts a
named default's direction.

On 2026-11-04 a standalone `pie-item-player` with a requested `locale` began
stamping the interface locale's `lang` and `dir` on itself (the custom element
host): standalone, the player is the outermost chrome — its configuration-error
banner renders interface strings — and no stamped ancestor exists above it,
where before the element carried only the content stamp on its inner root and
the banner rendered without a language or direction. Rendered-attribute
visible only when `locale` is requested: a host that passes none, including
every nested player a section mounts (the shell above remains the stamped
ancestor), renders what it did before, and the element removes the stamp if
the locale it stamped is cleared. The RTL layout audit's item-player gap
(demo route + rendered assertions) closes in the same change. A grep of every
recorded checkout's source still finds `locale` passed to a `pie-*` element
only inside the two internally-controlled demo apps, so no listed host is
affected.

On 2026-11-04 the bundled interface-locale set shrank to `en-US` alone:
`@pie-players/pie-players-shared/i18n`'s `BUNDLED_LOCALES` drops `nl-NL`,
`loadBundledCatalog("nl-NL")` now rejects, and the Dutch catalog — the
framework's audit language, moved verbatim — ships as a `reviewed` catalog of
the optional `@pie-players/pie-i18n-generated` tier instead. A host composing
both loaders (the tier README's wiring, which every internally-controlled demo
uses) resolves Dutch unchanged through the catch. A host composing only
`loadBundledCatalog` that requests `nl-NL` renders the English fallback where
it rendered Dutch, since no recorded host requests any locale at all this is
the grep-verified null set. The 2026-10-24 content-language default is
unaffected: with no requested locale the content root still carries no
language claim.
Also on 2026-11-04 the section-player layouts lost `provideScore()`, which
became the section controller's optional `score()`, and the controller gained
optional `commitPendingSessions()` and `registerItemScorer()`. Item shells
announce ten item-player events as `item-player-event`, with the item's
identity; `runtime.player` gained `resolveItemProps` for per-item properties.
A section no longer takes the correct responses `addCorrectResponse` fills
into its session: no `item-session-changed` or toolkit `session-changed`
announces them, and `persist()` keeps the learner's. `pie-item-player`'s
`session-changed` carries an optional `sessionSource: "correct-response"`
while they fill its session, and the player neither saves that session to
`backend.delivery` nor snapshots it; `saveSession()` and `score()` reject. A
grep of every recorded checkout's source, outside vendored player bundles and
build output, and of Hosts P and S on their preloaded-player branches, finds
no `provideScore` called on a section layout, no `item-player-event`,
`resolveItemProps` or `sessionSource`, and `addCorrectResponse` set only by
Host R, whose committed source scores through `pie-item-player` alone and sets
no `backend` on it. Host R's Browse in a section renders the correct responses
without saving them. Row verification dates are unchanged.

Also on 2026-11-08 `pie-section-player-tools-shared` became private, so no
version after `1.0.0-beta.9` is published. The four panel packages bundle it and
declare it as a development dependency, so none of them installs it. Only Host R
declares it (`^1.0.0-beta.9`) and imports nothing from it, so its range keeps
resolving to `1.0.0-beta.9`; Host A's lockfile holds `0.3.70` of it as a
transitive dependency of the `0.3.x` panels, which this does not touch. A scan of
every recorded checkout, and of Hosts P and S on their preloaded-player branches,
finds no other mention. Row verification dates are unchanged.

Also on 2026-10-24 language variants landed as additive surfaces: optional
`language` and `isAdaptationOf` on `ItemEntity` and `PassageEntity`, optional
`languagePolicy` on `AssessmentEntity`, optional `requestedLanguages` on the
item player's delivery identity, an optional `identity` on the delivery
`backend-load-complete` detail, and an optional `content` on
`TestAttemptItemSession`. The rendering change needs an entity that declares
`language`: the section player then narrows `env.locale` for that item or
passage alone, and the item player applies a backend's served language as
`env.locale`. No backend serves either today. Accessibility-catalog lookup no
longer crosses scripts, so a `zh-TW` request stops reaching a bare `zh` card;
Spanish resolves as before. A grep of every recorded checkout's source, and of
Hosts P and S on their preloaded-player branches, finds `backend-load-complete`
only inside vendored player bundles and no `TestAttemptItemSession`,
`ToolParameterMap`, `requestedLanguages` or `itemTranslation`. Host R imports
the three entity types without extending or narrowing them, and its `language`
hits are element model fields, so nothing collides. Assessed against the changed
surfaces, so it does not advance the verification date.

On 2026-10-26 the section player began recording that `identity` as the item
session's `content`, carried from `<pie-item-scope>` to the toolkit on a new
internal runtime event. The public `backend-load-complete` still bubbles to the
host unstopped, and `toolkit-ready` fires when it did. No recorded host names
the internal event, which is new, and the 2026-10-24 grep above covers
`backend-load-complete` and `TestAttemptItemSession`. Assessed against the
changed surfaces, so it does not advance the verification date.

On 2026-10-18 `@pie-players/pie-context` gained `interfaceLocaleContext`
(`Symbol.for("pie.interfaceLocale")`, value `{ locale, direction }`), which
`pie-assessment-toolkit` and `pie-item-player` now answer for the PIE elements
inside them. Additive on every side: a new export, a new `context-request`
answer that only an element asking for that key sees, and with no `locale`
supplied the answer is `en-US`/`ltr`. pie-elements-ng's `multiple-choice`
reads it as of its interface-i18n Phase 2 (merged 2026-10-19, unreleased at
this writing); no host provides or consumes a `pie.*` context of its own, so
no listed host is affected. The key is now a cross-repository contract: it is
not renamed, and the value only grows.

On 2026-11-09 both players stopped answering it until a host chooses a locale
(`locale` set, or a supplied provider resolving a locale other than `en-US`).
Before that they answered `en-US`/`ltr`, which made a pie-elements-ng element
ignore the language its item declares. It protects the hosts delivering the
one installation whose multiple-choice models declare `es_ES`: on their move to
pie-players those items keep Spanish labels with no host change. Hosts that set
a locale see no change; no listed host reads `pie.interfaceLocale` itself.
Later the same day the answer became the host's requested tag, canonical, in
place of the players' own catalog match, so an element resolves `en-GB` or
`fr-CA` against its own catalogs; and `pie-assessment-toolkit` and the section
shell stopped stamping `lang`/`dir` on their hosts until a host chooses a
locale. Hosts A, C, R and S mount the section-player layouts and set no
locale, so their section chrome now inherits the page's language and direction where it carried
`lang="en-US" dir="ltr"`; read-aloud is unaffected, since its `lang` climb ends
at the item shell.

On 2026-12-28 `@pie-players/pie-context` gained `readAloudContext`
(`Symbol.for("pie.readAloud")`, value `{ readsMarkedHiddenText }`), which
`pie-assessment-toolkit` answers for the elements inside it. pie-elements-ng's
`mc-populated-blank` hides a choice's label from screen readers only on that
answer. A host on an earlier toolkit keeps the exposed label, which read-aloud
reads and a screen reader reads twice in browse mode. So do Hosts M, P and V on
every release: they render `pie-item-player` without the toolkit, and stop the
double read by answering the context themselves. No listed host reads the key.
It is a cross-repository contract like `pie.interfaceLocale`: not renamed, and
the value only grows.

`pie-item-player`, `pie-assessment-toolkit` and the item-list rows then stopped
re-requesting a supplied provider's locale when its owner already asked for the
same tag, so a failed catalog is fetched and reported once. It acts only where a
`locale` arrives together with a supplied provider; no host passes `locale`, so
no host's behaviour changes.

The interface-locale machinery is an ES-module graph by construction: every
locale but `en-US` is a dynamic `import()` of its own chunk in each player's
`dist`. The hosts in this record load `dist/index.js` as a module script or
re-bundle it, which carries the chunks along; no `@pie-players` package ships
an IIFE, so no host can reach the i18n path from one. A future single-file
artifact would have to inline the catalogs or forgo locales — the assumption is
recorded here so it is not regressed by accident. Also on 2026-10-19
`@pie-players/pie-players-shared/i18n`'s `canonicalContentLanguageTag` (added
earlier the same day, never released) became `canonicalLanguageTag`, the one
canonicalization rule every `lang` this repository writes now goes through —
`stampInterfaceLocale`'s and the facade `getLocale()`'s values included, so a
host that spelled an unshipped tag `NL-nl` sees `lang="nl-NL"` stamped.

On 2026-10-18 the chrome began stamping `lang` and `dir` from the interface
locale. The elements write both attributes on nodes of their own and on nothing
else: `pie-assessment-toolkit`, `pie-section-player-shell` and the reference
`pie-assessment-player` write them on their host element; `pie-item-toolbar` on
its shadow-tree root, and the `document.body` tool shells, the section's
navigation live region, the debug panels and the inline tools on their own
roots. `pie-item-player`'s content root deliberately asserts neither attribute:
a `lang` there would claim unnamed item content for the interface language, and
the read-aloud language climb from that content would leave the browser voice
for the chrome's locale. The document root is never written. With no `locale`
supplied the values are `en-US` / `ltr`, which is the English chrome every host
renders today, so the only observable change for a host that opts into nothing
is the presence of the two attributes on chrome nodes. Two things a host could
have that this would collide with: setting `lang` or `dir` on one of those
elements itself (the element's own stamp now wins on every locale change and
catalog load), and a stylesheet keyed on `[dir]` or `:dir()` against them. The
targeted search of the consumer checkouts for either was **not run** — no
checkout map was present when this landed — so this paragraph records the
surface, not a verified absence; run it per the maintenance doc before relying
on that. `@pie-players/pie-players-shared/i18n` also gained
`stampInterfaceLocale`, additive.

On 2026-10-08 tools went to one channel and one provider namespace. Tool
elements dropped the service and provider-id properties they took beside the
runtime context: `toolkitCoordinator` and `providerId` / `provider-id` on the
calculator elements, `highlightCoordinator` and `ttsService` on
`pie-tool-annotation-toolbar`, `elementToolStateStore` on
`pie-tool-answer-eliminator` (whose `strategy` also drops the unimplemented
`gray`), and `ttsService` on the sign-language region. Providers register under
their tool's id (`calculator`, `textToSpeech`): `ToolProviderApi.providerId`,
`ToolProviderDescriptor.getProviderId`, `resolveToolProviderId` and
`ToolkitCoordinator.getToolProvider` are gone, and `ensureProviderReady` takes a
tool id. The toolkit names a tool by that id under `toolId` only: the provider
lifecycle hooks pass it as their first argument, `ToolkitErrorContext` carries it
as `toolId` (framework-error source `pie-toolkit-coordinator/<toolId>`), and
`ProviderLifecycleContext.providerId`, `ToolConfigDiagnostic.providerId` and the
`providerId` the provider and playback telemetry repeated beside `toolId` are
deleted. Telemetry that carried `"tts"` or a vendor's selection id as `providerId`
reads `"textToSpeech"` or `"calculator"` as `toolId`. `sanitizeConfig` and
`validateConfig` moved from the provider descriptor to `ToolRegistration`. `AnswerEliminatorToolConfig`
is deleted, and `PACKAGED_TOOL_REGISTRATIONS`, `PACKAGED_TOOL_PLACEMENT` and
`PACKAGED_TOOL_ORDER` are typed as plain arrays where they were cast to literal
tuples. Checked against all five checkouts the same day as a targeted lookup, so
it does not advance the verification date: no checkout sets any of those
properties on a tool element, reads a provider's `providerId`, subscribes to
toolkit telemetry or provider lifecycle hooks, calls `getToolProvider` or
`ensureProviderReady`, reads
`toolProviderRegistry`, declares a provider descriptor or config hook, or names
`ToolkitErrorContext`, `ProviderLifecycleContext`, `ToolConfigDiagnostic`, the
deleted type or the composition constants. Host R alone hands the section player
a New Relic instrumentation provider, so its toolkit events lose the `providerId`
attribute and keep `toolId`. Host A takes the calculator,
annotation toolbar and answer eliminator from the packaged loaders and sets
none of their properties; the edits to `CortexToolProvider` and the composition
module change no import, so its single-file build inlines the same modules.
Host R's element type declarations still list a `highlightCoordinator` property
it never sets, and its debugger panels keep the `toolkitCoordinator` property,
which this change does not touch.

On 2026-10-12 the answer eliminator's relevance moved to the elements. An
element declares the AfA PNP 3.0 supports it takes as `static pieSupports` on
its class; the toolkit reads them from the registered class through
`elementSupports(context)`, re-checking when a lazily loaded element is
defined, and the eliminator takes its choices from the element's
`pieSupportTargets('answer-masking')`. `hasChoiceInteraction` is removed from
`./tools/registration`, and `pie-tool-answer-eliminator` drops its
`./adapters/adapter-registry` subpath and the inline-dropdown adapter, which the
toolbar's element list never reached. Multiple choice and EBSR releases that
declare nothing keep the eliminator through the adapters for their markup.
Select-text releases that declare it get a toggle on each selectable token;
items whose only choice-like elements are earlier select-text releases or
inline-choice no longer show it, since it found no choices there. Checked against all five host checkouts the
same day as a targeted lookup, so it does not advance the verification date: no
checkout imports either removed name or the subpath outside bundled copies of
this repository, or reads the eliminator's choice hooks. Host R places the
eliminator at item level and Host A takes it from the packaged loaders; their
multiple-choice and EBSR items keep it.

On 2026-10-14 the `.pie-table-scroll` and `.pie-image-scroll` wrappers started
carrying the inline `margin-top` and `margin-bottom` of the node they wrap. The
wrapper clips its content vertically, so a table authored with a negative top
margin, common in migrated drag-in-the-blank items, lost its top edge and the
top of any tile dropped into it; it now lays out where it stood unwrapped. The
live item player also keeps `tabindex="0"`, `role="region"` and the
`aria-label` on a wrapper only while it scrolls, so a table or image that fits
its column adds no tab stop. Markup sanitized outside the player keeps the
region attributes on every wrapper. Checked against all five host checkouts the
same day as a targeted lookup, so it does not advance the verification date: no
host reads the wrapper's attributes, and Host A's strip of `pie-image-scroll`
spans still matches a span carrying a style attribute.

On 2026-12-08 the live item player began treating its item and passage
containers the same way: `.pie-item-container` and `.pie-passage-container`
carry `tabindex="0"`, `role="group"` and an `aria-label`, and scroll sideways,
only while in-flow content overflows them. While one scrolls and an element has
a popup open inside it, an inline `--pie-item-popup-space` sizes a `::after`
that keeps the popup inside the container. A host that renders the item player
outside the section player now sees an overwide item scroll inside the container
instead of widening the page. A targeted lookup of the host checkouts the same
day, Host P's two preloaded branches included, found no host source naming
either class outside vendored player bundles except Host P's read recorded under
`pie-item-player`, which the change leaves intact because it adds attributes
only. Host M's checkout holds only a build. Row verification dates are
unchanged.

On 2026-10-16 `loaderOptions.esmCdnUrl` started covering every load the players
make from a CDN: the print player's element modules, the Font Awesome sheet the
toolbars and inline read-aloud install when the page links none, and the speech
rules the `iife` strategy's MathJax 3 renderer fetches, which it took from its own
built-in CDN before. The section player's `iife-bundle-host` attribute now takes
effect whenever `runtime.player.loaderOptions.bundleHost` is unset; the layout's
default bundle host used to override it. Checked against all seven host checkouts
the same day as a targeted lookup, so it does not advance the verification date.
Only Host R sets `esmCdnUrl`, in uncommitted work, so every other host loads the
same files from the same URLs: the default CDN serves the speech rules at the path
the renderer used, and Host A, the one host that takes the Font Awesome fallback,
gets the same sheet. Only Host R's playground sets `iife-bundle-host`, and that
bundle host now reaches its players. The MathJax 3 renderer still evaluates on the
first math initialisation, so a host that inlines dynamic imports on a page running
MathJax 4 sees no change. Host R's print routes call `defaultResolve` with two
arguments and set no `loaderOptions` on `<pie-print>`, so they resolve as before;
that use was missing from the pad and is now recorded under Hosts R and C.

On 2026-10-16 the toolkit's `autoplayAudio` decision started reaching the item
player. `<pie-item-scope>` provides it as `itemFeatureDecisionsContext`; the item
player writes a hold as `autoplayAudioHeld: true` and a grant as
`autoplayAudioEnabled: true` onto the delivery models, remounts the item when the
decision changes after load, and announces `feature-decision-applied`.
`ToolkitCoordinatorApi` gains an optional `reportFeatureDecisionApplied`, and
`tools.policy.allowed` and `tools.policy.blocked` accept `autoplayAudio`. The
`autoplay-audio-enabled` attribute no longer applies in author mode. Checked
against the checkouts of Hosts A, C, M, P, R, S and V the same day as a targeted
lookup, so it does not advance the verification date. Host P binds the attribute
in gather mode only, and outside a scope its item player receives no decision.
Host R types its coordinator as `ToolkitCoordinatorApi` and implements none. No
host lists a screenReader support in a profile or sets `tools.policy.allowed`, so
no recorded host is given a hold; a host that does sees a hold that no element
reads yet and, when the decision lands after load, one remount of the item.

Later on 2026-10-16, before any release carried the event, `feature-decision-applied`
became `{ featureId, granted, rule, overrode? }`, dispatched once per feature, and the
item player started removing `autoplay` attributes from item and passage markup in
`view` mode, `trust-markup` and `sanitizeMarkup` included, in place of the shared
sanitizer's forbid-list. A targeted lookup in the same checkouts found no host
listening for the event and none setting `trust-markup` or `sanitizeMarkup` outside
vendored player bundles, so no recorded host is affected.

On 2026-11-09, before any release carried the stricter check, a model with no `id`,
two models sharing one and two markup elements sharing one became binding warnings
instead of config-contract errors, so no host sees a load fail on them. The same
change made `pie-item-player` report to its instrumentation provider each failed
load (`errorType` `ITEM_PLAYER_LOAD_ERROR`, with the `player-error` detail) and each
config carrying binding warnings (`ITEM_PLAYER_CONFIG_BINDING`, `recoverable: true`,
with no `player-error`). Host P, the one consumer of the implicit default, receives
both in its New Relic account; a full scan of two installations and samples of the
other two found no content carrying a binding warning, so the volume is its failed
loads. Host R receives them through the provider it hands the section player in
`runtime.player.loaderConfig`. Row verification dates are unchanged.

On 2026-11-24 browser ESM loads began refusing element specs without an exact
version unless the host passes its own `elementPackagePolicy`: every `esm` loader
config, the item player's `esm`
strategy, `<pie-print>` and the item list's pinned summaries. The same change gave
both players `loaderOptions.integrity` and `requireIntegrity` and added the
`pie-bundle-integrity-failed` and `pie-bundle-integrity-unchecked` events. A targeted lookup of the eight checkouts the
same day found Host R the only host on the `esm` strategy or `<pie-print>`, and no
host setting `elementPackagePolicy`, the integrity options or the events. Host M's
checkout holds only a build, so its row's `preloaded` strategy stands. Host R pins
each tagged or range spec to the version it names before a player or `<pie-print>`
sees the config, and passes no `elementPackagePolicy`; when that lookup fails or
times out it keeps the spec as stored, and such a load now fails with
`ElementPackagePolicyError` where it loaded before. Its range specs and authoring
pages went unpinned until 2026-11-28. Row verification dates are unchanged.

## Consumer profiles

The control-sizing repair removes automatic zoom compensation from section
tabs, inline read-aloud, toolbar controls, and floating-shell controls. Host A
and Host R use those delivery surfaces according to the recorded rows; their
controls now retain ordinary CSS sizing in a constrained viewport and scale
with the browser. Item and passage toolbars wrap; section toolbars scroll on
keyboard focus; calculator content scrolls independently of its header controls.
Reading panels reposition within a short viewport and the existing
`data-pie-header-overlay-active` hook places them above the pane's scroll hint.
The shared `./ui/zoom-compensation` export is removed, and
the package-private `--pie-section-player-tab-zoom-comp` registry entry is
deprecated. The recorded import and token rows name neither surface.
The 2026-09-26 re-derivation found neither surface in any host.

| Label | Stack | Depth | Breakage cost |
| --- | --- | --- | --- |
| **Host V** | Vue 3 + Vite | One item at a time, read-only instructor rendering, behind a host feature flag; migrating off `@pie-framework/pie-player-components` | High — external client-facing |
| **Host A** | Angular + webpack | Full fixed-form delivery: one layout CE, the toolkit coordinator via `toolkit-ready`, session persistence, TTS, calculator, PNP | Highest — external client-facing, drives live delivery |
| **Host P** | Angular + webpack, packaged as a custom element that an outer page mounts | One item at a time in learner delivery, through the preloaded build of `pie-item-player`, which it serves from its own static assets; migrating off `@pie-framework/pie-fixed-player-static` behind a host-side player-type switch | High — external client-facing; the `@pie-players` path is live wherever that switch selects it |
| **Host M** | Framework-free TypeScript custom element, built by Vite into one ES module and loaded as a micro-frontend remote by an Angular shell | One item at a time through `pie-item-player` on the `preloaded` strategy, with the element and its controller bundled and registered by the host so evaluation runs in the browser; themed through a provider adapter of its own | High once shipped — mounted on a development route only so far, and the base a client-facing product is building on |
| **Host B** | Vue 2 on webpack 4 | Item bank: instructor-view item lists with one legacy player per row, item and passage authoring, print. No `@pie-players` dependency yet | None until it adopts; high after — external client-facing |
| **Host C** | SvelteKit authoring and ingestion app | Section preview of authored and ingested content: one section-player layout inside a `<pie-theme>`, browser text-to-speech, and the element-version override helpers, the last also in server routes | Low — internally controlled and pre-production |
| **Host S** | Angular + webpack, built into one file and packaged as a custom element that an outer page mounts | One item at a time in learner delivery: each item is converted to a one-item section and rendered through the splitpane layout inside a `<pie-theme>`, on the `preloaded` strategy against a preloaded build the outer page loads; tools placed from the learner's profile, a calculator, and the coordinator's item and lifecycle events | High — external client-facing |
| **Host R** | SvelteKit reference/QA app | Nearly the whole suite, and the only consumer of the **programmatic** API: it drives the coordinator the section player builds, the composition layer, reads the theme token registry, and runs the Node-side TTS providers | Low to fix, high to notice — internally controlled, but it is the first place a regression surfaces |

Packages consumed:

- **Host V** — `pie-item-player`, `pie-theme`.
- **Host A** — `pie-section-player`, `pie-assessment-toolkit`, `pie-theme`,
  `pie-calculator-desmos`, `pie-calculator-cortex` (aliased to a local stub in
  its build, and imported by no package it bundles since 2026-10-14),
  `pie-calculator-geogebra`, `pie-tool-calculator-desmos`,
  `tts-client-server`, `tts-server-polly`, and the event and session debuggers.
  Its source imports only the splitpane layout element and `pie-theme`. The
  section player imports `pie-item-player` by name to render items, so that
  package reaches Host A as its dependency. It also declares the deprecated
  `pie-tool-text-to-speech` and imports nothing from it; that range stops at
  `0.3.74`, the last published version, and an install prints npm's
  deprecation notice.
- **Host P** — `pie-preloaded-player` alone, and never imported: its `dist/` is
  copied into the host's static assets and loaded by path.
- **Host M** — `pie-item-player` and its `preloaded` subpath, `pie-theme` and its
  `components.css` subpath. `pie-players-shared` is held to the same build by an
  override and imported nowhere.
- **Host B** — none. Its legacy surface is recorded under Host B's legacy
  surface below.
- **Host C** — `pie-section-player`, `pie-theme`, and `pie-players-shared` through
  its `pie` and `types` subpaths. It also declares `pie-item-player` and imports
  nothing from it; the section player brings that package in as its dependency.
- **Host S** — `pie-section-player` through its splitpane and `item-section`
  subpaths, and `pie-theme`. `pie-preloaded-player` is never imported: its
  `dist/` is copied into the host's static assets and the outer page loads it by
  path, as for Host P. It also declares Host A's set — the toolkit, the three
  calculator packages (`pie-calculator-cortex` aliased to a local stub in its
  build, as in Host A), `pie-tool-calculator-desmos`, `tts-client-server`,
  `tts-server-polly`, and the event and session debuggers — and imports none of
  them.
- **Host R** — 29 declared `@pie-players` packages. Imported: the toolkit,
  `pie-default-tool-loaders`, `pie-players-shared` and its `types` subpath,
  `pie-section-player` and its splitpane subpath, `pie-theme` plus its
  `tokens.css` and `token-registry.json` subpaths, eleven `pie-tool-*`, four
  `section-player-tools-*` debuggers plus `section-player-tools-tts-settings`,
  and `tts-server-core` / `-google` / `-polly` / `-sc`. It loads
  `pie-item-player` and `pie-preloaded-player` from a CDN by version rather than
  as dependencies.
  Four declared packages are imported nowhere in its source —
  `pie-calculator-desmos`, `pie-tool-text-to-speech`,
  `pie-section-player-tools-shared`, `tts-client-server` — so their ranges
  resolve without their surfaces being consumed. `pie-tool-text-to-speech` is
  deprecated, so its range stops at `0.3.74`, the last published version. Two more tool packages, both
  dictionaries, reach it transitively as dependencies of
  `pie-default-tool-loaders`, whose packaged registry dynamically imports them.
  The GeoGebra calculator engine reaches it the same way, imported by the
  loaders' calculator adapters.

Host V pins an exact patch (`0.3.53` at last read), so it upgrades
deliberately. Host P pins an exact preloaded build (`0.3.73-34b9257.1` at last
read, a devDependency) and serves the copy committed under that version's name,
so it also upgrades deliberately. Host A's main line uses a caret range on the
`0.3.x` line (`^0.3.70`, locked at `0.3.70`, at last read), so **every published
`0.3.x` patch reaches it on its next install** — a lockstep patch that changes
behavior lands in live delivery without a code change on its side. A branch of
that checkout moves it to the `1.0.0-beta` line: it pins all twelve of its
packages exactly (`1.0.0-beta.7` on 2026-11-05) and declares
`pie-tool-tts-inline` in place of the deprecated `pie-tool-text-to-speech`, so
once that lands it upgrades deliberately, as Host S does. Host A's rows still
come from its main line. Host R uses a caret range uniform across its packages
(`^1.0.0-beta.8` on 2026-11-05), so every published prerelease reaches it on its
next install.

Host M pins a prerelease build exactly (`0.3.74-dev.1` at last read) of
`pie-item-player`, `pie-theme` and `pie-players-shared`, installed from tarballs,
made before the `./preloaded` subpath and its `controller` field were released.
Both have shipped since `0.3.74`; defaulting an entry's `tag`, `package` and
`version` from `piePackage` comes with the `1.0.0-beta` line. That build predates the 2026-10-02 embed fixes —
content-style scoping, `recoverable`, the tag-name map and the page-wide provider
registry — so its move to a release takes all four at once.

Host C uses `^1.0.0-beta.1` on all four packages, locked at `1.0.0-beta.1` at last
read, so every later `1.0.0` prerelease and every `1.x` release reaches it on its
next install.

Host S pins every package exactly (`1.0.0-beta.3` at last read), and the
preloaded build at a set-named build of the same version. It also builds one
extra bundle per version it lists (`1.0.0-beta.2` at last read) from a second
install, and its launch configuration picks the bundle and the preloaded build
per launch. Two `1.0.0` prereleases therefore run in its delivery at once, and a
section-player bundle of one version can share a page with a preloaded build of
another. It reads the installed section player's `package.json` by file path
at build time for its `version` field, which names the bundle, so that field and
the manifest's place in the package root are API to it whatever the `exports`
map says.

Host R is not client-facing and is ours to fix, so its rows are not a reason to
avoid a change. They are a reason to expect the change to show up there first,
and to fix it there in the same push. Host C is the same case: internally
controlled and pre-production.

### Host B's legacy surface

Host B renders PIE only through the legacy players:

- **Delivery.** One `<pie-player>` per list row, and one per passage, from the
  `@pie-api/pie-api-components` bundle, which pins
  `@pie-framework/pie-player-components` exactly (`3.16.0` in its `5.16.2`
  release). The bundle loads as a module script from a public CDN, at a version
  the host selects at runtime, with a second CDN as fallback. Each row sets
  `config`, `env` (`mode: "view"`, `role: "instructor"`, plus
  `@pie-element.lockChoiceOrder`), `host`, `bundleHost`, `bundleEndpoints`,
  `addCorrectResponse` (true by default) and `optimize: false` as properties,
  and listens for `load-complete` and `player-error`. A visibility queue with a
  concurrency cap mounts rows and advances on those two events.
- **Authoring.** `<pie-api-author>` for items and passages, from the same
  bundle. New-item templates name element versions as
  `@pie-element/<name>@latest`, so whichever release line holds npm `latest`
  for a `@pie-element` name is what a new item resolves.
- **Print.** Legacy `<pie-print>` from `@pie-framework/pie-print`, loaded from a
  CDN by version behind a host switch.

It sets no `--pie-` tokens and styles no player internals. A shared component
library it installs registers the same legacy tags a second time: it bundles
`@pie-api/pie-api-components` `4.11.10`, which pins
`@pie-framework/pie-player-components` `2.11.9`, and calls its
`defineCustomElements(window)` once the host authenticates. Stencil's loader
skips a tag that is already defined, so whichever copy registers first renders
every row, and load order decides the player version in effect. The host mounts
none of that library's own player components. No legacy tag is named
`pie-item-*`, so the `@pie-players` tags collide with neither copy.

Migrating to `pie-item-player` changes what the
[migration guide](../item-player/migration-from-pie-player-components.md)
lists: `player-error` detail becomes `{ code, message, recoverable }`, the
markup sanitizer is on by default, and `bundleEndpoints` has no equivalent, so
`loaderOptions.bundleHost` replaces both bundle properties. Webpack 4 cannot
parse the optional chaining in `@pie-players` `dist` files unless the host
transpiles them, so a CDN module script, the way it loads the legacy bundle
today, is the route that needs no build change. The
[item summary and list PRD](../prds/item-summary-and-list.md) designs its row
element as a drop-in for the per-row player. A predecessor checkout carries the
same PIE surface.

## Package entrypoints in use

| Specifier | Consumers | Note |
| --- | --- | --- |
| `@pie-players/pie-item-player` | V, M | Registration by side effect: V through a dynamic `import()`, M through a static import bundled into its single file, alongside the `PieItemPlayerElement` type. R loads the same file from a CDN by version instead |
| `@pie-players/pie-item-player/preloaded` | M | `registerPreloadedElements`, called before the player module evaluates; see the item-player section |
| `@pie-players/pie-preloaded-player` | P, S | Never imported. An install step copies `dist/` into a versioned static-asset directory, and `dist/index.js` is loaded from there as a module script; see Direct `dist` path references. In S it shares the page with the section player; see Two item-player copies on one page. R loads the same `dist/index.js` from a CDN by version |
| `@pie-players/pie-print-player` | R | Never installed. R loads `dist/print-player.js` from a CDN by version, for the `<pie-print>` registration and the `defaultResolve` export; see Direct `dist` path references |
| `@pie-players/pie-theme` | A, C, M, R, S | Bare specifier → `dist/index.js`, which calls `definePieTheme()` at module scope. R and S import it for that side effect alone and calls `definePieTheme` nowhere; C does the same through a dynamic `import()`. M relies on the same side effect and imports `registerPieThemeProvider` with the `ThemeProviderAdapter`, `ThemeVariables` and `PieThemeElement` types |
| `@pie-players/pie-theme/theme-element` | V | Does **not** self-register; the host calls `definePieTheme()` itself |
| `@pie-players/pie-theme/components.css` | V, M | Imported as text and re-injected under `@scope`, see below |
| `@pie-players/pie-theme/tokens.css` | R | Imported unlayered so tokens are present in the first paint, ahead of the theme element upgrading |
| `@pie-players/pie-theme/token-registry.json` | R | Default import, cast to `PieThemeTokenRegistry`; the entry fields it reads are listed under theme tokens below |
| `@pie-players/pie-section-player/components/section-player-splitpane-element` | A, R, S | |
| `@pie-players/pie-section-player/item-section` | S | `sectionFromItem(item, { sectionId, itemVId })`, reading `section` and ignoring the returned session. Its declaration is local to the host, because the package's declarations import `pie-players-shared` subpaths its `node10` resolution cannot reach; see TypeScript resolution |
| `@pie-players/pie-section-player/browser` | R | A type import, for the shape of the module it loads from a CDN by version and builds its tool registry from with `createPackagedToolRegistry`; see Direct `dist` path references |
| `@pie-players/pie-section-player` | C, R | Root entry, for its layout elements' side-effect registration: C through a dynamic `import()`, which it also reads the `SectionPlayerCardTitleContext` type from |
| `@pie-players/pie-assessment-toolkit` | R | Root entry, for values and types both |
| `@pie-players/pie-default-tool-loaders` | R | |
| `@pie-players/pie-players-shared` | R | Instrumentation providers |
| `@pie-players/pie-players-shared/pie` | C | `applyElementVersionOverridesPreserveTags`, `parseElementOverridesFromUrl` and `extractPackageInfo`, with the `ElementOverrides` type. The first two run in server-only modules, so this entry must evaluate in Node without a DOM |
| `@pie-players/pie-players-shared/types` | C, R | R: `AssessmentSection`, `AssessmentEntity`, `RubricBlock`, `PersonalNeedsProfile`. C: `AccessibilityCatalog`, `AssessmentSection`, `ConfigEntity`, `RubricBlock` |
| `@pie-players/pie-tool-*` (11 packages) | R | Ten bare side-effect imports, each self-registering at import time; `pie-tool-sign-language` is imported for its named `signLanguageRegistration` instead, because signing sits outside the packaged set |
| `@pie-players/pie-section-player-tools-*` (5 packages) | R | Bare side-effect imports of four debuggers plus the TTS settings panel. A declares the event and session debuggers and imports neither |
| `@pie-players/tts-server-core` / `-google` / `-polly` / `-sc` | R | Node side, in SvelteKit server routes |

The self-registration asymmetry between `pie-theme` and
`pie-theme/theme-element` is load-bearing in both directions: V depends on
`theme-element` staying side-effect-free, A, C, M, R and S depend on the index entry
keeping its module-scope `definePieTheme()` call. Moving the call, or adding one
to `theme-element`, breaks one of them.

Tool packages are consumed as bare side-effect imports on the strength of
registering themselves. A tool that starts requiring an explicit registration
call disappears silently from Host R rather than failing to build.

## Custom-element surface

### `pie-item-player` (Hosts V, P, M, R)

Host V sets properties imperatively: `config`, `env`, `addCorrectResponse`,
`baseHeadingLevel`. Attributes are never used. No events are consumed — the host
is render-only.

`env` is the sharp edge. The host sets
`{ mode, role, "@pie-element": { lockChoiceOrder: true } }`. `Env` in
`packages/players-shared/src/types/index.ts` declares only
`mode` / `role` / `partialScoring?` and has no index signature, so the extra
namespace is untyped but forwarded verbatim to every element controller. The
invariant to preserve is **pass-through**: do not filter, whitelist, or
reconstruct `env` down to its declared keys. On 2026-10-19 `Env` gained an
optional `locale?: string` — the language the item's content is written in,
which the item player reflects onto its content root as `lang`/`dir`.
Additive and read-only: `env` is still forwarded verbatim, nothing is
filtered or reconstructed, and a host that sends no `locale` sees no stamp.
The interface locale never travels here.

`mode` is only ever `"view"`; the host maps its own `preview` onto it and uses
`role: "student"` to suppress rationale, because the item player has no
`preview` mode.

Host R drives a wider surface than Host V — ten properties across five routes,
four item and passage previews and a preloaded-package view: `config`, `env`,
`session`, `render-stimulus`, `allowed-resize`, `add-correct-response`,
`show-bottom-border`, `hosted`, `loaderOptions`, `strategy`. All ten exist on
`origin/develop`. Host P sets six of them, `session` and `strategy` among them;
`render-stimulus`, `allowed-resize` and `loaderOptions` are Host R's alone. Host
R's `bundleEndpoints` reaches only the legacy `<pie-player>`.

The preloaded-package view loads the published `pie-preloaded-player` from a CDN
at `@<version>/dist/index.js`, mounts `pie-item-player` with
`strategy="preloaded"`, `config`, `env`, `session`, `render-stimulus`,
`show-bottom-border` and `hosted`, and listens for `session-changed`,
`load-complete` and `player-error`. It lists builds from the npm registry's
document for that package: each version's `pie.bundleHash`, `pie.elements` and
`pie.loaderVersion`, and the registry's publish `time`, defaulting to the newest
build. The generated package's `pie` block, written by
`tools/cli/src/utils/pie-packages/preloaded-static.ts`, is therefore API to that host.
A renamed field degrades the list without an error: without `bundleHash` every
build falls into one unnamed set, and without `elements` sets lose their labels.

That surface arrives over a CDN path rather than a dependency, at a version the
route computes, with `latest` as the fallback on the two fullscreen previews. So
Host R is not on its caret range for the item player at all: it can be rendering
a much older build than the rest of the suite, or a floating newest one, and a
property removed here breaks it only once the CDN serves the version that removed
it. There is no install step to catch it and no build error when it happens.

Host P sets `strategy="preloaded"` and two string attributes,
`show-bottom-border="false"` and `hosted="true"`, and binds `config`, `session`,
`env`, `loaderConfig` and `autoplayAudioEnabled` (`true`) as properties. `env` is
always `{ mode: "gather", role: "student" }`. Responses are read off
`session-changed`, not off the `session` object, so the projection onto it is
not load-bearing there.

`loaderConfig` is `{ trackPageActions: true, maxResourceRetries: 3,
resourceRetryDelay: 1000 }` and names no `instrumentationProvider`, which makes
Host P the one consumer of the implicit instrumentation default. What that
constrains is owned by the instrumentation design note's
[consumer position](../architecture/instrumentation-providers.md#consumer-position).
`maxResourceRetries` equals its default and `resourceRetryDelay` doubles it. The
`loader-config` attribute is not set.

That host does not wait for the generated entry's load signal before rendering,
so it can assign these properties before `pie-item-player` is defined. Svelte
adopts a pre-upgrade value only for a name in the element's declared `props`
map, so every property Host P sets has to stay declared there; one that leaves
the map drops its pre-upgrade value without an error.

In a testing mode Host P also reaches into the player's DOM once the item is
ready: it takes the first `.pie-item-container` in the document, reads its first
child node's tag name, and sets `audioComplete` on the first element with that
tag, so a tester need not wait for prompt audio. Its main line, on the
predecessor player, does the same. That relies on the class name, on the
container staying in the document's light DOM (`pie-item-player` renders without
a shadow root), and on the container holding the item markup directly, its first
authored node first. An element inserted ahead of the markup sends
`audioComplete` to the wrong element, so the wait is not skipped and nothing
errors; a text or comment node ahead of it has no tag name, and the host's
handler throws.

Host M creates the element itself and sets four properties: `strategy` to
`"preloaded"`, `config`, `session` and `env`. `env` is `{ mode, role: "student" }`,
and a host control toggles `mode` between `"gather"` and `"evaluate"` by assigning
a new object. `session` is set once, to `{ id, data: [] }`, and never replaced.
The host persists nothing and reads no `session-changed`; it listens on the
element for `load-complete`, its readiness signal, and `player-error`.

Host M builds its element tree once and keeps it across a detach, relying with no
build signal on `pie-item-player` tearing down while
out of the document and on the response surviving the reconnect and every `env`
swap. That holds because the player projects onto the host's `session.data` in
place (see the migration note above). A player that copied the session, or reset
the response on reconnect or on an `env` change, loses the learner's answer on a
move or a mode toggle.

Its `player-error` handler classifies by `code`. `ITEM_PLAYER_UPDATE_ERROR`,
`PIE_CONTROLLER_RUNTIME_ERROR` and `PIE_CONTROLLER_CONTRACT_ERROR` go to telemetry
and the item stays on screen; every other code, any added later included, ends
the remote. Those three strings are API there, and a recoverable failure reported
under a new code takes the remote down. It reads `code`, `message` and `stage`.

The element reaches the player through `registerPreloadedElements` from the
`./preloaded` subpath: one entry, `{ tag, package, version, element, controller }`,
with `element` and `controller` passed as the module namespaces of the element
package's browser delivery and controller entries. `version` is the host's exact
pin, while its authored config names another version of the same package, so it
depends on the player aligning authored specs to the registered one and rendering
under that version's tag. `controller` is what makes evaluate mode work: a player
that is not `hosted` runs the controller's `model()` in the browser.
Registration validates synchronously and throws, and Host M calls it as its
bundle evaluates, so renaming an entry field or no longer accepting a module
namespace for `element` or `controller` stops the remote loading. Skipping
alignment for a registered package fails that item's load.

Host M passes no second argument, so it sets no MathJax asset URLs or root.
From `@pie-element/shared-math-rendering-mathjax` 0.1.3 (the item player
imports 0.1.13), the player's own MathJax and the copy in any element built on
0.1.3 or later load fonts and speech only from the URLs in `math.assetUrls`,
the root in `math.assetRoot` or the page options, or the npm root of their own
module URL, which a bundle does not have. Without one they render without web
fonts or speech and warn once. The remedy is `math: { assetUrls }` from the
adapter's `./assets` export.
Its element is on an adapter from before 0.1.3, which keeps loading from
jsDelivr.

### `pie-section-player-splitpane` and `-vertical` (Hosts A, C, R, S)

Object properties: `runtime`, `section`, `hooks` (A, C, S), `toolRegistry` (R).

Attributes every host passes: `section-id`, `attempt-id`, `show-toolbar`.
Host A's `persist()` and `hydrate()` go through the default section
persistence, which stores a section under its `attempt-id` and neither reads
nor writes without one, so its resume depends on the attribute being non-empty.

Host A additionally: `debug`, `narrow-layout-breakpoint`,
`split-pane-initial-passage-width`, `nds-icons`. Host R passes none of those
four, so a change to one of them is a Host A question alone. Host R
additionally: `toolbar-position` on the demo and playground mounts, and
`iife-bundle-host` on the playground alone. All three hosts carry the assessment
id in `runtime.assessmentId`. Neither A nor R passes
`locale`, `base-heading-level`, `tool-config-strictness`, the two
`content-max-width-*` attributes, either remaining `split-pane-*` attribute, the
three `*HostButtons` object props, or `policies`.

Host C mounts the splitpane when the section carries rubric blocks and the
vertical layout otherwise. It renders the tag only after both modules have
registered, so `runtime`, `section` and `hooks` arrive as properties. It passes
`toolbar-position` and `content-max-width-no-passage` to both, and
`content-max-width-with-passage` and `split-pane-min-region-width` to the
splitpane, and is the only host that sets those three width attributes. A change
of section, session or role remounts the layout rather than updating its
properties.

Host S mounts the splitpane alone and remounts it for every item, with a new
`attempt-id` each time. Besides the three common attributes it passes
`toolbar-position="right"` and `debug="false"`, and binds `show-toolbar` to a
boolean through Angular's attribute binding, which writes `"true"` or `"false"`.
It takes the coordinator off `toolkit-ready` and calls neither controller
method.

Method: `waitForSectionController(timeoutMs)` (A, off a
`document.querySelector` handle) and the zero-argument `getSectionController()`
(R, off the event's `currentTarget`). Both overloads are live. Since 0.3.75
`waitForSectionController` resolves on `toolkit-ready` or when the controller
resolves, where it polled before; the signature and the timeout are unchanged.
Since 2026-10-08 neither call advances the stage chain: the toolkit's
`section-ready` does. Both look the controller up by the incoming section's id:
during a section switch `getSectionController()` returns `null`, or on a revisit
the incoming section's cached controller, and `waitForSectionController` returns
that cached controller or waits for the incoming one.

Events: `toolkit-ready`, read as `event.detail.coordinator`. A listens with
`addEventListener`; R uses the Svelte 5 `ontoolkit-ready` attribute form. R also
takes `pie-stage-change`, filtered on `detail.stage === "engine-ready"`, as the
signal that the zero-arg `getSectionController()` will answer — so the stage
vocabulary is API and `engine-ready` in particular is the gate a host waits on.

`show-toolbar` is declared `type: "String"`. A sets the attribute to the literal
string `"false"`; R sets `{true}` on its demo and playground mounts and `"false"`
on its preview mount, so both forms are live within one host as well as across
two. C binds `{false}`, which Svelte writes as the attribute string `"false"`.
Boolean attributes read `"false"` as false, so a retype to `Boolean` would
keep A's intent only through that parse; the same holds for `debug` and any
other `type: "String"` attribute a host sets to `"false"`.

Hosts A, R and S set a class of their own on the layout element: A and S a
fixed one, R one toggled by a policy decision. Class attributes on the layout host must
therefore survive to the rendered element rather than being reconstructed.

The `<pie-section-player-vertical>` tag is used only by Hosts R and C, both
internally controlled, so a splitpane-only change that skips it stays invisible
until someone opens one of them. All three layout tags render the same pane
component, and the splitpane switches it to tabbed below its breakpoint, which
Hosts A (840px) and S (default 1100px) reach by zoom and neither changes the
collapse strategy. A change to the shared panes' split or tabbed mode reaches
them; the vertical mode is still reached only by R and C.

### `pie-theme` (Hosts V, A, C, M, R, S)

Attributes used: `theme`, `scope`, and V's `variables` (see theme tokens below).
V uses `theme="light" scope="self"`. A uses `scope="document"` and binds `theme`
to a host setting that defaults to `light` and can select `dark`.
`observedAttributes` also carries `provider` and `scheme`; V's local typings
declare all five.

Host R mounts exactly one `<pie-theme scope="document">`, with no attributes in
the markup, and writes `theme`, `scheme` and `provider` onto the element from a
single store after mount. What it depends on is not visible in that markup:
`scope="document"` must keep resolving its target to the root element and writing
every `--pie-*` value there as an inline style, because the host's own chrome
reads those values off the root (see theme tokens below). It also depends on the
element resolving to light and stamping `data-theme="light"` before the store
runs, since that is what its pre-paint token seed is matched against.

The document-owner handoff is not a constraint that host imposes. Its source
records the opposite belief — that a per-route document-scoped host would leave
stale inline values on the root across client-side navigation, hence one app-wide
host — but `disconnectedCallback` clears the previous target for document scope
too, applying a surviving owner's state or restoring the baseline. So the
last-writer-wins owner map and its disconnect path are free to change; only the
target resolution and the inline-style write are load-bearing here.

Neither V nor A uses `theme="auto"`, so neither follows the OS color scheme. V
forces light so an OS-dark-mode user does not get dark-rendered content inside a
light-only host UI; A renders light unless its host setting selects dark. R is
the only consumer that sets `scheme`.

No client-facing host uses the programmatic scheme catalog, custom-scheme
registration, raw base/palette constants, or the theme picker's `schemes` /
`schemeCatalog` inputs. Host A's stylesheet-only path still requires its live
token names, literal CSS filenames, and unlayered override leverage. Host V still
requires explicit-light behavior and a side-effect-free `theme-element`
entrypoint.

Host R is on the snapshot return shape: it reads `listPieColorSchemes().schemes`
and maps each descriptor's `id` and `name` into its picker, so every registered
scheme reaches that picker without a host edit. It calls neither
`resolvePieTheme()` nor `observePieColorSchemes()`. The migration debt this pad
carried against that call is discharged.

Host M creates one `<pie-theme>` around the player and its own controls, and sets
`scope` to `"self"` and `provider` to its adapter's id as properties. It sets no
`theme`, so the element resolves light. Naming the provider keeps `auto`
resolution, and with it the DaisyUI adapter, off that subtree; a named provider
that declines `canRead` on the element is retried against the root element and
otherwise resolves nothing.

It is the first client-facing host to implement a provider adapter, so
`registerPieThemeProvider` and the `ThemeProviderAdapter` shape — `id`,
`canRead(target)`, `read(target)` — are client-facing API; until now only Host R
read them, through `listPieThemeProviders()`. Its `read` returns an empty string
for any source value the shell lacks and relies on normalization dropping it, so
that token keeps PIE's default.

It registers through its own bundled copy of `pie-theme`, while `<pie-theme>` is
defined by whichever copy loads first. On its vendored build each copy keeps a
private registry, so an earlier PIE remote on the same page leaves Host M on
default colors. The page-wide registry of 2026-10-02 removes that once every
copy on the page carries it.

Host C wraps its section preview in one `<pie-theme scope="self"
provider="daisyui">` and sets `theme` to a DaisyUI theme name of its own. It
depends on a `theme` value other than `light`, `dark` or `auto` becoming
`data-theme` over the light base, and on the DaisyUI adapter keeping the id
`daisyui`.

Host S wraps the splitpane in `<pie-theme theme="light" scope="document">` and
places the `theme` tool at section level, so a learner can apply a color scheme.
Its stylesheet keys its scheme overrides on `data-color-scheme` on the root
element, which `<pie-theme>` writes there, so that attribute name and its
placement on `<html>` are API to it; see theme tokens below.

On 2026-11-23 `<pie-theme>` gained a forced-colors layer above `variables`:
while `(forced-colors: active)` matches it writes `Highlight`, `CanvasText` or
`GrayText` for the focus-outline, border and disabled tokens listed in the theme
README, and `tokens.css` carries the same map in an `@media` block. Outside
forced colors no host sees a difference. Under forced colors the browser already
repaints these properties, so the visible change is focus and selection drawn in
`Highlight`, disabled controls in `GrayText`, and system colors inside any
`forced-color-adjust: none` block. Host A declares `--pie-border` and
`--pie-button-border` as `transparent` on `pie-section-player-splitpane`, a
descendant of `<pie-theme>`, so inside the splitpane its values beat the
inherited map. Host M's provider supplies four border tokens, which the map replaces. Host S's
`inherit` on `--pie-border` and `--pie-button-border` now inherits the mapped
value. Host R's chrome aliases `--pie-border` under a scheme and so takes
`CanvasText`, and its contrast inspector reads system-color keywords for `--pie-border`,
`--pie-border-dark`, `--pie-button-border` and `--pie-button-focus-outline`.
Hosts V and C set none of the mapped tokens. Row verification dates are
unchanged.

### Internal layout CEs as style selectors (Hosts A, S)

The host reaches into the player's light DOM with Angular `::ng-deep` rules
targeting these tag names:

- `pie-section-player-splitpane` — sets CSS custom properties, restores `<p>`
  margins, and hosts a large block of authored-content class rules
- `pie-section-player-item-card` — background override
- `pie-section-player-passage-card` — background override

These tags are structural API to this host even though they are not entrypoints
in the section-player `exports` map. Renaming them, or moving a card out from
under the splitpane element, changes rendering there silently — no build error,
no runtime error.

A document-wide margin and padding reset in the host's global stylesheet exempts
`pie-item-player` and everything inside it, so authored item content keeps its
spacing only while each section item renders inside that tag. The section player
imports `@pie-players/pie-item-player` by name, so the element this host matches
is that package's registration. Renaming the tag, or rendering section items
through another one, removes that spacing silently.

Host A also matches the `pie-image-scroll` wrapper class in response values: it
strips those spans before scoring a preview. On `develop` the wrapper is applied
at render time and no longer reaches an element session, so the strip matters
only for sessions stored from 0.3.49 through the current release; the class
name stays API for those.

Host S reaches inside the splitpane with `::ng-deep` as well. It sets
`--pie-background-dark` on `pie-section-player-shell`, which takes effect
because the shell's open shadow root paints its background from that token, and
it clears borders, backgrounds, padding and margins on four internal classes:
`pie-section-player-content-card`, `pie-section-player-tabbed-content`,
`pie-section-player-items-pane` and `pie-section-player-passages-pane`. It also
sets `overscroll-behavior: auto` on the scrolling pane of each layout,
`pie-section-player-items-pane`, `-passages-pane`, `-tab-panel` and
`-vertical-content`, so the mouse wheel chains to the page that scrolls. The
shell tag, the shell reading that token, and the six class names are API
there; a rename brings back the frame it removes, or traps the wheel in a pane,
with no error. It strips
`pie-image-scroll` wrapper spans from response values before scoring, as Host A
does.

Host R styles the two layout hosts through `:global()` in two files and is
similarly exposed by the tag names, but only for flex sizing and overflow — it
sets no custom property and reaches no card. It styles no internal card tag at
all, so the two card tags are Host A's constraint alone.

Host C gives the two layout hosts `display` and a minimum height through
`:global()`, and hides the internal `pie-section-player-scroll-hint` class with
`!important`. Renaming that class brings the hint back there.

### Debugger and settings panel CEs (Host R only)

Five packaged panels, mounted as custom elements with object and string props
set from Svelte. The prop names are API and none is exercised by any other
consumer:

- event debugger — `toolkitCoordinator`, `sectionId`, `attemptId`, `maxEvents`,
  `maxEventsByLevel`, `persistenceScope`, `persistencePanelId`, plus a `close`
  DOM event the host listens for to hide the panel
- session debugger — `toolkitCoordinator`, `sectionId`, `attemptId`
- instrumentation debugger — `maxRecords`, `maxRecordsByKind`,
  `persistenceScope`, `persistencePanelId`
- PNP debugger — mounted with no props at all, so it depends on the panel
  reaching the runtime context on its own; the six props it declares are unused
- TTS settings — `toolkitCoordinator`, `storageKey`, `customProviders`, and an
  `onclose` callback prop

`customProviders` is the sharp one. The panel types its entries as
`CustomProviderDescriptor`, exported from the package since 2026-10-09, but Host
R builds them untyped: `{ id, label, description, checkAvailability, buildApplyConfig,
preview }`, plus a `mode` and an apply `message` the panel no longer reads. Until
the host imports the type, a change to the member names or to the context shape
is a silent no-op there — the panel loses a provider row and reports nothing.

## Programmatic API (Host R only)

The deepest coupling in the set, and the one no client-facing host has. From
`@pie-players/pie-assessment-toolkit`:

- The coordinator the section player builds, taken off `toolkit-ready` at all
  six call sites; the host constructs none (checked on its `develop`,
  2026-10-07). The playground also hands the layout element the registry it
  builds for `createToolsConfig`.
- `coordinator.updateAssessment(entity)` — driven off a `$effect`, so it is
  called repeatedly with a fresh entity carrying the same id; the method has to
  stay idempotent under that
- `coordinator.onPolicyChange(cb)`
- `coordinator.decideFeaturePolicy(featureId)`, guarded by a `typeof … ===
  'function'` check because the member is optional. The host reads `granted` and
  `reason` off the decision and renders `reason` to a person, so it is
  user-visible text, not diagnostics
- `coordinator.getSectionController({ sectionId, attemptId })` → `persist()`
- `coordinator.disposeSectionController({ sectionId, attemptId,
  clearPersistence, persistBeforeDispose })` — awaited, in five places, as the
  host's session-reset path. Both boolean options are set explicitly and in both
  polarities, so neither may become implied by the other
- `coordinator.subscribeSectionLifecycleEvents({ eventTypes, listener })`, with
  `eventTypes` narrowed to `section-loading-complete`,
  `section-items-complete-changed`, `section-error`. Wrapped in a `try` because
  the method throws before the first section is requested — the host relies on
  that documented throw rather than on a return value. Since 2026-10-08 a call
  during a section switch registers and binds to the incoming section, where it
  threw before
- `createToolsConfig({ source, strictness, toolRegistry, tools })` →
  `{ config, diagnostics }`
- Diagnostic shape `{ code, severity, path, message }`. The host branches on
  `severity === 'error'` and renders `path` and `message`; it declares the shape
  locally rather than importing `ToolConfigDiagnostic`, and it no longer
  constructs a diagnostic or reads any `code` value. Diagnostic **codes are no
  longer API to any consumer**; `severity`, `path` and `message` are
- Types imported: `ToolRegistry`, `ToolConfigStrictness`,
  `CreateToolsConfigArgs`, `ToolkitCoordinatorApi`, `ToolContextResolver`,
  `ToolContextResolverMap`, `FrameworkErrorModel` (checked 2026-10-08).
  `CanonicalToolsConfig`, `ToolConfigDiagnostic`, `ToolkitCoordinatorConfig` and
  `ToolkitCoordinatorHooks` are no longer imported — the config type is taken
  structurally through `ReturnType<typeof createToolsConfig>['config']`, which
  couples the host to the function's return type instead of to the type name.

From `@pie-players/pie-default-tool-loaders`:

- `createPackagedToolRegistry()` and `createPackagedToolRegistry({
  toolModuleLoaders })`, the latter passed `DEFAULT_TOOL_MODULE_LOADERS`
- `registry.register(registration)`, for `signLanguageRegistration` from
  `pie-tool-sign-language` — the only registration call in any checkout, made
  explicitly because signing is deliberately outside the packaged set
- `registry.getAllTools()` → `ToolRegistration[]`, read for `toolId` and
  `supportedLevels` to compute an all-levels placement. `supportedLevels` stays
  load-bearing, but as a filter input rather than something the host rewrites
- `registry.get(toolId)` and `registry.override(...)` are **no longer called**.
  The `protractor` / `lineReader` / `ruler` promotion to `section` level that
  used to run through `override` is gone; those three now reach the section level
  through the packaged registry's own `supportedLevels`. No consumer exercises
  `override` or unregister semantics
- `ToolRegistry.onRegistryChange(listener)` is called by no consumer.
  Section-player uses it internally so live registration changes reconcile
  without a host-forced rerender
- `createUniversalPersonalNeedsProfile()`, spread and then extended with support
  ids the host grants, so the returned profile must stay a plain object with a
  `supports` array rather than becoming frozen or class-based

From `@pie-players/pie-players-shared`: `CompositeInstrumentationProvider`,
`NewRelicInstrumentationProvider`, `DebugPanelInstrumentationProvider`. The
composite is constructed with the other two as an array, driven through
`initialize()`, and then handed to the section player as
`runtime.player.loaderConfig.instrumentationProvider` — so the constructed
instance has to satisfy whatever that runtime slot accepts, and the composite's
array-of-providers constructor argument is API rather than a convenience.

From `@pie-players/pie-theme`: `listPieColorSchemes()`,
`listPieThemeProviders()`, `resolveProviderVariables()`, and the token-registry
JSON with four of its five exported types (`PieThemeTokenRegistry`,
`PieThemeTokenRegistryEntry`, `PieThemeTokenScope`, `PieThemeTokenStatus`; not
`PieThemeSchemeParticipation`).

Two of those three go further than a call. `listPieThemeProviders()` is read for
each adapter's `id` and its `canRead(target)` predicate, and the host takes the
**first adapter in registration order whose `canRead` accepts the target** as the
provider name it reports — it re-implements the element's own auto-selection.
Registration order in that array is therefore observable behavior, not an
implementation detail. `resolveProviderVariables({ target, provider })` is read
for its key count, which the host displays next to that name specifically so the
two disagreeing becomes visible; returning a differently-keyed object silently
changes a number a reviewer is trusting.

Node-side, in server routes: `new GoogleCloudTTSProvider()` with
`GoogleCloudTTSConfig`, `new SchoolCityServerProvider()`, `PollyServerProvider`,
each driven through `initialize(config)` behind a memoized accessor, and
`TTSError` / `TTSErrorCode` — the host maps the `INVALID_REQUEST`,
`TEXT_TOO_LONG`, `AUTHENTICATION_ERROR`, and `RATE_LIMIT_EXCEEDED` members onto
HTTP status codes in two separate route helpers, so those **enum member names are
API**.

## Events and coordinator callbacks

| Name | Route | Consumers | Use |
| --- | --- | --- | --- |
| `toolkit-ready` | DOM event on the layout CE | A, R, S | Captures `detail.coordinator`. R keeps it as the coordinator its session reset and lifecycle logging drive, replacing it on each event |
| `pie-stage-change` | DOM event on the layout CE | R | Filtered on `detail.stage === "engine-ready"`, then calls the zero-arg `getSectionController()` off `currentTarget`. The stage vocabulary and this transition's timing are both API |
| `item-session-data-changed` | `subscribeItemEvents` | A, S | A: response capture → store dispatch → autosave. The handler also takes the event's item as the current item, marks it answered, submits the previously answered item when the item changes within the section, and in a preview mode requests a score, so an event naming an item other than the one on screen moves the host's current item. S: response capture; the fields it reads are below |
| `item-session-meta-changed`, `item-complete-changed` | `subscribeItemEvents` | S | Completion only: a change that flips `complete` without a new response, such as the end of an audio, arrives as one of these, and the host keeps its last response |
| `content-loaded` | `subscribeItemEvents` | A, S | A: per-item and `contentKind === "rubric"` load tracking; cancels a load-timeout watchdog. S: the first non-rubric one shows the item and cancels its load timeout |
| `section-loading-complete` | `subscribeSectionLifecycleEvents` | A, R, S | A subscribes with an empty handler; R logs it; S shows the item on it, as on `content-loaded` |
| `section-items-complete-changed` | `subscribeSectionLifecycleEvents` | A, R | A subscribes with no handler body; R logs it |
| `section-error` | `subscribeSectionLifecycleEvents` | A, R, S | Fatal for A and S: exits the delivery session. R logs it. Since 2026-10-08 a section that fails to start, or a revisited section that fails to update, delivers it to the subscriptions already registered. A subscribes on `toolkit-ready`, so from its second section on such a failure ends the session at once, where its load timeout ended it before |
| `item-session-changed` | DOM, bubbling and composed | A, R | `document`-level listener → snapshot + persist. R adds two listeners per route in the **capture** phase, so it depends on the event reaching `document` during capture as well as bubble. A change of an element's `complete` around an unchanged session dispatches one too, carrying that session, so each such change persists the session again. Correct responses that `addCorrectResponse` fills dispatch none |
| `session-changed` | DOM event out of the section player's toolkit, bubbling and composed | A, R | The same `document`-level handlers as `item-session-changed`, so each answer persists once per event. R listens in the capture phase here too |
| `session-changed` | DOM event out of `pie-item-player`, bubbling | P | Response capture; the fields it reads are below |
| `load-complete` | DOM event out of `pie-item-player`, bubbling | P, M | Half of P's item display gate. M's readiness signal to its shell, which times the remote out without it |
| `player-error` | DOM event out of `pie-item-player`, bubbling | P, M | Fatal for P: exits the delivery session. M classifies it by `code`; see the item-player section |
| `pie-resource-load-success`, `pie-resource-retry-success` | Resource monitor, bubbling out of `pie-item-player` | P | The other half of the display gate |
| `pie-resource-load-error` | Resource monitor, bubbling out of `pie-item-player` | P | Fatal: exits the delivery session, recording `detail.url` |
| `pie-resource-load-failed`, `pie-resource-retry-failed` | Resource monitor, bubbling out of `pie-item-player` | P | Logged with the serialized `detail` |
| `PiePlayerLoadEvent` | `document` event from the preloaded build's `index.js`, alongside `window.pieFixedPlayerLoaded` | S | S mounts the section player only after `window.pieFixedPlayerLoaded === true` or this event with detail `PIE-Fixed-Player-Load-Complete`; `PIE-Fixed-Player-Load-Failed`, or neither within its timeout, ends the session. P waits on the same signal only on its predecessor-player path |

The `content-loaded` payload fields Host A reads are `itemId`, `contentKind` and,
for a passage, `canonicalItemId`. It counts distinct `itemId`s and treats a count
equal to the section's expected item count as "section loaded", which cancels its
load-timeout watchdog; a `contentKind: "rubric"` event, which every passage load
is, cancels the watchdog on its own. Within a section, `content-loaded` reaches a
subscription only for that section's renderables, live or replayed on a rebind.
An event for a renderable outside the section brings the count to equality before
the section's own elements load, or cancels the watchdog outright when it is a
passage's, so a hung element bundle leaves the learner on an empty section with
no watchdog to end it. Since 2026-10-08 a section switch carries none of the
previous section's loads into the next section; until then every section after
the first received them, and A's watchdog could not fire there. A host that
resubscribes on `toolkit-ready` receives a revisited section's loads twice: on
the rebind of its existing subscription, and replayed to the new one. A's
section-render telemetry then fires once per replayed load unless it counts only
items it has not seen.

`item-session-changed` reaches `document` because it is dispatched through
`dispatchCrossBoundaryEvent` in
`packages/assessment-toolkit/src/runtime/tool-host-contract.ts`, whose default
init is `bubbles: true, composed: true`. Dropping those defaults silently
disconnects that host listener — now in two hosts rather than one.

The section player's `session-changed` leaves `<pie-assessment-toolkit>` through
the same helper. A listener on `document` receives each dispatch of either event
once. Since 2026-09-26 a listener on the layout element does too; until then it
received `session-changed`, `composition-changed`, `runtime-owned` and
`runtime-inherited` three times and `framework-error` twice, and no recorded host
listens there for any of the five. The runtime's internal events (`pie-register`,
`pie-unregister`, `pie-item-session-changed`, `pie-content-loaded`,
`pie-item-player-error`, `pie-try-action`, `pie-media-time-source`) stop at
the toolkit from the same date, where they used to reach `document`; no checkout
listens for one. An item shell forwards its first response unconditionally, too:
a page-wide 500 ms window used to drop an identical response from a second shell
for the same item, whether a second player's or a re-mounted one's. Checked
against all four checkouts on 2026-09-26 as a targeted lookup, so it does not
advance the verification date.

Since 2026-10-08 `framework-error`, `pie-stage-change` and `pie-loading-complete`
continue past the layout element to `document`, once each; until then they
stopped there. No checkout listens for any of the three above the layout element,
checked against every checkout in this pad on 2026-10-08 as a targeted lookup.

The `item-session-data-changed` payload is destructured as
`event.session.data[0]`, with `event.complete` read through an
`event.detail.complete` fallback. Reshaping the item event payload — nesting the
session, making `data` lazy, or emitting an empty `data` array — breaks response
capture rather than degrading it.

Host S reads `type`, `itemId`, `canonicalItemId`, `contentKind`, `complete`,
`component` and `session.data[0]` off item events, and skips
`contentKind: "rubric"`. It picks `answers` or `value` from that entry by the same
component-name match Host P applies to `session-changed`, so the authored tag
name has to survive in `component` there too, and reads the entry's `selector`,
`waitTime` and `element`. An event missing `session` or `complete` keeps the
last one it saw; the PIE session id comes from its own load call, never from an
event.

Host P attaches its eight `pie-item-player` listeners to a container of its own
around the player, so each depends on the event bubbling out of it; the
player's re-dispatch and the resource monitor both set `bubbles: true`.

Its item display gate opens only on `load-complete` plus, when the item's
content references the host's own asset domain, a `pie-resource-load-success`
or `pie-resource-retry-success` whose `detail.url` resolves to that domain with
`detail.duration > 0`. Short of both, the host's load timeout ends the session.
The resource monitor's DOM events are therefore a readiness signal there, which
pins three invariants: they fire whatever `trackPageActions` says and whether
or not a provider is ready; `detail.url` stays absolute, because the host parses
it with `new URL`; and `detail.duration` stays the unrounded resource-timing
value, since the instrumentation event rounds it and a rounded 0 fails the gate.

On `session-changed` it skips `detail.intent === "metadata-only"`, reads
`detail.complete`, and takes the response from `detail.session.data[0]`:
`answers` when `detail.component` contains `cloze-association`, `hotspot` or
`categorize`, `value` otherwise, plus that entry's `selector` and `waitTime`.
The match runs against the authored tag name, which `toPackageVersionedTag`
keeps as the prefix of the rendered versioned tag; a tag transform that dropped
it would store those three types' responses under the wrong field without an
error. An error thrown in that handler reaches the host's global error handler,
which ends the session, so once an item is displayed every `session-changed` it
does not skip has to carry a string `component` and a non-empty `session.data`,
and an event with `complete: true` has to carry them before display too. The
player fills a missing `component` with the element's tag and a missing
`complete` from whether the element's record holds a response, so a synthesized
or player-populated event meets both. A controller write-back dispatches no
event of its own; the next element event carries it. A change of an element's
`complete` around an unchanged session, such as an element whose completion
waits on its prompt audio reaching the end, carries the session and no `intent`,
so the host does not skip it.

It stores the response when its submit runs and then unmounts the player. The
teardown commit runs after the player has left its container, where the
container listener no longer hears it, so an answer inside an element's
debounce reaches the host through the focus-leave flush: a click on, or a key
press in, the host's submit control moves focus out of the player first.

## Controller and coordinator methods

Reached via `coordinator.getSectionController({ sectionId, attemptId })`,
`waitForSectionController(5000)`, or the CE's zero-arg
`getSectionController()`:

- `persist()` — A on section switch and on every session change; R after
  demo interactions, guarded by a `!controller?.persist` presence check and
  wrapped so a rejected promise is caught rather than surfaced
- `hydrate()` — A only, after `toolkit-ready`, with a retry loop while the
  method is absent
- `getSession()` — A only, snapshot before switching sections
- `applySession(session, { mode: "replace" })` — A only, resume, with a
  hand-built `{ currentItemIndex, visitedItemIdentifiers, itemSessions }`
  payload

`persist()` is the only controller method Host R calls. `hydrate`, `getSession`
and `applySession` are Host A's alone, so the session-resume path has exactly one
consumer and no reference implementation in the internally controlled host.

Also consumed off the coordinator by Host A:
`subscribeItemEvents({ eventTypes, listener })` and
`subscribeSectionLifecycleEvents({ eventTypes, listener })`, both returning an
unsubscribe function; `ttsService.stop()`; and
`toolCoordinator.getVisibleTools()` / `toolCoordinator.hideTool(id)`.

Host A filters `getVisibleTools()` by `id.startsWith("calculator:")` to hide
open calculators on navigation. Tool-id prefixes are therefore observable API.

Host S takes the same three off the coordinator, `subscribeItemEvents`,
`subscribeSectionLifecycleEvents`, and the `calculator:` prefix filter feeding
`hideTool`, plus `updateAssessment({ personalNeedsProfile: { supports } })`,
which binds the learner's profile on `toolkit-ready`. Each call is optional, and
every listener runs outside Angular's zone, which the host re-enters itself. It
calls no controller method and owns no persistence: it wants none, and achieves
that by deleting the default persistence's storage entries itself (see Default
section persistence key).

`applySession` keys `itemSessions` by the bare `item.id`, not by the QTI
identifier or the versioned item id. Host A maintains an explicit translation
between the three id forms because the session map and the emitted session
events use the bare form. Changing which id form appears in either place breaks
resume and response routing at once.

Every host guards these methods with optional-call syntax, so a method that
disappears degrades to a silent no-op — persist and hydrate stop happening with
no error surfaced. Removing one will not fail loudly downstream.

## Runtime configuration keys

Host A builds a `runtime` object with:

- `assessmentId`
- `player.hosted: true`
- `tools.providers.calculator.provider.runtime.authFetcher` — async function
  returning the Desmos auth payload
- `tools.providers.textToSpeech` — `enabled`, `backend: "server"`,
  `serverProvider: "custom"`, `transportMode: "custom"`,
  `endpointMode: "rootPost"`, `endpointValidationMode: "none"`, `apiEndpoint`,
  `lang_id`, `speedRate`, `cache`, `includeAuthOnAssetFetch`
- `tools.placement.item` and `tools.placement.passage` — arrays of
  `"calculator"` / `"textToSpeech"`
- `toolContextResolvers.calculator` — host resolver returning
  `{ visible, reason?, params: { calculatorType, availableTypes } }`. It reads
  the host's own item fields off `context.item`, so the section player's
  pass-through of item fields it does not type is load-bearing

Every one of these keys is live in production delivery. The custom TTS transport
combination in particular (`transportMode: "custom"` +
`endpointMode: "rootPost"` + `endpointValidationMode: "none"`) is a
deliberately unvalidated path; treat it as a supported configuration, not as a
loophole to tighten.

Since 0.3.75 a tool whose provider fails to start leaves the section on screen
and reports itself unavailable, unless policy grants it through an item
requirement, a district requirement, a profile support or a test-administration
override set to `true`; a granted tool's
failure ends in the section's error state. So a failing Desmos auth fetch leaves
the calculator unavailable and reports a recoverable `provider-init` error, where
before it showed only in the calculator panel; a calculator policy grants now
ends in the error state. A failing TTS endpoint is recoverable whatever the
policy, because browser speech takes over; only browser speech failing too counts
as the tool failing, where before a failing endpoint ended in the error state.
Host A passes no `lazyInit`, so text-to-speech still starts at the first
composition.

Host R sets the same eleven-key TTS provider config, the same three-part
unvalidated transport combination among them, and adds a twelfth key —
`providerOptions`, an untyped object. The toolkit merges it into the provider's
config; on the custom transport the request body is `{ text, speedRate, lang_id,
langId, cache }`, `langId` repeating `lang_id` for servers that bind camelCase,
and only three option names are read from it, so the host's
other keys reach no request. So that path has two consumers rather than one, and the
internally controlled one is where a tightening would surface first.
`providerOptions` itself has one consumer and no type constraint on the host
side.

Host R builds a larger `runtime` than Host A and a different one from what this
pad previously recorded:

- `assessmentId`
- `playerType` — `"iife"` / `"esm"` / `"preloaded"`, selected by a control, so
  all three branches are exercised there and nowhere else
- `lazyInit: true`, in the playground and the four section demos: text-to-speech
  starts at the first read-aloud instead of at composition, unless policy grants
  it. Until 0.3.75 the flag was ignored
- `tools` — a `createToolsConfig` output, not a literal
- `assessmentItemRefs[].settings`, derived from item metadata: `requiredTools`
  plus `toolParameters.calculator.type` on an item tagged for a calculator,
  `restrictedTools` on the rest
- `player.loaderConfig` — `trackPageActions` plus the constructed
  `instrumentationProvider`
- `env` — `{ mode: "gather" | "evaluate", role: "student" | "instructor" }`
- `onFrameworkError`, in the playground and the four section demos

Host C builds a smaller one:

- `assessmentId`
- `playerType: "iife"`
- `player.loaderOptions` — `bundleHost`, and `runtimeSupportCheck: "on"`
- `player.loaderConfig.trackPageActions: false`
- `tools.providers.textToSpeech` — `enabled` and `backend: "browser"`, nothing else
- `tools.placement.item` and `tools.placement.passage` — `["textToSpeech"]`
- `env` — `{ mode: "gather" | "evaluate", role: "student" | "instructor" }`,
  selected by a role control

No other host sets `runtimeSupportCheck` or the browser speech backend.

Host S builds one per item:

- `assessmentId` — a new value per render, the same as its `attempt-id`
- `playerType: "preloaded"` — the only client-facing host on that branch, which
  renders through whatever `pie-item-player` the page registered first and the
  elements the preloaded build registered
- `player.hosted: true`
- `tools.placement.section`, `.item` and `.passage`, from the learner's profile:
  `calculator` and `answerEliminator` per item, `annotationToolbar` per item and
  passage, `lineReader` and `theme` per section
- `tools.providers.calculator.provider.runtime.authFetcher`, set only when the
  launch carries a Desmos key, returning `{ apiKey }`
- `toolContextResolvers.calculator` — always
  `{ visible: true, params: { calculatorType: "basic", availableTypes: ["basic"] } }`

It is the first client-facing host to place tools at section level, and the
first to depend on `answerEliminator`, `annotationToolbar`, `lineReader` and
`theme` as tool ids.

`toolRegistry` stays a separate element property rather than a runtime key,
because the layout shell rather than the engine consumes it.

`env` on the section-player runtime has no client-facing backstop: only Hosts R
and C pass it — Host V passes `env` to the item player instead, and Host A passes
none. No host passes `runtime.coordinator`.

Host R is also the only host that feeds the player a `createToolsConfig` output
rather than a hand-written literal, so it is the only one that would notice the
canonical config type and the CE's expected `tools` shape drifting apart. It
passes `strictness: 'error'` to `createToolsConfig` at all six call sites — no
longer `'off'` — so a diagnostic this repository promotes to `error` severity now blocks that
host's render behind an error panel instead of logging.

## Hooks

Host A passes `hooks.cardTitleFormatter`, a function reading `context.kind`
(`"item"` / `"passage"`), `context.itemIndex`, `context.defaultTitle`, and
`context.passage?.name`. It renumbers questions across sections, so the
formatter is the only thing producing correct question numbers in that delivery.
Changing the context shape, or calling the formatter for a new `kind` without a
`defaultTitle`, produces wrong or blank card titles. It returns an empty string
when it gets no context, so an empty, non-string or throwing return must keep
falling back to `defaultTitle`; hiding a title takes `{ visible: false }` for
that reason.

Host C's formatter reads `context.kind` and `context.defaultTitle`: it keeps the
default for passages and blanks item titles. As of 2026-10-13 its checkout
blanks them with a zero-width space, which `trim()` keeps, so an invisible title
renders in a visible header; `{ visible: false }` is the supported return.
Until the host switches, stripping invisible characters from the return brings
"Question N" back there.

Host S's formatter ignores its context and returns `{ visible: false }`, so a
one-item section shows no card title.

Host R passes `onFrameworkError` in the runtime object, where it receives each
error once. A tool's start failure arrives there with `recoverable: true` unless
policy grants the tool, and the section stays on screen.

## Theme tokens set by hosts

Host A sets these on `:root`, on a host theme attribute selector, or on the
splitpane element, several with `!important`:

`--pie-section-player-card-header-background`,
`--pie-section-player-tab-active-background`, `--pie-tts-word-highlight`,
`--pie-tts-sentence-highlight`, `--pie-tts-line-highlight`,
`--pie-tts-word-underline`, `--pie-tts-word-shadow`, `--pie-background`,
`--pie-button-bg`, `--pie-button-background-color`, `--pie-button-color`,
`--pie-button-border`, `--pie-border`.

All thirteen resolve to real tokens in this repo, and thirteen is now the whole
set: the two inert names this pad recorded, `--pie-tts-word-color` and the
`--pie-tts-word-hightlight` typo, are gone from that host. Renaming or dropping
any of the thirteen changes that delivery's appearance with no build signal,
except the five `--pie-tts-*` highlight tokens: those are registry entries, so a
rename in `HighlightCoordinator.ts` trips `check:theme-tokens`.

Three of them — `--pie-background`, `--pie-button-bg`,
`--pie-button-background-color` — sit on the splitpane element in one rule that
host wrote to restyle the TTS and calculator triggers. The shared inline
calculator trigger no longer reads `--pie-background`: its resting fill resolves
`--pie-button-background-color` then `--pie-button-bg` then `--pie-white`, and
its hover fill `--pie-button-hover-background-color` then `--pie-button-hover-bg`
then `--pie-secondary-background`. That host sets both button names in the same
rule, so its rendered trigger is unchanged and its `--pie-background` declaration
is now redundant for this control. A host that styled the trigger through
`--pie-background` alone loses that lever and sets `--pie-button-bg` instead.

Host A also relies on being able to *win* against player styles at equal
specificity from outside, including with `!important`. Moving any of these
tokens behind a cascade layer, or resolving them at build time, removes that
lever.

Authored-content classes and player chrome now read the canonical families
rather than the literals they used to pin, so a host that sets a theme and none
of these tokens gets theme-driven values where it previously got fixed ones.
That is the intent — the literals were unreachable — but it is a rendering
change without a build signal, the same class of surface as the rest of this
section.

Host V sets exactly one, and this pad had not recorded it:
`--pie-passage-header-background`, passed as a one-entry JSON object through the
`variables` attribute on a `<pie-theme theme="light" scope="self">` that wraps
its item player. It is always present — the host's own prop only chooses between
a pale tint and white — so that header never falls back to the canonical surface
tokens there. The token is `component-public` and `optional` for schemes here, so
its own bridge to `--pie-section-player-card-header-background` is the surface to
hold still. Renaming it changes that delivery's passage headers with no build
signal, and dropping the `variables` pass-through on `pie-theme` removes the only
way that host themes anything.

Host R takes a third approach: it sets no `@pie-players` token value anywhere,
and instead reads the token registry and inspects computed values at runtime. It depends on token *names and metadata* staying addressable rather than
on any particular value. (Three `--pie-*`-shaped declarations do survive in it,
against a legacy selector and matching no token this repository defines; see the
consumer-side defects below.)

It imports `tokens.css` but **not** `color-schemes.css`, and that is now the
correct configuration rather than a gap. It activates a scheme by writing
`scheme` on its one `<pie-theme scope="document">`, which resolves the scheme and
writes every variable as an inline style on the root element; inline styles beat
any stylesheet, so importing `color-schemes.css` would add dead CSS and a
stale-override risk. Upstream scheme changes reach that host on its next version
bump with no edit on its side. `--pie-fixed-hue-collapse` is supplied along with
the rest — it is `canonical-semantic`, `required` for every scheme, and defined
in the resolver rather than in a stylesheet, so a host on the element path cannot
miss it. The hand-carried scheme fork this pad recorded, and the fixed-hue hazard
that followed from it, are both gone.

One `[data-color-scheme]` rule remains in that host and is **not** a token fork:
it reads eleven `--pie-*` names — `--pie-background`,
`--pie-secondary-background`, `--pie-dropdown-background`, `--pie-text`,
`--pie-primary`, `--pie-secondary`, `--pie-tertiary`, `--pie-border`,
`--pie-correct`, `--pie-missing`, `--pie-incorrect` — and maps them onto the
host's own palette slots, so an active scheme owns the host's chrome and not only
the item pane. All eleven exist here and all ten built-in schemes set every one
of them. This inverts the usual direction of exposure: the token *values* are
what that host consumes, and a change to any of the eleven repaints an entire
host UI rather than a player region.

The gate on the attribute no longer carries the weight it did. It was
load-bearing while the light Base Theme published `--pie-background` as
`rgba(255,255,255,0)`, because aliasing a host background slot to a transparent
value stripped the chrome of a background on every unschemed page; that value is
opaque white now, so the gate only scopes the aliasing to a resolved scheme. The
host's gate stays correct and needs no change, and its comment now gives that
scoping as the reason.

The runtime inspector adds two further dependencies. From `token-registry.json`
it reads six of the nine entry fields — `name`, `owner`, `scope`, `status`,
`category`, `fallbackPolicy` — and groups by `category` rather than by name,
specifically so a token added here appears there without a host edit; it ignores
`schemeParticipation`, `definedIn` and `documentedIn`. Separately it hard-codes
twenty token names in a contrast-pair list, which is the one place that host does
pin names: `--pie-text`, `--pie-background`, `--pie-secondary-background`,
`--pie-dropdown-background`, `--pie-primary`, `--pie-border`, `--pie-border-dark`,
`--pie-correct`, `--pie-incorrect`, `--pie-missing`, `--pie-button-color`,
`--pie-button-bg`, `--pie-button-hover-color`, `--pie-button-hover-bg`,
`--pie-button-border`, `--pie-button-focus-outline`, and the four
`--pie-section-player-tab-*` tokens. Renaming one drops a contrast row silently.

That inspector also composites a translucent token against the page backdrop
before measuring, a path it took specifically because `--pie-background` was
translucent. Every base theme and every scheme now publishes it opaque, so the
compositing path stays correct and stops being reached for that token, and the
rows pairing against it report a measured ratio where they previously reported an
unmeasurable one. Its own comment naming `--pie-background` as the reason for the
backdrop is stale.

On 2026-11-23 the five annotation highlight fills became registry entries,
`--pie-annotation-yellow-highlight` and its green, blue, pink and orange
siblings, set by both base themes and every built-in scheme. No checkout sets or
reads any of them. Host R's inspector lists them under the `annotation` category
with no edit on its side, and none is in its contrast-pair list. Hosts R and S,
the two placing `annotationToolbar`, see the fills follow the active scheme: a
dark scheme paints dark fills whatever the operating system prefers, each swatch
paints the paler fill it applies, and a learner who asks the system for more
contrast no longer gets saturated fills. Under Host R's dark DaisyUI themes
(`dracula`, `synthwave`, `night`) the adapter picks the dark fills from the
page's polarity. A host-registered scheme that leaves the fills unset gets the
set matching its page in the same way; no checkout registers one.

On 2026-12-01 six choice-state tokens became registry entries in the `choice`
category: a fill, a text colour and an outline for the hovered answer
(`--pie-choice-hover-bg`, `--pie-choice-hover-color`,
`--pie-choice-hover-outline`) and for the selected one (the same three under
`--pie-choice-selected-`), with a `palette` attribute and property on
`<pie-theme>` for the host's own values, merged between the provider and the
color scheme. The choice elements read the tokens ahead of the colours an item
authors for its states, and those ahead of their own fallbacks:
`--pie-background-dark` for the hover fill, `--pie-text` mixed into
`--pie-background` for the selected fill, `--pie-text` and `transparent`.
Neither base sets any of the six, so without host values items keep their
authored colours on a light or a dark page. Every built-in scheme, a
host-registered scheme that sets none of the six, and a provider palette over
the base of the other polarity invert, above a host's palette and the item: the selected answer takes the ink as its fill and the page as its
text, and the hovered one gains a dashed ink outline. No checkout sets or reads
any of the six or uses `palette`. Host R's inspector lists them under `choice`
with no edit on its side, and none is in its contrast-pair list; its DaisyUI
mapping sets both fills and texts, which beat an item's colours, and under its
dark DaisyUI themes the ink outlines. Host S sets `--pie-background-dark:
transparent` on its section-player shell, so in the default scheme an answer
whose item authors no hover colour shows none, as before, until the host sets
`--pie-choice-hover-bg`; under a scheme it gets the scheme's states, which its
reset list need not name. Host M's adapter supplies none, so its choices take
the item's colours or the element's fallbacks, the hover from the
`--pie-background-dark` the adapter sets on the same element, or the inverted
states under a dark shell palette.

On 2026-12-04 the read-along highlights took their accent from a registry entry
of their own, `--pie-tts-highlight-accent` in the `tts-highlight` category, in
place of `--pie-missing`. Both base themes and eight built-in schemes set amber,
and Black on rose and Black on violet a darker amber. The highlight coordinator
now picks the opacities so the text keeps 4.5:1 against the sentence band and
against the word painted on it, and the band holds 1.25:1 against the page; the
five `--pie-tts-*` tokens and their `!important` override path are unchanged.
No checkout sets or reads the accent. Host A sets all five `--pie-tts-*` tokens
with `!important` and keeps its colours. Every other host that reads aloud,
setting none of the five, paints amber where it painted red, at opacities that
differ per scheme; under a host-registered scheme or a provider palette that
leaves the accent unset, the light base's amber applies and the coordinator
measures it against that page. Host R's inspector lists the entry under
`tts-highlight` with no edit on its side, and it is not in its contrast-pair
list. `updateTTSHighlightStyle` now holds the same floors, and no checkout calls
it.

On 2026-12-07 `--pie-highlight` became a `canonical-semantic`, `required`
registry entry for the fill behind marked text that keeps the page's own ink.
Both base themes and every built-in scheme set it to
`var(--pie-annotation-yellow-highlight)`, so it resolves to the yellow
annotation fill, a host palette's own and the fill a palette takes from its
polarity included. It changes no existing value. No checkout sets or reads it,
and none sets the yellow fill it follows. Host R's inspector lists it under
`surface` with no edit on its side, and its `tokens.css` import gains the
declaration. Host M's adapter supplies neither name, so it takes the yellow fill
the polarity of its shell palette picks. Its first reader is pie-elements-ng's
select-text tokenizer in authoring, which falls back to the fill it painted
before.

On 2026-12-08 the surfaces that mean "page" moved from `--pie-white` to
`--pie-background`: the section split-divider grip, the spinner and content
loading scrims, the legacy `.kds-verdana2t`/`.Verdana2t` cell borders and the
calculator backing. The section scroll-hint fade now ends in
`--pie-background-dark`, the pane it sits over, and its non-NDS button takes the
`--pie-button-*` pair. The graph tool's toolbar moved onto `--pie-surface` with its
labels in `--pie-text`, the pressed tool `--pie-white` on `--pie-primary`. Ink on a
primary fill keeps `--pie-white`. The DaisyUI mapping takes `--pie-black` from
`base-content` in place of `neutral-content`. No checkout sets or reads
`--pie-white` or `--pie-black`. Under every built-in scheme and the DaisyUI adapter
`--pie-white` already equalled `--pie-background`, so those surfaces render as
before. A host that sets `--pie-background` but not `--pie-white` now gets its page
colour on them in place of white: Host A on the splitpane, whose grip follows it,
Host M through its adapter, and any host-registered dark scheme. Host S's
transparent `--pie-background-dark` on the shell makes its fade transparent too,
over a pane that is already transparent; Host C hides the hint. Hosts C and R run
the DaisyUI adapter, so the three shadows mixed from `--pie-black` (the tool shell,
the toolbar hover, the overlay placement controls) now darken on a light DaisyUI
page where they rendered light.

Host M sets thirteen, all `canonical-semantic`, through its provider adapter, so
they land as values on its `<pie-theme>` element rather than through a
stylesheet. Eleven are read from the shell's palette properties —
`--pie-text`, `--pie-background`, `--pie-background-dark`,
`--pie-secondary-background`, `--pie-primary`, `--pie-primary-light`,
`--pie-border`, `--pie-border-gray`, `--pie-border-light`, `--pie-border-dark`,
`--pie-incorrect` — and `--pie-primary-dark` and `--pie-faded-primary` are mixed
from three of those. Its own control inside `<pie-theme>` reads `--pie-background`
and `--pie-primary`. Renaming one of the thirteen leaves PIE's light default in
place of the host's value with no build signal, and a canonical token the player
starts reading that the adapter does not supply resolves from the light base
there.

Host S sets `--pie-section-player-card-border: transparent` on the splitpane and
`--pie-background-dark: transparent` on the shell (see the layout section). While
`data-color-scheme` is on the root element it also sets `--pie-background`,
`--pie-background-dark`, `--pie-button-bg`, `--pie-button-color`,
`--pie-button-border`, `--pie-border` and `--pie-text` to `inherit` on
`<pie-theme>` and the splitpane, `--pie-button-background-color` to `initial`,
and `--pie-section-player-card-header-background` and
`--pie-section-player-tab-active-background` to `var(--pie-secondary-background)`.
All twelve names exist in the registry. With a scheme applied, the player's
backgrounds and button colors therefore come from the scheme values on the root
element, and a token the player starts reading in their place escapes the
override.

## Direct `dist` path references

Host A lists three stylesheets in its build config by literal path:

```
node_modules/@pie-players/pie-theme/dist/tokens.css
node_modules/@pie-players/pie-theme/dist/color-schemes.css
node_modules/@pie-players/pie-theme/dist/font-sizes.css
```

These bypass the package `exports` map. All three are also exported under their
bare names, so the `exports` map alone is not enough to protect this host —
**the `dist` filenames themselves are API here**. Renaming, splitting, or
merging any of those three files breaks that build. `components.css` was a
fourth entry here until Host A dropped it in favor of letting `pie-item-player`
install that stylesheet itself; see Content stylesheet delivery below.

`font-sizes.css` is bundled but not activated. Every rule in it is scoped under a
`data-font-size` attribute, and no host sets that attribute anywhere in its
source — so all three currently take only its `:root { --pie-font-scale: 1 }`
default, and its rules match nothing. So the file's *rules* are safe to change
while its *filename* is not — the inverse of the rest of this section, where the
values are the fragile half. The first host to set the attribute inherits whatever
those rules then say, with no build signal, and Host A and Host R both take patch
releases on caret ranges.

Host R additionally hard-codes the CDN path
`@pie-players/pie-item-player@<version>/dist/pie-item-player.js` on four preview
routes, so that filename is API too. It matches the package's `exports` map
target on `origin/develop`, but the CDN path bypasses the map, so renaming the
`dist` entry file breaks those routes even if the bare specifier keeps resolving.
Two of the four routes fall back to `latest` when no version is supplied, so a
rename lands there as soon as it publishes, with no install and no build. Its
preloaded-package view does the same with
`@pie-players/pie-preloaded-player@<version>/dist/index.js`, the entry Host P
also loads by name, and its item and passage print routes with
`@pie-players/pie-print-player@<version>/dist/print-player.js`.

Host P serves `@pie-players/pie-preloaded-player` itself. An install step copies
the package's `dist/` into a static-asset directory named for the installed
`version`, the host commits that copy, and the page that mounts the host loads
the copied `index.js` as a module script, picking the directory by a version
string the host's launch configuration supplies. That makes three things API
there: `dist/index.js` as the entry name; `dist/` as a self-contained tree whose
runtime imports are all relative — `preloaded.js`, `elements/` with its
chunks, `mathjax/`, `pie-item-player.js`, and the `chunks/` both player modules
import, with `index.js` naming each file under `mathjax/npm/` beside it by
`new URL(…, import.meta.url)` in `math.assetUrls`;
and a `version` string usable as a directory name. The generated package has no
`exports` map, so none of this passes through one. A break shows up only in the
browser, as a failed import before any player exists, and ends in the host's load
timeout.

Host S does the same, with the copy made by a postinstall step and checked at
build time against its exact pin; older version directories stay alongside. The
same three things are API there, and the failure ends the same way, at its wait
for `PiePlayerLoadEvent`.

`@pie-players/pie-section-player@<version>/dist/browser/pie-section-player.js`,
exported as `./browser`, is a self-contained build that Host R loads from a CDN
by version. It is API in the same way: the entry filename, and `dist/browser/`
as a tree whose imports are all relative — `chunks/`, and `assets/` once a
packaged tool ships a file — so a host that copies it needs the whole
directory, one per version. The npm entry `dist/pie-section-player.js` is
byte-identical with and without it.

Host C's dev server matches the installed `pie-players-shared` package's `dist/`
directory by path, to strip a trailing `sourceMappingURL` comment from each file
it serves. No file in that `dist` on `1.0.0-beta.1` ends in one, so the rule
changes nothing, and a moved directory leaves it matching nothing.

## Single-file bundle (Hosts A, S)

Verified against Host A's checkout on 2026-09-24, and Host S's on 2026-10-16.
Host S builds the same way, with the same Cortex stub alias and the same 13 MB
warning and 14 MB failure budget, and pins exactly, so a release can fail its
build only when it upgrades. Everything below about eager `import()` and
computed specifiers applies to it, except that it sets
`playerType: "preloaded"` and so loads no element bundle at all.

Host A deploys its element as one JavaScript file, where a lazy chunk would
404, so its webpack build turns chunk splitting off and compiles every
`import()` eagerly. Every module reachable through an `import()` from a
`@pie-players` package it bundles is therefore initial-bundle weight there,
whether or not that code path runs: each `pie-tool-*` package the packaged tool
loaders import
(`packages/default-tool-loaders/src/packaged-capability-composition.ts`),
placed or not, and speech-rule-engine with its `base`, `en` and `es` locale
tables (0.8 MB). Lazy loading takes nothing out of that file; deleting code or
sharing one copy of it across packages does.

Its production build warns past 13 MB of initial bundle and fails past 14 MB,
and its caret range takes each patch on the next install, so a patch can fail
that build with no change on Host A's side. Host A has resolved
`@pie-players/pie-calculator-cortex` to a local stub in its build since the
toolkit's Cortex provider, new in 0.3.69, took it past that budget with about
7 MB of engine. Since 2026-10-14 the packaged calculator set
(`packages/default-tool-loaders/src/calculator-providers/packaged-calculator-providers.ts`)
holds only the Desmos and GeoGebra adapters, so no package Host A bundles imports
the engine and the alias matches nothing; checked as a targeted lookup, without
re-verifying this section. The budget now holds only while no engine of that
weight joins the packaged set. A host that wants one composes it in through
`createCalculatorToolRegistration`.

An `import()` of a specifier computed at runtime cannot reach the network
there. The build resolves it against an empty module context, which rejects
with `Cannot find module`. Host A sets no `playerType`, so it runs the default
`iife` strategy (`DEFAULT_PLAYER_TYPE` in
`packages/assessment-toolkit/src/runtime/core/engine-resolver.ts`), which loads
element bundles by script tag; the `esm` strategy's loader would reject every
element.

## TypeScript resolution (Hosts A, S)

Verified against Host A's checkout on 2026-09-25, and Host S's on 2026-10-16.
Host S is in the same position: `node10`, `skipLibCheck` off, and `pie-theme`'s
root the only `@pie-players` declarations its program loads. It declares the
`item-section` subpath itself, because the section player's declarations import
`pie-players-shared` subpaths, so a change to `sectionFromItem`'s signature
reaches it with no type error.

Host A type-checks with TypeScript's `node10` resolution, which this repository
does not support (see
[TypeScript](../install/packages.md#typescript)),
and leaves `skipLibCheck` at its default, `false`, so every `@pie-players`
declaration its program loads is checked. That program loads `pie-theme`'s root
declarations and nothing else: the `pie-section-player` component subpath is a
side-effect import, which `node10` leaves unresolved without an error.

Its type-check fails when a declaration reachable from `pie-theme`'s root imports
an `exports`-only subpath, or when Host A imports the root of a package whose
declarations do. Nine packages' root declarations fail under `node10`, the
toolkit, the section player and the item player among them, all on subpaths of
`pie-players-shared` or the toolkit. Moving Host A to `bundler` resolution
removes the constraint.

## Bundle evaluation order (Host M)

Verified against the checkout on 2026-10-02.

Host M bundles `pie-item-player`, `pie-theme` and its element into one ES module
with nothing external and every dynamic import inlined, so each of those modules
evaluates as that file does. Three modules of its own evaluate ahead of the
player: one hides the page's `MathJax` global, one sets the content-style opt-out
and installs its copy, and one registers its preloaded element.

The first works around the vendored `0.3.74-dev.1` build. The math renderer
`pie-players-shared` depends on, `@pie-lib/math-rendering-module`, carries
MathJax 3, whose TeX setup calls `MathJax.loader.preLoad` on any page-global
`MathJax` with a loader, and Rollup evaluates an inlined dynamic import at
startup. The shell installs MathJax 4 once a view has typeset LaTeX; its loader
has no `preLoad`, so the throw stopped the remote loading. Host M deletes the
global and restores it in a microtask.

The item-player build now defers that module's evaluation until the IIFE
strategy first sets math rendering up, which Host M's `preloaded` strategy never
does, so the workaround is dead once Host M takes a release with the deferral.
`check:bundle-safety` fails on a published chunk that carries MathJax 3 without
it, and `item-player-host-mathjax.spec.ts` bundles the player the same way
against a MathJax 4 global.

The item player's own MathJax 4, the browser build of
`@pie-element/shared-math-rendering-mathjax` it imports for markup math on a
page with no math renderer, is a dynamic import as well, so in Host M it
evaluates at startup with its font chunks, about 2.9 MB. It neither reads nor
writes `window.MathJax`, and the shell's MathJax 4 is left alone. From adapter
0.1.3 it takes its files' location from the registration, and the bundle URL
gives it none (see the item-player section).

The element builds Host M bundles (`@pie-element/multiple-choice`
13.4.0-next.15, adapter 0.1.1-next.2) do write `window.MathJax` (checked
2026-10-08). Since 0.3.74 the `preloaded` strategy installs no page renderer, so
on a shell page without its own MathJax the element adapter sets
`window.MathJax` with `useSingleDollar: true` and loads `mathjax@4` from
jsDelivr, whose default startup typesets the whole shell page: `$`-delimited
text outside the remote renders as math. With the shell's MathJax on the page
the element uses that copy and nothing else is typeset. Elements on adapter
0.1.3 or later set `startup.typeset: false` and load only from the asset URLs
or root the registration gives. Host M passes none (see the item-player
section); `registerPreloadedElements(elements, { math: { assetUrls } })` gives
them.

## Two item-player copies on one page (Host S)

Verified against the checkout on 2026-10-16.

Host S's page carries two builds of the item player: the preloaded build the
outer page loads, and the one the section player brings into the host's bundle.
Their versions are paired by the launch configuration alone (see the version
paragraph under Consumer profiles). `pie-item-player` is defined by whichever
registers first: `definePieItemPlayer` stands down when the tag is taken, and
the preloaded build's `index.js` skips importing its own copy when it is. The
elements reach the section player's copy only through the page-wide
`window.PIE_REGISTRY` and `window.PIE_PRELOADED_ELEMENTS` that
`registerPreloadedElements` writes.

So the invariants there are cross-version: both registration paths stay
guarded, the two globals keep their shape across releases in both directions,
and either item-player build renders elements registered by the other. A shape
change that ships in lockstep passes every in-repo test and breaks that host
whenever its two halves are on different versions.

The content stylesheet is cross-version there too. `installContentStyles`
installs once per page, so when the preloaded build evaluates first, as on the
fallback launch that appends the bundle late, its `components.css` styles the
section player's tools. The answer eliminator sets its marks' layout and a
fallback stroke inline, and its toggle icon's size and paint as attributes, so
an older stylesheet leaves them in place; that stylesheet's own rules still
apply as its version wrote them, such as a dim that reaches the toggle.

## Default section persistence key (Host S)

Host S runs with the toolkit's default section persistence and wants none of it.
It gives every render a fresh `assessmentId` and `attempt-id`, so nothing
resumes, and deletes every `localStorage` entry under
`pie:section-controller:v1:<assessmentId>:` on item change and teardown, so
nothing accumulates. The key format in `ToolkitCoordinator.ts` is therefore API
there. Renaming the prefix, reordering its segments or moving off `localStorage`
leaves stale entries growing per item, with no error. The default persistence
neither reads nor writes without an `attempt-id`, so a host that passes none
stores nothing; the coordinator's `createSectionSessionPersistence` hook is not
reachable through the layout elements.

## Replaced global `Promise` (Host P)

Verified against the launch page that serves Host P on 2026-10-13.

Host P's page loads zone.js 0.9.1 ahead of the player for every launch form
except the fixed ones, and zone.js replaces the global `Promise` with its own.
That implementation has `all`, `race`, `resolve`, `reject` and the prototype
methods, and lacks `allSettled`, `any`, `withResolvers` and `try`. Host A's
fixed launch skips that script, since its own build bundles a newer zone.js.

The invariant is that shipped code calls no other `Promise` static.
`settleAll` in `@pie-players/pie-players-shared/promise` stands in for
`allSettled`, and `check:bundle-safety` fails any built bundle that calls one
outside the four.

## Content stylesheet delivery

The most fragile shared surface, because it changed underneath the hosts.

`packages/item-player/src/pie-item-player.ts` inlines
`@pie-players/pie-theme/components.css?raw` and installs it into
`document.head` at import time via `installContentStyles`
(`packages/players-shared/src/ui/content-styles.ts`). That shipped in
the **0.3.61** tarball, under `14666b3`, and is documented under **0.3.62**.
The two disagree because 0.3.61 was published with the changeset held back, so
item-player's 0.3.61 changelog shows only a lockstep dependency bump while that
release's tree already contained the installing code. Version comparisons here
use 0.3.61 as the threshold; a host reading only the changelog will over-pin
to 0.3.62. The player installs nothing when the host already loads a copy,
recognized by the `--pie-content-styles` sentinel even inside `@scope`, and
removes its own copy when the host's lands later. The explicit opt-out is
`data-pie-content-styles="host"` on `<html>`; `auditContentStyles` warns once per
page when a host sets it and then loads nothing.

Consequences per host:

- **Host V** pins `0.3.53`, before the fix, and works around its absence by
  importing the stylesheet text from `pie-theme` and re-injecting it wrapped in
  `@scope (.item-content)`. The scoping is deliberate: `components.css` carries
  bare `h1`–`h6`, `table`, `th`, `.table`, and `.text-center` selectors that
  bleed onto a surrounding host UI if applied document-globally. From 0.3.61
  until the host-copy detection landed, upgrading gave that host a *second,
  unscoped* copy installed by the player, reintroducing exactly the bleed it
  scoped around, plus a duplicate warning. Its copy is injected alongside the
  player import, so either can arrive first; the player now stands down in both
  orders, and the host needs no attribute or code change on upgrade. Deleting its
  own copy would bring the global copy, and the bleed, back.
- **Host A** dropped its build-config `components.css` entry and now cedes
  ownership to the player entirely: no opt-out attribute, no stylesheet import
  of its own, so it is in the healthy configuration.
- **Host R** imports no copy of its own either, so it is also in the healthy
  configuration. Re-derived: it references `components.css` only in a comment
  recording that importing it there made the stylesheet load twice.
- **Host P** imports no copy and sets no opt-out, so its preloaded build installs
  the stylesheet and it is in the healthy configuration too. It styles no player
  DOM and sets no `--pie-*` token.
- **Host M** sets the `data-pie-content-styles="host"` opt-out and installs its
  own copy, imported as text and wrapped in `@scope (pie-item-player)`, from a
  module that evaluates before the player's. It did so against bare rules
  restyling the shell around it, on a build that predates the
  `[data-pie-content]` scoping. On the scoped release its copy still matches,
  since the player's content root sits inside its scope root, and duplicates
  what the player's own copy would now do. The opt-out is page-wide, so every
  other player on that page gets content styles only through Host M's copy,
  which reaches `pie-item-player` alone.

Hosts V and M supply their own copies: V keeps the player's copy out through
sentinel detection, M through the opt-out. Any further change to how content
styles are delivered has to account for both, and for the other three relying on
the player's copy by supplying none.

Two rules were removed from it outright: a `#stimulus` / `#item` pair of
50%-wide left floats and a `.lrn_feature h3` margin override. The float pair is
the one to check against a host — it laid out two global ids as columns, so a
host page carrying either id got the layout whether or not it wanted it, and the
recorded rows show no host relying on that. A third, `.lrn_width_auto.table`, was
removed on the premise that no rendered content carries it; migrated content does,
and it was restored on 2026-10-06. Also gone from the
heading reset is `font-weight: 500`, so authored headings render at the browser's
weight; hosts V and A both load this stylesheet and will see that.

Separately from delivery, the stylesheet's own colors now resolve through
canonical tokens. For a host on the base light theme the values are the ones it
already rendered, with one visible exception: legacy `kds-*` table headers take
`--pie-background-dark`, so their fill lightens from `#d3d3d3` to `#ecedf1`.
Hosts V and A both load a copy of this stylesheet and neither sets `--pie-text`
or `--pie-white`, so both see it on upgrade.

## Authored stylesheet resources

`itemConfig.resources.stylesheets[*].url` reaches hosts through content, and
one host also fills it from source. Host C carries QTI `<stylesheet>` references
through its staged preview config and rewrites asset references to its asset
service's preview URLs, which sit on another origin. It sets no
`allowed-style-origins`, so since the same-origin default (`9868ee1`) the player
rejects those stylesheets and logs why. Content imported from Learnosity custom
questions carries CDN stylesheet URLs the same way, and every host renders it
under the same rejection. No host sets `external-style-urls` or
`allowed-style-origins`. Re-derived 2026-10-25; this corrects the `9868ee1`
changelog entry, which recorded no consumer of either surface.

## Host-served endpoint contracts

A surface class no other host has. PIE ships no dictionary
endpoint — `pie-tool-dictionary` posts to a path the host configures — so the
wire shape is a contract this repository defines and a host implements.

Host R implements it. Its dictionary route serves the shape the packaged panel
reads, keyed exactly as `pie-tool-dictionary` expects: request `{ keyword,
language?, max? }`, response carrying results under `entries`, each entry
requiring `word` and taking definitions under `senses`. It also distinguishes an
empty result from an unsupported language and from an upstream failure, because
the panel words those three differently to a learner.

Renaming `entries` or `senses`, or moving the request keys, therefore breaks a
*host-implemented endpoint* rather than host code — no build error and no type
error anywhere, on either side. The same applies to `pie-players-shared`'s
`tools/term-lookup` response reader, which is where those key names live; that
host imports the subpath nowhere but depends on its parsing behavior entirely.

Nothing exercises this end to end today: that host's forked placement preset
never places the dictionary capability (see the consumer-side defects below), so
the endpoint is ahead of its own wiring. A contract break would sit undetected
until the capability is placed.

## Change-risk quick reference

Grouped by who breaks, not by how hard the change is. Host R is ours and
refactoring it is expected, so a surface only it touches is not a constraint —
change it and fix Host R in the same push.

**Silent breakage in a client-facing host (V, A, P, M or S). Coordinate before
shipping.**

- Renaming `pie-section-player-splitpane`, `pie-section-player-item-card`,
  `pie-section-player-passage-card` or `pie-item-player`, moving a card out from
  under the splitpane element, or rendering section items through another tag
- Renaming or dropping any `--pie-*` token listed above, including
  `--pie-passage-header-background` and its bridge to
  `--pie-section-player-card-header-background`
- Dropping the `variables` attribute on `pie-theme`, which is Host V's only
  theming lever
- Renaming any of the three `pie-theme/dist/*.css` files Host A lists by
  literal path
- Changing `bubbles` / `composed` defaults on cross-boundary events
- Reshaping `content-loaded` or `item-session-data-changed` payloads, or their
  emission cardinality
- Removing a controller method that hosts call with optional-call syntax
- Filtering unknown keys out of `env`
- Filtering untyped fields off the item a tool context resolver receives as
  `context.item`: Host A's calculator resolver reads its own item fields there
- Changing which item-id form appears in session maps or session events
- Retyping `show-toolbar` or `debug` to `Boolean`, or dropping either the string
  or the boolean form of `show-toolbar`
- Moving `definePieTheme()` between the `pie-theme` index and `theme-element`
- Layering generated theme CSS, resolving Host A's tokens at build time, or
  otherwise preventing its outside `!important` declarations from winning
- Changing how content styles are delivered, without accounting for Host V's
  scoped copy, which keeps the player's copy out only through sentinel
  detection and matches only while its scope root contains the player, Host M's
  scoped copy behind the `data-pie-content-styles="host"` opt-out, and Hosts A, P
  and R relying on the player's copy
- Renaming `data-pie-content`, or moving it off a player's content root
- Renaming or removing a `pie-item-player` property Host P sets, taking one out
  of the element's declared `props` map, or renaming the `"preloaded"` strategy
- Renaming `session-changed`, `load-complete`, `player-error` or any of the five
  `pie-resource-*` events Host P listens for, stopping one bubbling out of
  `pie-item-player`, or emitting `player-error` or `pie-resource-load-error` for
  a condition the player recovers from
- Renaming `pie-item-container`, moving it into a shadow root, or putting any
  node ahead of the item markup inside it: Host P's testing mode reads its first
  child's tag name
- Gating the resource monitor's DOM events on `trackPageActions` or on provider
  readiness, rounding their `detail.duration`, or reporting a relative
  `detail.url`
- Dispatching `session-changed` without a string `component` or with an empty
  `session.data`, or a tag transform that drops the authored tag name
- Renaming the preloaded build's `dist/index.js`, or giving anything under its
  `dist/` a runtime import from outside that tree
- Changing what the implicit instrumentation default sends, in volume or in
  attribute names, which lands in Host P's observability account
- Copying the host's `session` instead of projecting onto it, or resetting the
  response on a reconnect or an `env` change, which Host M's set-once session
  relies on
- Changing `registerPieThemeProvider` or the `ThemeProviderAdapter` `id` /
  `canRead` / `read` shape, letting a named provider fall through to `auto`, or
  keeping the empty values a provider returns
- Renaming any of the thirteen tokens Host M's adapter supplies
- Changing `sectionFromItem`'s arguments or the `section` it returns, or
  removing the `./item-section` subpath: Host S declares the type itself, so no
  type error reaches it
- Renaming `item-session-meta-changed` or `item-complete-changed`, or carrying a
  completion-only change on another item event type: Host S records completion
  from those two alone
- Renaming the section player's `runtime.playerType` key or its `"preloaded"`
  value, which Host S sets, or making that strategy render anything but the
  page's registered `pie-item-player` and preloaded elements
- Renaming the `answerEliminator`, `annotationToolbar`, `lineReader` or `theme`
  tool ids, or narrowing `supportedLevels` so `lineReader` or `theme` leaves
  section level or `annotationToolbar` leaves passage level: the tool drops out
  of Host S's toolbar
- Changing the `<baseToolId>:` prefix of a tool instance id: Hosts A and S hide
  open calculators on navigation by filtering `getVisibleTools()` on
  `calculator:`
- Removing `updateAssessment` or ignoring a profile bound through it after
  `toolkit-ready`, which Host S calls with optional-call syntax
- Changing the `pie:section-controller:v1:` key format or moving default
  section persistence off `localStorage`: Host S's cleanup then misses and
  entries accumulate
- Renaming `pie-section-player-shell`, its shadow styles no longer reading
  `--pie-background-dark`, or renaming `pie-section-player-content-card`,
  `-tabbed-content`, `-items-pane`, `-passages-pane`, `-tab-panel` or
  `-vertical-content`, which Host S restyles
- Renaming `data-color-scheme` or moving it off the root element, which gates
  Host S's scheme overrides

**Build or runtime failure in a client-facing host (A, M, P, S). Coordinate
before shipping.**

- Adding weight behind an `import()` in any package Host A bundles, a new entry
  in the packaged tool loaders or the packaged calculator set included: its
  single-file build puts all of it in an initial bundle that fails past 14 MB
- Putting an `import()` of a computed specifier on a path Host A runs, making
  `esm` the default `playerType` among them: it rejects in that build
- Importing an `exports`-only subpath from any declaration `pie-theme`'s root
  reaches: Host A type-checks those declarations under `node10`, which cannot
  resolve one
- Renaming the `calculator` tool id, which Hosts A and S place, or
  `textToSpeech`, which Host A places: under the default `tool-config-strictness`
  an unknown placement id fails the toolkit's coordinator with a
  `coordinator-init` framework error
- Renaming a `registerPreloadedElements` entry field, or no longer accepting a
  module namespace for `element` or `controller`: Host M registers as its bundle
  evaluates, so the throw stops the remote loading. Skipping alignment for a
  registered package fails its item's load
- Renaming `ITEM_PLAYER_UPDATE_ERROR`, `PIE_CONTROLLER_RUNTIME_ERROR` or
  `PIE_CONTROLLER_CONTRACT_ERROR`, or reporting a recoverable failure under a new
  `player-error` code: Host M treats every other code as fatal
- Renaming `load-complete`, without which Host M's shell times the remote out
- Evaluating the bundled MathJax 3 at module load or on the `preloaded` path:
  its `MathJax.loader.preLoad` call throws on the shell's MathJax 4, at load once
  Host M drops its workaround and at first render regardless
- Calling a `Promise` static other than `all`, `race`, `resolve` or `reject`
  in shipped code: Host P's page replaces the global `Promise` with one that
  lacks the rest, so the call throws there
- Renaming `PiePlayerLoadEvent`, its two detail strings or
  `window.pieFixedPlayerLoaded`: Host S waits on them before mounting and ends
  the session when neither arrives
- Changing the shape of `window.PIE_REGISTRY` or `window.PIE_PRELOADED_ELEMENTS`,
  or dropping the guard on either `pie-item-player` registration path: Host S
  pairs a section-player bundle and a preloaded build of different versions on
  one page, so a lockstep change still breaks it
- The same single-file and `node10` constraints listed for Host A, which Host S
  shares on its next upgrade, its pins being exact

**Hosts R and C only. Change freely; land the internally controlled host fix in
the same push.** Host R's checkout was available for the 2026-08-19 refresh, so
its entries are re-derived rather than remembered. Host C's are from 2026-10-13.

- `pie-section-player-vertical` (R, C), and the `pie-default-tool-loaders`
  exports, which Host R alone imports. The tools those loaders package reach
  Hosts A and S through the section player, so their weight, ids and levels are
  in the groups above, the `annotationToolbar` capability id among them, which
  Host R also names in seven places, in tool config objects and in its own
  placement lists
- Requiring an explicit registration call from a `pie-tool-*` package that
  currently self-registers on import
- Renaming a `TTSErrorCode` member
- Changing `supportedLevels` beyond Host S's placements, or the
  `ToolRegistry.getAllTools` and `register` signatures
- `createToolsConfig`, `onPolicyChange`, `decideFeaturePolicy`,
  `disposeSectionController`, and `updateAssessment`'s idempotence under
  repeated calls (Host S calls it once per render)
- The `granted` and `reason` fields on `FeaturePolicyDecision` — `reason` is
  rendered to a person there, so its wording is user-visible in that host
- `subscribeSectionLifecycleEvents` throwing before the first section is
  requested; Host R catches that throw rather than checking a precondition
- `pie-stage-change`'s stage vocabulary, and the `engine-ready` transition
  arriving before the zero-arg `getSectionController()` can answer
- The theme token registry — six of its nine entry fields and four of its five
  types — the registration order `listPieThemeProviders()` returns adapters in,
  `resolveProviderVariables`' key set, and the `tts-server-*` provider classes.
  The adapter shape itself is Host M's too, above
- The `ColorSchemeSnapshot` return of `listPieColorSchemes()` and the `id` /
  `name` fields on its descriptors
- `dist/pie-item-player.js` as a CDN filename, and `render-stimulus`,
  `allowed-resize` and `loaderOptions` on `pie-item-player` — the three of that
  host's ten properties no client-facing host sets
- The `bundleHash`, `elements` and `loaderVersion` fields of a generated
  preloaded package's `pie` block, and the registry publish time beside them
- `runtime.lazyInit`, `runtime.player.loaderConfig`, and `env` on the
  section-player runtime; C sets all but `lazyInit`
- `content-max-width-no-passage`, `content-max-width-with-passage` and
  `split-pane-min-region-width` on the layouts, and `runtime.player.loaderOptions`
  through the section player (C)
- The `pie-section-player-scroll-hint` class name (C)
- `applyElementVersionOverridesPreserveTags`, `parseElementOverridesFromUrl`
  and `extractPackageInfo` in `pie-players-shared/pie`, and that entry evaluating
  in Node (C)
- A `theme` value outside `light` / `dark` / `auto` becoming `data-theme`, and
  the DaisyUI adapter's `daisyui` id (C)
- The card title fallback treating anything beyond whitespace as a title,
  until C returns `{ visible: false }` (C)
- The five debugger and settings panel CE prop sets, and the `customProviders`
  entry shape, which Host R builds without importing `CustomProviderDescriptor`
- `providerOptions` on the TTS provider config
- `<pie-print>`'s `resolve` property, set before `config`, and `defaultResolve`
  from the print player: R calls it with `(tagName, pkg)`, probes the returned
  `url`, and substitutes `{ tagName, pkg, url, module: true }` when that file is
  missing, so the resolver signature, the `url` field and `module` as the flag
  for a plain module import are API there; `dist/print-player.js` as a CDN
  filename too
- The element specs browser ESM loads admit without a host policy: Host R's
  print routes and `esm` strategy load a tagged or range spec only once its pin
  makes it exact
- The dictionary lookup wire contract. It breaks a host-served *endpoint*, so no
  typecheck spans the boundary; the shape is now importable, though —
  `DictionaryLookupRequest` / `DictionaryLookupResult` reach consumers from
  `pie-tool-dictionary` as of the declaration-emit fix below, and their picture
  equivalents from `pie-tool-picture-dictionary`

`createToolsConfig` is typed in Host R, so a signature change there surfaces as a
type error on its next typecheck rather than at runtime. The rest of this list
does not: `env`, the CE prop sets and `customProviders` are all untyped on
Host R's side of the boundary, the dictionary contract crosses an HTTP endpoint no typecheck can
span even now that its shape ships, and the `pie-item-player` properties arrive
over a CDN with no typecheck at all.

**Nobody. No coordination needed.**

- The assessment player, the tabbed section layout, the toolbars package, and
  `pie-context` — no consumer imports any of them
- `pie-tool-text-to-speech`, deprecated on npm and no longer published, and
  `hasSpokenAlternate` on `TtsServiceApi`, which only that panel called. Hosts A
  and R declare the package and import nothing from it, so their ranges keep
  resolving to its last published version, `0.3.74`; Host R's own
  `HTMLElementTagNameMap` entry for the tag is a local type. No checkout calls
  the method. Checked against all five checkouts on 2026-10-08 as a targeted
  lookup, so it does not advance the verification date
- `pie-item-shell`, removed: section-player item cards render `pie-item-scope`,
  which takes the shell's attributes and keeps its `data-pie-shell-root="item"`
  marker and the card's classes. No checkout names the tag
- Attributes and props on the layout elements not listed above, including the
  additive `locale` attribute on `pie-item-player` and the section-player layouts,
  the additive opt-in `session-snapshot` property with its
  `session-snapshot-available` event, and the additive `session` property on the
  section-player layouts and `pie-assessment-toolkit`, which no host sets. Without
  it a section controller is still created through `hydrate()`, so Host A's
  resume path is untouched
- The optional `initialSession` argument on
  `ToolkitCoordinatorApi.getOrCreateSectionController`. Host R imports the
  interface without implementing it, and no host calls the method
- `baseId` and `version` becoming optional on `AssessmentItemRef.item` and its
  `passage`, and `name` on that passage. Host R assigns its own item type into
  the field and reads neither back through the PIE types; Host A declares its own
  item-ref type
- `@pie-players/pie-players-shared/i18n` in any form — the pre-adoption layer had
  no call site in any checkout, so its replacement breaks nobody
- Additive optional members on `ToolRegistration`, `ToolbarContext`,
  `ToolSurfaceServices` and the toolkit runtime context
- `<pie-item-scope>`, the `runtime-ready` event, `sectionBound` on the host
  runtime context, the coordinator's `getToolRegistry`, `onReadyChange` and
  `eagerInit`, and `isTTSStartFailure` — no checkout uses any of them
- A `<pie-assessment-toolkit>` without a section starting its coordinator at the
  first item scope that registers, and taking a `toolRegistry` set after that in
  place; `adoptToolRegistry` taking a registry after `null`; the toolbar's
  empty-registry warning waiting 10 s. Every recorded host runs the toolkit
  inside a section player, which binds at the section and always passes a
  registry, and none calls `adoptToolRegistry`
- `theme="auto"` behavior on `pie-theme`
- The additive `ToolRegistry.onRegistryChange` observer and recoverable
  `tool-surface` framework-warning kind; no recorded host calls or branches on
  either surface
- `DesmosCalculatorConfig` under its old owners, and the `desmos` field on the base
  `CalculatorProviderConfig`. Both are now on the Desmos adapter package. No
  checkout imports a calculator type at all, so the move is a source break with no
  source to break
- The `desmos` option bag itself, deleted on 2026-08-27, the deprecated
  `apiKey`/`proxyEndpoint` fields on the settings type deleted with it, and that
  type renamed `DesmosCalculatorConfig` -> `DesmosCalculatorSettings` to match the
  Cortex and GeoGebra adapters. Neither host offering Desmos passed a config bag:
  Host A configures it through `provider.runtime.authFetcher` alone, and Host R
  through a top-level `authFetcher` the registration ignores. The
  settings type keeps an index signature, so `settings` still accepts the two
  credential names from a stale caller and still drops them before the vendor
  constructor
- `GeoGebraCalculatorProviderConfig` as the name of GeoGebra's `initialize()`
  argument, renamed `GeoGebraCalculatorProviderInit` on 2026-08-27; the old name
  now types `createCalculator`'s argument, as it does on the other two adapters.
  No checkout offers GeoGebra
- `COMMON_LIBRARIES`, `libraryLoader` and `LibraryLoaderImpl` on the toolkit's
  `./tools/client` subpath, with `LibraryConfig`, `RetryConfig`, `LoaderStats` and
  `LibraryLoader` from its `types`. Deleted on 2026-08-27: no checkout names any of
  the eight, nothing in this repository used them either, and each provider loads
  its own vendor script
- `CortexToolProvider`, `DesmosToolProvider` and `GeoGebraToolProvider` on the
  toolkit's `./tools/internal` subpath. They moved into `pie-default-tool-loaders`
  with the engine imports on 2026-09-25, and no checkout imports that subpath
- `calculator-cortex` in the packaged calculator registration, removed on
  2026-10-14 with the three provider classes, which became one
  `LazyCalculatorToolProvider`. No checkout selects that id or names a provider
  class, and a host that wants Cortex composes it in through
  `createCalculatorToolRegistration`
- `Calculator` and `CalculatorProvider` as interfaces to implement, and the
  additive optional argument on `CalculatorProvider.initialize`. Every implementor
  is a package in this repository
- `CalculatorProvider.destroy()` leaving the calculators it created mounted. The
  Desmos and GeoGebra adapters destroy them as of 2026-08-27, matching Cortex.
  This pad records no host constructing a calculator provider directly — both
  hosts that offer Desmos reach it through the `pie-tool-calculator` element —
  and the toolkit's own teardown destroys the tool component first, so the added
  call lands on calculators that are already gone. Each calculator is destroyed at
  most once, so either order is safe
- Message-override keys on `CortexCalculatorMessages`. Six viewport controls and
  their group label were added on 2026-08-27, and two keypad keys later the same
  day; `CortexCalculatorMessageOverrides` is a partial, so an override object that
  omits them still type-checks
- Members of `CortexFunctionId`. `log-base-n` was added on 2026-08-27 and is in the
  default scientific and graphing sets, so a host that passes no
  `allowedFunctions` gains the capability and one that passes an explicit list
  keeps exactly what it named. A host narrowing the set is unaffected: the union
  only widens, and an unrecognized member would have been rejected before the
  addition rather than after
- The exact text of a Cortex answer. Exactly-representable trigonometry now
  answers `0` and `0.5` where the numeric path answered `6.123233996e-17` and
  `0.5000000000000008`, and an exponential mantissa no longer carries trailing
  zeros. A *displayed* answer also takes the locale's decimal separator as of
  2026-08-27, so a comma-separator locale reads `1,5`. No consumer reads a
  calculator answer: it is rendered inside the tool and reaches a host only through
  `exportState`, whose provider state carries the expression rather than the
  formatted result — and the separator is applied at the display boundary only, so
  the exported state, the history entries and `getResult` stay `.`-separated and a
  state saved under one locale is not reinterpreted under another
- `DesmosCalculatorProvider` on the toolkit's `./tools/client` subpath. Both hosts
  that offer a Desmos calculator reach the provider through the calculator package
  instead; one of them serves the proxy endpoint that only the calculator package's
  provider supports. Nothing imports the toolkit's copy
- `TTSToolConfig` and `TTSRuntimeSettings` as names, and the fields on which the
  two differ. The one host that configures server TTS sets eleven keys, all of them
  in the intersection of the two shapes, so folding them into one owner is
  invisible there
- `AuthoringValidationResult`. Re-derived on 2026-08-19: the one
  `validateModels()` call in any checkout is on a legacy `pie-author` element from
  the predecessor package, not on anything this repository ships. No consumer
  reaches the type at all
- The `highlighter` capability id. The hosts that place annotation highlighting
  name `annotationToolbar`, and no checkout passes `highlighter` to PIE as a tool
  or support id. Host S's own profile flag of that name maps to
  `annotationToolbar`
- `ToolConfigDiagnostic` as a name, and every diagnostic `code` value. The one
  host that read a code no longer does — it declares the diagnostic shape locally
  and branches on `severity` alone. `severity`, `path` and `message` stay live
- `ToolRegistry.override` and unregister semantics. No consumer calls either; the
  one host that did has moved to `getAllTools` plus `register`
- `resolvePieTheme()` and `observePieColorSchemes()`, and the `description` /
  `kind` / `preview` fields on a scheme descriptor
- The four `--pie-section-player-tab-*` token *values*. They are named in one
  host's contrast list, but they resolve inside a section-player component rather
  than on the root element, so that host reads them as empty either way — the
  names are API there, the values reach nobody
- Exports deleted as unused on 2026-09-28: the legacy tool types, the
  `ToolCategory` enum and `responseDiscovery` on the toolkit's `./tools/client`
  subpath, which kept its calculator types until it was deleted on 2026-10-08
  (below); the `ToolCoordinator` and
  `HighlightCoordinator` constructor argument; `isPassageEntity`, `isPrerelease`,
  `formatVersion`, `SessionChangedEvent`, `LoadResponse`, the `Tracker` types,
  `BUILDER_ORIGIN_URL`, `renderMath` and `initializeMathRendering`'s renderer
  argument on `pie-players-shared`; `BackendScope` and `BackendEventDetail` on
  the item player. No checkout imports any of them. Host R declares its own
  types and math helpers under several of these names, none resolved from this
  repository
- `<pie-item-scope>` and `createShellScope` on the toolkit, added on 2026-10-07,
  and the item and passage shells publishing through `createShellScope`, which
  republishes a changed scope to tools already subscribed. No host renders a
  shell or imports the scope
- The `content-language` attribute on `pie-assessment-toolkit`,
  `runtime.contentLanguage` on the section-player layouts and the
  `contentLanguage` member of the toolkit runtime context, added on 2026-10-07.
  No host sets either input, so content language stays `en-US` wherever markup
  names none
- The `isolation` attribute on `pie-assessment-toolkit`, added on 2026-10-08
  beside the property the section-player layouts set, and a `coordinator` passed
  to a nested toolkit winning over the outer toolkit's. No host nests a toolkit
  or sets `isolation` itself
- The toolkit's `./runtime/internal` and `./policy/internal` subpaths, deleted on
  2026-10-08, and `./tools/internal`, renamed `./tools/registration` and cut to
  what a package imports from it. The section player's engine vocabulary moved to
  `./runtime/engine`, and the shell event bridge and the content-region,
  content-language, catalog-context and flat-tree helpers the tools use moved to
  the root, and later the same day back to `./tools/registration` (below). The
  provider registry's `ToolProviderConfig` was renamed
  `ToolProviderRegistration`, leaving the name to the tools-config shape. Checked
  against all five checkouts on 2026-10-08 as a targeted lookup, so it does not
  advance the verification date: no checkout imports any toolkit subpath or names
  either type
- The toolkit's `pnp-standard-features` module, deleted on 2026-10-08 with its
  `./services/pnp-standard-features` subpath and the six root exports
  (`QTI_STANDARD_ACCESS_FEATURES`, `ALL_STANDARD_ACCESS_FEATURES`,
  `EXAMPLE_PNP_CONFIGURATIONS`, `isStandardAccessFeature`, `getFeatureCategory`,
  `getFeaturesInCategory`). Nothing read it at runtime; support ids resolve
  against the registry. Checked against all five checkouts on 2026-10-08 as a
  targeted lookup: no checkout imports any of them
- `AssessmentSection.personalNeedsProfile` and the `PersonalNeedsProfile` fields
  `activateAtInit`, `districtPolicy.policies` and `testAdministration.mode`,
  `startDate` and `endDate`, deleted on 2026-10-08. Policy read none of them, and
  a `testAdministration` without a `toolOverrides` entry no longer turns automatic
  PNP enforcement on. Checked against all five checkouts on 2026-10-08 as a
  targeted lookup: only Host R sets one, a profile on the section objects of its
  section demos, cast `as any`. It now reaches nothing, the PNP debugger
  included; binding it as the assessment's with `updateAssessment` keeps it
- The toolkit root, cut on 2026-10-08 from 326 names to 185: the names Host R,
  the players and the demo apps import, and the types their signatures carry.
  The 32 names only tool packages import moved to `./tools/registration`, with
  the 5 types their signatures carry, and 7 names that entry already exported
  left the root. 96 names nothing imports were deleted, among them the backend
  activity-session adapters, the item loader, the session-storage helpers and
  the context keys the `connect…` functions wrap, and `isHostDeniedFeature`
  stays only on `./policy/engine`. The section-player debugger and settings
  panels import from `./tools/registration` and keep their props and `close`
  event. Checked against all five checkouts on 2026-10-08 as a targeted lookup,
  so it does not advance the verification date: Hosts V, A, P and M import
  nothing from the toolkit, and Host R's eight root imports all stay
- Tool surfaces deleted on 2026-10-08. On the toolkit: the `./tools/client`
  subpath; `connectAssessmentToolkitRuntimeContext` on the root and
  `connectAssessmentToolkitShellContext` / `…RegionScopeContext` on
  `./tools/registration`, which duplicated the `connectTool…` functions; the
  singular `toolComponentFactory` override; and `ToolCoordinator.resetZIndices`.
  `ToolbarContext.getGlobalElementId` now takes the element id, and the
  coordinator's `getVisibleTools` and `hideAllTools` take an optional
  `{ baseId }` filter. On `pie-default-tool-loaders`: `calculatorProviderConfig`,
  `createDefaultToolModuleLoaders`, `createSectionToolModuleLoaders`,
  `ITEM_TOOL_MODULE_LOADERS`, `SECTION_TOOL_MODULE_LOADERS` and
  `registerSectionToolModuleLoaders`. The packages `pie-tool-calculator-geogebra`,
  `-cortex`, `-inline-geogebra` and `-inline-cortex` were removed, since
  `<pie-tool-calculator>` and `<pie-tool-calculator-inline>` mount every provider
  `tools.providers.calculator` selects, and the answer eliminator's
  `globalElementId` prop became `elementStateKeys`. Checked against all five
  checkouts on 2026-10-08 as a targeted lookup, so it does not advance the
  verification date: no checkout names any of them. Host A's
  `getVisibleTools()` prefix filter feeding `hideTool` and Host R's
  `pie-tool-calculator-desmos` import keep working

## Consumer-side defects worth reporting upstream

Recorded here because they shape what "breaking" means, not as work for this
repo.

- Host A registers a `document`-level listener for `section-loading-complete`.
  That name exists only as a coordinator callback event type, never as a DOM
  event, so the handler — which re-applies a session snapshot after content
  registration — never runs.
- Host A subscribes to `section-loading-complete` and
  `section-items-complete-changed` through the coordinator with handler bodies
  that do nothing.
- Host V's local type declaration for `pie-item-player` lists `env.mode` values
  the host never passes and omits several properties the element supports.
- Host A declares a local two-member `CalculatorType` where PIE defines three. Its
  content tags name only those two, so `graphing` is unreachable through its
  resolver rather than merely missing from the type.
- Host R declares the dictionary response shape locally rather than importing it.
  Both forks existed because the packaged types were declared but never shipped;
  the declaration-emit fix gives each an import to replace it.
- Host R declares its own local copy of the preferred tool-placement preset rather
  than importing the packaged `SECTION_PLAYER_PREFERRED_TOOL_PLACEMENT`, so a
  capability added to or removed from the packaged preset never reaches it. The
  fork is now five capabilities behind at section level — magnification, the two
  dictionaries and their Spanish variants — which is why that host serves a
  dictionary endpoint and never shows a dictionary panel. Its item and passage
  lists still match. The last surviving instance of the forking pattern its color
  schemes used to share. The `./browser` build it loads exports the preset from
  2026-11-17 (checked on its `develop` that day).
- Host R builds its tool registry from the `./browser` build it loads by version,
  but takes `createUniversalPersonalNeedsProfile()` from its npm install of the
  loaders, so the profile can grant a different release's universal set. The
  build exports the function from 2026-11-17.
- Host R's contrast inspector keeps its own fifteen pairs, so a relationship the
  theme adds, such as the pressed trigger glyph's `--pie-white` on
  `--pie-primary`, never reaches it. `pie-theme` exports the relationships its own
  check measures as `PIE_THEME_CONTRAST_RELATIONSHIPS` from 2026-11-17.
- Host R declares four `@pie-players` packages it imports nowhere:
  `pie-calculator-desmos`, `pie-tool-text-to-speech`,
  `pie-section-player-tools-shared`, `tts-client-server`. The packaged registry
  reaches `pie-calculator-desmos` without the declaration, and nothing reaches
  `pie-tool-text-to-speech`, which is deprecated and gone from this repository:
  the registry's text-to-speech tool is `pie-tool-tts-inline`, and the host's
  local tag type names an element nothing defines. None of the four is load-bearing, and together they make
  its dependency list overstate what it consumes, which is what made the previous
  entrypoint rows wrong in the other direction.
- Host R sets `--pie-padding`, `--pie-spacing` and `--pie-gap` on a legacy
  `pie-player` tag from the predecessor package. None of the three is a
  `@pie-players` token — they are absent from `tokens.css` and from the registry —
  and the tag is not one this repository ships. Three dead declarations against a
  dead selector, and the only `--pie-*` values that host declares at all.
- Host P sets `show-bottom-border="false"` and `hosted="true"` as string
  attributes on `Boolean` props. Boolean attributes read `"false"`, `"0"`,
  `"off"` and `"no"` as false, so both come out as the host means. Before that
  they read presence and the border came out `true`, invisible only because it
  draws in `evaluate` mode and that host always gathers.
- Host P omits `render-stimulus` and `allowed-resize` on its `@pie-players`
  path, though `pie-item-player` declares both, so `renderStimulus` stays `true`
  and a stimulus-linked item renders its passage. Its predecessor path renders
  it too: `render-stimulus="false"` there is a string attribute on a `Boolean`
  prop, which reads `true`. Only binding the property turns it off.
- Host R's contrast inspector reads the four `--pie-section-player-tab-*` tokens
  off the root element. They are `component-public` and resolve inside a
  section-player component, so those four rows measure an empty value regardless
  of theme. Four of its twenty contrast rows are therefore always uninformative.
- Host M hard-codes the three recoverable `player-error` codes and declares the
  event detail locally without `recoverable`. From the release carrying that
  field, `detail.recoverable` replaces the list and the exported
  `PieItemPlayerErrorDetail` replaces the local type.
- Host M declares `HTMLElementTagNameMap` entries for `pie-item-player` and
  `pie-theme`, which both packages declare from that release too. The types are
  identical, so the local entries become redundant without conflicting.
- Host M's comment on registering its provider says an earlier PIE remote leaves
  it on default colors. True on its vendored build, stale once every
  `pie-theme` copy on the page carries the page-wide registry.
- Host S passes `answerMasking`, `highlighting`, `readingMask` and
  `colorContrast` to `updateAssessment` as profile supports, and its comments
  call them toolkit ids. Supports match tool ids, and none of the four names a
  tool, so the profile grants nothing and each tool shows through placement
  alone. The tool ids are `answerEliminator`, `annotationToolbar`, `lineReader`
  and `theme`.

## Refresh procedure

Follow
[`consumer-api-dependencies-maintenance.md`](./consumer-api-dependencies-maintenance.md).
It owns the full procedure for every harness and for doing it by hand: the
redaction rule, how consumer checkout paths resolve — including asking the
developer for any that cannot be found — and the rules for rewriting the risk
groups. In Claude Code the `consumer-dependency-audit` skill and command trigger
it automatically.
