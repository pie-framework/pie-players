# Accessibility Catalogs

This guide defines the accessibility catalog data model and how the PIE runtime
consumes it. An accessibility catalog attaches alternative representations to
one piece of content: a spoken script or recording, a signed video, a
transcript, braille and others. The guide covers the catalog types, card forms,
references from markup, recordings, read-aloud suppression and scope, then SSML
extraction and the toolkit, section player, item player and print player
wiring. It is for
host integrators wiring catalogs into delivery, and for authors and importers
producing catalog content.

## Table of Contents

1. [Standards Basis](#standards-basis)
2. [Catalog Model](#catalog-model)
3. [Registration and Lookup](#registration-and-lookup)
4. [SSML Extraction from PIE Content](#ssml-extraction-from-pie-content)
5. [TTSService Integration](#ttsservice-integration)
6. [PNP Integration](#pnp-integration)
7. [Section Player Integration](#section-player-integration)
8. [Item Player Integration](#item-player-integration)
9. [Print Player Integration](#print-player-integration)
10. [Authoring Conventions](#authoring-conventions)
11. [References](#references)

---

## Standards Basis

The catalog model adapts the accessibility catalogs of QTI (Question and Test
Interoperability) 3.0, which took them over from APIP (Accessible Portable Item
Protocol). Both specifications are maintained by 1EdTech, formerly IMS Global.
Learner eligibility follows AfA PNP 3.0 (Access for All Personal Needs and
Preferences), the project's standards baseline.

PIE departs from QTI in five places:

- Catalogs are JSON on the assessment, passage, item or model entity, and on
  `config.extractedCatalogs`, in place of QTI XML.
- `CatalogType` is open: QTI's `ext:` vendor types pass, and any other unknown
  token is stored and logged ([Supported Catalog Types](#supported-catalog-types)).
- A card may carry `payload`, a structured form for types a string cannot
  express, such as a signed video.
- Read-aloud suppression is `data-tts-suppress`; importers map QTI's
  `data-qti-suppress-tts` ([Suppressing Read-Aloud](#suppressing-read-aloud)).
- A support id is the camelCased AfA PNP 3.0 term where AfA names the
  capability, such as `textToSpeech` or `signLanguage`.

---

## Catalog Model

### Supported Catalog Types

| Type | Description | Use Case | Rendered by PIE |
|------|-------------|----------|-----------------|
| `spoken` | A TTS script (SSML), or a recording of one as a media payload | Read-aloud | Yes: `TTSService` |
| `sign-language` | Signed video, as a structured media payload | Deaf/hard-of-hearing | Yes, once a host registers `@pie-players/pie-tool-sign-language` |
| `transcript` | Text transcript of an audio stimulus | Deaf/hard-of-hearing | Yes: the packaged `transcript` capability |
| `braille` | Braille-ready transcriptions | Blind users with refreshable displays | No: resolvable, host-consumed |
| `tactile` | Descriptions for tactile graphics | Tactile diagram readers | No: resolvable, host-consumed |
| `simplified-language` | Plain language alternatives | Cognitive accessibility, ELL | No: resolvable, host-consumed |
| `audio-description` | Extended audio descriptions | Visual content for blind users | No: resolvable, host-consumed |
| `extended-description` | Detailed text descriptions | Complex diagrams/images | No: resolvable, host-consumed |

- `sign-language` renders in the section player's media region, gated on the
  `signLanguage` PNP support
  ([`@pie-players/pie-tool-sign-language`](../../packages/tool-sign-language/README.md)).
- `transcript` renders above the item or passage in the section and print
  players, gated on the `transcript` PNP support unless the card sets
  `visibility: "always"`.
- A host renders the other types itself, reading them through the resolver
  (`getAlternative`, `getCatalogsByType`).

`CatalogType` stays open because QTI's support vocabulary is extensible: a token
PIE does not name is still stored and still resolvable by a host that asks for
it. A vendor extension takes QTI's `ext:` prefix (`ext:custom-pronunciation`)
and passes without comment. Any other unknown token, `"spokn"` included, is
registered and logged once per distinct token, on the card side ("stored but no
reader asks for that type") and on the lookup side ("cannot match any card"). A
host that checks before registering imports `isKnownCatalogType` from
`@pie-players/pie-assessment-toolkit/services/AccessibilityCatalogResolver`.

### Card Content: String Or Payload

A card carries **either** `content` **or** `payload`, never both, and `catalog`
is the only thing that says which to read. `catalog` is QTI's
`qti-card@support`, and QTI gives `qti-card` one content slot:

```typescript
interface CatalogCard {
  catalog: string;    // 'spoken', 'sign-language', 'braille', …
  language?: string;  // the card entry's xml:lang
  visibility?: string; // presentation policy for the capability that reads it
  content?: string;   // the string form: SSML for `spoken`, text for `braille`
  payload?: CatalogCardPayload;  // the structured form, read according to `catalog`
}
```

`content` is optional because some types have no string form at all. A signing
card needs a second source, a MIME type, a poster and a time range, so it carries
`payload` and no `content`. Nothing is mirrored between the two, so there is
never a second copy of the same URL to fall out of sync, and the payload carries
no type tag of its own that could disagree with `catalog`.

Consumers select by `catalog` type, then validate the form they expect:

- A `catalogId` passed to `TTSService.speak` reads only a card's string form. A
  named card with no `content` counts as no catalog, and resolution moves on to
  the content's `data-catalog-idref` regions and then to generated speech.
- A `data-catalog-idref` region reads either form of a `spoken` card: a
  recording when one resolves, its script otherwise
  ([Recorded Audio as a Spoken Alternate](#recorded-audio-as-a-spoken-alternate)).
- A `sign-language` card carrying a bare URL in `content` is reported and
  ignored.

### Catalog References in Content

PIE elements provide the interaction (multiple choice, drag-and-drop,
constructed response); they live in
[pie-elements-ng](https://github.com/pie-framework/pie-elements-ng). Authored
content lives in item config model fields and in passage and rubric HTML, and
references a catalog with `data-catalog-idref` on the element whose content the
catalog replaces. An element renders its model content and preserves those
markers. Keep the PIE element `id` aligned with `config.models[].id`.

```typescript
const item = {
  accessibilityCatalogs: [
    {
      identifier: 'prompt-001',
      cards: [{ catalog: 'spoken', language: 'en-US', content: '<speak>What is the main idea?</speak>' }]
    },
    {
      identifier: 'choice-001-A',
      cards: [{ catalog: 'spoken', language: 'en-US', content: '<speak>Choice A. Plants need sunlight.</speak>' }]
    }
  ],
  config: {
    markup: '<multiple-choice id="q1"></multiple-choice>',
    elements: {
      'multiple-choice': '@pie-element/multiple-choice@x.y.z'
    },
    models: [
      {
        id: 'q1',
        element: 'multiple-choice',
        prompt: '<div data-catalog-idref="prompt-001">What is the main idea?</div>',
        choices: [
          { value: 'a', label: '<span data-catalog-idref="choice-001-A">Plants need sunlight to grow.</span>' },
          { value: 'b', label: '<span data-catalog-idref="choice-001-B">Water is essential for life.</span>' }
        ]
      }
    ]
  }
};
```

```html
<!-- Passage or rubric HTML can also reference a shared catalog. -->
<div data-catalog-idref="passage-photosynthesis">
  <p>Photosynthesis is the process by which...</p>
</div>
```

### Two Cards of One Type: Script and Recording

A `spoken` node may carry both a reading script and a recording of it, in the same
language. This is APIP's pattern, kept by QTI 3's migration guidance: the script
is what the recording was generated from and its fallback when the clip cannot
play.

```typescript
{
  identifier: 'prompt-1',
  cards: [
    { catalog: 'spoken', language: 'en-US', content: '<speak>A plant absorbs…</speak>' },
    { catalog: 'spoken', language: 'en-US', payload: { media: { /* audio */ } } },
  ],
}
```

A card carries exactly one of `content` or `payload`, so the slot is already the
discriminator and no extra field is needed. A lookup picks one with `form`:

```typescript
resolver.getAlternative('prompt-1', { type: 'spoken', language: 'en-US', form: 'payload' });
```

`form` is a **preference, not a filter**: an absent preferred form still returns
the other card, so callers check what they got. It applies *within* a language
rung and never across one — a recording in the requested language beats a script
in that language, but a script in the requested language beats a recording in
another. Omit `form` for first-match resolution.

`getAllAlternatives` keys on type, language **and** form, so both cards are
reported.

### Recorded Audio as a Spoken Alternate

A `spoken` card may carry a recording instead of a script. QTI 3 treats a script
and its recording as one support, so a recording needs no PNP entitlement of its
own.

```typescript
{
  catalog: 'spoken',
  language: 'en-US',
  payload: {
    media: {
      version: 1,
      id: 'prompt-audio',
      kind: 'audio',
      sources: [{ src: '/audio/prompt.mp3', type: 'audio/mpeg' }],
    },
    fragment: { startSeconds: 4, endSeconds: 9 },  // optional slice of a longer file
  },
}
```

- **Highlighting is the node as a block**, not word by word: a recording emits no
  word-boundary events. Word-level highlighting stays on the synthesized path.
- **`media.kind` must be `audio`.** A video filed under `spoken` is refused, so
  signing and speech cards cannot swap roles.
- **The first source is used.** An `<audio>` element with alternative `<source>`
  children signals failure through a path that is awkward to observe, and a
  dependable fallback matters more than encoding negotiation.
- **`fragment` becomes a Media Fragments URI**, with the end bound enforced by the
  player because browser support for it is inconsistent.
- **The rate setting applies** via `playbackRate`; voice selection does not.
- **Failure degrades to the script**: playback retries the node with its
  `content` card. With no script authored, the failure is reported rather than
  silently skipped.
- **Suppression still wins**, below.

The `read-aloud-accommodations` section demo exercises all of this, including a
clip that fails to load.

### Suppressing Read-Aloud

Some content must be shown and never spoken: items where reading *is* the
construct, such as decoding and spelling. `data-tts-suppress` marks an element and
its subtree not-to-be-spoken:

```html
<p>
  Which word begins with the same sound as
  <span data-tts-suppress="all">cake</span>?
</p>
```

| Value                | Effect                                                            |
| -------------------- | ----------------------------------------------------------------- |
| `computer-read-aloud` | Not spoken by PIE's TTS.                                          |
| `all`                | Not spoken by PIE's TTS, and the host should also hide it from AT. |
| `screen-reader`      | The host should hide it from AT; PIE's TTS **still reads it aloud**. |

Hiding content from assistive technology (AT) is the host's job, so PIE's TTS
honors only the read-aloud half of the vocabulary. The attribute takes one value.
An unrecognized or empty value suppresses anyway and logs why: a token that fell
through on a typo would speak the word the item was measuring, with no visible
symptom.

**Not a catalog card, and not a PNP field.** A suppression card would carry
neither `content` nor `payload` and would only work on docked nodes, and it has to
be enforceable in the selection read-aloud path, which consults no catalog.
`prohibitedSupports` is the learner declining a support; this is the item saying
"not here, for anyone", so it overrides an entitlement and beats an authored
`spoken` card on the same node.

**Enforced in every path that produces speech:**

- the composed catalog path, checked before card resolution, and the card a
  `catalogId` names;
- the generated-speech and visible-text collectors, via
  `isNodeExcludedFromSpeech`;
- structural pause boundaries, so a suppressed node leaves no audible seam;
- a range target, the annotation-toolbar selection path. `Range.toString()`
  honors no DOM filter, so the range itself is filtered. A selection wholly
  inside suppressed content speaks nothing; one that spans it speaks the rest,
  with highlight offsets from the same filtered text.

`ttsService.speak` takes only a DOM target, an element or a range, so no caller
can hand it text the filter has not seen.

**Speech-only, with no braille or signing equivalent.** The test is whether a
modality preserves the information the item measures. Speech destroys spelling;
braille preserves it, so braille of a spelling item is how a blind candidate takes
that test. Signing preserves it only when the signer fingerspells, a fact that
lives in the recording and is known to the signer, not to whoever authors an
attribute. Suppression is per node while a signed alternate is one video per
item, so the only available rule would withhold a deaf candidate's whole
translation over one word.

**Importing QTI content.** QTI 3 spells this `data-qti-suppress-tts`, with the
same vocabulary and placement. PIE reads only `data-tts-suppress`, following its
own `data-tts-*` family, so an importer maps QTI's spelling on the way in.

### Screen-Reader Alternates

Read-aloud says what a screen reader says. Content can show text one way and have
it read another, by hiding the shown text from assistive technology and putting
its spoken form beside it, hidden from sight only:

```html
<span aria-hidden="true">fed</span><span class="sr-only">f e d</span>
```

A screen reader says "f e d", and so does PIE's TTS. On an item that asks which
word is "fed", saying the word would hand over the answer. The spelling is the
alternate, and the shown word its counterpart.

A synthesizer reads a spelling as words, so "a" comes out as the article. In
English, PIE's TTS therefore gives the provider an alternate's spelled-out letters
as initials, "F. E. D.", so each is read by name, and highlights the shown word
while they are read. Runs made only of "a" and "I", text in other languages and
text outside alternates read as written.

- **An alternate** is an element hidden from sight only, by `sr-only`,
  `pie-sr-only` or `visually-hidden`, or by the clipped one-pixel box those
  classes draw. It sits right beside its counterpart: an element with
  `aria-hidden="true"` that shows math, or text other than a drawn gap.
- **Other text hidden from sight stays unread.** An element's instructions for
  screen-reader users, or a legend, stand in for nothing shown. Neither does an
  icon's label, since an icon holds no text.
- **A control's label can stay read aloud.** A control named with `aria-label`
  hides its shown label with `aria-hidden="true"`, so a screen reader says it
  once. `data-tts-read` on that hidden element keeps read-aloud reading what it
  shows. It lifts only that element's own `aria-hidden`: an `aria-hidden` inside
  or around it still applies, an alternate inside it is read in its counterpart's
  place, and `data-tts-suppress` still wins. The marked text is itself what
  read-aloud says, so an `sr-only` sibling beside it stays unread. The toolkit
  answers `readAloudContext` (`@pie-players/pie-context`) with
  `readsMarkedHiddenText: true`; an element hides its label only on that answer,
  since a toolkit that gives none skips the hidden text. A host that renders
  `pie-item-player` without the toolkit gives no answer either, so its elements
  keep the label exposed and a screen reader says it twice. Such a host answers
  the context itself once nothing that reads its page aloud skips the hidden
  text:

  ```ts
  import { ContextProvider, readAloudContext } from "@pie-players/pie-context";

  // `container` is any element around the player.
  new ContextProvider(container, {
    context: readAloudContext,
    initialValue: { readsMarkedHiddenText: true },
  }).connect();
  ```

- **Hidden from everyone wins.** An alternate that is itself, or inside, content
  hidden with `display: none`, `hidden`, `inert` or `aria-hidden` is not read.
- **It reads where its counterpart is shown.** The speech is not cut around it:
  the absolute positioning that clips it out of sight is no block. Its words
  highlight its counterpart, since its own text is clipped.
- **Suppression still wins.** `data-tts-suppress` on an alternate or its
  ancestors keeps it unread.
- **A drawn gap reads as a blank.** Read-aloud goes by what is shown. Text that
  draws a gap is an answer blank, and read-aloud says neither its marks nor the
  label a screen reader says instead, whether that is an `sr-only` sibling, an
  `aria-label` or none. By default it says "blank" there between two 600 ms
  pauses, as the New Meridian and Pennsylvania read-aloud guidelines read a
  blank to every listener. `answerBlanks: "pause"` in the `textToSpeech` tool
  config pauses alone, as the Smarter Balanced audio guidelines read one to a
  listener who sees the item. Punctuation closing a blank is said with its word
  ("She went blank."), and a blank that starts or ends the text is said too.
  With `"pause"`, such a blank has nothing to pause between and goes unmarked,
  and blanks with only punctuation between them pause once. The word is the
  content language's, from the interface catalogs'
  `tools.textToSpeech.spoken.answerBlank` looked up in that language whatever
  the interface locale: "blank" in English, and each generated catalog's word
  once the host composes that tier. Without the Spanish catalog, Spanish says
  "espacio en blanco", the word its content's screen-reader labels use. A host
  supplies or overrides a language's word through the provider's
  `customMessages`. Any other language pauses alone, as at an empty answer
  blank, when no catalog serves it or its catalog lacks the key: the English
  word is never said in another language's content.
- **A gap alone on its line is not a blank.** A separator rule or a write-on
  answer line before or after a question pauses without the word, as braille
  transcription omits such a line ([BANA Braille Formats 2016
  §10.5](https://www.brailleauthority.org/formats/2016manual-web/section10.html)).
  A line ends at a `<br>` and at a block, and a block drawing the gap, such as
  `<p aria-hidden="true">____</p>`, is a line of its own. A table cell or a list
  item that shows only gaps holds an answer, so its gap is a blank, also inside
  a block the cell wraps it in, as in `<td><p>___</p></td>`. A gap on a line of
  its own in a cell that shows more, such as a write-on line under a question in
  a list item, is not.
- **What draws a gap.** In visible text, a gap is a run of three or more
  underscores or dashes, or two when one is an underscore (`_____`, `---`, `__`,
  `＿＿＿`), classed by Unicode category. Space between single marks joins them,
  as in `_ _ _`, and a single underscore beside a line is part of it, as in
  `________ _`; space between longer runs parts them, so `________ _________`
  is two blanks, as print sets one write-on line beside another ([BANA Braille
  Formats 2016
  §10.6.3](https://www.brailleauthority.org/formats/2016manual-web/section10.html)).
  A single dash between two lines of underscores parts them too and is read, so
  `________-________=________` is three blanks and a minus.
  Fewer marks are punctuation and are read: a hyphen, `5 - -3`, `it was--`,
  Chinese `——`, the `(-)` key. So are dashes that draw an arrow (`-->`,
  `<---`) or join two words or digits (`word---word`), and a dash at the edge of
  a line of underscores that a letter, a digit or a math sign touches, or that a
  digit or a math sign stands past with space between: the minus in
  `12 - ____ = 7` and `12 -____ = 7` is read before the blank, and `pre-____`
  keeps its hyphen. A dash with a word past space, as in `________- a push`, is
  drawn with the line. Three dashes set between words with space, as in
  "Fashion --- Foster", pause without the word, since a typed em dash is as
  often punctuation as a gap; four or more are a blank. A line, a number of one
  or two digits, bare or in brackets, and a line, with no space between, as in
  `__1__` and `__(1)__`, are one numbered blank, read "blank 1". Brackets around such a run draw a gap, as in
  `( ___ )`, and so do brackets around space: full-width ones such as `（　）`
  wherever they stand, and ASCII `( )` and `[ ]` beside a number or a math
  sign, as in `3 + ( ) = 5`. After a word or in prose, as in `turnLeft( );`,
  `int[ ]` and "the parentheses ( )", ASCII brackets are code or a name and are
  read. Braces around space are the empty set `{ }`, shown or hidden, and draw
  no gap. A run inside a
  word is a gap too, so `__init__` reads "blank init blank". A gap is read
  across the markup within a line of text, so `__<b>_</b>` and
  `<u>_</u><u>_</u><u>_</u>` are one gap and pause once; an image, an equation
  or a block ends it. A box (`□`, `☐` and the others math draws a blank with) is
  a gap in an equation written as text, beside a digit or a math sign, as in
  `3 + □ = 5`; beside words, as in "count each □" or a checklist's `☐ Apples`,
  it is a shape and is read. An element hidden with `aria-hidden` that shows
  only underscores or dashes and punctuation draws a gap for each run of two or
  more marks, as in `<span aria-hidden="true">——</span>` beside
  `<span class="sr-only">(blank)</span>`, so
  `<span aria-hidden="true">__, __, __</span>` beside one label for the group
  reads "blank" three times. One mark there is a sign, read by its alternate, so
  `8,<span aria-hidden="true">_</span>` beside `(Blank)` reads the label. Hidden
  text that shows more than a gap, such as
  `<span aria-hidden="true">5 + ___ = 8</span>`, is content: an `sr-only`
  alternate beside it is read in its place, as for any other text. A line drawn
  under space within a line of text is a blank too: an underline under two or
  more spaces, as in `<u>&nbsp;&nbsp;&nbsp;</u>` or `<u><b>&nbsp;&nbsp;</b></u>`,
  that does not continue an underline around or beside it, or the bottom border
  of a box holding only space. An interaction's empty response slot reads as a
  blank when it carries `data-tts-blank`, also when it is hidden with
  `aria-hidden` beside a label a screen reader reads. Once it shows an answer, a
  visible slot reads the answer, and a hidden one is read as hidden text is, by
  the alternate beside it, and not at all without one. A blank drawn any
  other way pauses when it carries `data-tts-break-ms`. Content that shows only
  gaps has nothing to read aloud, so read-aloud is not offered for it.
- **Blanks the rules do not see.** A blank drawn by a stylesheet around a
  screen-reader label alone, such as
  `<span class="quiz-blank"><span class="sr-only">(blank)</span></span>`, or
  written only as an empty element's `aria-label`, shows nothing, so the
  sentence reads straight through it; `data-tts-blank` on that element makes it
  a blank. A single underscore for a missing letter (`_ed`) reads as written,
  and numbered marks (`_1_`) read their label, whatever marks them. A numbered
  blank whose number is an element of its own, as in `__<b>1</b>__`, reads
  "blank 1 blank". Content read in parts that spoken
  catalog cards voice, composed with its visible text, pauses at no drawn blank
  in that text.
- **A box in math is a blank.** Math draws a blank as a box: `\square`, `\Box`,
  `□`, `▭`, `⬜`, `☐`, `▢`, `◽`, `⬚`, or `menclose notation="box"` around
  nothing, `?` or a phantom, as `\boxed{\phantom{00}}` draws. Unicode classes
  boxes as symbols like any other, so these are listed. A token holding only a
  gap drawn as in text, such as `\text{___}`, is a blank too, and so are
  underscores drawn one to a token, as `<mi>_</mi><mi>_</mi><mi>_</mi>` writes,
  a line under or over nothing, as `\underline{\qquad}` and `\overline{\qquad}` draw, a
  rule with width, as `\rule{2em}{0.4pt}` draws, and brackets around space, as
  `(\quad)` and `\left(\ \ \right)` draw; braces around space are the empty
  set, and a token holding more than a gap, such as `<mo>) ___</mo>`, is read
  as written. MathML `intent` decides first: an
  element whose intent is the core concept `blank`, or carries a `:blank`
  property, which PIE reads though MathML defines none, is a blank whatever
  draws it, as `<mi intent="blank">?</mi>` writes,
  and an element whose intent names any other concept is not, as
  `<mi intent="square">□</mi>` keeps a shape's name. TeX has no way to write
  `intent`, so TeX authors draw the blank with `\square` or
  `\boxed{\phantom{0}}`.
- **Math says the word in the blank's place.** By default read-aloud puts the
  content language's word where math draws each blank and reads the equation
  whole, without pauses, as New Meridian's math audio guidelines script it
  (Smarter Balanced's say "box"): "3 plus blank equals 5", "blank over 4 equals
  1", "10 raised to the blank power". The equation highlights whole. With
  `answerBlanks: "pause"`, a blank among an equation's terms cuts it, also
  inside an `mrow`, `mstyle` or `mpadded` grouping them, as TeX's `{\square}`,
  `\color{red}{\square}` and `\left(\square+2\right)` write, and in the
  presentation of `semantics`: read-aloud speaks the math before it, pauses, and
  speaks the rest, the pause being the gap between the two requests. A blank a
  sign follows is not cut at, since the rest would read as a signed number
  ("negative 7"), nor is one beside a division sign, which a speech engine
  reads at a part's edge as the noun ("42 division"). That blank, and one deeper in, such as a fraction's numerator,
  reads as the speech engine's own "empty", in its language, or, where the
  engine has no word for empty and would say nothing, as Spanish does, as a box,
  named ("cuadrado"). A blank in a script, such as the exponent of `10^\square`,
  reads as a box and is named, since a speech engine says nothing for an empty
  script and `10^\square = 1000` would read "10 equals 1000". When the speech
  engine cannot read a part, the equation is read whole. A token in math that
  shows only space, such as TeX's `\ ` or a no-break space in an `mo`, goes
  unspoken; a speech engine reads it as "empty".
- **What an `aria-label` speaks for is read as shown.** Content hidden with
  `aria-hidden` is read when a label on text stands in for it: the
  `aria-label` of an empty element beside it, or of the element holding it and
  nothing else a screen reader reads. Item banks write equations this way,
  `<span aria-label="14 minus 7 equals blank"></span><span aria-hidden="true">\(14-7=\) _____</span>`.
  Read-aloud reads the math as math and reads the gap as a blank, and does not
  say the label, which ARIA gives no meaning on text. Only content holding math
  or a drawn gap is read this way: over plain text the label may keep a word
  from being said, as an alternate does, so that text stays unread. A label on text
  is one on a role-less `span`, `div` or `p`, or with `role="text"`; a control's
  label names the control, and its hidden icon stays unread. A screen-reader
  alternate beside the content is read in its place, and an `aria-hidden`
  nested in the content is read with it.

An alternate also decides whether read-aloud is offered. The toolbar shows the
read-aloud button when the content holds text it would speak, an alternate
included, and holds it back for content that is only pictures, or only text
hidden from assistive technology. When a read still finds nothing, such as text
only a stylesheet hides, the button's panel says "Nothing to read aloud here" on
screen as well as to assistive technology.

### Catalog Scope

Catalogs live at two levels: assessment-level catalogs, shared across items, and
catalogs on a passage, item or model, scoped to that content.

```typescript
// Assessment-level catalog (shared across items)
const assessment = {
  accessibilityCatalogs: [
    {
      identifier: 'shared-passage-001',
      cards: [
        { catalog: 'spoken', language: 'en-US', content: '<speak>...' },
        { catalog: 'braille', language: 'en', content: '⠠⠏⠓⠕⠞⠕...' }
      ]
    }
  ]
};

const passage = {
  content: '<div data-catalog-idref="shared-passage-001">Photosynthesis is the process...</div>'
};

// Item-level catalog (item-specific)
const item = {
  accessibilityCatalogs: [
    {
      identifier: 'prompt-photo-001',
      cards: [
        { catalog: 'spoken', language: 'en-US', content: '<speak>...' },
        { catalog: 'simplified-language', language: 'en', content: 'What do plants need?' }
      ]
    }
  ],
  config: {
    markup: '<multiple-choice id="photo-q1"></multiple-choice>',
    elements: {
      'multiple-choice': '@pie-element/multiple-choice@x.y.z'
    },
    models: [
      {
        id: 'photo-q1',
        element: 'multiple-choice',
        prompt: '<div data-catalog-idref="prompt-photo-001">What do plants need?</div>',
        choices: []
      }
    ]
  }
};
```

A lookup made in a content owner's context checks the catalog registered for
exactly that owner, then the one compatible owner, then the assessment-level
catalogs, so an item or model catalog overrides an assessment catalog with the
same identifier. When several compatible owners hold the identifier, the lookup
is ambiguous: it warns and returns nothing.

### Language Fallback

```typescript
const resolver = new AccessibilityCatalogResolver(
  [
    {
      identifier: 'welcome-message',
      cards: [
        { catalog: 'spoken', language: 'en-US', content: '<speak>Welcome...</speak>' },
        { catalog: 'spoken', language: 'es-ES', content: '<speak>Bienvenido...</speak>' },
        { catalog: 'spoken', language: 'fr-FR', content: '<speak>Bienvenue...</speak>' }
      ]
    }
  ],
  'en-US' // Default language
);

// Get English version
const english = resolver.getAlternative('welcome-message', {
  type: 'spoken',
  language: 'en-US'
});

// Get Spanish version
const spanish = resolver.getAlternative('welcome-message', {
  type: 'spoken',
  language: 'es-ES'
});

// A missing language falls back to the resolver's default language ('en-US'
// unless it was constructed with another), then to a card in any language
const german = resolver.getAlternative('welcome-message', {
  type: 'spoken',
  language: 'de-DE' // Not available
});

// useFallback defaults to true; false returns a de-DE card or null
const germanOnly = resolver.getAlternative('welcome-message', {
  type: 'spoken',
  language: 'de-DE',
  useFallback: false
});
```

---

## Registration and Lookup

![Catalog filing and lookup: items and passages send pie-register to the toolkit element, which files their catalogs by owner; the toolkit configuration fills the assessment-level catalogs at construction; TTSService looks a spoken card up by the exact owner, the one compatible owner, item-level catalogs and then assessment-level catalogs, and content surfaces read one owner's snapshot; registration and readers build the owner context with catalogOwnerContextFor](../img/catalog-registration.excalidraw.svg)

1. **Coordinator construction**: `ToolkitCoordinator` files the catalogs in
   `accessibility.catalogs` as assessment-level catalogs.
2. **Toolkit binding**: the host hands `<pie-assessment-toolkit>` its
   coordinator, through `sectionPlayer.runtime` or the toolkit's `coordinator`
   property, or the toolkit builds one from its own inputs. A section player
   registers each item and passage with it, and a `<pie-item-scope>` around the
   host's own item player registers that item.
3. **Item or passage mount**: the runtime shell dispatches `pie-register`, and
   `<pie-assessment-toolkit>` files the content's catalogs under its **Catalog
   Owner** with `registerOwner(...)`: entity-level `accessibilityCatalogs`,
   `config.extractedCatalogs`, and each model's own catalogs, the last under
   the model's `modelId` so two models can reuse one identifier.
4. **Read**: `TTSService` resolves `data-catalog-idref` references to `spoken`
   cards before falling back to generated speech or visible text. Capabilities
   on the content's surfaces read their own types from a **Catalog Owner
   Snapshot**, an immutable view of one owner's cards: `transcript` from the
   packaged set, `sign-language` once a host registers it.
5. **Navigation or unmount**: the shell's registration is removed with it.

Registration and lookup agree on where a catalog is filed because the resolver
owns both. Content surfaces bind to an owner through a **Catalog Owner View**
(`forOwner(...)`), and direct lookup clients such as TTS build their context
with `catalogOwnerContextFor(...)`. The TTS deep dive's
[authored catalog walkthrough](./tts-deep-dive.md#authored-catalog-walkthrough)
traces one read through these steps.

---

## SSML Extraction from PIE Content

`SSMLExtractor` converts `<speak>` SSML embedded in item content into
accessibility catalogs. Embedding lets an author keep pronunciation, math
phrasing and pacing beside the visible text; extraction moves the SSML into
catalogs so the rendered markup carries none. It reads `config.markup`, each
model's `prompt` and each choice `label`, and for each `<speak>`:

1. generates a catalog with a unique identifier,
2. removes the `<speak>` from the markup and marks the enclosing element with
   `data-catalog-idref`,
3. returns the catalogs for the host to store on `config.extractedCatalogs`.

Run it as a preprocessing or import step before rendering, then pass the cleaned
config with `config.extractedCatalogs` to the player. Shell registration files
`extractedCatalogs` when a shell mounts; no player or shell runs the extractor.

Signed content has no extractor: a `sign-language` card is authored or written
by an importer, and a signing video left in markup renders as ordinary content
to every learner.

### Extraction Example

**Before**, as the author writes it:

```typescript
const config = {
  markup: '<multiple-choice id="q1"></multiple-choice>',
  elements: {
    'multiple-choice': '@pie-element/multiple-choice@x.y.z'
  },
  models: [
    {
      id: 'q1',
      element: 'multiple-choice',
      prompt: `<div>
        <speak xml:lang="en-US">
          Which method should you use to solve
          <prosody rate="slow">x squared, minus five x, plus six,
          equals zero</prosody>?
        </speak>
        <p><strong>Which method should you use to solve x² - 5x + 6 = 0?</strong></p>
      </div>`,
      choiceMode: 'radio',
      choices: [
        {
          value: 'a',
          label: `<span><speak>The <emphasis>quadratic formula</emphasis></speak>The quadratic formula</span>`
        },
        {
          value: 'd',
          label: 'Graphing'  // No SSML: reads its visible text
        }
      ]
    }
  ]
};
```

**After** extraction, with the catalogs stored on `extractedCatalogs`:

```typescript
const config = {
  markup: '<multiple-choice id="q1"></multiple-choice>',
  elements: {
    'multiple-choice': '@pie-element/multiple-choice@x.y.z'
  },
  models: [
    {
      id: 'q1',
      element: 'multiple-choice',
      prompt: `<div data-catalog-idref="auto-prompt-q1-0">
        <p><strong>Which method should you use to solve x² - 5x + 6 = 0?</strong></p>
      </div>`,
      choiceMode: 'radio',
      choices: [
        {
          value: 'a',
          label: `<span data-catalog-idref="auto-choice-q1-a-1">The quadratic formula</span>`
        },
        {
          value: 'd',
          label: 'Graphing'  // No SSML found, so no catalog
        }
      ]
    }
  ],
  extractedCatalogs: [
    {
      identifier: 'auto-prompt-q1-0',
      cards: [
        {
          catalog: 'spoken',
          language: 'en-US',
          content: `<speak xml:lang="en-US">
            Which method should you use to solve
            <prosody rate="slow">x squared, minus five x, plus six,
            equals zero</prosody>?
          </speak>`
        }
      ]
    },
    {
      identifier: 'auto-choice-q1-a-1',
      cards: [
        {
          catalog: 'spoken',
          language: 'en-US',
          content: `<speak>The <emphasis>quadratic formula</emphasis></speak>`
        }
      ]
    }
  ]
};
```

The extractor docks each catalog to the element directly around its `<speak>`,
which is why each choice label wraps its SSML and its visible text in one
`<span>`. A `<speak>` with no enclosing element still yields a catalog, with no
`data-catalog-idref` to reach it from the content, and the extractor warns. The
trailing number comes from a counter on the extractor instance that runs until
`reset()`, so the choices number on from the prompt.

### Read-Aloud After Extraction

1. **Inline read-aloud (`pie-tool-tts-inline`)**: the student presses the item's
   read-aloud button. `TTSService` walks the item, finds the
   `data-catalog-idref` regions, and speaks each region's extracted card with
   the visible text between them. A provider with SSML support voices the
   authored prosody, and the browser provider speaks the card's text
   ([provider SSML support](./tts-authoring-guide.md#ssml-provider-support)).
2. **Selection read-aloud (annotation toolbar)**: the student selects "The
   quadratic formula" and presses read-aloud. The toolbar calls
   `ttsService.speak(range, { contentRoot, catalogContext })` with the catalog
   context of the shell holding the selection. The selection holds choice a's
   `data-catalog-idref` node whole, so its card is spoken with the authored
   `<emphasis>`. Selecting only "quadratic" holds part of the node, and speaks
   the selected visible text.
3. **No SSML**: choice d ("Graphing") carries no `data-catalog-idref`, so TTS
   speaks its visible text.

### Running the Extractor

```typescript
import { SSMLExtractor } from '@pie-players/pie-assessment-toolkit';

const extractor = new SSMLExtractor();
const result = extractor.extractFromItemConfig(item.config);

// Update config with cleaned content
item.config = result.cleanedConfig;
item.config.extractedCatalogs = result.catalogs;
```

`extractFromItemConfig` leaves the config it is given unchanged and returns a
cleaned copy.

---

## TTSService Integration

Section-player delivery goes through `ToolkitCoordinator`, which creates and
wires the resolver, the TTS service and highlighting together
([Section Player Integration](#section-player-integration)). A test, a custom
host control or a focused service experiment drives `TTSService` directly, and
then initializes a provider itself:

```typescript
import {
  AccessibilityCatalogResolver,
  BrowserTTSProvider,
  TTSService,
} from '@pie-players/pie-assessment-toolkit';

const resolver = new AccessibilityCatalogResolver(assessmentCatalogs, 'en-US');
const ttsService = new TTSService();

await ttsService.initialize(new BrowserTTSProvider());
ttsService.setCatalogResolver(resolver);

const prompt = document.querySelector('[data-catalog-idref="prompt-001"]');
if (prompt) {
  await ttsService.speak(prompt, { catalogId: 'prompt-001', language: 'en-US' });
}
```

`speak` throws until a provider is initialized.

---

## PNP Integration

The learner's Personal Needs and Preferences (PNP) profile reaches tool policy on the
assessment entity. The host sets `personalNeedsProfile` on the assessment and
binds it to the coordinator; placement stays the host's list, and policy decides
which placed tools the learner gets:

```typescript
import type { AssessmentEntity } from '@pie-players/pie-players-shared/types';

const assessment: AssessmentEntity = {
  id: 'assessment-1',
  personalNeedsProfile: {
    supports: ['textToSpeech'],
    prohibitedSupports: [],
  },
};

coordinator.updateAssessment(assessment);
```

A section player or toolkit that builds its own coordinator takes the same
entity on its `assessment` property. District policy, test administration
overrides and item settings join the profile there; the
[PNP configuration guide](../../packages/assessment-toolkit/docs/PNP_CONFIGURATION.md)
covers each input and their precedence. One grant has a built-in brake: while
the profile resolves `screenReader` enabled, the toolkit withholds
`textToSpeech` and `autoplayAudio` as a support conflict
([ADR 0004](../adr/0004-screen-reader-use-is-a-profile-support-that-withholds-read-aloud.md)),
so a `supports: ['textToSpeech']` grant does not place read-aloud for that
student.

---

## Section Player Integration

The section player registers catalogs and renders the read-aloud tools from the
coordinator the host passes it. The coordinator takes the assessment-level
catalogs on `accessibility`:

```javascript
import '@pie-players/pie-section-player/components/section-player-splitpane-element';
import { ToolkitCoordinator } from '@pie-players/pie-assessment-toolkit';
import { createPackagedToolRegistry } from '@pie-players/pie-default-tool-loaders';

const coordinator = new ToolkitCoordinator({
  assessmentId: assessment.id,
  toolRegistry: createPackagedToolRegistry(),
  accessibility: {
    catalogs: assessment.accessibilityCatalogs ?? [],
    language: 'en-US',
  },
  tools: {
    placement: {
      item: ['textToSpeech'],
      passage: ['textToSpeech'],
      section: ['lineReader', 'ruler'],
    },
    providers: {
      textToSpeech: {
        backend: 'browser',
      },
    },
  },
});
coordinator.updateAssessment(assessment);

const sectionPlayer = document.querySelector('pie-section-player-splitpane');
sectionPlayer.runtime = {
  ...(sectionPlayer.runtime ?? {}),
  assessmentId: assessment.id,
  coordinator,
  tools: coordinator.config.tools,
};
sectionPlayer.sectionId = section.identifier;
sectionPlayer.attemptId = attempt.id;
sectionPlayer.section = section;
```

From there the section player:

1. **Registers catalogs** already present on passages, items, models and
   `config.extractedCatalogs` as each shell mounts.
2. **Unregisters** a shell's catalogs on navigation or unmount.
3. **Renders the inline TTS button** on each item and passage toolbar where
   `textToSpeech` is placed and policy does not block it.
4. **Resolves `data-catalog-idref`** to `spoken` cards, then falls back to
   generated speech or visible text.

The [section player integration guide](../section-player/integration-guide.md)
covers the rest of the runtime wiring.

---

## Item Player Integration

A host that renders its own `<pie-item-player>` puts it in a `<pie-item-scope>`
inside `<pie-assessment-toolkit>`:

```html
<pie-assessment-toolkit>
  <pie-item-scope item-id="item-1">
    <pie-item-toolbar></pie-item-toolbar>
    <div data-region="content">
      <pie-item-player></pie-item-player>
    </div>
  </pie-item-scope>
</pie-assessment-toolkit>
```

The host sets the scope's `item` property to the item entity and gives the
toolkit its coordinator as `coordinator`, or the inputs it builds one from,
among them `tools`, `toolRegistry` and `accessibility`. The scope registers the
item with the toolkit, which files the item's catalogs as it does for a section
player, and the toolbar's read-aloud, where `textToSpeech` is placed, resolves
`data-catalog-idref` to `spoken` cards. Transcript and signed-video cards render
only in a section player's cards, and transcripts also in the print player. The
assessment toolkit's
[Without a Section Player](../../packages/assessment-toolkit/README.md#without-a-section-player)
covers the rest of the composition.

---

## Print Player Integration

`<pie-print>` resolves the item's catalogs itself. A print job is one learner with
one profile, decided once, so there is no coordinator to build and no lifecycle to
manage: the profile goes on the config beside the item.

```javascript
import '@pie-players/pie-print-player';

const player = document.querySelector('pie-print');
player.config = {
  // The PIE config. Catalogs written onto a model arrive with it; entity-root and
  // extractor-generated ones are passed as `accessibilityCatalogs` /
  // `extractedCatalogs` on the same object.
  item: itemEntity.config,
  options: { role: 'student' },
  accessibility: {
    personalNeedsProfile: student.personalNeedsProfile,
    // Optional, and only where a program has them.
    settings: assessment.settings,
    itemSettings: itemRef.settings,
  },
};
```

- **Eligibility uses delivery's precedence**, highest first: district block,
  test administration override set to `false`, item restriction, profile
  prohibition, a support conflict (`screenReader` withholding `textToSpeech`
  and `autoplayAudio`), override set to `true`, item requirement, district
  requirement, profile support. A district block outranks the learner's profile
  on paper as it does on screen.
- **An alternate in play prints inline and unconditionally**, above the item
  content. There is nothing to reveal on paper and no control to press.
- **An alternate an item declares as authored presentation prints with no
  `accessibility` at all.** An item family designed to be delivered with its
  transcript on screen is not an accommodation. An accommodation card with no
  profile supplied prints nothing.
- **Video alternates do not print.** Print opens only the in-flow host slot; the
  docked-media slot, which holds video, has nothing to show on paper.

The alternates land in a `.pie-print-alternates` block, each preceded by a
`.pie-print-alternates__label` carrying the capability's name. Paper has no
accessibility tree, so the name is rendered in place of an `aria-label`.

---

## Authoring Conventions

- **Identifiers** need to be unique within their owner. A model's catalogs are
  filed under the model, so two models can reuse one identifier. Prefix
  assessment-level catalogs (`shared-passage-photosynthesis`), since an item
  catalog with the same identifier overrides them.
- **Placement**: keep a catalog on the passage, item or model whose content it
  describes, so it registers and unregisters with that content. Assessment-level
  catalogs are for content shared across items.
- **Languages** are BCP 47 tags (`en-US`, `es-ES`). Give each catalog a card in
  the resolver's default language, since a missing language falls back to it.
  Pass `useFallback: false` where a card in another language is worse than none.
- **Braille** cards use the code the content needs: Nemeth for math, UEB for
  text.
- **SSML** for `spoken` cards follows the
  [TTS authoring guide](./tts-authoring-guide.md), which covers each provider's
  supported subset.

---

## References

- [Section player integration guide](../section-player/integration-guide.md)
- [PNP Configuration Guide](../../packages/assessment-toolkit/docs/PNP_CONFIGURATION.md)
- [QTI 3.0 Best Practices and Implementation Guide](https://www.imsglobal.org/spec/qti/v3p0/impl), 1EdTech: accessibility catalogs and `data-qti-suppress-tts`
- [AfA PNP 3.0 Information Model](https://www.imsglobal.org/spec/afa/v3p0/info), 1EdTech
- [WCAG 2.2 Guidelines](https://www.w3.org/WAI/WCAG22/quickref/)
- [Web Speech API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API)
- [Nemeth Braille Code](https://www.brailleauthority.org/nemeth-code)
