import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";
import { type Page, expect, test } from "@playwright/test";

/**
 * Verifies `sanitizeItemMarkup` in a real browser engine, against the actual
 * built module — not a hand-rolled reproduction of its DOMPurify config.
 *
 * Why this suite exists rather than living entirely in
 * `tests/sanitize-item-markup.test.ts` (bun:test + happy-dom): DOMPurify
 * >=3.4.8 fails to sanitize under happy-dom. Confirmed 2026-08-06 — with no
 * config at all it returns `<script>` markup unchanged while reporting
 * `isSupported: true` and `removed: []`, and with this module's real config it
 * drops unrelated tags (an `<img>` vanished from output that never mentioned
 * images). Bisected: 3.4.7 passes under happy-dom, 3.4.8 does not. The same
 * calls behave correctly in real Chromium — verified against this exact
 * bundle before this suite was written — so the break is a happy-dom/DOMPurify
 * incompatibility, not a shipped-code regression. happy-dom is test-only, so
 * production is unaffected; the tests must not be.
 *
 * Every assertion here is one that depends on DOMPurify's sanitize() pass
 * actually running correctly: script/handler stripping, protocol rejection,
 * custom-element allow/deny, and the sanitizer-factory wiring that threads
 * through to it. `tests/sanitize-item-markup.test.ts` keeps only what never
 * touches the purifier (the empty-markup short-circuit, and the pure string
 * logic in `buildAuthoringAllowList`) — everything else moved here rather
 * than staying duplicated, because a happy-dom assertion that happens to pass
 * today is not evidence the sanitizer works; only a real browser is.
 *
 * Bundles the *compiled* `dist/security/sanitize-item-markup.js`, not the TS
 * source: the source uses `./foo.js` specifiers for sibling `.ts` files (a
 * TS 5 NodeNext authoring convention), which only resolve after `tsc` has
 * emitted real `.js` files next to them. Requires the package to be built
 * first — `bun run build:e2e:players-shared`, wired into
 * `test:e2e:players-shared` in the root package.json.
 */

const PACKAGE_ROOT = path.resolve(
	path.dirname(fileURLToPath(import.meta.url)),
	"../..",
);
const ENTRY = path.join(PACKAGE_ROOT, "dist/security/sanitize-item-markup.js");
// `sanitizeSvgIcon` shares `SANITIZER_FORBIDDEN_TAGS` with the markup
// sanitizer, so a change to that list has to be asserted against both
// consumers. Bundled separately because each module is its own entrypoint.
const ICON_ENTRY = path.join(
	PACKAGE_ROOT,
	"dist/security/sanitize-svg-icon.js",
);

let bundledCode: string;
let bundledIconCode: string;

async function bundleForBrowser(
	entry: string,
	globalName: string,
): Promise<string> {
	if (!existsSync(entry)) {
		throw new Error(
			`[sanitize-item-markup.spec] ${entry} does not exist. Run "bun run build:e2e:players-shared" (or "bun run build") before this suite.`,
		);
	}

	const result = await esbuild.build({
		entryPoints: [entry],
		bundle: true,
		platform: "browser",
		format: "iife",
		globalName,
		target: "es2020",
		write: false,
	});

	return result.outputFiles[0].text;
}

test.beforeAll(async () => {
	bundledCode = await bundleForBrowser(ENTRY, "PieSanitizerUnderTest");
	bundledIconCode = await bundleForBrowser(
		ICON_ENTRY,
		"PieIconSanitizerUnderTest",
	);
});

async function loadSanitizer(page: Page) {
	await page.setContent("<!doctype html><html><body></body></html>");
	await page.addScriptTag({ content: bundledCode });
}

/**
 * Runs `sanitizeItemMarkup` in the page. `markup`/`options` are serialized
 * across the `page.evaluate` boundary, so they must stay JSON-safe.
 */
function sanitizeInPage(
	page: Page,
	markup: string,
	options?: Record<string, unknown>,
) {
	return page.evaluate(
		({ markup, options }) => {
			const api = (
				window as unknown as {
					PieSanitizerUnderTest: {
						sanitizeItemMarkup: (m: string, o?: object) => string;
						createDefaultItemMarkupSanitizer: (
							o?: object,
						) => (m: string) => string;
					};
				}
			).PieSanitizerUnderTest;
			return api.sanitizeItemMarkup(markup, options);
		},
		{ markup, options },
	);
}

/**
 * Injects `markup` into the live document, sanitized unless `sanitize` is
 * false, and returns the requests the browser made to evil.test. A style-driven
 * fetch is triggered by layout, so one is forced and the request given a chance
 * to appear. The unsanitized run is the positive control: it shows the markup
 * fetches, and that the wait is long enough to see it.
 */
