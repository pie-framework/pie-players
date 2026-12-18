# Real-device testing

CI's Playwright projects run desktop Chromium, Firefox and WebKit on Linux. A test
tagged `@real-device` also runs on the physical tablets BrowserStack hosts, so the
tag marks what only a device can show. This page holds the rules for that tag. The
device list lives in the root [`browserstack.yml`](../../browserstack.yml), and the
runner lives in [`scripts/run-browserstack.mjs`](../../scripts/run-browserstack.mjs).

## What earns the tag

A test is tagged when its result depends on the device: Safari or iPadOS rendering,
Chrome on Android, real speech or audio, the system's fonts, the native scrollbars.
A behavior that desktop WebKit already shows stays in CI alone. BrowserStack runs
macOS through Playwright's own WebKit build, so desktop Safari gets no real-device
lane.

Tag the test where it is declared:

```ts
test("…", { tag: "@real-device" }, async ({ page }) => { … });
```

The tagged test still runs in every CI project, so it has to pass on desktop too.

## What a tagged test may use

BrowserStack drives iOS Safari through its own bridge, which supports less of
Playwright than a local browser does. A tagged test:

- uses the one page the fixture gives it. iOS allows one browser context per
  session, so a `test.use` of a context option such as `viewport` opens a second
  one and fails.
- opens no CDP session.
- listens for no requests beyond navigations, because `page.on("request")` fires
  only for those on iOS.
- uses no `page.addInitScript`. iPadOS 27 sessions ended within a second of one
  running, before the navigation.
- does not wait for `networkidle`. iPadOS 26 never reached it on a fully rendered
  page. The first assertion after `goto` carries a 30s timeout instead, because the
  demo loads through the BrowserStack tunnel; `expectDemoChromeReady` in
  `test-support/demo-menu.ts` takes one.
- taps, and drags with one finger at most.

The devices run in landscape, so a test can assume the section player's split pane:
an iPad Pro 13 is 1376px wide in landscape, above the 1100px breakpoint at which the
pane collapses to tabs. A test of the tabs layout needs a portrait platform added to
`browserstack.yml`.

## Runs and session budget

The [BrowserStack workflow](../../.github/workflows/browserstack.yml) runs nightly
on `develop`, on demand, and on a pull request labelled `browserstack`. It is not a
required check, and forks get no secrets, so it skips their pull requests.

The SDK keeps one session per worker, and iOS allows one context per session, so
the runner starts one worker per test and platform, with retries off: a retry could
land on a worker whose session is spent. Every tagged test therefore costs one
session per platform. The open-source plan runs five at once and queues the rest.
The runner refuses to start when the tagged tests outnumber `parallelsPerPlatform`.

The SDK replaces the Playwright config's projects with one per platform and drops
their `grep`. That is why the runner passes `--grep @real-device` itself.

## Running locally

Set `BROWSERSTACK_USERNAME` and `BROWSERSTACK_ACCESS_KEY` in the environment, then:

```bash
bun run test:e2e:browserstack:section-player
```

The script builds the section-player demos and serves them on `bs-local.com`, a
name that resolves to 127.0.0.1. iOS Safari reaches BrowserStack Local only
under that name. The tunnel starts from the runner, and results appear in the
BrowserStack Automate dashboard under the `pie-players` project.

The SDK writes its logs to `log/`, which is ignored by git. When the tunnel fails
to start, those logs contain the access key in plain text. Delete them, and never
attach or paste them. For the same reason, the workflow uploads only Playwright's
`test-results`.

## Not covered yet

- Only the section player is wired. The item-player and assessment-player configs
  have no BrowserStack script.
- The touch specs drive the ruler, protractor, split divider and tool panel
  through a CDP session, so they cannot run on iOS and stay in CI's Chromium
  projects.
- The tagged scrollbar test reads the `::-webkit-scrollbar` width from CSS. That
  shows the style applies, not that iPadOS draws the scrollbar.
