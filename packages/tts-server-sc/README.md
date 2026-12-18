# @pie-players/tts-server-sc

The SC adapter: a reference server-side TTS provider for a custom transport
whose service returns audio and speech-mark URLs. It demonstrates the custom
backend adapter pattern a host applies to its own TTS service. This README
covers its configuration and its SSRF defenses;
[TTS architecture](../../docs/accessibility/tts-architecture.md) covers the
browser and server flow across the TTS packages.

## What it does

- Signs short-lived JWT credentials for the SC TTS service.
- Calls the service's synthesis endpoint.
- Fetches and normalizes word marks.
- Rebases offsets so marks align to the original request text.
- Exposes the provider API the `@pie-players/tts-server-*` packages share.

## Positioning

- A host or server integration package; the toolkit never selects it by default.
- Toolkit defaults stay browser-backed until a host configures server TTS.

## Install

```bash
bun add @pie-players/tts-server-sc
```

## Required configuration

- `baseUrl`: the SC TTS service endpoint
- `apiKey`: signing key used to mint bearer JWT
- `issuer`: JWT `iss` claim

## Asset fetch allow-list (SSRF defense)

The provider validates every upstream-returned asset URL (audio and speech
marks) before fetching. The allow-list has two modes:

### Default: same-registrable-domain as `baseUrl` (zero config)

If `assetOrigins` is not supplied, the provider permits:

- Exact match of `baseUrl`'s origin, and
- Any URL whose hostname shares the same registrable domain (eTLD+1) as
  `baseUrl`.

This matches the common "service at `x.vendor.tld`, CDN at `y.vendor.tld`"
deployment (e.g. `baseUrl = https://tts.example.com` permits
`https://tts-cdn.example.com` out of the box) without opening the
provider up to arbitrary external hosts. The registrable domain is computed
via the Public Suffix List (`tldts`), so it is correct for multi-label TLDs
(`.co.uk`, `.com.au`, etc.). If `baseUrl` is an IP literal or a hostname
without a recognized public suffix, the provider falls back to strict
single-origin behavior.

### Explicit (recommended for production): exact-origin allow-list

Passing a non-empty `assetOrigins` switches the allow-list to strict
exact-origin matching and disables the registrable-domain fallback:

```ts
await provider.initialize({
  baseUrl: process.env.TTS_SCHOOLCITY_URL!,
  apiKey: process.env.TTS_SCHOOLCITY_API_KEY!,
  issuer: process.env.TTS_SCHOOLCITY_ISS!,
  assetOrigins: [
    "https://tts.example.com",
    "https://tts-cdn.example.com",
  ],
});
```

This is recommended for production because it gives an auditable,
typo-resistant declaration of exactly which CDNs the provider is permitted
to reach, and it rejects a compromised sibling host on the same registrable
domain.

To force strict single-origin behavior without listing any extras, pass
`assetOrigins: [baseUrl]`.

### Private-host guard

By default the provider rejects an asset URL whose host is `localhost`
(or `*.localhost`) or an IP literal outside public unicast space,
classified against the IANA special-purpose address registries: loopback,
RFC 1918, link-local, unique-local, carrier-grade NAT, multicast,
documentation and reserved ranges, and the NAT64, 6to4 and Teredo forms.
IPv4-mapped and IPv4-compatible IPv6 are judged by the IPv4 address they
carry.

