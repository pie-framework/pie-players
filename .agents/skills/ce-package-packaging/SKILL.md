---
name: ce-package-packaging
description: Workflow for adding or modifying a custom-element package — registration entrypoints, package `exports`, build artifacts, and pre-flight checks. Use when creating a new `@pie-players/*` CE package, adding a new `*-element.ts` registration entry, modifying the `exports` map of a publishable package, or validating CE consumer wiring. Trigger on cues like "register custom element", "add CE entry", "package exports", "components/*-element", "publishable package", "CE registration".
---

# Custom-Element Package Packaging

This is a **workflow skill** that pairs with canonical project rules and
specialist skills:

- [`AGENTS.md`](../../../AGENTS.md) — canonical tag/ID, custom-element
  boundary, build-artifact, and release rules.
- `releases-and-changesets` — fixed-versioning workflow when adding a new publishable package.

## Layout (canonical)

```text
packages/<pkg>/
├── package.json
├── src/
│   ├── components/
│   │   ├── <Component>.svelte
│   │   └── <component>-element.ts        # registration entry
│   ├── services/...
│   └── index.ts
├── tests/...
└── tsconfig.json
```

Use a dedicated registration entry for each targeted component import. Some
packages also intentionally expose a root registration entry; both forms must
be documented and tested from the packed package. Registration entries apply
the versioning rules from
[`packages/players-shared/src/pie/config.ts`](../../../packages/players-shared/src/pie/config.ts)
when the element participates in the PIE registry. Versioned tags are effective
runtime namespaces: load concurrent versions under their distinct tags rather
than attempting to replace an existing custom-element definition.

Do not assume a source-level registration guard is sufficient. Inspect or test
the packed artifact as well, because compilation can change registration behavior.

A component whose `svelte:options` names its tag compiles to an unguarded
module-scope `customElements.define`, which throws once a second copy of the
package loads. Every Vite build that compiles Svelte custom elements lists
`guardSvelteCustomElementDefines()` from
[`packages/players-shared/svelte-custom-element-guard.ts`](../../../packages/players-shared/svelte-custom-element-guard.ts)
after `svelte()`; `bun run check:bundle-safety` fails on the define a build
without it emits.

## `exports` shape

For each registration entry, add an `exports` entry pointing at the
**built `dist`** path. Example pattern from
[`packages/assessment-toolkit/package.json`](../../../packages/assessment-toolkit/package.json):

```json
"./components/item-toolbar-element": {
  "types": "./dist/components/item-toolbar-element.d.ts",
  "import": "./dist/components/item-toolbar-element.js",
  "default": "./dist/components/item-toolbar-element.js"
}
```

Rules:

- Always emit `types`, `import` and `default` for each entry, `default` straight
  after `import` with the same target, so `require.resolve` finds the ESM file;
  `bun run check:package-metadata` fails an entry without it.
- Runtime path must be `./dist/...`, not `./src/...`.
- Custom-element declarations must be framework-neutral and typecheck in an
  isolated consumer without Svelte or other workspace dependencies installed.
- Runtime and declaration named exports must match exactly.
- The root type entry must describe what the root runtime entry provides. For a
  bundled tool package, `import` resolves to the built bundle, which exports the
  component and nothing named — so a *value* re-exported from `index.ts` type-checks
  and is then `undefined` at run time, while a *type* re-export is fine, having no
  runtime counterpart. Route values through their own subpath instead.
- `insertTypesEntry` in a package's `vite-plugin-dts` config derives the types entry
  from the **bundle** entry. Where that entry is a `.svelte` component it overwrites
  the `index.d.ts` emitted from `index.ts` with a default re-export of the
  component's declaration, which drops the type exports the entrypoint declares
  and imports `svelte`. Leave it off such a package and keep `.svelte` files out of
  the dts `include`: list `index.ts` there, so the advertised `dist/index.d.ts` is
  the one `index.ts` emits, and where `index.ts` exports nothing it declares
  `export type {}`. `bun run check:svelte-type-imports` fails on any published
  declaration that imports `svelte`.
- A package ships only the declarations a type entry reaches. End a package's
  `build` script with `bun ../../scripts/prune-unreachable-declarations.mjs`
  (it deletes the per-file declarations `tsc` and `vite-plugin-dts` emit beyond
  that closure); `bun run check:declaration-reachability` fails a package that
  ships one.
