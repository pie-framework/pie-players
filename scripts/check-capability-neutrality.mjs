#!/usr/bin/env node

/**
 * `check-capability-neutrality` (PIE-886).
 *
 * The generic tool/PNP core must not name a specific capability. A host has to be
 * able to contribute a tool or an accommodation without editing our packages, and
 * a core module that hard-codes `signLanguage` or `annotationToolbar` is exactly
 * what makes that impossible.
 *
 * PIE-886 removed every such reference. This is what keeps them out: without a
 * gate the regression returns with the next capability, which is how the previous
 * ones arrived — each one reasonable on its own, each one a name in a file that
 * should not have had it.
 *
 * Scope is a named list of files, not the whole package. The toolkit legitimately
 * still contains TTS-specific code (`TTSService`, `services/tts/**`, which owns
 * the whole TTS lifecycle the coordinator once inlined, `support-conflicts.ts`
 * and `tool-provider-defaults.ts`, whose job is to name what they name) and the
 * TTS provider. The files below are the ones whose whole job is to be
 * capability-agnostic: policy decisions, the registry, catalog resolution,
 * tools-config validation and normalization, the built-in icon names, the
 * registry/tag factories — and the coordinator,
 * whose TTS-specific internals moved to `services/tts/tts-lifecycle.ts` so it
 * could be held to that; its public read-aloud-typed config accessors take
 * their literal from `TTS_TOOL_ID`, so no quoted id remains to allow-list.
 * That import channel is type-position only (`typeof TTS_TOOL_ID`); importing
 * the constant for a runtime comparison would name the capability just as a
 * quoted string would, and belongs in `services/tts/`.
 *
 * Comments are exempt. A comment naming a capability is usually explaining why
 * the code no longer does, and gating prose would push authors toward vaguer
 * comments rather than cleaner code.
 *
 * Components are in scope as well as modules. `ItemToolBar.svelte` carried four
 * `toolId === "calculator"` branches and a `calculator,textToSpeech,answerEliminator`
 * prop default while this gate read only `.ts`, which is the gap that let them
 * accumulate: the rule was enforced on the half of the package that happened to
 * be modules.
 *
 * Element type names are the third way (PIE-917). The core decided which items
 * took the answer eliminator from a list of element names, so an element built
 * elsewhere could not take it without a change here. An element now declares its
 * supports on its class, and the core reads the declaration.
 */

import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

import { stripComments } from "./lib/strip-comments.mjs";

const ROOT = process.cwd();
const TOOLKIT_SRC = path.join(ROOT, "packages", "assessment-toolkit", "src");

/**
 * Capability ids that must not appear in the scoped files. Sourced from the
 * packaged set plus the accommodations PIE ships or has committed to.
 */
const CAPABILITY_IDS = [
	"signLanguage",
	"annotationToolbar",
	"highlighter",
	"answerEliminator",
	"lineReader",
	"magnification",
	"periodicTable",
	"protractor",
	"dictionary",
	"pictureDictionary",
	"calculator",
	"textToSpeech",
	"graph",
	"ruler",
	"theme",
];

/**
 * Element tags are the other way a file names a capability.
 *
 * `pie-tool-shell` and its BEM descendants are generic shell chrome — the class
 * names the toolbar gives every hosted tool window — not a capability element, so
 * they are excluded rather than allowlisted per-file. `pie-tool-overlay-boundary`
 * and `pie-tool-overlay-protect` are the same category from the other side: host
 * contracts, declared on content by whoever renders it, naming a box rather than
 * a capability. Every capability that positions over content reads the same two.
 * `--pie-tool-trigger-background` and `--pie-tool-trigger-active-*` are a token
 * family, not tags: the rest and open-state paint every tool trigger shares, the
 * toolbar's buttons among them.
 */
const CAPABILITY_TAG_PATTERN = /pie-tool-[a-z0-9-]+/g;
const GENERIC_TOOL_TAG_PATTERN =
	/^pie-tool-(?:shell|overlay-boundary|overlay-protect|trigger-active|trigger-background)(?:[_-]|$)/;

/**
 * PIE element type names: the pie-elements-ng React and Svelte packages, plus
 * legacy names the core used to branch on. `passage` and `rubric` are left out
 * because they also name content levels the core addresses.
 */
const ELEMENT_TYPE_NAMES = [
	"categorize",
	"charting",
	"complex-rubric",
	"drag-in-the-blank",
	"drawing-response",
	"ebsr",
	"explicit-constructed-response",
	"extended-text-entry",
	"fraction-model",
	"graphing",
	"graphing-solution-set",
	"hotspot",
	"image-cloze-association",
	"inline-choice",
	"inline-dropdown",
	"likert",
	"match",
	"match-list",
	"math-inline",
	"math-templated",
	"matrix",
	"mc-populated-blank",
	"multi-trait-rubric",
	"multiple-choice",
	"number-line",
	"placement-ordering",
	"select-text",
	"simple-cloze",
	"venn-classification",
	"video-stimulus",
];

