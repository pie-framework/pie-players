# Section Demos API Routes

This directory contains SvelteKit API routes used by section demos for development/testing.

## Available Endpoints

### TTS API

**Routes**:

- `POST /api/tts/synthesize` - Synthesize speech from text
- `POST /api/tts/sc` - Proxy custom transport synthesis to the SC TTS service
- `GET /api/tts/sc/voices` - List the voices `/api/tts/sc` offers; reads no credentials
- `GET /api/tts/voices` - Get available voices
- `GET /api/tts/polly/voices` - Get AWS Polly voices
- `GET /api/tts/google/voices` - Get Google Cloud TTS voices

`/api/tts/*` routes in section-demos implement the PIE transport contract. Custom URL-based
integrations are expected to run through backend translation using `transportMode: "custom"`
at the client provider boundary.

The synthesize and voices routes re-export the handlers in
`@pie-players/demo-ui/server/tts-routes`, which assessment-demos serves as well.
`/api/tts/voices` answers as `/api/tts/polly/voices` does, with the voices of the
`engine` query parameter (`neural` or `standard`, else `quality` when it names one,
else `neural`). Polly and Google read their credentials from `.env` only, and answer
503 naming the missing variables.

`POST /api/tts/sc` requires server env vars with no defaults:

- `TTS_SCHOOLCITY_URL`
- `TTS_SCHOOLCITY_API_KEY`
- `TTS_SCHOOLCITY_ISS`
- `TTS_SCHOOLCITY_ASSET_ORIGINS` (optional, comma-separated) — exact origins the
  provider is permitted to fetch synthesized audio / speech-mark assets from.
  When set, it replaces the default policy with a strict exact-origin allow-list
  (recommended for production; fully auditable). When unset, the provider
  permits `TTS_SCHOOLCITY_URL`'s origin plus any host on the same registrable
  domain (eTLD+1) — e.g. setting `TTS_SCHOOLCITY_URL=https://tts.example.com`
  automatically permits `https://tts-cdn.example.com`. Regardless of
  this setting, the provider always rejects private/metadata hostnames,
  non-http(s) schemes, and cross-origin redirects that escape the policy.

`/api/tts/sc` in section-demos is a host-owned demo/reference adapter route backed by
`@pie-players/tts-server-sc`. It demonstrates custom provider integration boundaries and
is intentionally not a toolkit built-in default option.

### Desmos Calculator Auth

**Route**: `GET /api/tools/desmos/auth`

Returns the demo application's Desmos API key for the browser's documented
`calculator.js` request. Responses are `private, no-store`. When
`DESMOS_API_KEY` is absent, the route returns `{ apiKey: null }` and the
calculator cannot load.

> **Demo only — intentionally unauthenticated.** This route returns the
> configured `DESMOS_API_KEY` with no session check. Do not deploy as-is; a real
> host must restrict delivery to authorized users and supply a Trial or
> Commercial Tier key licensed for that application. Runtime delivery keeps the
> key out of static bundles but cannot hide it from the browser, because Desmos
> requires it in the CDN URL. Do not proxy or self-host `calculator.js` unless a
> Desmos partner agreement grants that right. See
> [`docs/tools-and-accommodations/tool_host_contract.md#backend-endpoints-for-tool-providers`](../../../../../docs/tools-and-accommodations/tool_host_contract.md#backend-endpoints-for-tool-providers).

### Dictionary And Picture Dictionary

**Routes**:

- `POST /api/tools/dictionary` - Look up definitions for a keyword
- `POST /api/tools/picture-dictionary` - Look up pictures for a keyword
- `GET /api/tools/picture-dictionary/glyph/[slug]` - Serve one generated demo picture

A fixed word list and generated SVG glyphs, sized for the words in the demo passages.
PIE ships no dictionary endpoint — the corpus behind one is licensed per program — so
these exist to give the packaged tools something to answer with locally, and are not a
reference implementation of a real corpus.

> **Demo only — intentionally unauthenticated.** The packaged tools call a host
> endpoint `same-origin`, so a real deployment puts its route behind the same session
> check as the assessment itself.

### Session Hydration Demo DB

**Routes**:

- `POST /api/session-demo/bootstrap` - Clear+seed (or clear-only) normalized session tables
- `GET /api/session-demo/state` - Return DB tables and reconstructed section snapshots
- `GET /api/session-demo/snapshot` - Return one section snapshot (`assessmentId`, `sectionId`, `attemptId`)
- `PUT /api/session-demo/snapshot` - Upsert one section snapshot
- `DELETE /api/session-demo/snapshot` - Delete one section snapshot
- `POST /api/session-demo/activity/load` - Seed the attempt when its sections are missing (or when `reset` is set), then return the activity definition, item sessions and the requested section's snapshot
- `GET /api/session-demo/activity/load` - Return the same payload without seeding
- `GET /api/session-demo/state/stream` - Stream DB state updates as Server-Sent Events

These endpoints back the `session-hydrate-db` demo and are intentionally lightweight for local use.
The tables and the `state` routes come from `@pie-players/demo-ui/server/session-demo-db`,
which assessment-demos uses too; [`db.ts`](./session-demo/db.ts) keys snapshots by section.
An item session is stored when it is complete or holds a learner response, as players-shared's
`hasLearnerResponse` reads one.

### Element Versions

**Route**: `GET /api/packages?package=<name>&search=<term>`

Lists an element package's npm versions, newest first and without deprecated ones, for the element version selector: `latest` and the 20 highest without `search`, every version containing `search` with it.

## Notes

- The translation demo API has been removed.
- No route sets CORS headers or handles `OPTIONS`; the demo pages call them same-origin.
