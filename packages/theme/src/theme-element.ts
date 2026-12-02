/**
 * `<pie-theme>` resolves the Base Theme, provider variables, the host's palette,
 * Color Scheme and explicit overrides through `resolvePieTheme` and writes the result to its
 * target: itself for `scope="self"`, `documentElement` for `scope="document"`.
 * Under document scope several elements can own `documentElement`; the newest
 * owner, or the one whose attributes changed last, is active. The host's own
 * values are captured before the first write and restored when the last owner
 * leaves.
 */

import { observePieColorSchemes, resolvePieTheme } from "./color-schemes.js";
import {
	observePieThemeProviders,
	resolveProviderVariables,
} from "./providers.js";
import {
	getBaseThemeUnsetTokens,
	getForcedColorsVariables,
} from "./theme-definitions.js";
import {
	isThemeMode,
	isThemeScope,
	type ThemeMode,
	type ThemeScope,
	type ThemeVariables,
} from "./theme-types.js";

const DARK_SCHEME_QUERY = "(prefers-color-scheme: dark)";
const FORCED_COLORS_QUERY = "(forced-colors: active)";

const HTMLElementBase =
	typeof HTMLElement === "undefined"
		? (class {} as unknown as typeof HTMLElement)
		: HTMLElement;

function defineThemeElementSafely(
	tagName: string,
	elementConstructor: CustomElementConstructor,
): void {
	if (customElements.get(tagName)) {
		return;
	}
	try {
		customElements.define(tagName, elementConstructor);
	} catch (error) {
		const isDuplicate =
			error instanceof DOMException && error.name === "NotSupportedError";
		if (!isDuplicate || !customElements.get(tagName)) {
			throw error;
		}
	}
}

function parseVariableOverrides(value: unknown): ThemeVariables {
	if (!value) {
		return {};
	}

	if (typeof value === "string") {
		try {
			return parseVariableOverrides(JSON.parse(value) as unknown);
		} catch {
			return {};
		}
	}

	if (typeof value !== "object") {
		return {};
	}

	const output: ThemeVariables = {};
	for (const [key, rawValue] of Object.entries(
		value as Record<string, unknown>,
	)) {
		if (!key.startsWith("--")) {
			continue;
		}

		if (typeof rawValue === "string" && rawValue.trim()) {
			output[key] = rawValue.trim();
		} else if (typeof rawValue === "number" && Number.isFinite(rawValue)) {
			output[key] = String(rawValue);
		}
	}
	return output;
}

type DocumentThemeState = Readonly<{
	dataTheme: string;
	dataColorScheme: string | null;
	colorScheme: "light" | "dark" | null;
	variables: Readonly<ThemeVariables>;
}>;

type DocumentThemeBaseline = {
	dataTheme: string | null;
	dataColorScheme: string | null;
	/** The host's own inline `color-scheme`, restored when no owner is left. */
	colorScheme: { value: string; priority: string } | null;
	variables: Map<string, { value: string; priority: string } | null>;
};

/**
 * `color-scheme` decides how UA-styled controls paint -- `input` and `select`
 * text, scrollbars, native form widgets -- and no amount of custom properties
 * reaches them. A scheme that replaces the palette without it leaves those
 * controls on the host theme's polarity, which under a dark accommodation on a
 * light host means dark-on-dark.
 *
 * `null` restores rather than removes. Clearing a scheme has to undo this
 * element's keyword, and the thing to return to is whatever the host declared --
 * removing outright would take a host's own `color-scheme` away the first time a
 * document-scoped element resolved without a scheme, which is most of the time.
 * A self-scoped target has no host declaration to preserve, so its caller passes
 * no baseline and `null` does remove.
 */
function applyColorScheme(
	target: HTMLElement,
	colorScheme: "light" | "dark" | null,
	baseline: { value: string; priority: string } | null,
): void {
	if (colorScheme) {
		target.style.setProperty("color-scheme", colorScheme);
	} else if (baseline) {
		target.style.setProperty(
			"color-scheme",
			baseline.value,
			baseline.priority,
		);
	} else {
		target.style.removeProperty("color-scheme");
	}
}

