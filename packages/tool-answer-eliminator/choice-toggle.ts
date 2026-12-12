import {
	applyNdsGlyphVariant,
	installFontAwesomeInShadow,
} from "@pie-players/pie-players-shared/ui/fontawesome";
import { own } from "./owned-nodes.js";

export const TOGGLE_CLASS = "pie-answer-eliminator-toggle";
const ACTIVE_CLASS = "pie-answer-eliminator-toggle--active";
const PLAIN_CLASS = "pie-answer-eliminator-toggle--plain";
const NDS_CLASS = "pie-answer-eliminator-toggle--nds";
const COVER_CLASS = "pie-answer-eliminator-toggle--cover";
const ICON_CLASS = "pie-answer-eliminator-toggle-icon";
const NDS_TAG = "pie-nds-icon-button";
const SVG_NS = "http://www.w3.org/2000/svg";

/*
 * NDS palette bridge, the mapping tool-tts-inline and the assessment-toolkit
 * ItemToolBar declare (asserted by scripts/check-theme-tokens.mjs). The
 * vendored button paints from the NDS palette, which no PIE theme sets. It is
 * inline because the toggle mounts in whatever tree the item renders into. The
 * accent stays the same when pressed, as in the NDS design: the turned glyph
 * and `aria-pressed` carry the state, and the button owns its fill, which the
 * pressed trigger tokens cannot reach. Its fill, `--color-primary-white`, is the
 * button background, which a host hands back to a colour scheme together with
 * the button colour its glyph takes.
 */
const NDS_PALETTE_BRIDGE = [
	"--color-interactive-blue: var(--pie-button-color, var(--pie-text, #222));",
	"--color-new-gray: var(--pie-tool-trigger-background, var(--pie-background-dark, #f3f5f7));",
	"--color-primary-white: var(--pie-button-background-color, var(--pie-button-bg, var(--pie-white, #ffffff)));",
	"--color-primary-black: var(--pie-text, #000000);",
	"--color-focus-blue: var(--pie-button-focus-outline, #2b87ff);",
].join(" ");

/**
 * `reserved` hides the toggle and keeps its space, so selecting a choice does
 * not reflow it; `removed` takes it out of the layout.
 */
export type ToggleVisibility = "shown" | "reserved" | "removed";

export interface ToggleEvents {
	activate(): void;
	focus(): void;
	blur(): void;
}

/** One choice's toggle, a plain button or the NDS icon button. */
export interface ChoiceToggle {
	readonly element: HTMLElement;
	/** Appends the toggle as the container's last child. */
	mount(container: HTMLElement): void;
	setLabel(label: string, stamp: (element: Element) => void): void;
	setPressed(pressed: boolean): void;
	setVisibility(visibility: ToggleVisibility): void;
	/**
	 * A disabled toggle shows its state and leaves the tab order, as an
	 * eliminated choice's does where elimination is unavailable.
	 */
	setEnabled(enabled: boolean): void;
	focus(): void;
	destroy(): void;
}

/** Whether `<pie-nds-icon-button>` is registered, so a toggle can be one. */
export const ndsToggleAvailable = (): boolean =>
	typeof customElements !== "undefined" && !!customElements.get(NDS_TAG);

/**
 * `inline` is a toggle beside the choice's control; `cover` is a plain button
 * laid over the whole choice, as in the masking mode, where the choice itself
 * is the toggle.
 */
export type ToggleStyle = "inline" | "cover";

/**
 * Creates a toggle, the NDS icon button when asked for and registered. Created
 * before registration, the element would take every attribute literally. A
 * cover is always the plain button.
 */
export function createChoiceToggle(
	nds: boolean,
	choiceId: string,
	events: ToggleEvents,
	style: ToggleStyle = "inline",
): ChoiceToggle {
	if (style === "cover") return createPlainToggle(choiceId, events, true);
	return nds && ndsToggleAvailable()
		? createNdsToggle(choiceId, events)
		: createPlainToggle(choiceId, events, false);
}

function setVisibility(element: HTMLElement, visibility: ToggleVisibility) {
	const display = visibility === "removed" ? "none" : "";
	const hidden = visibility === "reserved" ? "hidden" : "";
	// Unchanged values are not rewritten, so a refresh does not churn the DOM.
	if (element.style.display !== display) element.style.display = display;
	if (element.style.visibility !== hidden) element.style.visibility = hidden;
}

function activateOnClick(element: HTMLElement, events: ToggleEvents) {
	element.addEventListener("click", (event) => {
		// The toggle can sit inside the choice's label, which must not select it.
		event.preventDefault();
		event.stopPropagation();
		events.activate();
	});
}

const ICON_PRESENTATION = {
	width: "0.875em",
	height: "0.875em",
	fill: "none",
	stroke: "currentColor",
	"stroke-width": "2",
	"stroke-linecap": "round",
};

