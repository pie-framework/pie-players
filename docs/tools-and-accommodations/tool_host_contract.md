# Toolkit Tool Host Contract

This reference sets out the runtime guarantees between the host components
(`<pie-assessment-toolkit>`, section players and shells) and toolkit-managed
tools. Its first part is for tool authors: contexts, provider start, events,
initialization, shell scope and the scope root. The last two parts are for
hosts: item metadata through host resolvers, and the security and licensing
obligations of the backend endpoints tool providers call.

## Scope

- Applies to all toolkit-managed tools (`pie-tool-*`).
- Applies to shell-aware tools. A shell is the element that publishes one piece
  of content's scope to its tools: `<pie-item-scope>` for an item,
  `<pie-passage-shell>` for a passage. A shell-aware tool acts on the item,
  passage or region its shell publishes.
- Item player internals are unaffected.

## Required Contexts

- A runtime tool connects to `assessmentToolkitRuntimeContext` when it reads
  something from it: a coordinator, the TTS service, the catalog resolver, the
  `ndsIcons` flag. Connecting is a pure read, with no host-side registration and
  nothing the toolkit counts. A connection whose value the tool discards only
  leaves a pending subscription behind, so a tool that receives everything it
  needs from its registration (element properties and render params) does not
  connect.
- The runtime context is the one channel to the toolkit's services. A tool
  element declares no prop carrying a coordinator, the TTS service, the
  highlight coordinator, the catalog resolver or the element tool state store,
  and a registration assigns none onto the element it creates. A tool starts its
  provider with `toolkitCoordinator.ensureProviderReady(baseToolId)`: providers
  register under their tool's id.
- Shell-aware tools must consume `assessmentToolkitShellContext`, and
  region-aware tools `assessmentToolkitRegionScopeContext`. Both carry scope a
  tool cannot obtain another way, so for those the requirement is unconditional.

Use contract helpers exported from
`@pie-players/pie-assessment-toolkit/tools/registration`:

- `connectToolRuntimeContext(host, onValue)`
- `connectToolShellContext(host, onValue)`
- `connectToolRegionScopeContext(host, onValue)`

These helpers subscribe. A context provider (the toolkit or shell that answers
the request) that registers late answers through the document's context root,
which replays the request when the provider announces itself.

## Event Semantics

Cross-boundary events (tool -> host, shell -> host, host -> tool) must be:

- `bubbles: true`
- `composed: true`

Use `dispatchCrossBoundaryEvent(target, name, detail)` from the
`@pie-players/pie-assessment-toolkit` root.

## Initialization Guarantees

Tools must tolerate delayed context arrival and context re-binding:

- a tool can mount before its context provider exists
- a tool reconnects when the context provider becomes available
- a tool cleans up its subscriptions on unmount

## Shell Scope

A shell publishes the content it holds in three ways:

- its identity, as `assessmentToolkitShellContext`
- the region its tools act on, as `assessmentToolkitRegionScopeContext`
- a `pie-register` event, under which the toolkit files the content's
  accessibility catalogs

`<pie-item-scope>` does this for an item, in a section player's card or around a
plain item player, and `<pie-passage-shell>` for a passage. Both build on
`createShellScope`.

A shell registers once `assessmentToolkitHostRuntimeContext` answers, so it may
mount before its toolkit. The registration carries the answering toolkit's
`runtimeId`. A toolkit claims an event carrying a `runtimeId` only when the id
is its own; an event without one goes to the runtime its target resolves. When a
nearer toolkit answers later, the registration moves, and the old toolkit
receives a `pie-unregister` addressed to its id. `send(type, detail)` addresses
every other shell event the same way and holds up to 50 events until a toolkit
answers.

Inside a shell, `data-region="content"` marks the content tools read and
annotate; a shell that marks no content region is read whole. Read-aloud reads
its shell's content region. The annotation toolbar is section-scoped, so it
finds the shell from the selection, through the `data-pie-shell-root` attribute
`createShellScope` sets on the shell host, and opens only for a selection
inside that shell's content region. Tools resolve the region at use with
`resolveContentRegion`, from
`@pie-players/pie-assessment-toolkit/tools/registration`, because a card
renders its regions after its tools connect.