// Insertion order is ownership order: the last entry is the active owner.
const documentThemeOwners = new Map<PieThemeElement, DocumentThemeState>();
let documentThemeBaseline: DocumentThemeBaseline | null = null;
let documentThemeAppliedKeys = new Set<string>();

function ensureDocumentThemeBaseline(
	target: HTMLElement,
	tokens: readonly string[],
): void {
	documentThemeBaseline ??= {
		dataTheme: target.getAttribute("data-theme"),
		dataColorScheme: target.getAttribute("data-color-scheme"),
		colorScheme: target.style.getPropertyValue("color-scheme")
			? {
					value: target.style.getPropertyValue("color-scheme"),
					priority: target.style.getPropertyPriority("color-scheme"),
				}
			: null,
		variables: new Map(),
	};
	for (const token of tokens) {
		if (documentThemeBaseline.variables.has(token)) continue;
		const value = target.style.getPropertyValue(token);
		documentThemeBaseline.variables.set(
			token,
			value
				? { value, priority: target.style.getPropertyPriority(token) }
				: null,
		);
	}
}

function restoreDocumentThemeVariables(target: HTMLElement): void {
	for (const token of documentThemeAppliedKeys) {
		target.style.removeProperty(token);
	}
	const baseline = documentThemeBaseline;
	if (!baseline) return;
	for (const [token, original] of baseline.variables) {
		if (original) {
			target.style.setProperty(token, original.value, original.priority);
		} else {
			target.style.removeProperty(token);
		}
	}
}

function applyDocumentThemeState(
	target: HTMLElement,
	state: DocumentThemeState,
): void {
	ensureDocumentThemeBaseline(target, Object.keys(state.variables));
	restoreDocumentThemeVariables(target);
	target.setAttribute("data-theme", state.dataTheme);
	if (state.dataColorScheme) {
		target.setAttribute("data-color-scheme", state.dataColorScheme);
	} else {
		target.removeAttribute("data-color-scheme");
	}
	applyColorScheme(
		target,
		state.colorScheme,
		documentThemeBaseline?.colorScheme ?? null,
	);
	for (const [token, value] of Object.entries(state.variables)) {
		target.style.setProperty(token, value);
	}
	documentThemeAppliedKeys = new Set(Object.keys(state.variables));
}

function restoreDocumentThemeBaseline(target: HTMLElement): void {
	const baseline = documentThemeBaseline;
	if (!baseline) return;
	if (baseline.dataTheme === null) target.removeAttribute("data-theme");
	else target.setAttribute("data-theme", baseline.dataTheme);
	if (baseline.dataColorScheme === null) {
		target.removeAttribute("data-color-scheme");
	} else {
		target.setAttribute("data-color-scheme", baseline.dataColorScheme);
	}
	applyColorScheme(target, null, baseline.colorScheme);
	restoreDocumentThemeVariables(target);
	documentThemeBaseline = null;
	documentThemeAppliedKeys.clear();
}

/**
 * Themes PIE content by resolving the `--pie-*` tokens and writing them inline,
 * with `data-theme`, `data-color-scheme` and `color-scheme`, on its target:
 * itself under `scope="self"`, `documentElement` under `scope="document"`.
 * Layers apply in order base theme, provider adapter output, `palette`,
 * registered color scheme, `variables`, then, while forced colours are active, the state tokens'
 * system colours. The element re-resolves when forced colours turn on or off,
 * when the OS color scheme changes under `theme="auto"`, and when the provider
 * registry or the scheme catalog changes. It renders nothing of its own and
 * defaults to `display: contents`.
 */
export class PieThemeElement extends HTMLElementBase {
	static get observedAttributes() {
		return ["theme", "scope", "provider", "palette", "scheme", "variables"];
	}