/**
 * A string naming an element type, in any of the spellings content uses: the
 * bare type, `pie-<type>`, `pie-element-<type>`, `@pie-element/<type>`, or any of
 * those with a version suffix (`--version-*`, `@<range>`).
 */
const elementTypePattern = (name) =>
	new RegExp(
		`["'\`](?:@pie-element/|pie-(?:element-)?)?${name}(?:--version-[^"'\`]*|@[^"'\`]*)?["'\`]`,
	);

const SCOPED_TARGETS = [
	{ dir: path.join(TOOLKIT_SRC, "policy"), label: "policy/**" },
	{ file: path.join(TOOLKIT_SRC, "services", "ToolRegistry.ts") },
	{
		file: path.join(TOOLKIT_SRC, "services", "AccessibilityCatalogResolver.ts"),
	},
	{ file: path.join(TOOLKIT_SRC, "services", "tool-config-validation.ts") },
	{ file: path.join(TOOLKIT_SRC, "services", "tool-config-defaults.ts") },
	{ file: path.join(TOOLKIT_SRC, "services", "tool-context.ts") },
	{ file: path.join(TOOLKIT_SRC, "services", "tool-icons.ts") },
	{ file: path.join(TOOLKIT_SRC, "services", "tools-config-normalizer.ts") },
	{ file: path.join(TOOLKIT_SRC, "services", "ToolkitCoordinator.ts") },
	{ file: path.join(TOOLKIT_SRC, "tools", "tool-tag-map.ts") },
	{ file: path.join(TOOLKIT_SRC, "components", "ItemToolBar.svelte") },
	{ file: path.join(TOOLKIT_SRC, "components", "SectionToolBar.svelte") },
	{
		file: path.join(TOOLKIT_SRC, "tools", "content-capability-resolution.ts"),
	},
];


function collectTsFiles(dir) {
	const out = [];
	for (const entry of readdirSync(dir)) {
		const abs = path.join(dir, entry);
		if (statSync(abs).isDirectory()) {
			out.push(...collectTsFiles(abs));
			continue;
		}
		if (abs.endsWith(".d.ts")) continue;
		if (abs.endsWith(".ts") || abs.endsWith(".svelte")) out.push(abs);
	}
	return out;
}

function resolveTargets() {
	const files = [];
	for (const target of SCOPED_TARGETS) {
		if (target.file) {
			files.push(target.file);
			continue;
		}
		files.push(...collectTsFiles(target.dir));
	}
	return files;
}

function checkFile(absPath) {
	const relPath = path.relative(ROOT, absPath);
	const code = stripComments(readFileSync(absPath, "utf8"));
	const violations = [];

	for (const id of CAPABILITY_IDS) {
		// Only a quoted id counts. `calculator` appears in type names and generic
		// identifiers where it is not naming a capability instance.
		const quoted = new RegExp(`["'\`]${id}["'\`]`);
		if (quoted.test(code)) {
			violations.push(`names capability id "${id}"`);
		}
	}

	for (const name of ELEMENT_TYPE_NAMES) {
		if (elementTypePattern(name).test(code)) {
			violations.push(`names element type "${name}"`);
		}
	}

	for (const tag of code.match(CAPABILITY_TAG_PATTERN) ?? []) {
		if (GENERIC_TOOL_TAG_PATTERN.test(tag)) continue;
		violations.push(`names capability element tag "${tag}"`);
	}

	return violations.map((message) => `${relPath}: ${message}`);
}

function main() {
const failures = resolveTargets().flatMap(checkFile);

if (failures.length > 0) {
	console.error(
		"[check-capability-neutrality] the generic tool/PNP core must name no capability:\n",
	);
	for (const failure of failures) console.error(`  - ${failure}`);
	console.error(
		"\nMove the capability-specific part into a capability package, or into the" +
			"\ncomposition layer (@pie-players/pie-default-tool-loaders) if it is a" +
			"\ndecision about which capabilities a deployment has. The layers, and which" +
			"\none this belongs in, are in docs/tools-and-accommodations/architecture.md" +
			"\nunder Capability Ownership Layers. See also PIE-886.",
	);
	process.exit(1);
}

const checked = resolveTargets().length;
console.log(
	`[check-capability-neutrality] OK: validated ${checked} core file(s) name no capability`,
);
}

if (import.meta.main) main();
