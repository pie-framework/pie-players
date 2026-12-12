import { expect, test } from "bun:test";

test("tool-graph uses contract runtime context helper", async () => {
	const source = await Bun.file(
		new URL("../tool-graph.svelte", import.meta.url),
	).text();
	expect(source.includes("connectToolRuntimeContext")).toBe(true);
	expect(source.includes("new ContextConsumer(")).toBe(false);
});

test("the transparency slider takes the theme's primary colour", async () => {
	// Unset, the browser's own accent blue drew the slider under every scheme.
	const source = await Bun.file(
		new URL("../tool-graph.svelte", import.meta.url),
	).text();
	const rule =
		source.match(
			/\.pie-tool-graph__transparency-control input\[type='range'\] \{[^}]*\}/,
		)?.[0] ?? "";
	expect(rule).toContain("accent-color: var(--pie-primary, #3f51b5)");
});

test("the pressed tool's label is the page colour on the ink", async () => {
	// The label is 12px text. --pie-white on --pie-primary is certified at 3:1 for a
	// glyph only, and under DaisyUI measured 3.9:1 in the demo's `light` theme.
	const source = await Bun.file(
		new URL("../tool-graph.svelte", import.meta.url),
	).text();
	const rule =
		source.match(
			/\.pie-tool-graph__tool-button\.pie-tool-graph__tool-button--active \{[^}]*\}/,
		)?.[0] ?? "";
	expect(rule).toContain("background: var(--pie-text, #222)");
	expect(rule).toContain("color: var(--pie-background, #fff)");
	expect(rule).not.toContain("--pie-white");
});
