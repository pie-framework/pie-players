/**
 * Accessibility Tools Registrations
 *
 * Registers tools for visual accessibility and reading support:
 * - Line Reader (reading guide)
 * - Magnifier (movable magnifying lens)
 * - Color Scheme (theme/contrast)
 * - Annotation Toolbar (text highlighting)
 */

import type {
	ToolRegistration,
	ToolSurfaceRenderContext,
	ToolSurfaceRenderResult,
	ToolToolbarRenderResult,
	ToolbarContext,
} from "@pie-players/pie-assessment-toolkit/tools/registration";
import type { ToolContext } from "@pie-players/pie-assessment-toolkit/tools/registration";
import { hasReadableText } from "@pie-players/pie-assessment-toolkit/tools/registration";
import {
	resolveToolTag,
	type ToolComponentOverrides,
} from "@pie-players/pie-assessment-toolkit/tools/registration";
import { buildSelectionActions } from "./selection-actions.js";
import { renderKeyboardSelectionToolbar } from "./keyboard-selection-toolbar.js";
import { renderOverlayToolbar } from "./overlay-toolbar-render.js";

/**
 * Line Reader tool registration
 *
 * Provides a reading guide overlay to help track reading position.
 * Useful for text-heavy passages and questions.
 */
export const lineReaderToolRegistration: ToolRegistration = {
	toolId: "lineReader",
	name: "Line Reader",
	description: "Reading guide overlay",
	nameKey: "tools.lineReader.name",
	descriptionKey: "tools.lineReader.description",
	icon: "bars-3",

	supportedLevels: ["section", "passage", "rubric", "item"],

	/**
	 * Pass 2: Line reader is relevant when readable text is present
	 */
	isVisibleInContext(context: ToolContext): boolean {
		return hasReadableText(context);
	},

	renderToolbar(
		context: ToolContext,
		toolbarContext: ToolbarContext,
	): ToolToolbarRenderResult {
		return renderOverlayToolbar(this, context, toolbarContext, {
			surface: "frameless",
		});
	},
};

/** A `zoom` worth passing on: a finite magnification above 1. */
const normalizeMagnifierZoom = (value: unknown): number | undefined =>
	typeof value === "number" && Number.isFinite(value) && value > 1
		? value
		: undefined;

/**
 * Magnifier tool registration
 *
 * A movable lens that shows the content under it enlarged. The AfA
 * `magnification` tool parameter `zoom` sets the lens's starting level.
 */
export const magnificationToolRegistration: ToolRegistration = {
	toolId: "magnification",
	name: "Magnifier",
	description: "Magnify the content under a movable lens",
	nameKey: "tools.magnification.name",
	descriptionKey: "tools.magnification.description",
	icon: "magnifying-glass",

	supportedLevels: ["section", "passage", "rubric", "item"],

	/**
	 * Pass 2: anything on screen can be magnified, text or not
	 */
	isVisibleInContext(): boolean {
		return true;
	},

	renderToolbar(
		context: ToolContext,
		toolbarContext: ToolbarContext,
	): ToolToolbarRenderResult {
		const result = renderOverlayToolbar(this, context, toolbarContext, {
			surface: "frameless",
		});
		const overlay = result.elements?.[0]?.element;
		const zoom = normalizeMagnifierZoom(
			toolbarContext.getToolParameters?.("magnification")?.zoom,
		);
		if (zoom === undefined) overlay?.removeAttribute("zoom");
		else overlay?.setAttribute("zoom", String(zoom));
		return result;
	},
};

/**
 * Theme tool registration
 *
 * Provides accessible theme and contrast controls.
 * Global tool that affects entire assessment.
 */
export const themeToolRegistration: ToolRegistration = {
	toolId: "theme",
	name: "Theme",
	description: "Accessible themes and contrast",
	nameKey: "tools.theme.name",
	descriptionKey: "tools.theme.description",
	icon: "swatch",

	// Color scheme is assessment-wide
	supportedLevels: ["assessment", "section"],

	/**
	 * Pass 2: Color scheme is always relevant when allowed
	 */
	isVisibleInContext(context: ToolContext): boolean {
		return true;
	},

	renderToolbar(
		context: ToolContext,
		toolbarContext: ToolbarContext,
	): ToolToolbarRenderResult {
		return renderOverlayToolbar(this, context, toolbarContext, {
			shell: {
				resizable: false,
				initialWidth: 520,
				initialHeight: 380,
				minWidth: 420,
				minHeight: 300,
			},
		});
	},
};

/**
 * Annotation Toolbar registration
 *
 * Text highlighting with CSS Custom Highlight API.
 * Zero DOM mutation, optimal performance.
 */
export const annotationToolbarRegistration: ToolRegistration = {
	toolId: "annotationToolbar",
	name: "Highlighter",
	description: "Highlight and annotate text",
	nameKey: "tools.annotationToolbar.name",
	descriptionKey: "tools.annotationToolbar.description",
	icon: "highlighter",
	activation: "selection-gateway",
	singletonScope: "section",

	/**
	 * Section-scoped singleton surface. The renderer discovers it through
	 * `ToolRegistry.getToolsBySurface("section-overlay")`, so the section player
	 * names no tool id and a host can contribute another section-scoped
	 * capability.
	 */
	surfaces: ["section-overlay"],

	supportedLevels: ["passage", "rubric", "item", "element"],

	/**
	 * Pass 2: Annotation is relevant when readable text is present
	 */
	isVisibleInContext(context: ToolContext): boolean {
		return hasReadableText(context);
	},

	/**
	 * Mount the section-scoped gateway. The element positions itself (`position:
	 * fixed` inside its shadow root) and finds its scope through the toolkit's
	 * context, which bubbles from wherever the host mounted it, so this needs to
	 * know nothing about the host's layout.
	 */
	renderSurface(context): ToolSurfaceRenderResult | null {
		const componentOverrides =
			(context.componentOverrides as ToolComponentOverrides | undefined) ?? {};
		const tagName = resolveToolTag(context.toolId, componentOverrides);
		if (typeof customElements !== "undefined" && !customElements.get(tagName)) {
			// The host loads the module before mounting, so reaching here means the
			// optional package is absent. Declining is the right answer: mounting an
			// undefined element would render an empty box the learner cannot use.
			return null;
		}
		const element = document.createElement(tagName) as HTMLElement & {
			enabled?: boolean;
			selectionActions?: unknown;
		};
		// The gateway reads its services from the toolkit runtime context. What it
		// takes from here is the action list, rebuilt from the current services on
		// every sync so a mid-session `updateAssessment(...)` reaches it.
		const applyServices = (current: ToolSurfaceRenderContext) => {
			element.enabled = true;
			// The second door onto the dictionaries. The gateway renders these and
			// knows nothing of what they open; the pairing is composition's, which is
			// why the list is built in `selection-actions.ts` and not here.
			element.selectionActions = buildSelectionActions(current.services);
		};
		applyServices(context);
		return { element, sync: applyServices };
	},

	/**
	 * The button that starts and stops keyboard selection in this toolbar's
	 * content region. The strip itself is the section's, so the button mounts no
	 * element of its own.
	 */
	renderToolbar(
		context: ToolContext,
		toolbarContext: ToolbarContext,
	): ToolToolbarRenderResult {
		return renderKeyboardSelectionToolbar(this, context, toolbarContext);
	},
};