- Contract and policy-only subpaths must stay inert when imported.
- Do **not** add a top-level `*.svelte` export. Cross-package
  `?customElement` imports are rejected by
  `bun run check:custom-elements:dist`, which reads the built `dist`.

## Custom elements manifest

Every published package that registers an element ships a committed
`custom-elements.json` (schema 2.1.0), declared by `"customElements":
"custom-elements.json"` and listed in `files`.
`bun run custom-elements-manifest` regenerates it from source;
`bun run check:custom-elements-manifest` fails on a stale manifest or a
package.json that does not match.

Attributes, properties and methods come from the code. The element's own doc
comment carries the rest: a `<!-- @component -->` comment after
`<svelte:options>`, or a JSDoc block above the class, with a description and
`@fires {CustomEvent<Detail>} name - …`, `@slot [name] - …` and
`@csspart name - …` tags. The check fails on an event the element dispatches,
a slot or a part it renders that the comment does not document. It cannot
see events that bubble out of an element the component renders: document
those a host listens for on this element too, as the section-player layouts do
for the toolkit's events. CSS custom
properties come from `component-public` tokens in
`packages/theme/src/token-registry.json`, never from a doc tag. A light-DOM
element lists its `pie-*` classes under `x-pie.classes`.

## Adding a new publishable package

When the package will be published to npm, follow
[Adding a publishable package](../../../docs/setup/publishing.md#adding-a-publishable-package);
with the CE steps the order is:

1. Add it to the `fixed` block in
   [`.changeset/config.json`](../../../.changeset/config.json) and, in the
   same order, to
   [`docs/setup/publishable_packages.md`](../../../docs/setup/publishable_packages.md),
   **in the same change** (`check:docs:publishable-packages` enforces the
   match).
2. Register the package's `exports` entries pointing at `dist/`.
3. Add or update a `*-element.ts` registration entry per CE.
4. Run `bun run custom-elements-manifest` and add the `customElements` field
   and `files` entry it asks for.
5. Give it its first publish with
   `bun run bootstrap-package -- --only @pie-players/<new-package>` and commit
   `scripts/trusted-publishers.json`.
6. Author a changeset (default `patch`) — see the
   `releases-and-changesets` skill.

`check:fixed-versioning` fails a publishable package outside the `fixed`
block.

## Naming and class hooks

- Custom-element tag names use `pie-` prefix and the versioning encoder
  from `packages/players-shared/src/pie/config.ts` when participating in
  the PIE registry.
- A host that deliberately substitutes its packaged version may update tags only
  in a cloned runtime config; it must leave the caller's authored input unchanged.
- Keep the existing encoder stable. Do not add a parallel encoding or content
  migration for theoretical prerelease collisions.
- DOM hooks and CSS selectors use `pie-*` or `data-pie-*`. Avoid generic
  class names like `header`, `content`, `container`, `card`, `pane`,
  `toolbar`, `body`, `active` — they collide in light-DOM CEs.

## Pre-flight (every CE-touching change)

```bash
bun run check:source-exports
bun run check:consumer-boundaries
bun run check:custom-elements
bun run check:custom-elements:dist
bun run check:custom-elements-manifest
bun run check:svelte-runtime-deps
bun run check:svelte-type-imports
bun run check:declaration-reachability
bun run check:ce-define-safety
bun run check:ce-consumer-contract
bun run check:node-consumer-imports
bun run check:bundle-safety
bun run check:locale-lazy-loading
```

`check:node-consumer-imports` packs the packages and installs the tarballs into
a fixture, so it needs a fresh build and registry access.

A package that ships localized content keeps English resident and every other
locale behind a dynamic `import()`, one chunk each; after a build, confirm `dist`
holds each locale as its own chunk. AGENTS.md, Localized Content Loading, has the
rule.

For new packages, also:

```bash
bun run check:fixed-versioning
bun run check:package-metadata
bun run check:publint
bun run check:types-publish
bun run check:pack-integrity:real
```

Or run the full pre-publish gate:

```bash
bun run verify:publish
```

## Build before validating in a consumer

After `src` edits, **rebuild** the package before running consumer apps
or e2e tests:

```bash
turbo build --filter=@pie-players/<pkg>...
```

Then validate from built or packed artifacts so workspace source resolution does
not conceal undeclared framework types or registration differences.

## Related rules

- [`AGENTS.md`](../../../AGENTS.md), especially Custom Element Import And Packaging
  Boundaries, PIE Element Versioning And Tag/ID Contract, and Release Version
  Alignment.
