---
name: releases-and-changesets
description: Author changesets and prepare releases under the fixed (lockstep) versioning policy. Use whenever creating a `.changeset/*.md`, scoping a release, choosing a bump level, running `bun run version` / `bun run release` / `bun run release:with-version`, or adding a new publishable package. Trigger on cues like "changeset", "release", "publish", "version bump", "patch", "minor", "major", "fixed versioning", "lockstep".
---

# Releases and Changesets (Fixed / Lockstep Versioning)

Canonical rule: [`AGENTS.md`](../../../AGENTS.md) "Release Version Alignment".
Lockstep package list (source of truth):
[`.changeset/config.json`](../../../.changeset/config.json) (the `fixed`
block).
Enforcement scripts:

- [`scripts/check-changeset-patch-only.mjs`](../../../scripts/check-changeset-patch-only.mjs)
  (`bun run check:changeset-patch-only`) — rejects any pending
  `.changeset/*.md` declaring `minor` / `major`. Wired into
  `verify:publish` and as the first step of `release:with-version`.
- [`scripts/check-fixed-versioning.mjs`](../../../scripts/check-fixed-versioning.mjs)
  (`bun run check:fixed-versioning`, also wired into `verify:publish`) —
  fails if publishable package versions diverge or skip a patch step from
  the published baseline.
Consumer-facing docs: [`docs/install/versioning.md`](../../../docs/install/versioning.md).
Release workflow: [`docs/setup/publishing.md`](../../../docs/setup/publishing.md).

## Policy in one paragraph

All publishable `@pie-players/*` packages are released with a **fixed
(lockstep) version**. At any published version, every package in the suite
carries that same version number — there is no per-package version drift.
Every release bumps every publishable package, including ones whose source
did not change. That is **expected**, not a bug to fix. Every release is a
**`patch`** bump, even for breaking changes, on `0.x.y` and from 1.0 on alike —
see "Bump level" below.

## Bump level — patch only

Until the maintainer rewrites the rule, **every release is `patch`**.
The lockstep invariant keeps consumers aligned, and hosts pin exact
versions; the changelog, not the version number, carries compatibility.

- Author every changeset entry as `patch`. Do not propose `minor` /
  `major` unless the maintainer explicitly lifts this constraint and
  updates
  [`AGENTS.md`](../../../AGENTS.md) "Release Version Alignment".
- A pending changeset declaring `minor` / `major` is a release blocker —
  flip it to `patch` before running `bun run release:with-version`. The
  auto-generated temporary all-packages changeset is always `patch`; the
  highest-declared bump in `.changeset/` wins for the lockstep set, so a
  stray `major` upgrades the whole suite.
- Document breaking changes in the changeset body (so consumers see them
  in the assembled `CHANGELOG.md`), but ship them under a `patch` bump.