	private mediaQuery: MediaQueryList | null = null;
	private forcedColorsQuery: MediaQueryList | null = null;
	private readonly onMediaChange = () => this.applyTheme();
	private previousKeys = new Set<string>();
	private previousTarget: HTMLElement | null = null;
	private paletteOverride: ThemeVariables = {};
	private variablesOverride: ThemeVariables = {};
	private promoteDocumentOwnership = false;
	private stopObservingSchemes: (() => void) | null = null;
	private stopObservingProviders: (() => void) | null = null;

	/**
	 * Base theme: `light` (default), `dark`, or `auto` to follow
	 * `prefers-color-scheme`; another attribute value, such as a DaisyUI theme
	 * name, becomes `data-theme` over the light base.
	 */
	get theme(): ThemeMode {
		const value = this.getAttribute("theme");
		return isThemeMode(value) ? value : "light";
	}

	set theme(value: ThemeMode) {
		this.setAttribute("theme", value);
	}

	/**
	 * Write target: `self` (default) for this element, or `document` for
	 * `documentElement`, where the most recently connected or changed
	 * document-scoped `<pie-theme>` is active.
	 */
	get scope(): ThemeScope {
		const value = this.getAttribute("scope");
		return isThemeScope(value) ? value : "self";
	}

	set scope(value: ThemeScope) {
		this.setAttribute("scope", value);
	}

	/**
	 * The host's own palette, between the provider and the color scheme: a scheme
	 * replaces what it sets. `--*` keys with string or finite-number values,
	 * mirrored to the `palette` attribute as JSON.
	 */
	get palette(): ThemeVariables {
		return { ...this.paletteOverride };
	}

	set palette(value: ThemeVariables) {
		this.paletteOverride = parseVariableOverrides(value);
		this.setAttribute("palette", JSON.stringify(this.paletteOverride));
	}

	/**
	 * Explicit overrides, the last layer, above a color scheme too: `--*` keys with string or finite-number
	 * values, mirrored to the `variables` attribute as JSON.
	 */
	get variables(): ThemeVariables {
		return { ...this.variablesOverride };
	}

	set variables(value: ThemeVariables) {
		this.variablesOverride = parseVariableOverrides(value);
		this.setAttribute("variables", JSON.stringify(this.variablesOverride));
	}

	/**
	 * Provider adapter to read host tokens through: a registered adapter id,
	 * `auto` (default) for the first registered adapter that can read the target,
	 * or `none`.
	 */
	get provider(): string {
		return this.getAttribute("provider")?.trim() || "auto";
	}

	set provider(value: string) {
		this.setAttribute("provider", value || "auto");
	}

	/**
	 * Requested color scheme id; `default` (default) applies none, and an id not
	 * yet registered is kept and applies once a matching scheme registers.
	 */
	get scheme(): string {
		return this.getAttribute("scheme")?.trim() || "default";
	}

	set scheme(value: string) {
		this.setAttribute("scheme", value || "default");
	}

	connectedCallback() {
		if (!this.style.display) {
			this.style.display = "contents";
		}
		this.setupAutoThemeListener();
		this.setupForcedColorsListener();
		this.stopObservingProviders ??= observePieThemeProviders(() =>
			this.applyTheme(),
		);
		this.stopObservingSchemes ??= observePieColorSchemes(() =>
			this.applyTheme(),
		);
	}

	disconnectedCallback() {
		if (this.mediaQuery) {
			this.mediaQuery.removeEventListener("change", this.onMediaChange);
		}
		this.mediaQuery = null;
		this.forcedColorsQuery?.removeEventListener("change", this.onMediaChange);
		this.forcedColorsQuery = null;
		this.stopObservingSchemes?.();
		this.stopObservingSchemes = null;
		this.stopObservingProviders?.();
		this.stopObservingProviders = null;
		this.clearPreviousTarget();
	}