async function requestsAfterInjecting(
	page: Page,
	markup: string,
	{ sanitize = true }: { sanitize?: boolean } = {},
): Promise<string[]> {
	const requested: string[] = [];
	page.on("request", (request) => {
		if (request.url().includes("evil.test")) requested.push(request.url());
	});
	await page.evaluate(
		({ markup, sanitize }) => {
			const api = (
				window as unknown as {
					PieSanitizerUnderTest: {
						sanitizeItemMarkup: (m: string, o?: object) => string;
					};
				}
			).PieSanitizerUnderTest;
			const item = document.createElement("div");
			document.body.appendChild(item);
			item.innerHTML = sanitize ? api.sanitizeItemMarkup(markup) : markup;
		},
		{ markup, sanitize },
	);
	await page.evaluate(() => document.body.getBoundingClientRect().height);
	await page.waitForTimeout(250);
	return requested;
}

test.describe("sanitizeItemMarkup (real browser)", () => {
	test.beforeEach(async ({ page }) => {
		await loadSanitizer(page);
	});

	test("strips <script> tags entirely", async ({ page }) => {
		const out = await sanitizeInPage(
			page,
			"<p>Hello</p><script>alert('xss')</script><p>World</p>",
		);
		expect(out).not.toContain("<script");
		expect(out).not.toContain("alert");
		expect(out).toContain("<p>Hello</p>");
		expect(out).toContain("<p>World</p>");
	});

	test("drops event-handler attributes and keeps the element", async ({
		page,
	}) => {
		const out = await sanitizeInPage(
			page,
			'<img src="x" onerror="alert(1)"><button onclick="evil()">Go</button><svg onload="boom()"></svg>',
		);
		const lower = out.toLowerCase();
		expect(lower).not.toContain("onerror");
		expect(lower).not.toContain("onclick");
		expect(lower).not.toContain("onload");
		// The bug this guards against is real: under a broken purifier the
		// unrelated <img> vanished entirely rather than losing only its
		// handler. Confirm the element itself survives, not just the handler.
		expect(out).toContain('<img src="x">');
		expect(out).toContain(">Go</button>");
	});

	test("rejects javascript: URLs", async ({ page }) => {
		const out = await sanitizeInPage(
			page,
			'<a href="javascript:alert(1)">click</a>',
		);
		expect(out.toLowerCase()).not.toContain("javascript:");
	});

	test("preserves pie-* custom elements and their attributes", async ({
		page,
	}) => {
		const out = await sanitizeInPage(
			page,
			'<pie-multiple-choice id="q1" class="my" model-id="m1" session-id="s1"><span slot="label">pick</span></pie-multiple-choice>',
		);
		expect(out).toContain("<pie-multiple-choice");
		// pie-item contract compatibility: model lookup (updateSinglePieElement)
		// matches `pieElement.id` to `config.models[].id` by strict equality, so
		// the sanitizer must leave `id` untouched and not apply DOMPurify's
		// `user-content-` prefix via SANITIZE_NAMED_PROPS.
		expect(out).toContain('id="q1"');
		expect(out).not.toContain("user-content-");
		expect(out).toContain('model-id="m1"');
		expect(out).toContain('session-id="s1"');
	});

	test("strips unknown (non pie-*) custom elements by default", async ({
		page,
	}) => {
		const out = await sanitizeInPage(
			page,
			'<p>before</p><evil-widget onclick="x">hi</evil-widget><p>after</p>',
		);
		expect(out).not.toContain("<evil-widget");
		expect(out).toContain("<p>before</p>");
		expect(out).toContain("<p>after</p>");
	});

	test("respects an explicit allowedCustomElements list", async ({ page }) => {
		const out = await sanitizeInPage(page, "<my-widget>hello</my-widget>", {
			allowedCustomElements: ["my-widget"],
		});
		expect(out).toContain("<my-widget");
		expect(out).toContain("hello");
	});

	test("allows the authoring-mode -config variants when included in allow-list", async ({
		page,
	}) => {
		const out = await sanitizeInPage(
			page,
			'<pie-multiple-choice-config id="q1"></pie-multiple-choice-config>',
			{ allowedCustomElements: ["pie-multiple-choice-config"] },
		);
		expect(out).toContain("<pie-multiple-choice-config");
	});

	test("createDefaultItemMarkupSanitizer forwards allowedCustomElements", async ({
		page,
	}) => {
		const out = await page.evaluate(() => {
			const api = (
				window as unknown as {
					PieSanitizerUnderTest: {
						createDefaultItemMarkupSanitizer: (
							o?: object,
						) => (m: string) => string;
					};
				}
			).PieSanitizerUnderTest;
			const sanitize = api.createDefaultItemMarkupSanitizer({
				allowedCustomElements: ["my-widget"],
			});
			return sanitize("<my-widget><script>bad()</script></my-widget>");
		});
		expect(out).toContain("<my-widget");
		expect(out).not.toContain("<script");
	});

	test("an allowedCustomElements entry cannot admit a forbidden tag", async ({
		page,
	}) => {
		const out = await sanitizeInPage(page, "<script>bad()</script><p>ok</p>", {
			allowedCustomElements: ["script"],
		});
		expect(out).toBe("<p>ok</p>");
	});

	test.describe("MathML", () => {
		const unchanged = {
			stack:
				'<math><mstack stackalign="right" charalign="center" charspacing="loose"><mscarries location="n" crossout="updiagonalstrike" position="1"><mscarry location="nw" crossout="none"><mn>1</mn></mscarry><none/></mscarries><mn>19</mn><msgroup position="0" shift="1"><msrow position="0"><mo>+</mo><mn>3</mn></msrow></msgroup><msline position="0" length="2" leftoverhang="1" rightoverhang="1" mslinethickness="thin"></msline><mn>22</mn></mstack></math>',
			longDivision:
				'<math><mlongdiv longdivstyle="lefttop"><mn>4</mn><mn>12</mn><mn>48</mn><msline length="1"></msline><mn>8</mn></mlongdiv></math>',
			lineBreak:
				'<math><mi>a</mi><mspace linebreak="newline"></mspace><mi>b</mi></math>',
			annotation:
				'<math><semantics><mi>x</mi><annotation encoding="application/x-tex">x</annotation></semantics></math>',
			prescripts:
				"<math><mmultiscripts><mi>C</mi><none/><none/><mprescripts/><mn>14</mn><none/></mmultiscripts></math>",
			prefixed:
				"<mml:math><mml:mfrac><mml:mn>1</mml:mn><mml:mn>2</mml:mn></mml:mfrac></mml:math>",
		};

		for (const [name, markup] of Object.entries(unchanged)) {
			test(`keeps ${name} markup`, async ({ page }) => {
				const out = await sanitizeInPage(page, markup);
				// Serialization closes void MathML elements explicitly.
				expect(out).toBe(
					markup.replace(/<(none|mprescripts)\/>/g, "<$1></$1>"),
				);
			});
		}

		test("drops annotation-xml with its HTML", async ({ page }) => {
			const out = await sanitizeInPage(
				page,
				'<math><semantics><mi>x</mi><annotation-xml encoding="text/html"><img src="x" onerror="bad()"></annotation-xml></semantics></math>',
			);
			expect(out).not.toContain("annotation-xml");
			expect(out).not.toContain("onerror");
		});
	});

	test.describe("<style> elements", () => {
		// A <style> element is a document-global stylesheet and the item player
		// renders in light DOM, so authored CSS that survives here restyles the
		// host page, not just the item. The SVG case is the one that regressed:
		// DOMPurify's defaults drop a top-level HTML <style> on their own, but
		// its SVG profile keeps one, and an SVG <style>'s rules are just as
		// document-global. Both are asserted so neither half can quietly come
		// back.
		test("strips a top-level HTML <style> and its CSS text", async ({
			page,
		}) => {
			const out = await sanitizeInPage(
				page,
				"<style>body{display:none}</style><p>keep me</p>",
			);
			expect(out).not.toContain("<style");
			expect(out).not.toContain("display:none");
			expect(out).toContain("<p>keep me</p>");
		});

		test("strips a <style> nested in an <svg> and its CSS text", async ({
			page,
		}) => {
			const out = await sanitizeInPage(
				page,
				'<svg width="0" height="0"><style>#host-chrome{display:none}</style><circle r="5"></circle></svg><p>keep me</p>',
			);
			expect(out).not.toContain("<style");
			expect(out).not.toContain("host-chrome");
			expect(out).not.toContain("display:none");
			expect(out).toContain("<p>keep me</p>");
			// Forbidding the tag must not take the rest of the drawing with it.
			expect(out).toContain("<svg");
			expect(out).toContain("<circle");
		});

		test("authored CSS cannot reach an element outside the player", async ({
			page,
		}) => {
			// The end-to-end statement of the defect: sanitize, inject into a
			// light-DOM container, and assert host chrome elsewhere in the
			// document is untouched.
			const hostChromeDisplay = await page.evaluate(() => {
				const api = (
					window as unknown as {
						PieSanitizerUnderTest: {
							sanitizeItemMarkup: (m: string, o?: object) => string;
						};
					}
				).PieSanitizerUnderTest;

				const chrome = document.createElement("div");
				chrome.id = "host-chrome";
				chrome.textContent = "submit bar";
				document.body.appendChild(chrome);

				const item = document.createElement("div");
				document.body.appendChild(item);
				item.innerHTML = api.sanitizeItemMarkup(
					'<svg width="0" height="0"><style>#host-chrome{display:none !important}</style></svg>',
				);

				return getComputedStyle(chrome).display;
			});
			expect(hostChromeDisplay).not.toBe("none");
		});

		test("sanitizeSvgIcon strips a <style> from an icon", async ({ page }) => {
			await page.setContent("<!doctype html><html><body></body></html>");
			await page.addScriptTag({ content: bundledIconCode });
			const out = await page.evaluate(() => {
				const api = (
					window as unknown as {
						PieIconSanitizerUnderTest: {
							sanitizeSvgIcon: (icon: unknown) => string;
						};
					}
				).PieIconSanitizerUnderTest;
				return api.sanitizeSvgIcon(
					'<svg viewBox="0 0 16 16"><style>:root{--pie-text:red}</style><path d="M0 0h16v16H0z"></path></svg>',
				);
			});
			expect(out).not.toContain("<style");
			expect(out).not.toContain("--pie-text");
			expect(out).toContain("<path");
		});
	});

	test.describe("style attributes", () => {
		// DOMPurify lists `style` among its URI-safe attributes, so it permits the
		// attribute and inspects nothing inside it. These assert the declaration
		// filter that closes the two things that reach the page through it: a
		// URL-fetching function, and `position: fixed` leaving the item's box.
		test("drops a declaration carrying url()", async ({ page }) => {
			const out = await sanitizeInPage(
				page,
				'<p style="color: red; background-image: url(https://evil.test/beacon.png)">x</p>',
			);
			expect(out).not.toContain("evil.test");
			expect(out).not.toContain("url(");
			// The rest of the declarations survive — the attribute is filtered,
			// not dropped.
			expect(out).toContain("color: red");
		});

		test("drops url() hidden behind a CSS escape", async ({ page }) => {
			// `\75 rl(` is `url(`. A raw-string filter misses it; the CSSOM
			// normalizes the function name before the check runs.
			for (const markup of [
				'<p style="background-image: \\75 rl(https://evil.test/beacon.png)">x</p>',
				'<p style="background-image: \\75&#13;&#10;rl(https://evil.test/beacon.png)">x</p>',
			]) {
				const out = await sanitizeInPage(page, markup);
				expect(out, markup).not.toContain("evil.test");
				expect(out.toLowerCase(), markup).not.toContain("url(");
			}
		});

		test("drops url() hidden behind a comment or a quoted semicolon", async ({
			page,
		}) => {
			const commented = await sanitizeInPage(
				page,
				'<p style="background: /*x*/url(https://evil.test/a.png)">x</p>',
			);
			expect(commented).not.toContain("evil.test");

			// A naive split on ";" mis-slices this one; the surviving fragment
			// must not carry the URL either.
			const quoted = await sanitizeInPage(
				page,
				"<p style=\"background-image: url('https://evil.test/a;b.png')\">x</p>",
			);
			expect(quoted).not.toContain("evil.test");
		});

		test("drops position: fixed and keeps the other declarations", async ({
			page,
		}) => {
			const out = await sanitizeInPage(
				page,
				'<div style="position: fixed; top: 0; left: 0; width: 100vw; height: 100vh; background: rgb(255, 255, 255)">x</div>',
			);
			expect(out).not.toContain("fixed");
			expect(out).toContain("width: 100vw");
		});

		test("keeps position: absolute, which MathJax assistive MathML needs", async ({
			page,
		}) => {
			// mjx-assistive-mml carries `position: absolute; width: 1px;
			// height: 1px; overflow: hidden` to expose MathML to a screen reader
			// while hiding it visually. Filtering it would take that with it.
			const out = await sanitizeInPage(
				page,
				'<span style="position: absolute; width: 1px; height: 1px; overflow: hidden">math</span>',
			);
			expect(out).toContain("position: absolute");
			expect(out).toContain("overflow: hidden");
		});

		test("keeps position: sticky, which cannot leave its containing block", async ({
			page,
		}) => {
			const out = await sanitizeInPage(
				page,
				'<div style="position: sticky; top: 0">header</div>',
			);
			expect(out).toContain("position: sticky");
		});

		test("leaves an ordinary style attribute byte-identical", async ({
			page,
		}) => {
			// The fast path matters for more than cost: authored markup keeps its
			// own spelling, so a shorthand stays a shorthand rather than being
			// expanded into longhands by a CSSOM round-trip.
			const out = await sanitizeInPage(
				page,
				'<p style="color: red; margin: 0 auto; --pie-authored: 4px">x</p>',
			);
			expect(out).toContain(
				'style="color: red; margin: 0 auto; --pie-authored: 4px"',
			);
		});

		test("authored CSS cannot fetch from another origin", async ({ page }) => {
			// The end-to-end statement of the defect: sanitize, inject into the
			// live document, and assert the browser made no request to the
			// attacker origin.
			const requested = await requestsAfterInjecting(
				page,
				'<p style="background-image: url(https://evil.test/beacon.png)">x</p>',
			);
			expect(requested).toEqual([]);
		});

		test.describe("custom properties and var()", () => {
			// The CSSOM keeps a custom property's value and a var() fallback
			// verbatim, CSS escapes included, and a shorthand written with var()
			// reports its longhands as empty.
			const fetching = {
				"custom property":
					'<div style="--u: \\75 rl(https://evil.test/custom.png); background-image: var(--u); width: 10px; height: 10px">x</div>',
				"longhand fallback":
					'<div style="background-image: var(--missing, \\75 rl(https://evil.test/longhand.png)); width: 10px; height: 10px">x</div>',
				"shorthand fallback":
					'<div style="background: var(--missing, \\75 rl(https://evil.test/shorthand.png)); color: red; width: 10px; height: 10px">x</div>',
			};

			test("the unsanitized markup fetches (control)", async ({ page }) => {
				const requested = await requestsAfterInjecting(
					page,
					Object.values(fetching).join(""),
					{ sanitize: false },
				);
				expect(requested).toHaveLength(Object.keys(fetching).length);
			});

			test("none of it fetches once sanitized", async ({ page }) => {
				const requested = await requestsAfterInjecting(
					page,
					Object.values(fetching).join(""),
				);
				expect(requested).toEqual([]);
			});

			for (const [name, markup] of Object.entries(fetching)) {
				test(`drops a ${name} carrying an escaped url()`, async ({ page }) => {
					const out = await sanitizeInPage(page, markup);
					expect(out).not.toContain("evil.test");
					expect(out).toContain("width: 10px");
				});
			}

			test("keeps the other declarations beside a dropped shorthand", async ({
				page,
			}) => {
				const out = await sanitizeInPage(page, fetching["shorthand fallback"]);
				expect(out).toContain("color: red");
			});

			test("keeps custom properties and var() that carry no URL", async ({
				page,
			}) => {
				// `position` trips the inspection gate, so this runs the full parse
				// and still comes back byte-identical.
				const style =
					"--gap: 4px; margin: var(--gap); color: var(--pie-text, red); position: relative";
				const out = await sanitizeInPage(page, `<p style="${style}">x</p>`);
				expect(out).toContain(`style="${style}"`);
			});

			test("drops a custom property whose url() only looks like a fragment", async ({
				page,
			}) => {
				// An escaped quote or space is part of an unquoted URL, and a
				// non-CSS space never trims one, so each of these names a path on
				// the host origin. The custom property keeps the spelling.
				const pathLike = [
					"url(\\27#a\\27)",
					"url(\\22 #a\\22)",
					"url(\\20#a)",
					"url(\u00a0#a)",
				];
				for (const value of pathLike) {
					const out = await sanitizeInPage(
						page,
						`<div style="--u: ${value}; background-image: var(--u); width: 10px">x</div>`,
					);
					expect(out, value).not.toContain("--u:");
					expect(out, value).toContain("width: 10px");
				}
			});

			test("keeps a custom property naming a fragment through an escape", async ({
				page,
			}) => {
				const fragments = ["url(\\23 a)", 'url("#a\\"b")'];
				for (const value of fragments) {
					const style = `--u: ${value}; fill: var(--u)`;
					const out = await sanitizeInPage(
						page,
						`<svg width="10" height="10"><rect width="10" height="10" style='${style}'></rect></svg>`,
					);
					expect(out, value).toContain("--u:");
				}
			});
		});

		test.describe("position values the filter cannot resolve", () => {
			// `position` keeps only static, relative, absolute and sticky. Each of
			// these can compute to `fixed`; the first two do in the control below.
			const unresolved = {
				"var()": '<div style="--p: fixed; position: var(--p); top: 0">x</div>',
				"attr()":
					'<div data-p="fixed" style="position: attr(data-p type(&lt;custom-ident&gt;)); top: 0">x</div>',
				inherit: '<div style="position: inherit; top: 0">x</div>',
				revert: '<div style="position: revert; top: 0">x</div>',
				"the all shorthand": '<div style="all: inherit; top: 0">x</div>',
			};

			for (const [name, markup] of Object.entries(unresolved)) {
				test(`drops position set through ${name}`, async ({ page }) => {
					const out = await sanitizeInPage(page, markup);
					expect(out).not.toMatch(/position:|all:/);
					expect(out).toContain("top: 0");
				});
			}

			test("no unresolved position computes to fixed once sanitized", async ({
				page,
			}) => {
				const positions = await page.evaluate((markups) => {
					const api = (
						window as unknown as {
							PieSanitizerUnderTest: {
								sanitizeItemMarkup: (m: string) => string;
							};
						}
					).PieSanitizerUnderTest;
					return markups.map((markup) => {
						const raw = document.createElement("div");
						raw.innerHTML = markup;
						const clean = document.createElement("div");
						clean.innerHTML = api.sanitizeItemMarkup(markup);
						document.body.append(raw, clean);
						return [raw, clean].map(
							(host) =>
								getComputedStyle(host.firstElementChild as Element).position,
						);
					});
				}, Object.values(unresolved));
				// The control: the first two are fixed when nothing filters them.
				expect(positions.slice(0, 2).map(([raw]) => raw)).toEqual([
					"fixed",
					"fixed",
				]);
				expect(positions.map(([, clean]) => clean)).not.toContain("fixed");
			});
		});

		test("keeps a url() naming a same-document fragment", async ({ page }) => {
			// Design tools export gradients as `style="fill: url(#id)"`. A
			// fragment-only URL resolves against the document itself.
			const alone = await sanitizeInPage(
				page,
				'<svg width="10" height="10"><rect width="10" height="10" style="fill: url(#g)"></rect></svg>',
			);
			expect(alone).toContain('style="fill: url(#g)"');

			// Beside a dropped declaration it goes through the rebuild, which
			// re-serializes it as `url("#g")`.
			const mixed = await sanitizeInPage(
				page,
				'<svg width="10" height="10"><rect width="10" height="10" style="fill: url(#g); stroke: url(https://evil.test/s.svg#s)"></rect></svg>',
			);
			expect(mixed).toContain("fill: url(&quot;#g&quot;)");
			expect(mixed).not.toContain("evil.test");
		});

		test("sanitizeSvgIcon filters an icon's style attribute", async ({
			page,
		}) => {
			await page.setContent("<!doctype html><html><body></body></html>");
			await page.addScriptTag({ content: bundledIconCode });
			const out = await page.evaluate(() => {
				const api = (
					window as unknown as {
						PieIconSanitizerUnderTest: {
							sanitizeSvgIcon: (icon: unknown) => string;
						};
					}
				).PieIconSanitizerUnderTest;
				return api.sanitizeSvgIcon(
					'<svg viewBox="0 0 16 16"><rect width="16" height="16" style="fill: red; background-image: url(https://evil.test/beacon.png)"></rect></svg>',
				);
			});
			expect(out).not.toContain("evil.test");
			expect(out).toContain("fill: red");
		});
	});

	test.describe("SVG attributes", () => {
		// SVG presentation attributes are CSS values spelled as attributes, and
		// the browser fetches a url() in one as it does in a style. The filter
		// keeps url(#id) references to gradients, patterns, clip paths, masks,
		// markers and filters.
		const ATTRIBUTES = [
			"fill",
			"stroke",
			"mask",
			"filter",
			"clip-path",
			"marker-start",
			"marker-mid",
			"marker-end",
			"cursor",
		];
		const svgWith = (attributes = "") =>
			`<svg width="10" height="10"><path d="M0 0H10V10Z"${attributes ? ` ${attributes}` : ""}></path></svg>`;
		const inertAttributes =
			'id="URL(Shape)" data-example="Example  url(Value)" aria-label="Example  URL(Label)"';
		// `cursor` is invalid, and fetches nothing, without a closing keyword.
		const external = ATTRIBUTES.map((name) =>
			svgWith(
				`${name}="url(https://evil.test/${name}.svg#a)${name === "cursor" ? ", auto" : ""}"`,
			),
		);

		// The character references keep a CR LF in the attribute, which CSS
		// reads as one newline: the whitespace that may end an escape.
		const crlfEscaped = svgWith(
			'fill="\\75&#13;&#10;rl(https://evil.test/crlf.svg#a)"',
		);

		test("an escape ended by CR LF fetches unsanitized (control)", async ({
			page,
		}) => {
			const requested = await requestsAfterInjecting(page, crlfEscaped, {
				sanitize: false,
			});
			expect(requested.map((url) => new URL(url).pathname)).toEqual([
				"/crlf.svg",
			]);
		});

		test("an escape ended by CR LF fetches nothing once sanitized", async ({
			page,
		}) => {
			expect(await requestsAfterInjecting(page, crlfEscaped)).toEqual([]);
			expect(await sanitizeInPage(page, crlfEscaped)).toBe(svgWith());
		});

		test("the unsanitized attributes fetch (control)", async ({ page }) => {
			const requested = await requestsAfterInjecting(page, external.join(""), {
				sanitize: false,
			});
			expect(new Set(requested.map((url) => new URL(url).pathname))).toEqual(
				new Set(ATTRIBUTES.map((name) => `/${name}.svg`)),
			);
		});

		test("none of them fetches once sanitized", async ({ page }) => {
			const requested = await requestsAfterInjecting(page, external.join(""));
			expect(requested).toEqual([]);
		});

		for (const [index, name] of ATTRIBUTES.entries()) {
			test(`drops ${name} carrying an external url() and keeps the element`, async ({
				page,
			}) => {
				const out = await sanitizeInPage(page, external[index]);
				expect(out).toBe(svgWith());
			});
		}

		test("drops an escaped url() and a relative one", async ({ page }) => {
			const escaped = await sanitizeInPage(
				page,
				svgWith('fill="\\75 rl(https://evil.test/escaped.svg#a)"'),
			);
			expect(escaped).toBe(svgWith());

			// A relative URL is another document, fetched from the host's origin,
			// and resolves wherever the host page lives.
			const relative = await sanitizeInPage(
				page,
				svgWith('fill="url(gradients.svg#a)" stroke="url(/x.svg#b)"'),
			);
			expect(relative).toBe(svgWith());
		});

		test("keeps url() naming a same-document fragment", async ({ page }) => {
			const fragments = [
				'fill="url(#g)"',
				"stroke=\"url('#g')\"",
				"mask='url(\"#m\")'",
				'clip-path="url( #c )"',
				'marker-end="url(#arrow)"',
				'filter="url(#blur)"',
				'fill="url(#g) red"',
			];
			for (const attribute of fragments) {
				const out = await sanitizeInPage(page, svgWith(attribute));
				const [name] = attribute.split("=");
				expect(out, attribute).toContain(`${name}=`);
			}
		});

		test("drops a url() whose escaped quotes only look like a fragment", async ({
			page,
		}) => {
			expect(
				await sanitizeInPage(page, svgWith('fill="url(\\27#g\\27)"')),
			).toBe(svgWith());
		});

		test("keeps adjacent fragment URLs and drops a filter with a following external URL", async ({
			page,
		}) => {
			const fragments = 'filter="url(#a)url(#b)"';
			expect(await sanitizeInPage(page, svgWith(fragments))).toBe(
				svgWith(fragments),
			);
			expect(
				await sanitizeInPage(
					page,
					svgWith('filter="url(#a)url(#b)url(https://evil.test/filter.svg#c)"'),
				),
			).toBe(svgWith());
		});

		test("preserves URL-like text in inert SVG attributes", async ({
			page,
		}) => {
			expect(await sanitizeInPage(page, svgWith(inertAttributes))).toBe(
				svgWith(inertAttributes),
			);
		});

		test("a gradient referenced by fragment still paints", async ({ page }) => {
			const fill = await page.evaluate(() => {
				const api = (
					window as unknown as {
						PieSanitizerUnderTest: {
							sanitizeItemMarkup: (m: string) => string;
						};
					}
				).PieSanitizerUnderTest;
				const item = document.createElement("div");
				document.body.appendChild(item);
				item.innerHTML = api.sanitizeItemMarkup(
					'<svg width="10" height="10"><defs><linearGradient id="g"><stop offset="0" stop-color="red"></stop></linearGradient></defs><rect width="10" height="10" fill="url(#g)"></rect></svg>',
				);
				return getComputedStyle(item.querySelector("rect") as Element).fill;
			});
			expect(fill).toBe('url("#g")');
		});

		test("sanitizeSvgIcon filters an icon's attributes", async ({ page }) => {
			await page.setContent("<!doctype html><html><body></body></html>");
			await page.addScriptTag({ content: bundledIconCode });
			const out = await page.evaluate(
				(icon) => {
					const api = (
						window as unknown as {
							PieIconSanitizerUnderTest: {
								sanitizeSvgIcon: (icon: unknown) => string;
							};
						}
					).PieIconSanitizerUnderTest;
					return api.sanitizeSvgIcon(icon);
				},
				svgWith(
					`fill="url(#g)" mask="url(https://evil.test/m.svg#m)" ${inertAttributes}`,
				),
			);
			expect(out).not.toContain("evil.test");
			expect(out).toContain('fill="url(#g)"');
			expect(out).toContain(inertAttributes);
		});
	});

	test.describe("top-layer attributes", () => {
		// A popover or a modal dialog renders in the top layer, above the host
		// page and any host modal, and these attributes open one without script.
		const POPOVER =
			'<button id="b1" popovertarget="p" popovertargetaction="show">open</button><div id="p" popover>covers</div>';
		const DIALOG =
			'<button id="b2" commandfor="d" command="show-modal">open</button><dialog id="d">covers</dialog>';
		const INTEREST =
			'<a href="#" interestfor="p2">hover</a><div id="p2" popover="hint">covers</div>';
		const TOP_LAYER_ATTRIBUTE = /\s(?:popover\w*|command\w*|interestfor)=/;

		test("drops the popover and invoker attributes and keeps the elements", async ({
			page,
		}) => {
			const out = await sanitizeInPage(page, POPOVER + DIALOG + INTEREST);
			expect(out).not.toMatch(TOP_LAYER_ATTRIBUTE);
			expect(out).toContain('<div id="p">covers</div>');
			expect(out).toContain('<dialog id="d">covers</dialog>');
			expect(out).toContain('<button id="b2">open</button>');
		});

		/** Clicks each opener in turn and counts what each put in the top layer. */
		async function openedByClicks(page: Page, sanitize: boolean) {
			await page.evaluate(
				({ markup, sanitize }) => {
					const api = (
						window as unknown as {
							PieSanitizerUnderTest: {
								sanitizeItemMarkup: (m: string) => string;
							};
						}
					).PieSanitizerUnderTest;
					const item = document.createElement("div");
					document.body.appendChild(item);
					item.innerHTML = sanitize ? api.sanitizeItemMarkup(markup) : markup;
				},
				{ markup: POPOVER + DIALOG, sanitize },
			);
			await page.click("#b1");
			const popovers = await page.evaluate(
				() => document.querySelectorAll(":popover-open").length,
			);
			await page.click("#b2");
			const modals = await page.evaluate(
				() => document.querySelectorAll("dialog:modal").length,
			);
			return { popovers, modals };
		}

		test("the unsanitized openers reach the top layer (control)", async ({
			page,
		}) => {
			expect(await openedByClicks(page, false)).toEqual({
				popovers: 1,
				modals: 1,
			});
		});

		test("nothing reaches the top layer once sanitized", async ({ page }) => {
			expect(await openedByClicks(page, true)).toEqual({
				popovers: 0,
				modals: 0,
			});
		});
	});

	test.describe("authored color markers", () => {
		// The classification itself is tested where it lives, in
		// @pie-element/shared-utils. These assert the wiring: item markup gets
		// the same markers element model HTML does. (PIE-1119)

		/** The markers on each marked element of the sanitized markup, in order. */
		function markersInPage(page: Page, markup: string) {
			return page.evaluate((markup) => {
				const api = (
					window as unknown as {
						PieSanitizerUnderTest: {
							sanitizeItemMarkup: (m: string) => string;
						};
					}
				).PieSanitizerUnderTest;
				const template = document.createElement("template");
				template.innerHTML = api.sanitizeItemMarkup(markup);
				return [
					...template.content.querySelectorAll(
						"[data-pie-authored-ink], [data-pie-authored-fill], [data-pie-authored-border]",
					),
				].map((el) => ({
					tag: el.localName,
					ink: el.hasAttribute("data-pie-authored-ink"),
					fill: el.getAttribute("data-pie-authored-fill"),
					border: el.hasAttribute("data-pie-authored-border"),
				}));
			}, markup);
		}

		test("marks authored ink, fills and borders", async ({ page }) => {
			const marked = await markersInPage(
				page,
				'<p style="color: rgb(81, 82, 84); background-color: rgb(255, 255, 255)">x</p>' +
					'<table><tbody><tr bgcolor="lightgrey"><td style="border: 1px solid black">x</td></tr></tbody></table>' +
					'<span style="color: var(--pie-text); background-color: transparent">x</span>',
			);
			expect(marked).toEqual([
				{ tag: "p", ink: true, fill: "light", border: false },
				{ tag: "tr", ink: false, fill: "shade", border: false },
				{ tag: "td", ink: false, fill: null, border: true },
			]);
		});

		test("marks a fill the style filter keeps from a shorthand it filters", async ({
			page,
		}) => {
			const marked = await markersInPage(
				page,
				'<div style="background: #ddd url(https://evil.test/a.png)">x</div>',
			);
			expect(marked).toEqual([
				{ tag: "div", ink: false, fill: "shade", border: false },
			]);
		});

		test("drops !important from a marked declaration only", async ({
			page,
		}) => {
			// An inline !important outranks the scheme stylesheet's own.
			const priorities = await page.evaluate(() => {
				const api = (
					window as unknown as {
						PieSanitizerUnderTest: {
							sanitizeItemMarkup: (m: string) => string;
						};
					}
				).PieSanitizerUnderTest;
				const template = document.createElement("template");
				template.innerHTML = api.sanitizeItemMarkup(
					'<span style="color: red !important; font-weight: bold !important">x</span>',
				);
				const span = template.content.querySelector("span") as HTMLElement;
				return {
					color: span.style.getPropertyPriority("color"),
					fontWeight: span.style.getPropertyPriority("font-weight"),
				};
			});
			expect(priorities).toEqual({ color: "", fontWeight: "important" });
		});

		test("recomputes markers the author wrote", async ({ page }) => {
			const marked = await markersInPage(
				page,
				'<p data-pie-authored-fill="light" data-pie-authored-border style="background-color: navy">x</p>' +
					"<p data-pie-authored-ink>x</p>",
			);
			expect(marked).toEqual([
				{ tag: "p", ink: false, fill: "shade", border: false },
			]);
		});

		test("keeps the markers inside the overwide wrappers", async ({ page }) => {
			const out = await sanitizeInPage(
				page,
				'<table><tbody><tr><th style="background-color: rgb(221, 221, 221)">h</th></tr></tbody></table>',
			);
			expect(out).toContain("pie-table-scroll");
			expect(out).toContain('data-pie-authored-fill="shade"');
		});
	});

	test.describe("wrapOverwideContent", () => {
		const markup =
			'<img src="wide.png" alt="chart" width="1792" height="592"><table><tr><td>x</td></tr></table>';

		test("wraps overwide images and tables by default", async ({ page }) => {
			const out = await sanitizeInPage(page, markup);
			expect(out).toContain("pie-image-scroll");
			expect(out).toContain("pie-table-scroll");
			expect(out).toContain("wide.png");
			// `width` / `height` survive the allow-list and the wrapping pass.
			// Authored passages carry intrinsic dimensions (the
			// `question-passage` section demo's `<figure>` is the live case), and
			// dropping them changes layout rather than failing loudly. The
			// section-player wrapper tests cannot assert this — they run under
			// happy-dom, where DOMPurify does not sanitize at all.
			expect(out).toContain('width="1792"');
			expect(out).toContain('height="592"');
		});

		test("skips the wrappers when disabled, keeping the content", async ({
			page,
		}) => {
			// Print rendering needs this: the wrappers are `overflow-x: auto`, and
			// `overflow` clips rather than scrolls in print media, so a wide
			// image or table would be cut off at the column edge.
			const out = await sanitizeInPage(page, markup, {
				wrapOverwideContent: false,
			});
			expect(out).not.toContain("pie-image-scroll");
			expect(out).not.toContain("pie-table-scroll");
			expect(out).toContain("wide.png");
			expect(out).toContain("<table");
		});

		test("createDefaultItemMarkupSanitizer forwards the flag", async ({
			page,
		}) => {
			const out = await page.evaluate((markup) => {
				const api = (
					window as unknown as {
						PieSanitizerUnderTest: {
							createDefaultItemMarkupSanitizer: (
								o?: object,
							) => (m: string) => string;
						};
					}
				).PieSanitizerUnderTest;
				const sanitize = api.createDefaultItemMarkupSanitizer({
					wrapOverwideContent: false,
				});
				return sanitize(markup);
			}, markup);
			expect(out).not.toContain("pie-image-scroll");
		});
	});
});