- The one exception opens the 1.0 prerelease line: a single `major`
  changeset across the `fixed` block, landed with `.changeset/pre.json`
  from `bunx changeset pre enter beta`. The guard admits it only while
  `pre.json` is in `pre` mode and the group is on `0.x`. Every entry after
  it is `patch` again, and advances the counter (`1.0.0-beta.1`, ...).
  Procedure: [`docs/setup/publishing.md#prerelease-lines`](../../../docs/setup/publishing.md#prerelease-lines).

## Authoring a changeset

When making changes that should ship in a release:

```bash
bun run changeset
```

Use `patch` for every entry. The changeset must scope to the publishable
packages whose source actually changed (the lockstep coverage for the
rest is added automatically by `release:with-version`). When in doubt
about which packages to list, **default to all publishable packages** —
the result is the same either way under lockstep.

## When to add a changeset

- Any change that ships in `dist` (source edits in publishable packages,
  CE registration changes, contract updates).
- New publishable package — see the "Adding a publishable package"
  section below.
- Skip for: docs-only changes that do not ship to npm, CI/lefthook tweaks,
  changes confined to `apps/*` or `tools/*` (those are not publishable),
  pure dev-script edits.

## Release path

CI is the release path
([release sequence](../../../docs/setup/publishing.md#release-sequence)): a
promotion PR merges `develop` into `master`, `release.yml` opens the version
PR, and merging that PR publishes. Publish locally only when the user asks for
it.

## Release commands

| Command | What it does |
| --- | --- |
| `bun run changeset` | Interactive: author a `.changeset/<name>.md`. |
| `bun run version` | Apply pending changesets to package versions. |
| `bun run verify:publish` | Full pre-publish gate: build, then the checks in [publish gates](../../../docs/setup/publishing.md#publish-gates). |
| `bun run release:with-version` | **Local publish**, run only when the user asks for one. Auto-generates a temporary all-packages patch changeset (lockstep coverage), runs `version`, restores workspace ranges, runs `check:npm-auth` + `verify:publish` + the workspace test suite, publishes via `release`, restores ranges again. Mirrors the CI release path. |
| `bun run release` | Publish wrapper invoked by `release:with-version` and CI: builds the publishable packages and runs `changeset publish` with workspace ranges resolved. The preloaded-player bundles publish separately, from `publish-preloaded-player.yml`. Don't run directly — use `release:with-version`. |
| `bun run release:label` / `release:label:push` | Tag a coordinated release wave (annotated tag, default `pie-players-YYYY.MM.DD`). |

## Local publishing

A local publish runs `bun run release:with-version`
([Manual publishing](../../../docs/setup/publishing.md#manual-publishing-local)).
To run it you need:

- **The current checkout is authoritative.** When the user asks to publish
  locally, confirm the current branch and working tree state, then publish from
  that exact codebase and branch. Do not route the request through the GitHub
  workflow, `master`, `main`, or `develop` unless the user explicitly asks to
  switch branches or use the workflow.
- **NPM auth in `.env`.** The `release` step is wrapped in
  `dotenvx run -f .env`, and `check:npm-auth` (the first preflight step)
  also loads `.env` via `dotenvx`. The repo's `.env` contains the
  `NPM_TOKEN` for `@pie-players` publish access; no separate
  `npm login` is needed.
- **A clean working tree on the branch you're releasing from** (typically
  the branch currently checked out). The script writes to `package.json` and
  `CHANGELOG.md` files during `version`.
- **Outside the sandbox.** `verify:publish` reaches the npm registry and
  CDNs and installs packed tarballs, and the publish loads the token from
  `.env`; invoke with `required_permissions: ["all"]`.

Once `bun run version` has changed the manifests, do not rerun
`release:with-version`; retry from the post-version steps in
[Retrying a failed local release](../../../docs/setup/publishing.md#retrying-a-failed-local-release).

Bump-level note: the auto-generated temporary changeset only adds
**patch**-level entries for every publishable package, but if a regular
`.changeset/*.md` already declares a higher bump (`minor` / `major`) for
some package, the highest declared bump wins for the whole lockstep set.
When you want a patch-only release, ensure no pending changeset declares
`minor` / `major`.

## Adding a publishable package

Follow
[Adding a publishable package](../../../docs/setup/publishing.md#adding-a-publishable-package).
In the change that introduces the package, add it to the `fixed` block in
[`.changeset/config.json`](../../../.changeset/config.json) and, in the same
order, to
[`docs/setup/publishable_packages.md`](../../../docs/setup/publishable_packages.md);
`check:fixed-versioning` fails a publishable package outside the `fixed`
block. Before a release can publish it, give it its first publish with
`bun run bootstrap-package -- --only @pie-players/<new-package>` and commit
`scripts/trusted-publishers.json`.

## Do not

- Author a `minor` or `major` changeset. Patch-only is the policy until
  the maintainer rewrites
  [`AGENTS.md`](../../../AGENTS.md) "Release Version Alignment".
  Even breaking changes ship as `patch`, before and after 1.0.
  The prerelease line's opening `major` is the only exception.
- Prepare release bumps for only a subset of changed packages. "Only
  package X changed, so only bump X" is the wrong framing for this repo —
  every publishable package gets the new version regardless of whether
  its source changed.
- Remove packages from the `fixed` block to "unblock" a release. That
  hides drift. Escalate to the maintainer instead.
- Run `npm publish` directly, or invoke `bun run release` directly. Use
  `bun run release:with-version` so the temporary all-packages
  changeset, workspace-range rewrite, NPM token load from `.env`, and
  preflight checks all run in the right order.

## Pre-publish smoke (recommended before pushing a release branch)

```bash
bun run verify:publish
```

The `verify:publish` script in the root
[`package.json`](../../../package.json) is the list of checks it runs;
[publish gates](../../../docs/setup/publishing.md#publish-gates) groups them
by concern.