/** A plus, which the theme turns 45° to read as × until pressed. */
function createIcon(): SVGSVGElement {
	const svg = document.createElementNS(SVG_NS, "svg") as SVGSVGElement;
	svg.setAttribute("class", ICON_CLASS);
	svg.setAttribute("viewBox", "0 0 16 16");
	svg.setAttribute("aria-hidden", "true");
	svg.setAttribute("focusable", "false");
	// Painted and sized without the theme too, which overrides all of these.
	for (const [name, value] of Object.entries(ICON_PRESENTATION)) {
		svg.setAttribute(name, value);
	}
	const path = document.createElementNS(SVG_NS, "path");
	path.setAttribute("d", "M8 2.5v11M2.5 8h11");
	svg.appendChild(path);
	return svg;
}

/**
 * The plain toggle, which the theme stylesheet paints. Pressed, it takes the
 * shared trigger tokens: `--pie-tool-trigger-active-background`,
 * `--pie-tool-trigger-active-border-color` and `--pie-tool-trigger-active-color`.
 */
function createPlainToggle(
	choiceId: string,
	events: ToggleEvents,
	cover: boolean,
): ChoiceToggle {
	const button = own(document.createElement("button"));
	button.type = "button";
	button.className = cover
		? `${TOGGLE_CLASS} ${COVER_CLASS}`
		: `${TOGGLE_CLASS} ${PLAIN_CLASS}`;
	button.setAttribute("aria-pressed", "false");
	button.setAttribute("data-choice-id", choiceId);
	if (!cover) button.appendChild(createIcon());
	activateOnClick(button, events);
	button.addEventListener("focus", events.focus);
	button.addEventListener("blur", events.blur);

	return {
		element: button,
		mount: (container) => container.appendChild(button),
		setLabel(label, stamp) {
			button.setAttribute("aria-label", label);
			stamp(button);
		},
		setPressed(pressed) {
			button.classList.toggle(ACTIVE_CLASS, pressed);
			button.setAttribute("aria-pressed", String(pressed));
		},
		setVisibility: (visibility) => setVisibility(button, visibility),
		setEnabled(enabled) {
			if (button.disabled !== !enabled) button.disabled = !enabled;
		},
		focus: () => button.focus({ preventScroll: true }),
		destroy: () => button.remove(),
	};
}

function createNdsToggle(choiceId: string, events: ToggleEvents): ChoiceToggle {
	// The literal tag lets check-theme-tokens find this mount and its bridge.
	const host = own(document.createElement("pie-nds-icon-button"));
	host.className = `${TOGGLE_CLASS} ${NDS_CLASS}`;
	host.style.cssText = NDS_PALETTE_BRIDGE;
	host.setAttribute("type", "circle");
	host.setAttribute("size", "small");
	host.setAttribute("variant", "secondary");
	host.setAttribute("icon-name", "plus");
	host.setAttribute("data-choice-id", choiceId);
	activateOnClick(host, events);
	host.addEventListener("focusin", events.focus);
	host.addEventListener("focusout", events.blur);

	// The button exposes only `button-aria-label` on the inner <button>, which
	// Lit creates after the first update, so the pressed state is reflected
	// onto it whenever it renders.
	let pressed = false;
	const inner = () => host.querySelector("button");
	const reflectPressed = () => {
		const button = inner();
		if (button && button.getAttribute("aria-pressed") !== String(pressed)) {
			button.setAttribute("aria-pressed", String(pressed));
		}
	};
	const ariaObserver = new MutationObserver(reflectPressed);
	ariaObserver.observe(host, { childList: true, subtree: true });
	// Every glyph is FA Solid, which FA Free carries.
	const disconnectGlyph = applyNdsGlyphVariant(host, "fa-solid");

	return {
		element: host,
		mount(container) {
			container.appendChild(host);
			installFontAwesomeInShadow(host);
			reflectPressed();
		},
		setLabel(label, stamp) {
			host.setAttribute("button-aria-label", label);
			stamp(host);
		},
		setPressed(next) {
			pressed = next;
			host.classList.toggle(ACTIVE_CLASS, next);
			reflectPressed();
		},
		setVisibility: (visibility) => setVisibility(host, visibility),
		// The button reflects `disabled` onto its inner <button>.
		setEnabled(enabled) {
			if (host.hasAttribute("disabled") !== !enabled) {
				host.toggleAttribute("disabled", !enabled);
			}
		},
		// A toggle created this frame has no inner <button> until Lit's first
		// update; the host itself is not focusable. Focus waits for it, unless
		// focus has gone elsewhere by then.
		focus() {
			const button = inner();
			if (button) {
				button.focus({ preventScroll: true });
				return;
			}
			const rendered =
				(host as { updateComplete?: Promise<unknown> }).updateComplete ??
				new Promise((resolve) => requestAnimationFrame(resolve));
			void rendered.then(() => {
				const active = document.activeElement;
				if (active && active !== document.body) return;
				inner()?.focus({ preventScroll: true });
			});
		},
		destroy() {
			ariaObserver.disconnect();
			disconnectGlyph();
			host.remove();
		},
	};
}