The guard reads the URL's literal host and never the address its name
resolves to. A name the allow-list admits (under the default policy,
any host on `baseUrl`'s registrable domain) whose DNS points at a private
address is fetched.

### Private-network deployments (internal CDN / K8s / VPC / air-gapped)

The private-host guard is intentionally opt-out-able for deployments where
the TTS service and its assets legitimately live on a private network —
on-prem CDN, in-cluster Kubernetes service, VPC endpoint, air-gapped
install, etc. Disable the guard and supply an explicit `assetOrigins`
allow-list covering every internal host that may appear in responses:

```ts
await provider.initialize({
  baseUrl: "https://tts.internal.corp.local",
  apiKey: process.env.TTS_SCHOOLCITY_API_KEY!,
  issuer: process.env.TTS_SCHOOLCITY_ISS!,
  blockPrivateAssetHosts: false,
  assetOrigins: [
    "https://tts.internal.corp.local",
    "https://cdn.internal.corp.local",
  ],
});
```

Always pair `blockPrivateAssetHosts: false` with an explicit
`assetOrigins` list. Without one, a compromised or malicious upstream
response could redirect the provider to arbitrary internal hosts inside
your network boundary — which is exactly the SSRF class the guard
defends against.

Cloud-metadata / IMDS endpoints are always blocked (see below), even
when `blockPrivateAssetHosts` is `false`.

### Always-on hardening (not configurable)

- `http:` / `https:` schemes only.
- Cloud-metadata / IMDS endpoints are always rejected —
  `169.254.169.254`, `fd00:ec2::254`, `metadata.google.internal`,
  `metadata.azure.internal`, `metadata.packet.net`,
  `metadata.oci.oraclecloud.com`. There is no legitimate TTS-asset use
  case for these hosts and they return IAM credentials / provisioning
  secrets.
- Hostnames are normalized before either check: trailing dots, bare
  decimal / hex / octal IPv4 encodings and IPv4-mapped IPv6 cannot be
  used to bypass them.
- The metadata and private-host classification comes from
  `@pie-players/pie-players-shared/security/private-hosts`, which the
  assessment toolkit's SSML sanitizer also checks `<audio src>` against.
- Manual redirect handling with a bounded hop count; each redirect target
  is re-validated against the same policy.
- Authorization / cookie headers are scrubbed for cross-origin asset fetches.

Symptom if a URL falls outside the policy:
`SchoolCity asset URL origin is not allow-listed: <url>`,
`SchoolCity asset URL resolves to a private/internal host`, or
`SchoolCity asset URL resolves to a cloud metadata endpoint`. Address by
adding the origin to `assetOrigins`, toggling `blockPrivateAssetHosts`
for private-network deployments, or investigating why an upstream
response is pointing at a metadata endpoint (that is never legitimate).

## Basic usage

```ts
import { SchoolCityServerProvider } from "@pie-players/tts-server-sc";

const provider = new SchoolCityServerProvider();
await provider.initialize({
  baseUrl: process.env.TTS_SCHOOLCITY_URL!,
  apiKey: process.env.TTS_SCHOOLCITY_API_KEY!,
  issuer: process.env.TTS_SCHOOLCITY_ISS!,
  defaultLanguage: "en-US",
  defaultSpeedRate: "medium",
  defaultCache: true,
});

const result = await provider.synthesize({
  text: "Hello world",
  language: "en-US",
  includeSpeechMarks: true,
});
```

## Voice discovery

The service serves 29 locales with one default voice each, and exposes no
endpoint to ask which. `getVoices()` answers from a table transcribed from the
service's voice map, so it costs no request. It
throws until `initialize` has run, which takes the credentials;
`schoolCityVoices()` below answers without either:

```ts
await provider.getVoices();                      // all 29 locales
await provider.getVoices({ language: "es" });    // es-ES, es-MX, es-US
await provider.getVoices({ language: "en-GB" }); // en-GB and en-GB-WLS
```

`language` is a language range matched per RFC 4647 basic filtering, so a bare
primary subtag reaches every locale under it. Every voice is a Polly *standard*
voice — the service sends no `Engine` — so `quality: "neural"` answers with an
empty list rather than a voice that cannot be produced.

A `Voice.id` is the Polly `VoiceId`, which is what `synthesize` takes back as
`voice`. The service accepts any voice Polly knows; the table names only the
default per locale, which is what it substitutes when a request omits `voice`.

The same data is available without a provider instance or credentials, which
is what a route serving a picker wants:

```ts
import {
  schoolCityVoices,
  isSupportedSchoolCityLanguage,
} from "@pie-players/tts-server-sc";

schoolCityVoices({ gender: "male" });
isSupportedSchoolCityLanguage("es-419"); // false
```

Check the locale before synthesizing. The service rewrites an unrecognized
`lang_id` to `en-US` and returns English audio with no error.

Under the toolkit a voices route also answers the server backend's readiness
probe, a GET of `${apiEndpoint}/voices`: `endpointValidationMode` defaults to
`"voices"` for every server backend, and a failed probe makes the toolkit fall
back to browser speech. The host serves that route or sets
`endpointValidationMode: "none"`
([voices endpoint](../tts-client-server/README.md#voices-endpoint)).

## Asset-shaped responses

To return the service's own response shape (`audioContent`, `word`) while reusing the provider logic:

```ts
const assets = await provider.synthesizeWithAssets({
  text,
  language: lang_id,
  providerOptions: { speedRate, cache },
});

return json({
  audioContent: assets.audioContent,
  word: assets.word,
  speechMarks: assets.speechMarks,
});
```

The provider mints a vendor JWT and calls the service on every request, so the
host's route needs the authentication and rate limiting of the Polly guide's
[guards](../tts-server-polly/examples/INTEGRATION-GUIDE.md#guards-required).

## Bring-your-own backend mapping

To adapt this package pattern to another custom provider, replace:

- **Auth signer**: `toBearerToken()` strategy (JWT/API key/OAuth as needed)
- **Upstream request shape**: request payload builder (`text`, language, speed/rate fields)
- **Asset contract**: response extraction (`audioContent`, marks URL, or inline marks)
- **Marks parser**: JSONL/JSON parsing and normalization rules
- **Offset normalization**: rebasing logic if upstream marks are not indexed to original text

Keep the provider surface (`initialize`, `synthesize`, `synthesizeWithAssets`) so host
routes can stay thin and consistent.

## Notes on SSML

- The provider accepts plain text and SSML fragments.
- If full `<speak>...</speak>` is provided, it is normalized to avoid nested `<speak>` wrappers when SC applies its own wrapping behavior.
- Mark rebasing is best-effort and intentionally deterministic to keep highlighting stable.