	attributeChangedCallback(
		name: string,
		oldValue: string | null,
		newValue: string | null,
	) {
		if (oldValue === newValue) {
			return;
		}

		if (name === "palette") {
			this.paletteOverride = parseVariableOverrides(newValue);
		}
		if (name === "variables") {
			this.variablesOverride = parseVariableOverrides(newValue);
		}

		if (name === "theme") {
			this.setupAutoThemeListener();
		}
		this.promoteDocumentOwnership = true;

		this.applyTheme();
	}

	protected getTarget(): HTMLElement {
		if (this.scope === "document") {
			return document.documentElement;
		}
		return this;
	}

	protected applyTheme() {
		if (
			!this.isConnected ||
			typeof document === "undefined" ||
			typeof window === "undefined"
		) {
			return;
		}

		const { effectiveTheme, dataTheme } = this.resolveThemeState();
		const target = this.getTarget();
		if (this.previousTarget && this.previousTarget !== target) {
			this.clearPreviousTarget();
		}

		const dataColorScheme = this.scheme === "default" ? null : this.scheme;
		const providerVariables = this.resolveProviderVariablesForState(
			target,
			dataTheme,
			dataColorScheme,
		);
		const resolution = resolvePieTheme({
			baseTheme: effectiveTheme,
			providerVariables,
			palette: this.paletteOverride,
			requestedScheme: this.scheme,
			variables: this.variablesOverride,
		});
		// Above `variables`: the browser forces a host's literal colours anyway,
		// and only a system colour keeps a state visible.
		const variables = this.forcedColorsActive()
			? Object.freeze({
					...resolution.variables,
					...getForcedColorsVariables(),
				})
			: resolution.variables;

		const state: DocumentThemeState = Object.freeze({
			dataTheme,
			dataColorScheme,
			colorScheme: resolution.colorScheme,
			variables,
		});
		const written = new Set(Object.keys(variables));
		if (this.scope === "document") {
			if (this.promoteDocumentOwnership && documentThemeOwners.has(this)) {
				documentThemeOwners.delete(this);
			}
			// Observer-driven re-resolution updates state in place, while a direct
			// attribute/property mutation deliberately makes this the latest owner.
			documentThemeOwners.set(this, state);
			this.promoteDocumentOwnership = false;
			const activeOwner = [...documentThemeOwners.entries()].at(-1);
			if (activeOwner?.[0] === this) {
				applyDocumentThemeState(target, state);
			}
		} else {
			target.setAttribute("data-theme", dataTheme);
			if (state.dataColorScheme) {
				target.setAttribute("data-color-scheme", state.dataColorScheme);
			} else {
				target.removeAttribute("data-color-scheme");
			}
			applyColorScheme(target, state.colorScheme, null);
			this.clearPreviousKeys(target);
			for (const [key, value] of Object.entries(variables)) {
				target.style.setProperty(key, value);
			}
			// A self scope is a theme boundary: what its Base Theme leaves unset
			// must not arrive from an enclosing theme or scheme.
			for (const token of getBaseThemeUnsetTokens(effectiveTheme)) {
				if (token in variables) continue;
				target.style.setProperty(token, "initial");
				written.add(token);
			}
		}
		this.previousTarget = target;
		this.previousKeys = written;
	}

	/**
	 * Provider adapters resolve by reading custom properties off the target, and
	 * those are selected by the target's own `data-theme` -- daisyUI's `--color-*`
	 * are the case that matters. So the target has to be carrying the incoming
	 * theme before the read: resolving first resolves the palette of the theme
	 * being replaced and leaves every `--pie-*` value one selection behind, with
	 * nothing to re-resolve it until some other attribute changes.
	 *
	 * The attributes are restored rather than left in place. For
	 * `scope="document"` the ownership arbitration in `applyTheme` decides whether
	 * this element may stamp them at all, and `ensureDocumentThemeBaseline` has to
	 * see the host's pre-existing value to have something to restore on
	 * disconnect. Stamp and restore happen in one synchronous pass, so the
	 * transient state is never painted.
	 */
	private resolveProviderVariablesForState(
		target: HTMLElement,
		dataTheme: string,
		dataColorScheme: string | null,
	): ThemeVariables {
		const setOrRemove = (name: string, value: string | null): void => {
			if (value === null) target.removeAttribute(name);
			else target.setAttribute(name, value);
		};
		const previousTheme = target.getAttribute("data-theme");
		const previousColorScheme = target.getAttribute("data-color-scheme");
		setOrRemove("data-theme", dataTheme);
		setOrRemove("data-color-scheme", dataColorScheme);
		try {
			return resolveProviderVariables({ target, provider: this.provider });
		} finally {
			setOrRemove("data-theme", previousTheme);
			setOrRemove("data-color-scheme", previousColorScheme);
		}
	}

