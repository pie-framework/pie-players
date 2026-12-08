import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { isValidToolbarItemShape } from "../src/services/toolbar-items.js";

const ITEM_TOOLBAR_PATH = resolve(
	__dirname,
	"../src/components/ItemToolBar.svelte",
);

describe("toolbar-items validation", () => {
	test("accepts valid button item shape", () => {
		expect(
			isValidToolbarItemShape({
				id: "customAction",
				label: "Custom Action",
				onClick: () => {},
			}),
		).toBe(true);
	});

	test("accepts valid link item shape", () => {
		expect(
			isValidToolbarItemShape({
				id: "docsLink",
				label: "Open docs",
				href: "https://example.com",
			}),
		).toBe(true);
	});

	test("rejects malformed host button shape", () => {
		expect(
			isValidToolbarItemShape({
				id: "broken",
				label: "Broken",
				href: "https://example.com",
				onClick: () => {},
			}),
		).toBe(false);
		expect(
			isValidToolbarItemShape({
				id: "",
				label: "Missing id",
				onClick: () => {},
			}),
		).toBe(false);
	});

	test("keeps only valid items in mixed host button inputs", () => {
		const mixedInputs = [
			{
				id: "valid-button",
				label: "Valid Button",
				onClick: () => {},
			},
			null,
			{
				id: "broken-link",
				label: "Broken Link",
				href: 123,
			},
			{
				id: "valid-link",
				label: "Valid Link",
				href: "https://example.com",
			},
		];
		const valid = mixedInputs.filter((entry) => isValidToolbarItemShape(entry));
		expect(valid.map((entry) => entry.id)).toEqual([
			"valid-button",
			"valid-link",
		]);
	});

	test("keeps the standalone toolbar fallback empty", () => {
		const source = readFileSync(ITEM_TOOLBAR_PATH, "utf8");
		// Comments exempt, matching `scripts/check-capability-neutrality.mjs`: what
		// this guards is an import, and matching prose only bought a comment that
		// could not say which package it was warning about.
		const code = source
			.replace(/\/\*[\s\S]*?\*\//g, " ")
			.replace(/(^|[^:\w])\/\/[^\n]*/g, "$1");

		// This package holds no capability set to fall back to, so a toolbar given
		// no registry renders no buttons. That is the honest answer: with nothing
		// registered there is nothing whose visibility or render contract could be
		// consulted. It previously fell back to the packaged registry, which is what
		// kept eleven capability names inside the generic package.
		expect(source).toContain("No fallback registry");
		expect(source).toContain(
			"const fallbackToolRegistry = new ToolRegistry();",
		);
		expect(code).not.toContain("createPackagedToolRegistry");
		// The package name may appear in prose, as the empty-registry warning
		// names it; an import of it may not.
		expect(code).not.toMatch(
			/(?:\bfrom\s*|\bimport\s*\(?\s*)["']@pie-players\/pie-default-tool-loaders/,
		);
		expect(code).not.toContain("DEFAULT_TOOL_MODULE_LOADERS");
	});
});

describe("calculator pie-nds-icon-button styling contract", () => {
	const source = readFileSync(ITEM_TOOLBAR_PATH, "utf8");
	const stripped = source.slice(source.indexOf("<style")).replace(/\s+/g, "");

	test("calculator button renders as the NDS tertiary variant", () => {
		expect(source).toContain('variant="tertiary"');
	});

	test("an open tool's NDS button passes its pressed state natively", () => {
		expect(source).toContain(
			"button-aria-pressed={isToolbarItemActive(item) ? 'true' : 'false'}",
		);
		expect(source).not.toContain("reflectToggleState");
	});

	test("an open tool's NDS button is visibly on, through the active hooks", () => {
		// `tertiary` paints on and off alike and NDS has no pressed look, so
		// without this the open state reached assistive tech only.
		expect(source).toContain(
			"class:item-toolbar__nds-button--active={isToolbarItemActive(item)}",
		);
		expect(stripped).toContain(
			".item-toolbarpie-nds-icon-button.item-toolbar__nds-button--active{--color-new-gray:var(--pie-tool-trigger-active-background,var(--pie-primary,#1976d2));--color-interactive-blue:var(--pie-tool-trigger-active-color,var(--pie-white,#fff));}",
		);
	});

	test("plain and NDS buttons share the active hooks the inline triggers honour", () => {
		expect(stripped).toContain(
			".item-toolbar__button--active{background-color:var(--pie-tool-trigger-active-background,var(--pie-primary,#1976d2));color:var(--pie-tool-trigger-active-color,var(--pie-white,#fff));border-color:var(--pie-tool-trigger-active-border-color,var(--pie-primary,#1976d2));}",
		);
	});

	test("plain and NDS buttons share the rest fill hook", () => {
		// A host gives toolbar buttons a fill of their own without moving
		// --pie-background-dark, which the section player's backdrop also reads.
		expect(stripped).toContain(
			"background-color:var(--pie-tool-trigger-background,var(--pie-button-bg,var(--pie-background,white)));",
		);
	});

	test("calculator glyph colour is the settable --pie-calculator-button-color", () => {
		expect(stripped).toContain(
			"--color-interactive-blue:var(--pie-calculator-button-color,var(--pie-button-color,var(--pie-text,#222)))",
		);
	});

	test("the calculator glyph default is themed, not a literal", () => {
		// The hook is package-private, so its fallback is what every host renders.
		// A literal there kept the glyph #146eb3 blue on a pink `valentine` toolbar.
		const declarations = source
			.slice(source.indexOf("<style"))
			.replace(/\/\*[\s\S]*?\*\//g, "")
			.replace(/\s+/g, "");
		expect(declarations).not.toContain(
			"var(--pie-calculator-button-color,#146eb3)",
		);
	});

	test("the vendored NDS palette is bridged to the PIE token families", () => {
		// Unbridged, the vendored button's own literals win: a #f3f5f7 pill and a
		// #2b87ff focus ring under every theme, which a themed (light) glyph then
		// disappears into.
		const declarations = source
			.slice(source.lastIndexOf("<style"))
			.replace(/\/\*[\s\S]*?\*\//g, "")
			.replace(/\s+/g, "");
		expect(declarations).toContain(
			"--color-new-gray:var(--pie-tool-trigger-background,var(--pie-background-dark,#f3f5f7))",
		);
		expect(declarations).toContain(
			"--color-primary-white:var(--pie-button-background-color,var(--pie-button-bg,var(--pie-white,#ffffff)))",
		);
		expect(declarations).toContain(
			"--color-primary-black:var(--pie-text,#000000)",
		);
		expect(declarations).toContain(
			"--color-focus-blue:var(--pie-button-focus-outline,#2b87ff)",
		);
	});

	test("the floating shell bridges the palette for its own header controls", () => {
		// The shell's window controls are created imperatively, so the scoped
		// `.item-toolbar pie-nds-icon-button` rule never matches them.
		const script = source.slice(0, source.lastIndexOf("<style"));
		expect(script).toContain(
			"shellEl.style.setProperty('--color-new-gray', 'var(--pie-tool-trigger-background, var(--pie-background-dark, #f3f5f7))')",
		);
		expect(script).toContain("'--color-interactive-blue'");
		expect(script).toContain(
			"shellEl.style.setProperty('--color-primary-black', 'var(--pie-text, #000000)')",
		);
	});

	test("the tool shell header falls back to a themed surface, not a literal", () => {
		// Hosts rarely set --pie-section-player-card-header-background, so the
		// default is what ships: a literal there left the themed title text on a
		// light grey strip under every dark theme.
		const script = source.slice(0, source.lastIndexOf("<style"));
		expect(script).toContain(
			"'var(--pie-section-player-card-header-background, var(--pie-button-active-bg, #f3f4f6))'",
		);
	});

	test("the tool shell resize grip is drawn in the border colour", () => {
		// A black alpha left the grip invisible on every dark palette.
		const script = source.slice(0, source.lastIndexOf("<style"));
		const grip = script.match(/el\.style\.background = `linear-gradient\([^`]*`/)?.[0] ?? "";
		expect(grip).toContain("var(--pie-border-dark, #646464) 40%");
		expect(grip).not.toMatch(/rgba\(/);
	});

	test("calculator button size is settable per toolbar size", () => {
		expect(stripped).toContain(
			"--height-32:var(--pie-calculator-button-size,2rem)",
		);
		expect(stripped).toContain(
			"--height-32:var(--pie-calculator-button-size-sm,2.75rem)",
		);
		expect(stripped).toContain(
			"--height-32:var(--pie-calculator-button-size-lg,2.5rem)",
		);
	});
});