Content in the region may render into open shadow roots, which read-aloud,
highlighting and annotation reach. The language of any part of it is the
nearest `lang` between that part and its shell host, else the language the
read names. The page's `lang` above the shell is the interface language and
never counts. `TTSService.speak` resolves it once per read, so a tool passes the
language it knows and nothing more;
[TTS language](../architecture/internationalization.md#tts-language) sets out
the precedence and what each transport does with it.

## Scope Root Resolution

Tools must not infer runtime scope from `parentElement` chains. The root element
a tool acts on is an explicit input or a context-derived value.

Allowed root sources:

1. explicit prop passed from host
2. region scope context (`scopeElement`)
3. shell context (`scopeElement`) as fallback

## Item Metadata And Render Context

Content-specific tool behavior comes from host `toolContextResolvers`, which
run after placement, provider config, host policy and the profile gates. They
may show or hide a surviving tool, or leave that to the toolbar's own checks, and
may attach render params to it. [Runtime tool context
resolvers](./tool_provider_system.md#runtime-tool-context-resolvers) covers
where hosts register them and the order they run in, and
[`calculatorResolverFromMetadata`](./tool_provider_system.md#calculator-from-item-metadata)
builds the calculator's from a metadata key.

For calculators, the resolver params are:

```ts
{
  calculatorType: "basic" | "scientific" | "graphing";
  availableTypes: Array<"basic" | "scientific" | "graphing">;
}
```

The packaged calculator reads these values through
`toolbarContext.getToolRenderParams("calculator")` and applies them to the
toolbar button plus calculator element. Beneath them sits the calculator's
policy parameter `type`, read through `toolbarContext.getToolParameters("calculator")`
from item `toolParameters`, then assessment `settings.toolParameters.calculator`,
then the profile's `toolParameters`, whether or not a grant admits the tool.
With none, it opens basic, offers all three types and names itself
"Calculator". Content metadata stays in host code; profile restrictions stay
framework-owned and take precedence.

A host rule beyond the parameter reads the same parameters through
`decideFeaturePolicy("calculator")`. This one hides the button without a grant
and keeps scientific one switch away from graphing:

```ts
const toolContextResolvers = {
  calculator: ({ toolbarContext }) => {
    const decision =
      toolbarContext.toolkitCoordinator?.decideFeaturePolicy?.("calculator");
    if (decision?.granted !== true) {
      return { visible: false, reason: "The profile grants no calculator." };
    }
    if ((decision.parameters as { type?: string } | undefined)?.type === "graphing") {
      return {
        visible: true,
        params: {
          calculatorType: "graphing",
          availableTypes: ["scientific", "graphing"],
        },
      };
    }
    return {
      visible: true,
      params: { calculatorType: "scientific", availableTypes: ["scientific"] },
    };
  },
};
```

Resolvers re-run on every policy change, so rebinding the assessment with a
changed profile or calculator config updates the button and an open calculator
in place. The [`calculator-pnp` section demo](../../apps/section-demos/src/routes/%28demos%29/calculator-pnp/+page.svelte)
composes this resolver around one item with no section player.

## Backend Endpoints for Tool Providers

Tools that call an external service (calculators, server-backed TTS,
translation, dictionary, etc.) reach that service through **host-owned**
backend endpoints. The framework does not ship authentication,
rate-limiting, or secret management for these routes — it exposes typed
provider hooks plus an origin-based header-scrubbing policy and delegates
the rest to the host.

Any `/api/...` route referenced by a toolkit provider must be:

- authenticated by the host under the same session boundary as the
  assessment itself,
- rate-limited (keyed on student / attempt where the vendor bills per
  request),
- kept free of vendor credentials on the client side unless the vendor's
  own protections (origin-pinning, short-lived tokens) make that
  intentional.

### Auth surfaces the framework exposes

- **`authFetcher`** — optional host function at
  `tools.providers.<toolId>.provider.runtime.authFetcher`, typed
  `() => Promise<Record<string, unknown>>`. `ToolProviderRegistry` calls it
  while initializing a provider that requires auth and merges the result into
  the provider config before `initialize()`. Calculator composition invents no
  endpoint; a host that delivers the key at runtime supplies this hook, or the
  Desmos adapter's `provider.init.proxyEndpoint`, a URL it fetches for
  `{ apiKey }`. See
  [`packages/default-tool-loaders/src/registrations/calculator.ts`](../../packages/default-tool-loaders/src/registrations/calculator.ts).
- **`authToken` + `apiEndpoint`** — `ServerTTSProvider` configuration. The
  token is sent as `Authorization: Bearer <token>` on synthesis requests.
  Host obtains the token (via its own identity provider or through
  `authFetcher`) and supplies it in config.
- **`assetOrigins`** — `ServerTTSProvider` allow-list of origins that may
  receive the `Authorization` header when the provider follows URLs
  returned by the TTS server (custom-transport audio and speech-mark
  URLs). Defaults to the origin of `apiEndpoint`; malformed or
  non-`http(s)` URLs are always rejected. This is the one piece of
  provider-backend security the framework enforces directly. See
  [`packages/tts-client-server/src/ServerTTSProvider.ts`](../../packages/tts-client-server/src/ServerTTSProvider.ts).

### Production patterns

- **Calculator (Desmos).** Loading from `desmos.com` requires an API key licensed
  for the application. Desmos's documented integration places that key in the
  browser's `calculator.js` URL, so `authFetcher` can keep it out of source and
  static bundles but cannot keep it secret from an authorized browser user. A
  host-provided endpoint must require the assessment session, return
  `Cache-Control: private, no-store`, and issue only the key assigned to that
  application. `proxyEndpoint` delivers only the key; the framework has no
  script-proxy path. Desmos documents self-hosting as a partner option, so
  copying, caching, proxying or self-hosting the vendor script requires rights
  in the application's Desmos agreement. The
  Trial Tier is limited to personal non-commercial use or a 90-day internal
  evaluation; production end-user and internal business use require the
  Commercial Tier unless a separate written agreement applies.
- **Calculator (GeoGebra).** The PIE adapter loads GeoGebra's official
  `deployggb.js` and shows the required attribution. GeoGebra permits its full
  application/web services for qualifying non-commercial use under its current
  terms; commercial deployment requires a separate agreement. A custom
  `provider.init.scriptUrl` is not permission to mirror or self-host GeoGebra —
  use it only when the deployment's agreement grants that right.
- **Calculator (Cortex).** The `calculator-cortex` provider, which a host
  composes into the calculator registration, bundles MathLive,
  Cortex Compute Engine, JSXGraph, fonts, and its evaluation worker. It requires
  no key, service endpoint, CDN, or runtime network request. The package notices
  record the exact open-source license choices. Learner expressions are parsed
  and evaluated in the worker and reach JSXGraph only as sampled numeric arrays;
  the integration does not compile or execute learner-authored JavaScript.
- **Server-backed TTS.** Follow the security section of
  [`packages/tts-server-polly/examples/INTEGRATION-GUIDE.md#security-considerations`](../../packages/tts-server-polly/examples/INTEGRATION-GUIDE.md#security-considerations)
  — JWT or session-cookie check in a SvelteKit `handle` hook on
  `/api/tts/*`, rate-limit keyed on client identity, AWS / Google
  credentials via environment variables or IAM roles (never returned to
  the client). Explicitly set `assetOrigins` on the client provider to
  the set of CDN origins your TTS server legitimately returns asset URLs
  for; the default covers same-origin only. The section demos' custom-transport
  route implements the same allow-list on the server side; see
  [`apps/section-demos/src/routes/api/README.md`](../../apps/section-demos/src/routes/api/README.md).
- **New or custom providers.** Anything that adds an `authFetcher` or
  `apiEndpoint` inherits this contract. If the provider follows URLs
  returned by its backend, it must replicate the same origin-based
  header-scrubbing that `ServerTTSProvider` does.

### Failure modes

- Unauthenticated `/api/tools/desmos/auth` in production → an application API
  key delivered to callers who are not authorized to use the licensed
  application. Runtime delivery provides access control and keeps the key out of
  static bundles; the browser-loaded key stays visible.
- Unauthenticated `/api/tts/synthesize` → anyone on the internet can
  consume the host's Polly / Google credits; also a content-generation
  abuse surface (arbitrary text pushed through the TTS pipeline).
- `includeAuthOnAssetFetch: true` without a correct `assetOrigins` list
  → a compromised or misconfigured TTS server can return a cross-origin
  URL and exfiltrate the bearer token on the follow-up fetch.
- `credentials: "include"` sends cookies to the TTS endpoint, and on
  speech-mark and audio fetches to the origins trusted for the bearer token
  (`assetOrigins`, or the endpoint's origin when that list is empty). A
  cross-origin endpoint must answer with `Access-Control-Allow-Credentials` and
  an exact origin.
- Server-only vendor credentials in client bundles or client-side config →
  permanent leak via the shipped JavaScript; rotation is the only
  remediation. This does not describe Desmos's application key, which its
  documented browser integration requires in the script URL.

### Demo endpoints

The routes in `apps/section-demos/src/routes/api/` are unauthenticated and serve
local development and e2e specs only. `GET /api/tools/desmos/auth` returns the
configured `DESMOS_API_KEY` with no session check; without one it returns
`{ apiKey: null }` and the calculator cannot load. A production deployment uses
the route only as a shape reference, puts it behind the host's auth middleware,
and uses a key and tier licensed for the deployed application.

### Related documentation

- [`./tool_provider_system.md`](./tool_provider_system.md) — provider
  configuration model and where `authFetcher` / `apiEndpoint` come from
- [`../../packages/tts-server-polly/examples/INTEGRATION-GUIDE.md`](../../packages/tts-server-polly/examples/INTEGRATION-GUIDE.md)
  — end-to-end TTS integration, including security considerations and a
  SvelteKit `hooks.server.ts` sketch
- [`../../packages/tts-client-server/README.md`](../../packages/tts-client-server/README.md)
  — `ServerTTSProvider` configuration, including `assetOrigins`,
  `includeAuthOnAssetFetch` and `credentials`
- [`../../packages/calculator-desmos/README.md`](../../packages/calculator-desmos/README.md)
  — Desmos provider config (`apiKey`, `proxyEndpoint`) and browser-delivery boundary