	private resolveThemeState(): {
		effectiveTheme: "light" | "dark";
		dataTheme: string;
	} {
		const rawTheme = this.getAttribute("theme")?.trim();
		if (rawTheme === "auto") {
			const prefersDark = window.matchMedia(DARK_SCHEME_QUERY).matches;
			const effectiveTheme = prefersDark ? "dark" : "light";
			return { effectiveTheme, dataTheme: effectiveTheme };
		}
		if (rawTheme === "dark" || rawTheme === "light") {
			return { effectiveTheme: rawTheme, dataTheme: rawTheme };
		}
		// Non-standard ids (for example DaisyUI theme names) keep their provider
		// selector while resolving from PIE's light Base Theme.
		if (rawTheme) {
			return { effectiveTheme: "light", dataTheme: rawTheme };
		}
		return { effectiveTheme: "light", dataTheme: "light" };
	}

	private forcedColorsActive(): boolean {
		return (
			typeof window !== "undefined" &&
			typeof window.matchMedia === "function" &&
			window.matchMedia(FORCED_COLORS_QUERY).matches
		);
	}

	private clearPreviousTarget() {
		if (!this.previousTarget) return;
		const target = this.previousTarget;
		if (target === document.documentElement && documentThemeOwners.has(this)) {
			documentThemeOwners.delete(this);
			const survivingOwner = [...documentThemeOwners.values()].at(-1);
			if (survivingOwner) applyDocumentThemeState(target, survivingOwner);
			else restoreDocumentThemeBaseline(target);
		} else {
			this.clearPreviousKeys(target);
			target.removeAttribute("data-theme");
			target.removeAttribute("data-color-scheme");
			// Self-scoped targets are the element itself, so anything written here
			// was written by this element -- no host baseline to preserve.
			target.style.removeProperty("color-scheme");
		}
		this.previousTarget = null;
		this.previousKeys.clear();
	}

	private clearPreviousKeys(target: HTMLElement) {
		for (const key of this.previousKeys) {
			target.style.removeProperty(key);
		}
	}

	private setupAutoThemeListener() {
		if (typeof window === "undefined") {
			return;
		}

		if (this.mediaQuery) {
			this.mediaQuery.removeEventListener("change", this.onMediaChange);
			this.mediaQuery = null;
		}
		if (!this.isConnected) {
			return;
		}

		if (this.getAttribute("theme")?.trim() === "auto") {
			this.mediaQuery = window.matchMedia(DARK_SCHEME_QUERY);
			this.mediaQuery.addEventListener("change", this.onMediaChange);
		}
	}

	private setupForcedColorsListener() {
		if (
			this.forcedColorsQuery ||
			typeof window === "undefined" ||
			typeof window.matchMedia !== "function"
		) {
			return;
		}
		this.forcedColorsQuery = window.matchMedia(FORCED_COLORS_QUERY);
		this.forcedColorsQuery.addEventListener("change", this.onMediaChange);
	}
}

export function definePieTheme(tagName = "pie-theme") {
	if (typeof customElements === "undefined") {
		return;
	}

	defineThemeElementSafely(tagName, PieThemeElement);
}

declare global {
	interface HTMLElementTagNameMap {
		"pie-theme": PieThemeElement;
	}
}
