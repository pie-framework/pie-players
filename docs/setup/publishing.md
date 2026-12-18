# Releasing

This page is for maintainers: how the `@pie-players/*` packages are versioned,
gated and published to npm, and how to recover a release that failed partway.
What a version means for a host is in
[Versioning and stability](../install/versioning.md); the package list is in
[Publishable packages](./publishable_packages.md).

## Release sequence

CI is the release path. [Manual publishing (local)](#manual-publishing-local)
runs the same steps from a checkout.

1. Changes merge into `develop`, each with a `patch` changeset in
   `.changeset/`.
2. A promotion PR merges `develop` into `master`.
3. The push to `master` runs `.github/workflows/release.yml`. With changesets
   present, `changesets/action` runs `bun run version` and opens or updates the
   `chore(release): version packages [skip-heavy-ci]` PR. With neither
   changesets nor a version bump, the workflow first writes a temporary
   changeset declaring `patch` for every package
   (`scripts/create-temporary-release-changeset.mjs`), so the PR opens anyway.
   It writes none while npm does not yet have the current version, so a merge
   cannot stack a second bump on an unpublished release.
4. Merging the version PR pushes the version bump to `master`. The workflow
   builds, runs `check:custom-elements`, `check:fixed-versioning` and
   `bun run verify:publish`, resolves npm auth
   ([How CI authenticates to npm](#how-ci-authenticates-to-npm)), and publishes
   with `bun run release`.
5. After a publish, the workflow creates the GitHub Release `v<version>`,
   marked as a prerelease for a prerelease version, runs
   the [post-publish checks](#post-publish-checks), and opens a `master` →
   `develop` back-merge PR. Merge it
   ([Back-merge to develop](#back-merge-to-develop)).

`release.yml` runs only on `master` pushes that touch `.changeset/`,
`packages/`, `tools/`, `package.json`, `bun.lock`, `turbo.json`,
`tsconfig*.json` or the workflow file, so a docs-only merge releases nothing.
`@pie-players/pie-preloaded-player` has its own workflow and version scheme
([Preloaded player CI/CD](../../configs/preloaded-player/README.md#cicd)).

## Release labels

A release label is an annotated git tag on the current commit whose message
lists every public workspace package at its version. It marks a coordinated
release wave alongside the `v<version>` GitHub Release.

```bash
bun run release:label                # tag <checkout directory name>-YYYY.MM.DD
bun run release:label -- --label players-2026.02
bun run release:label -- --dry-run   # print the tag message, create nothing
bun run release:label:push           # create the tag and push it to origin
```

The default prefix is the checkout directory's name (`pie-players` in a
standard clone); `--prefix` replaces it. The script fails if the tag exists.

## Versioning policy

Every publishable package releases at one shared version. The Changesets
`fixed` block in [`.changeset/config.json`](../../.changeset/config.json)
defines the set: add a new publishable package to it in the same change, and
never remove one to unblock a release.

- Every release bumps every package in the set, including packages whose source
  did not change, so each version PR touches every manifest and changelog.
- Every release is a `patch` bump, breaking changes included, on `0.x.y` and
  from 1.0 on alike; the changeset body documents the break.
  `check:changeset-patch-only` rejects any pending `minor` or `major`
  changeset, except the `major` that opens the
  [1.0 prerelease line](#prerelease-lines). Only an explicit maintainer
  decision changes this policy.
- Source manifests keep internal dependencies as `workspace:*`. Publishing
  rewrites each to the exact version being released, then restores the
  manifests (`bun run restore:workspace-ranges`).
- `check:fixed-versioning` (`scripts/check-fixed-versioning.mjs`) fails when
  local versions diverge, when an internal dependency is not `workspace:*`, or
  when the local version is not the next release after the highest version npm
  carries under any dist-tag: one patch ahead, or the next step of a
  [prerelease line](#prerelease-lines).

## Prerelease lines

1.0 ships first as `1.0.0-beta.N` prereleases, through Changesets pre mode. A
prerelease publishes under the `beta` dist-tag, so `latest` stays on the last
`0.x.y` release and an install without a version keeps resolving it.

The line opens with a PR into `develop` that carries:

- `.changeset/pre.json`, written by `bunx changeset pre enter beta`;
- one changeset declaring `major` for every package in the `fixed` block.
  `check:changeset-patch-only` admits `major` only while `pre.json` is in `pre`
  mode and the group is on `0.x`, and then requires it: without it the line
  opens as a prerelease of the next `0.x` patch.

Each promotion to `master` then follows the [release sequence](#release-sequence).
The first release versions every package `1.0.0-beta.0`; each later one, from
`patch` changesets or the temporary changeset, advances the counter
(`1.0.0-beta.1`, `1.0.0-beta.2`). `bun run version` moves consumed changesets
to `.changeset/pre/`, and the `1.0.0` changelog is assembled from them.
`check:fixed-versioning` accepts `1.0.0-beta.0` after the last `0.x.y`
release, each counter step after the one before, and `1.0.0` after a `1.0.0`
prerelease.

The line closes with a PR into `develop` that runs `bunx changeset pre exit`
and prunes `.changeset/pre/` to the entries the `1.0.0` changelog should carry;
the temporary all-packages entries carry nothing. The next release versions
`1.0.0` under `latest` and deletes `pre.json` and `.changeset/pre/`.

No `0.x.y` release ships while the line is open, since `check:fixed-versioning`
measures against the highest published version, a `1.0.0` prerelease by then.
A fix that hosts need ships in the next prerelease.

Preloaded-player builds on a prerelease item player publish under `beta`, or
`<set>-beta` for a set without `latest`
([Sets and versions](../../configs/preloaded-player/README.md#sets-and-versions)).

## Required package metadata

Every non-private workspace package in `packages/*` declares:

- `publishConfig.access`: `public`
- `license`, `homepage`, and `bugs` (a URL string or an object with `url`)
- `repository.url` in the canonical
  `git+https://github.com/pie-framework/pie-players.git` form, and
  `repository.directory` matching the workspace location
- a non-empty `files`
- `exports`, or `main` and `types`
- `engines.node`
- an explicit `sideEffects`

`scripts/publish-policy.json` holds the policy and
`scripts/check-package-metadata.mjs` validates it.

## Publish gates

`bun run verify:publish` is the full gate. It builds first, CI runs it before
every publish, and the local publish runs it after the version bump. Run it
before opening or merging a release.

| Concern | Checks |
| --- | --- |
| Version policy | `check:changeset-patch-only`, `check:fixed-versioning` |
| Manifests and dependencies | `check:package-metadata`, `check:svelte-runtime-deps`, `check:ce-consumer-contract` (Svelte peer policy), `check:deps`, `check:lock-consistency` (workspaces sharing a specifier resolve it to one version in `bun.lock`), `check:undeclared-subpaths` (cross-package imports name declared exports), `check:math-rendering-version` (one `@pie-lib/math-rendering-module` version), `check:esm-proxy` (the PIE proxy serves every third-party package players load from it) |
| Custom elements | `check:custom-elements`, `check:custom-elements:dist`, `check:ce-define-safety`, `check:ce-composition` (installed tarballs: player roots coexist, registration entries define their tags) |
| Published surface | `check:publint` (import graph from the manifest, then `publint --strict`), `check:types-publish` (ATTW), `check:svelte-type-imports` (no declaration reaches `svelte`), `check:declaration-reachability` (every shipped declaration is reachable from a type entry), `check:pack-integrity:real` (real tarballs), `check:portable-build-paths` (no build-machine paths in built artifacts) |
| Consumer boundaries | `check:consumer-boundaries` (app imports), `check:node-consumer-imports` (Node-safe entry points), `check:bundle-safety` (bundle shape, player and tool boundaries) |
| Toolkit core | `check:engine-core-purity`, `check:speech-composition-purity`, `check:capability-neutrality` |
| Scripts | `check:scripts` (unit tests for `scripts/`) |

`check:pack-integrity:real` enforces the dist-only rules in
[Library packaging strategy](./library-packaging-strategy.md#dist-only-publish-surface)
against the real tarballs; `check:source-exports`, which the pre-commit hook runs,
applies the same rules to a dry-run pack.

## Release intent in CI

A push to `master` takes one of two paths:

- **Version PR**: changesets are present, or there are neither changesets nor a
  version bump (the temporary changeset then covers every package).
- **Publish**: the push changes the `version` field of a non-private manifest
  under `packages/` or `tools/`, which merging the version PR does. Other
  manifest edits do not count.

A manual run (Actions → Release → Run workflow) states its intent:

| `release_intent` | Requires |
| --- | --- |
| `version-pr` (default) | at least one changeset in the commit |
| `publish` | a version bump, or `force_publish: true` |

`publish_auth` selects the npm auth mode
([Auth mode resolution](#auth-mode-resolution)).

### Manual publish recovery

If a publish failed for a transient reason (a registry outage, a network
failure) and the fixes are on `master`, rerun the workflow: Actions → Release →
Run workflow, branch `master`, `release_intent` `publish`, `force_publish`
`true`. `force_publish` skips only the version-bump detection; every gate still
runs, and a manual publish also runs `bun run test`.

### Partial publish

A run that loses npm auth partway leaves the registry split: the packages that
made it are at the version being released, the rest one patch behind.
Rerunning the manual publish repairs it, since `changeset publish` skips the
versions that already landed. `check:fixed-versioning` recognizes that one
split and reports it without failing:

```
[check-fixed-versioning] Completing a partial publish of x.y.z. 1 package(s) already
published it (@pie-players/pie-theme) and 39 are still one patch behind ...
```

Every other multi-version state stays fatal, because republishing does not
reconcile drift. Do not set `SKIP_NPM_VERSION_SEQUENCE_CHECK=1` to get past a
split: it also disables the patch-sequence and version-skip checks that stop a
release from skipping a version.

Do not unpublish the packages that succeeded. npm never accepts a version
number again once it is unpublished, so that version becomes unreachable for
the package and the whole group has to move forward.

## Back-merge to develop

The release commit exists only on `master`: `changesets/action` bumps the
manifests, writes the `CHANGELOG.md` entries and deletes the consumed
changesets there. After a publish, `release.yml` opens a `master` → `develop`
PR titled `chore(release): back-merge <version> into develop`. Merge it.

Until it merges, `develop` keeps the version of the previous back-merge.
`bootstrap-package` reads the group version from the branch it runs on, so a
package bootstrapped from that `develop` publishes below the group
([Bootstrap version](#bootstrap-version)).

The workflow opens a PR because the merge can conflict where `develop` and the
release both appended to a `CHANGELOG.md`: take both sides, release entry
first. The step is idempotent: it reuses an open back-merge PR, and skips when
`develop` already contains `master`. It cannot fail a release, and it runs
under `!cancelled()`, so a failing post-publish check fails the run without
skipping the back-merge.

## Post-publish checks

After a publish, `release.yml` verifies the registry:

- `scripts/check-published-closure.mjs` confirms that every published
  `@pie-players/*` package references only internal versions that resolve, and
  fails on a leaked `workspace:*` range.
- `scripts/check-provenance.mjs` confirms that every package carries a
  provenance attestation
  ([Verifying a release used OIDC](#verifying-a-release-used-oidc)). It is
  advisory on token runs.

### Registry propagation

Both checks read the registry in the job that just published to it, and a
version reaches its packument minutes after `changeset publish` reports it
published: up to 586 s on 0.3.74 and 289–365 s on each release since.
`scripts/lib/registry-propagation.mjs` is their shared retry policy:
exponential backoff from 3 s, capped at 30 s, under one 900 s deadline for the
whole run. Only E404 and ETARGET retry, so an authorization failure fails at
once.

The deadline is the only bound, and it is shared because versioning is fixed:
a real partial release fails every package in the group at once, and a
per-package budget would multiply the wait by the size of the group. Past the
deadline the remaining packages fail fast, and the error says the deadline was
hit. `PIE_REGISTRY_PROPAGATION_DEADLINE_SECONDS` widens it for a rerun.

## How CI authenticates to npm

Both publishing workflows, `release.yml` and `publish-preloaded-player.yml`,
publish by OIDC trusted publishing. GitHub mints a short-lived id-token for the
run and npm exchanges it for publish rights: no long-lived credential is
stored, and npm attaches a provenance attestation to every package it
publishes.

CI publishes by OIDC because npm no longer lets a token that bypasses 2FA
change trusted-publishing configuration, and plans to withdraw its publish
capability around January 2027 (npm changelog, 2026-07-08). A token can also
expire unnoticed and break a release.

### Auth mode resolution

Each publish run resolves an auth mode before publishing. Push-triggered runs
use `auto`.

| `publish_auth` input | Result |
| --- | --- |
| `auto` (default) | token if the `NPM_TOKEN` secret exists, otherwise oidc |
| `token` | token; fails fast if `NPM_TOKEN` is absent |
| `oidc` | oidc |

The repository has no `NPM_TOKEN` secret, so `auto` resolves to oidc. Adding
the secret switches `auto` runs to token mode without a workflow edit.

### Token mode

The `token` mode and local publishing use an npm token with publish rights on
the `@pie-players` scope: CI reads it from the `NPM_TOKEN` repository secret
(Settings → Secrets and variables → Actions), local runs from `NPM_TOKEN` in
the repo's `.env` ([Manual publishing](#manual-publishing-local)).
`npm org ls pie-players --registry=https://registry.npmjs.org/` lists the
accounts with access. To rotate, generate a replacement on npmjs.com, update
the secret and `.env`, then revoke the old token. Revoke a leaked token first,
then replace it and review recent publishes.

On token-mode publish runs, `scripts/check-npm-auth.mjs` runs before the
publish step. npm reports an expired or revoked token as `E404` on publish,
which reads like a missing package; the check names the credential problem
before any package publishes.

### Requirements the workflows satisfy

- `permissions: id-token: write` on the publishing job.
- npm >= 11.5.1. The Node.js version pinned in `.nvmrc` (24.22.0) bundles npm
  11.19.1; both workflows still upgrade npm in the job and assert the resolved
  version, so a lower pin cannot break OIDC publishing.
- The canonical `repository.url` in every publishable manifest
  ([Required package metadata](#required-package-metadata)). npm compares it
  with the repository it publishes from when generating provenance.
- No `_authToken` line in the runner's `.npmrc` on an OIDC run.
  `actions/setup-node` runs with `registry-url`, so it writes
  `//registry.npmjs.org/:_authToken=${NODE_AUTH_TOKEN}`. Under OIDC there is no
  token, so that line expands to an *empty* credential and npm attempts token
  auth instead of falling through to trusted publishing. The OIDC step strips
  it. Suspect this line when the workflow looks correct and publish still
  reports an auth error.

### Trusted publisher configuration

A trusted-publisher record on npm names the workflow file allowed to publish a
package by OIDC. Configure it once per package, from a local terminal:

```bash
npm login
bun run trusted-publishers                                  # dry run
bun run trusted-publishers -- --apply  --only @pie-players/pie-theme   # rehearse on one
bun run trusted-publishers -- --verify --only @pie-players/pie-theme
bun run trusted-publishers -- --apply                       # all packages
bun run trusted-publishers -- --verify
```

- `npm trust` needs npm >= 12. The script bootstraps npm 12 into a temp prefix
  and leaves your global npm alone, because npm 12 changes install-time
  defaults.
- Every `npm trust` operation is 2FA-protected and npm does not reuse the
  authentication between invocations, so expect an OTP prompt per package, for
  reads as well as writes. The script refuses to run in CI for this reason.
- `npm trust github --dry-run` exits 0 even for a package that does not exist,
  so a clean dry run proves only that the arguments are well-formed.
  `--apply --only <pkg>` is the real rehearsal.
- npm permits one trusted publisher per package, so re-applying to a
  configured package fails. Confirm with `--verify`.
- A record attaches only to a package the registry already has: `--apply` on a
  never-published name fails with `E404 Package not found`, and that package
  needs `bun run bootstrap-package` first
  ([Adding a publishable package](#adding-a-publishable-package)).
- `@pie-players/pie-preloaded-player` is registered against
  `publish-preloaded-player.yml`, every other package against `release.yml`.
- Each confirmed claim is written to `scripts/trusted-publishers.json` as the
  run proceeds, so an interrupted run keeps the OTPs already paid for. Commit
  that file: `check:trusted-publishers` reads it, and an uncommitted ledger
  fails the check for packages you have just claimed.

### Adding a publishable package

The change that adds the package lists it in the `fixed` block of
[`.changeset/config.json`](../../.changeset/config.json) and, in the same
order, in [Publishable packages](./publishable_packages.md):
`check:docs:publishable-packages` fails when the two differ, and the bootstrap
refuses a package outside the `fixed` block.

A new package needs one interactive first publish before a release can publish
it. A release authenticates by OIDC, which needs a trusted-publisher record per
package, and npm attaches a record only to a name the registry already has.

`bun run bootstrap-package` is that first publish. Run it for one package, from
the repository root, with an npm session (`npm login`) that holds publish
rights on the scope:

```bash
bun run bootstrap-package -- --only @pie-players/<new-package> --dry-run
bun run bootstrap-package -- --only @pie-players/<new-package>
git add scripts/trusted-publishers.json   # the claim ledger is part of the change
```

The script checks everything reversible before anything irreversible: the
package is publishable and in the fixed group, the group version is uniform,
npm has no release of the name on the package's major
([Reclaimed names](#reclaimed-names)), every `workspace:` range resolves to a
published version, and you are logged in. It then builds, resolves the workspace ranges
the way a release does, shows the exact tarball, publishes, restores the
manifest, and delegates the claim to `configure-trusted-publishers.mjs`, so the
`npm trust` call and the ledger have one owner. Expect two OTP prompts: one for
the publish, one for the claim.

- **One package per run.** A first publish is irreversible (npm allows
  unpublishing only within 72 hours and never reuses a name/version pair), so a
  batch that failed halfway would leave a partial set of new names on the
  registry.
- **Every dependency's group version must already be published.** A first
  publish resolves `workspace:*` against the branch's group version; pinning an
  unpublished sibling produces a package that resolves for nobody, and the
  failure surfaces at a consumer's install.

After the bootstrap the package is ordinary: add a changeset and merge, and the
next release publishes it with the rest of the group. Renaming a publishable
package counts as adding one, because the new name needs its own record.

#### Bootstrap version

The bootstrap publishes the version on the branch it runs on, and release
bumps land only on `master`, so a bootstrap from `develop` publishes whatever
version the last back-merge left there. `check:fixed-versioning` tolerates the
gap for a package whose only release on the group's major is below the group,
and reports the packages it excused. On a [prerelease line](#prerelease-lines)
the bootstrap publishes under the prerelease's dist-tag, since npm refuses a
prerelease without one. The discriminant is release history: a
package that published repeatedly and then fell behind is drift, and still
fails. The newcomer joins the group at the next release version.

#### Reclaimed names

A name this repository published and later removed can come back. npm never
frees a name, so the returning package is a bootstrap like any other, provided
every release npm holds sits on a major below the package's version and the
registry attributes those releases to this repository. A name another
repository published stays with it. `check:fixed-versioning` counts only
releases on the group's major, so before the bootstrap the release stops and
names the reclaim, and after it the single release on the line is an ordinary
newcomer. The old releases keep the `latest` dist-tag until the group's next
stable release.

A reclaimed name can already hold a trusted-publisher record from its first
life. The bootstrap then skips the claim when the ledger records it, since npm
refuses a second record; confirm the record names the current workflow with
`bun run trusted-publishers -- --verify --only <pkg>`.

### Trusted-publisher claim check

A package without a record fails with `ENEEDAUTH` while its siblings publish,
which splits the registry across two versions and leaves git holding a version
that was never fully published. `bun run check:trusted-publishers` asserts that
every package a release would publish has a recorded claim, and routes each
missing one to the command that fixes it: `bootstrap-package` for a name the
registry does not have, `trusted-publishers -- --apply` for one it does.
`release.yml` runs it on OIDC publish runs, before the publish step.

It stays out of `verify:publish`, because records matter only when a run
authenticates by OIDC: `release.yml` runs `verify:publish` before resolving the
auth mode, and `release:with-version` publishes by token. Run it directly when
preparing a claim.

The check is fatal only for the packages `release.yml` publishes, and prints
gaps elsewhere as `note (other workflow)`.
`bun ./scripts/check-trusted-publishers.mjs --all` makes every package fatal;
run it before publishing the preloaded player.

The check reads the committed ledger because every `npm trust` read is
2FA-protected, so nothing on a runner can ask npm which packages have records.
The ledger proves the claim step ran; it does not prove npm's current state. A
revoked record, or a hand-written entry, passes the check and still fails the
publish. `--verify` is the live check and `check:provenance` the
after-the-fact one.

### Verifying a release used OIDC

The registry does not expose trusted-publisher configuration, so provenance
attestations are the only external signal:

```bash
bun run check:provenance x.y.z   # without an argument: the workspace version
```

It tells published-without-provenance (a missing or misconfigured trusted
publisher, or a token fallback) apart from not-published-at-all (a partial
release). The preloaded player has no group version; check one of its builds
with `npm view @pie-players/pie-preloaded-player@<version> dist.attestations`.

## Common remediation

- Metadata failures: update the `package.json` fields the error lists.
- `publint` failures: align `exports`, `types` and packed files with the
  published entry points.
- Import-graph failures (`check:publint`): declare the package the shipped file
  imports, or stop importing it. A `type-only-dependency` is a dependency that
  only the package's own declarations name; list it in
  `allowedTypeOnlyDependencies` in `scripts/publish-policy.json` when the
  declarations expose its types. `allowedUnreachableDependencies` and
  `allowedUndeclaredRuntimeImports` (`npm` and `browser`) excuse the other
  findings, and a stale entry fails the check.
- ATTW failures: fix the type entry points or their resolution.
- Pack-integrity failures (`check:pack-integrity:real`): include every declared
  export target in `files` and produce it in the build.
- Fixed-versioning failures: confirm every publishable package has the same
  version after `bun run version`, and that internal `@pie-players/*`
  dependencies stay `workspace:*` in source manifests.

## Manual publishing (local)

`release:with-version` is the local publish command. `bun run release` alone
skips the version bump and the gates, and `npm publish` does not resolve
`workspace:*` ranges, so run neither directly.

```bash
bun run release:with-version
```

It runs the CI release path in order:

1. `bun run check:changeset-patch-only`: rejects a pending `minor` or `major`
   changeset, except a [prerelease line](#prerelease-lines)'s opening `major`.
2. `scripts/create-temporary-release-changeset.mjs`: writes
   `.changeset/temporary-release-all-packages.md`, declaring `patch` for every
   publishable package, so the lockstep set is always covered. Author
   changesets apply alongside it. It writes nothing while npm does not yet have
   the local version.
3. `bun run version`: applies the changesets to the `package.json` and
   `CHANGELOG.md` files.
4. `bun run restore:workspace-ranges`: keeps source manifests on `workspace:*`.
5. `bun run check:npm-auth`: fails fast if the token in `.env` is missing or
   expired, or `@pie-players` access is unavailable.
6. `bun run verify:publish`: the full [publish gate](#publish-gates).
7. `bun run test`: the workspace test suites.
8. `bun run release`: builds, then runs `changeset publish` with workspace
   ranges resolved, under `dotenvx run -f .env`. It does not publish
   `@pie-players/pie-preloaded-player`.
9. `bun run restore:workspace-ranges`: restores `workspace:*` in source
   manifests.

The repo's `.env` holds the `NPM_TOKEN` with `@pie-players` publish access.
`check:npm-auth` and `release` load it through `dotenvx run -f .env`, so no
`npm login` is needed. On errors such as:

- `npm notice Access token expired or revoked`
- `E404 Not Found - PUT https://registry.npmjs.org/@pie-players%2f...`

check that the token in `.env` is still valid, or re-authenticate and update
`.env`:

```bash
npm whoami --registry=https://registry.npmjs.org/
npm org ls pie-players --registry=https://registry.npmjs.org/
```

### Retrying a failed local release

Once `bun run version` has changed the manifests, do not rerun
`release:with-version`: the temporary-changeset step compares the local version
with npm, and after a partial publish it can find them equal and bump again.
Retry from the post-version steps:

```bash
bun run check:npm-auth && bun run verify:publish && bun run test && bun run release && bun run restore:workspace-ranges
```

`check:fixed-versioning` treats a package npm has never seen as joining at the
lockstep version, so that check needs no override for a first-time package.
The package still needs its interactive first publish
([Adding a publishable package](#adding-a-publishable-package)).
