import {
	resolveInterfaceI18n,
	stampInterfaceLocale,
} from "@pie-players/pie-players-shared/i18n/provider";
import type { I18nProvider } from "@pie-players/pie-players-shared/i18n/types";
import { isNdsIconButtonDefined } from "@pie-players/pie-players-shared/ui/fontawesome";
import { NAMING_ATTRIBUTES } from "./accessible-text.js";
import {
	type ChoiceTarget,
	type FoundChoice,
	findChoiceTargets,
	setSupportMode,
} from "./choice-targets.js";
import { type ChoiceToggle, createChoiceToggle } from "./choice-toggle.js";
import {
	clearEliminated,
	type EliminationChrome,
	labelWithoutAnnouncement,
	markEliminated,
	relabelEliminated,
} from "./eliminated-state.js";
import type {
	ElementStateKeys,
	EliminationInteraction,
	EliminationStrategyName,
} from "./element-props.js";
import { isOwned } from "./owned-nodes.js";
import { CrossStrategy } from "./strategies/cross-strategy.js";
import type { EliminationStrategy } from "./strategies/elimination-strategy.js";
import { HatchStrategy } from "./strategies/hatch-strategy.js";
import { MaskStrategy } from "./strategies/mask-strategy.js";
import { StrikethroughStrategy } from "./strategies/strikethrough-strategy.js";

/**
 * Where eliminations persist: the toolkit's element tool state store, keyed per
 * PIE element.
 */
export interface EliminatorStateStore {
	getState(globalElementId: string, toolId: string): unknown;
	setState(globalElementId: string, toolId: string, state: unknown): void;
}

/** The interface-locale surface the eliminator's chrome reads. */
export type EliminatorI18n = Pick<
	I18nProvider,
	"t" | "getLocale" | "getDirection"
>;

interface TrackedChoice {
	choiceId: string;
	/** The owning element's model id, or an anonymous token when it is not keyed. */
	group: string;
	strategyKey: string;
	target: ChoiceTarget;
	/** The declaring element that supplied the choice, null for a legacy one. */
	owner: HTMLElement | null;
	toggle: ChoiceToggle | null;
}

const STATE_TOOL_ID = "answerEliminator";
// On a container whose toggle covers it: `block` for a box the theme positions
// the cover over; for an inline box, which spans only its first line fragment
// to its last and so cannot be covered, `inline` while the container takes the
// toggle's clicks and `inline-off` while the toggle is not live.
const COVER_HOST_ATTR = "data-pie-answer-eliminator-cover";

// `contents` too, as the hatch strategy reads it: such a container has no box
// of its own to position a cover over.
const isInlineBox = (element: HTMLElement): boolean => {
	if (typeof getComputedStyle !== "function") return false;
	const { display } = getComputedStyle(element);
	return display === "inline" || display === "contents";
};

/**
 * Core engine for answer eliminator tool
 * Coordinates the choices elements supply, strategies, and state management
 *
 * Choice ids are only unique within one PIE element (two multiple-choice
 * elements both have a choice "a"), so every choice is tracked under its owning
 * element.
 */
export class AnswerEliminatorCore {
	private strategy: EliminationStrategy;
	// Keyed by `trackingKey(group, choiceId)`.
	private choices = new Map<string, TrackedChoice>();
	private eliminated = new Set<string>();
	// Strategy ids end up in CSS highlight names and attribute values, so they
	// are opaque tokens that stay stable for this core's lifetime.
	private strategyKeys = new Map<string, string>();
	private nextStrategyToken = 0;
	// Anonymous group tokens, local to this core.
	private anonymousGroups = new WeakMap<Element, string>();
	private nextToken = 0;
	// Whether the toggles render as the NDS icon button (`ndsIcons`).
	private ndsIcons = false;
	// The interface locale, for the toggles' labels and the eliminated
	// announcement: both are chrome, so they speak the interface language.
	private i18n: EliminatorI18n = resolveInterfaceI18n(null);
	private shouldRestoreState: boolean = true;
	// Whether the question-level feature is currently on. When off, the
	// eliminate controls are hidden for choices that are NOT struck through,
	// while struck choices keep their strikethrough and a visible button so the
	// student can still undo them.
	private active: boolean = true;
	// `masking`: the tool is a masking mode, in which each choice is its own
	// toggle and none can be selected while the tool is on.
	private interaction: EliminationInteraction = "toggle";
	// Choices the masking mode blocks, apart from their elimination: restoring
	// one leaves it blocked until the mode ends.
	private modeBlocked = new Set<string>();
	// Eliminated choices the masking interaction shows unmasked, since they
	// cannot be eliminated now, as outside gather mode (see `isShown`).
	private concealed = new Set<string>();
	// The declaring elements told the masking mode is on.
	private modeOwners = new Set<HTMLElement>();
	// Whether the question offers a choice to eliminate (see `isAvailable`).
	private available = true;
	private availabilityListener: ((available: boolean) => void) | null = null;
	// The click listener each inline cover host takes in the masking mode.
	private routedClicks = new Map<HTMLElement, (event: MouseEvent) => void>();

	// Live selection tracking (see `attachSelectionListener`): `change` is the
	// fast path, the observer catches controlled widgets' later commits.
	private questionRoot: HTMLElement | null = null;
	private selectionChangeHandler: (() => void) | null = null;
	private selectionObserver: MutationObserver | null = null;
	private selectionRefreshFrame: number | null = null;
	// Whether the element added or removed markup of its own since the last
	// refresh, which may have brought new choices, or changed what names one.
	private rescanNeeded = false;
	// The choice whose toggle has focus, kept when the toggle is removed with
	// its choice so a retrack can hand focus to the replacement.
	private focusedKey: string | null = null;

	private store: EliminatorStateStore | null = null;
	private elementStateKeys: ElementStateKeys = {};
	// Model ids of the elements whose choices take a toggle; null for every one.
	private elementIds: ReadonlySet<string> | null = null;

	constructor(strategyType: EliminationStrategyName = "strikethrough") {
		this.strategy = createStrategy(strategyType);
		this.strategy.initialize();
	}

	/**
	 * Paint eliminations with another strategy. Every elimination is repainted
	 * in place, whether or not the tool is on: the toggles, the blocks and the
	 * store stay as they are, and so does focus.
	 */
	setStrategy(strategyType: EliminationStrategyName): void {
		const next = createStrategy(strategyType);
		if (next.name === this.strategy.name) return;
		this.strategy.destroy();
		this.strategy = next;
		next.initialize();
		for (const key of this.eliminated) {
			const tracked = this.choices.get(key);
			if (tracked && !this.concealed.has(key)) this.paint(tracked);
		}
	}

	/**
	 * Set the interface locale. Existing toggles and announcements are relabelled
	 * in place, so a locale change keeps every elimination.
	 */
	setInterfaceI18n(i18n: EliminatorI18n | null): void {
		this.i18n = i18n ?? resolveInterfaceI18n(null);
		const chrome = this.chrome();
		for (const [key, tracked] of this.choices) {
			if (tracked.toggle) this.labelToggle(tracked.toggle, tracked);
			if (this.eliminated.has(key) && !this.concealed.has(key)) {
				relabelEliminated(tracked.target, chrome);
			}
		}
	}

	/**
	 * Render the toggles as the NDS icon button, or as plain buttons. Existing
	 * toggles are replaced in place, keeping their state and focus. The button
	 * is used only once `<pie-nds-icon-button>` is registered.
	 */
	setNdsIcons(enabled: boolean): void {
		const next = enabled && isNdsIconButtonDefined();
		if (next === this.ndsIcons) return;
		this.ndsIcons = next;
		this.rebuildToggles();
	}

	/**
	 * Make the tool a masking mode, or give each choice a toggle beside its
	 * control. Toggles are replaced in place, keeping their state and focus, and
	 * eliminations are repainted, since a covered container is positioned.
	 */
	setInteraction(interaction: EliminationInteraction): void {
		const next: EliminationInteraction = interaction === "masking" ? "masking" : "toggle";
		if (next === this.interaction) return;
		this.interaction = next;
		this.rebuildToggles();
		const chrome = this.chrome();
		for (const key of this.eliminated) {
			const tracked = this.choices.get(key);
			if (!tracked || this.concealed.has(key)) continue;
			this.paint(tracked);
			relabelEliminated(tracked.target, chrome);
		}
		this.syncConcealment();
		this.syncModeBlocks();
	}

	/**
	 * Whether selection is blocked on every choice: the masking mode, on, while
	 * the question offers a choice to mask.
	 */
	private get masking(): boolean {
		return this.interaction === "masking" && this.active && this.available;
	}

	/**
	 * Whether the question offers a choice to eliminate: one of its choices can
	 * be eliminated or restored now, or none is tracked yet. Outside gather mode
	 * none can, and the masking mode is withheld.
	 */
	isAvailable(): boolean {
		return this.available;
	}

	/** Told each time `isAvailable()` changes. */
	setAvailabilityListener(listener: ((available: boolean) => void) | null): void {
		this.availabilityListener = listener;
	}

	private refreshAvailability(): void {
		let available = this.choices.size === 0;
		for (const { target } of this.choices.values()) {
			if (available) break;
			available = target.canEliminate();
		}
		if (available === this.available) return;
		this.available = available;
		this.syncModeBlocks();
		this.availabilityListener?.(available);
	}

	/**
	 * Whether an eliminated choice shows eliminated. In the masking interaction
	 * only while it can be eliminated: an element offers none to mask outside
	 * gather mode, so the masks are kept, and shown again once it does.
	 */
	private isShown(tracked: TrackedChoice): boolean {
		return this.interaction !== "masking" || tracked.target.canEliminate();
	}

	/**
	 * Conceals each eliminated choice `isShown` no longer holds for, lifting its
	 * paint, its mark and its block, and shows again each one it holds for.
	 */
	private syncConcealment(): void {
		for (const key of this.eliminated) {
			const tracked = this.choices.get(key);
			if (!tracked) continue;
			const conceal = !this.isShown(tracked);
			if (conceal === this.concealed.has(key)) continue;
			if (conceal) {
				this.concealed.add(key);
				this.strategy.remove(tracked.strategyKey);
				clearEliminated(tracked.target);
				if (!this.modeBlocked.has(key)) tracked.target.setEliminated(false);
			} else if (this.paint(tracked)) {
				this.concealed.delete(key);
				markEliminated(tracked.target, this.chrome());
				if (!this.modeBlocked.has(key)) tracked.target.setEliminated(true);
			}
			this.updateButtonVisibility(key);
		}
	}

	/** Replaces every toggle with one in the current style, keeping focus. */
	private rebuildToggles(): void {
		for (const [key, tracked] of this.choices) {
			const previous = tracked.toggle;
			if (!previous) continue;
			const focused = previous.element.contains(document.activeElement);
			previous.destroy();
			const toggle = this.createToggle(key, tracked);
			tracked.toggle = toggle;
			this.updateButtonVisibility(key);
			this.mountToggle(toggle, tracked);
			if (focused) toggle.focus();
		}
	}

	/**
	 * Appends a toggle as its container's last child, in flow, so the element's
	 * own layout decides where it lands; a cover marks its container, which the
	 * theme positions for it.
	 */
	private mountToggle(toggle: ChoiceToggle, tracked: TrackedChoice): void {
		const { container } = tracked.target;
		if (this.interaction !== "masking") {
			this.releaseCoverHost(container);
		} else if (isInlineBox(container)) {
			this.routeClicks(container, toggle);
			if (!container.getAttribute(COVER_HOST_ATTR)?.startsWith("inline")) {
				container.setAttribute(COVER_HOST_ATTR, "inline-off");
			}
		} else {
			this.routeClicks(container, null);
			if (container.getAttribute(COVER_HOST_ATTR) !== "block") {
				container.setAttribute(COVER_HOST_ATTR, "block");
			}
		}
		toggle.mount(container);
		this.updateButtonVisibility(this.trackingKey(tracked.group, tracked.choiceId));
	}

	/**
	 * Has an inline cover host pass a click anywhere on it to its toggle while
	 * the toggle is live, so a choice that wraps is masked from any of its lines.
	 */
	private routeClicks(container: HTMLElement, toggle: ChoiceToggle | null): void {
		const previous = this.routedClicks.get(container);
		if (previous) container.removeEventListener("click", previous, true);
		this.routedClicks.delete(container);
		if (!toggle) return;
		const route = (event: MouseEvent) => {
			if (container.getAttribute(COVER_HOST_ATTR) !== "inline") return;
			if (toggle.element.contains(event.target as Node)) return;
			event.preventDefault();
			event.stopPropagation();
			toggle.element.click();
		};
		container.addEventListener("click", route, true);
		this.routedClicks.set(container, route);
	}

	private releaseCoverHost(container: HTMLElement): void {
		this.routeClicks(container, null);
		if (container.hasAttribute(COVER_HOST_ATTR)) {
			container.removeAttribute(COVER_HOST_ATTR);
		}
	}

	/**
	 * Blocks selection on every tracked choice while the masking mode is on,
	 * and lifts it from the choices that are not eliminated once it ends.
	 */
	private syncModeBlocks(): void {
		const masking = this.masking;
		for (const [key, tracked] of this.choices) {
			if (masking === this.modeBlocked.has(key)) continue;
			if (masking) this.modeBlocked.add(key);
			else this.modeBlocked.delete(key);
			if (!this.blocksAsEliminated(key)) tracked.target.setEliminated(masking);
		}
		this.syncModeOwners(masking);
	}

	/** Whether a choice's elimination blocks it, apart from the masking mode. */
	private blocksAsEliminated(key: string): boolean {
		return this.eliminated.has(key) && !this.concealed.has(key);
	}

	/**
	 * Tells each declaring element whose choices are tracked whether the
	 * masking mode is on, once per change, and an element no longer tracked
	 * that it is off.
	 */
	private syncModeOwners(masking: boolean): void {
		const owners = new Set<HTMLElement>();
		if (masking) {
			for (const { owner } of this.choices.values()) {
				if (owner) owners.add(owner);
			}
		}
		for (const owner of this.modeOwners) {
			if (!owners.has(owner)) setSupportMode(owner, false);
		}
		for (const owner of owners) {
			if (!this.modeOwners.has(owner)) setSupportMode(owner, true);
		}
		this.modeOwners = owners;
	}

	private chrome(): EliminationChrome {
		return {
			eliminatedText: this.i18n.t(
				this.interaction === "masking"
					? "tools.answerEliminator.maskedA11y"
					: "tools.answerEliminator.eliminatedA11y",
			),
			stamp: (element) => stampInterfaceLocale(element, this.i18n),
		};
	}

	private labelToggle(toggle: ChoiceToggle, tracked: TrackedChoice): void {
		const choice =
			labelWithoutAnnouncement(tracked.target) ||
			this.i18n.t("tools.answerEliminator.unlabeledChoice");
		toggle.setLabel(
			this.i18n.t(
				this.interaction === "masking"
					? "tools.answerEliminator.maskToggleA11y"
					: "tools.answerEliminator.toggleA11y",
				{ choice },
			),
			(element) => stampInterfaceLocale(element, this.i18n),
		);
	}

	/**
	 * Track a question, with the tool on, or with it off as `cleanup` leaves it:
	 * a tool that mounts off, as on the learner's return to an item, still
	 * shows and blocks the eliminations the store holds. Keyed elements restore
	 * their eliminations from the store; anything else keeps what this core
	 * held. A choice already tracked, in the same markup, is left as it is, so
	 * turning the tool off and on again asks no element to re-render. Choices an
	 * element renders later are picked up as they appear. The observer is
	 * attached first: restoring an elimination, or the masking mode blocking
	 * every choice, can make an element re-render its choices at once, and the
	 * rescan has to see it.
	 */
	initializeForQuestion(questionRoot: HTMLElement, active = true): void {
		this.active = active;
		this.attachSelectionListener(questionRoot);
		this.retrack(questionRoot, "store");
	}

	private trackingKey(group: string, choiceId: string): string {
		return `${group}\u0000${choiceId}`;
	}

	/**
	 * The PIE element a choice belongs to: the nearest keyed element from the
	 * one that supplied it, or from the choice's parent for a legacy choice, else
	 * the supplying element or the nearest custom element, which gets an
	 * anonymous token.
	 */
	private resolveGroup(
		{ target, owner }: FoundChoice,
		questionRoot: HTMLElement,
	): string {
		let fallback: Element | null = owner;
		for (
			let node: Element | null = owner ?? target.container.parentElement;
			node !== null;
			node = node === questionRoot ? null : node.parentElement
		) {
			if (node.id && Object.hasOwn(this.elementStateKeys, node.id)) {
				return node.id;
			}
			if (fallback === null && node.localName.includes("-")) fallback = node;
		}
		const anonymous = fallback ?? questionRoot;
		let token = this.anonymousGroups.get(anonymous);
		if (!token) {
			token = `\u0000anonymous-${this.nextToken++}`;
			this.anonymousGroups.set(anonymous, token);
		}
		return token;
	}

	/** Whether a choice belongs to an element listed in `elementIds`. */
	private isEligible(
		{ target, owner }: FoundChoice,
		questionRoot: HTMLElement,
	): boolean {
		const elementIds = this.elementIds;
		if (elementIds === null) return true;
		for (
			let node: Element | null = owner ?? target.container;
			node !== null;
			node = node === questionRoot ? null : node.parentElement
		) {
			if (node.id && elementIds.has(node.id)) return true;
		}
		return false;
	}

	private strategyKeyFor(key: string): string {
		let strategyKey = this.strategyKeys.get(key);
		if (!strategyKey) {
			strategyKey = `choice-${this.nextStrategyToken++}`;
			this.strategyKeys.set(key, strategyKey);
		}
		return strategyKey;
	}

	private createToggle(key: string, tracked: TrackedChoice): ChoiceToggle {
		const style = this.interaction === "masking" ? "cover" : "inline";
		const toggle = createChoiceToggle(this.ndsIcons, tracked.choiceId, {
			activate: () => this.toggleElimination(key),
			focus: () => {
				this.focusedKey = key;
			},
			// A browser may blur a focused toggle as it is removed; that toggle is
			// disconnected by the time the microtask runs, and keeps the key.
			blur: () => {
				queueMicrotask(() => {
					if (toggle.element.isConnected && this.focusedKey === key) {
						this.focusedKey = null;
					}
				});
			},
		}, style);
		this.labelToggle(toggle, tracked);
		toggle.setPressed(this.eliminated.has(key));
		return toggle;
	}

	private toggleElimination(key: string): void {
		const tracked = this.choices.get(key);
		if (!tracked) return;

		if (this.eliminated.has(key)) {
			// Where elimination is unavailable, as in evaluate mode, so is restoring.
			if (!tracked.target.canEliminate()) return;
			const focused =
				tracked.toggle?.element.contains(document.activeElement) ?? false;
			this.restoreChoice(key);
			// With the tool off, the restored choice's toggle leaves the layout;
			// focus goes to the choice instead of the page.
			if (focused && !this.active) focusChoice(tracked);
		} else {
			if (!tracked.target.canEliminate()) {
				console.warn(
					"Cannot eliminate this choice (already selected or in evaluate mode)",
				);
				return;
			}
			if (!this.applyElimination(key, tracked)) {
				console.error("Failed to eliminate the choice: its content is detached");
				return;
			}
		}

		this.saveState(tracked.group);
	}

	/**
	 * Strike a choice through and make it non-selectable, or keep it concealed
	 * where `isShown` does not hold. Returns false when it is selected or its
	 * content is detached. `block` is false only when the choice's element
	 * already holds it eliminated: its block and its announcement.
	 */
	private applyElimination(
		key: string,
		tracked: TrackedChoice,
		block = true,
	): boolean {
		// Never strike a currently-selected choice.
		if (tracked.target.isSelected()) return false;
		const shown = this.isShown(tracked);
		if (shown ? !this.paint(tracked) : !tracked.target.content.isConnected) {
			return false;
		}
		this.eliminated.add(key);
		if (shown) {
			this.concealed.delete(key);
			markEliminated(tracked.target, this.chrome(), block);
			// A student must not be able to select an answer they have struck
			// through.
			if (block) tracked.target.setEliminated(true);
		} else {
			this.concealed.add(key);
			if (!block) {
				clearEliminated(tracked.target);
				if (!this.modeBlocked.has(key)) tracked.target.setEliminated(false);
			}
		}

		tracked.toggle?.setPressed(true);

		// A struck choice always keeps a visible button (even when the feature
		// is toggled off) so it can be undone.
		this.updateButtonVisibility(key);
		return true;
	}

	/** Paints a choice eliminated; false when its content is detached. */
	private paint(tracked: TrackedChoice): boolean {
		const { container, content } = tracked.target;
		if (!content.isConnected) return false;
		const range = document.createRange();
		range.selectNodeContents(content);
		this.strategy.apply(tracked.strategyKey, { range, container, content });
		return true;
	}

	private restoreChoice(key: string): void {
		const tracked = this.choices.get(key);
		this.eliminated.delete(key);
		const concealed = this.concealed.delete(key);
		if (!tracked) return;

		if (!concealed) {
			this.strategy.remove(tracked.strategyKey);
			clearEliminated(tracked.target);
			// Re-enable selection now that the choice is no longer struck through,
			// unless the masking mode blocks it.
			if (!this.modeBlocked.has(key)) tracked.target.setEliminated(false);
		}

		tracked.toggle?.setPressed(false);

		// No longer struck: re-apply the visibility rule (hidden when the
		// feature is off, or when the choice is selected).
		this.updateButtonVisibility(key);
	}

	/**
	 * Reset all eliminations for the current question
	 */
	resetAll(): void {
		if (this.eliminated.size === 0) return;
		const groups = new Set<string>();
		for (const key of Array.from(this.eliminated)) {
			const group = this.choices.get(key)?.group;
			if (group !== undefined) groups.add(group);
			this.restoreChoice(key);
		}
		for (const group of groups) this.saveState(group);
	}

	/**
	 * Get count of eliminated choices for the current question
	 */
	getEliminatedCount(): number {
		return this.eliminated.size;
	}

	/**
	 * Limit toggles to the choices of these PIE elements, by model id; `null`
	 * gives every element's choices one. Takes effect at the next
	 * initialization.
	 */
	setElementIds(elementIds: readonly string[] | null): void {
		this.elementIds = elementIds ? new Set(elementIds) : null;
	}

	/**
	 * Persist eliminations in the toolkit's element tool state store.
	 * @param store The element tool state store
	 * @param elementStateKeys Store key per PIE element, by model id
	 */
	setStoreIntegration(
		store: EliminatorStateStore | null,
		elementStateKeys: ElementStateKeys,
	): void {
		this.store = store;
		this.elementStateKeys = elementStateKeys;
	}

	/**
	 * Save one element's eliminations to the store
	 */
	private saveState(group: string): void {
		if (!this.store || !Object.hasOwn(this.elementStateKeys, group)) return;

		const eliminatedChoices: string[] = [];
		for (const key of this.eliminated) {
			const tracked = this.choices.get(key);
			if (tracked?.group === group) eliminatedChoices.push(tracked.choiceId);
		}
		this.store.setState(this.elementStateKeys[group], STATE_TOOL_ID, {
			eliminatedChoices,
		});
	}

	/**
	 * Eliminated choice ids per keyed element among `groups`, read from the
	 * store. Empty when restoration is off or there is no store.
	 */
	private readPersistedEliminations(
		groups: Iterable<string>,
	): Map<string, Set<string>> {
		const persisted = new Map<string, Set<string>>();
		if (!this.store || !this.shouldRestoreState) return persisted;
		for (const group of groups) {
			if (persisted.has(group) || !Object.hasOwn(this.elementStateKeys, group))
				continue;
			try {
				const state = this.store.getState(
					this.elementStateKeys[group],
					STATE_TOOL_ID,
				) as { eliminatedChoices?: unknown } | undefined | null;
				const ids = Array.isArray(state?.eliminatedChoices)
					? state.eliminatedChoices.filter(
							(id): id is string => typeof id === "string",
						)
					: [];
				persisted.set(group, new Set(ids));
			} catch (error) {
				console.error("Failed to restore eliminator state:", error);
			}
		}
		return persisted;
	}

	/**
	 * Re-enable selection for every eliminated choice, before `destroy` forgets
	 * them, so no input is left disabled.
	 */
	private restoreAllSelectable(): void {
		for (const key of new Set([...this.eliminated, ...this.modeBlocked])) {
			const tracked = this.choices.get(key);
			tracked?.target.setEliminated(false);
		}
		this.modeBlocked.clear();
		this.syncModeOwners(false);
	}

	/**
	 * Remove every elimination's paint and mark. Selection is restored
	 * separately, by `restoreAllSelectable`.
	 */
	private clearAllEliminations(): void {
		for (const key of this.eliminated) {
			const tracked = this.choices.get(key);
			if (tracked && !this.concealed.has(key)) clearEliminated(tracked.target);
		}
		this.strategy.clearAll();
		this.eliminated.clear();
		this.concealed.clear();
	}

	/**
	 * The single rule for a choice's toggle:
	 * - A struck-through choice always keeps its toggle (so it can be undone),
	 *   even when the feature is toggled off, except in the masking mode, where
	 *   it is restored only with the mode on, and never while it is concealed.
	 * - When the feature is off, a non-struck choice's toggle leaves the layout.
	 * - When the feature is on, a non-struck choice hides its toggle while it
	 *   is selected (a selected answer must not be eliminable), keeping its
	 *   space so the choice does not reflow.
	 * - A non-struck choice that cannot be eliminated otherwise, as in evaluate
	 *   mode or a disabled element, has no toggle to offer, in the layout or the
	 *   tab order. A struck one keeps its toggle there, disabled.
	 */
	private toggleVisibility(
		key: string,
		tracked: TrackedChoice,
	): "shown" | "reserved" | "removed" {
		if (this.eliminated.has(key)) {
			if (this.interaction !== "masking") return "shown";
			return this.active && !this.concealed.has(key) ? "shown" : "removed";
		}
		if (!this.active) return "removed";
		if (tracked.target.isSelected()) return "reserved";
		return tracked.target.canEliminate() ? "shown" : "removed";
	}

	/**
	 * Re-apply the visibility rule to a single choice's toggle.
	 */
	private updateButtonVisibility(key: string): void {
		const tracked = this.choices.get(key);
		if (!tracked) return;
		const visibility = this.toggleVisibility(key, tracked);
		if (!tracked.toggle) {
			// Created when first offered, so a question tracked with the tool off
			// takes no toggle it never shows; mounting applies the visibility.
			if (visibility === "removed") return;
			const toggle = this.createToggle(key, tracked);
			tracked.toggle = toggle;
			this.mountToggle(toggle, tracked);
			return;
		}
		const enabled = !this.eliminated.has(key) || tracked.target.canEliminate();
		tracked.toggle.setVisibility(visibility);
		tracked.toggle.setEnabled(enabled);
		const { container } = tracked.target;
		const host = container.getAttribute(COVER_HOST_ATTR);
		if (host?.startsWith("inline")) {
			const live = visibility === "shown" && enabled ? "inline" : "inline-off";
			if (host !== live) container.setAttribute(COVER_HOST_ATTR, live);
		}
	}

	/**
	 * Re-evaluate button visibility for every tracked choice. Driven by live
	 * selection changes and by toggling the feature on/off. A legacy element
	 * re-rendering its inputs, as on a mode change, lifts their block, so a
	 * struck legacy choice is blocked again; a declaring element holds its own.
	 */
	private refreshSelectionState(): void {
		this.refreshAvailability();
		this.syncConcealment();
		for (const [key, tracked] of this.choices) {
			if (
				!tracked.owner &&
				(this.blocksAsEliminated(key) || this.modeBlocked.has(key))
			) {
				tracked.target.setEliminated(true);
			}
			this.updateButtonVisibility(key);
		}
	}

	private hasDetachedChoice(): boolean {
		for (const { target } of this.choices.values()) {
			if (!target.container.isConnected) return true;
		}
		return false;
	}

	/**
	 * Track the choices under the question root again and reconcile their
	 * eliminations, as the tool turns on, as an element replaces a choice's
	 * markup (one rendering from an HTML string does on every change), or as an
	 * element renders choices after the tool turned on.
	 *
	 * A choice in the markup already tracked, from the same element, keeps its
	 * toggle, paint and block as they are. A replaced choice takes a new toggle,
	 * and its elimination carries over by choice id: the element that supplied
	 * it still holds it eliminated and is not asked again, so an element that
	 * re-renders on every `setEliminated` cannot loop; a new element instance,
	 * or a legacy choice, is. A choice no longer supplied is restored in its
	 * element. Focus on a replaced toggle moves to its replacement.
	 *
	 * Keyed elements restore from the store: under `"store"` every one, under
	 * `"new"` only those not tracked before. The rest keep what this core holds.
	 * Nothing is saved: the store records the learner's toggles.
	 */
	private retrack(questionRoot: HTMLElement, restore: "store" | "new"): void {
		const previous = this.choices;
		// What the elements that supplied them hold: a concealed choice is
		// neither blocked nor announced.
		const held = new Set(
			Array.from(this.eliminated).filter((key) => !this.concealed.has(key)),
		);
		const remembered = new Set(this.eliminated);
		const focusedKey = this.focusedKey;
		const focusedToggle =
			focusedKey === null ? null : (previous.get(focusedKey)?.toggle ?? null);

		const next = new Map<string, TrackedChoice>();
		for (const found of findChoiceTargets(questionRoot)) {
			// A tracked detached container sends every mutation to a rescan, which
			// mounts toggles, which mutates: the rescan would never settle.
			if (!found.target.container.isConnected) continue;
			if (!this.isEligible(found, questionRoot)) continue;
			const group = this.resolveGroup(found, questionRoot);
			const key = this.trackingKey(group, found.target.id);
			if (next.has(key)) continue;
			const before = previous.get(key);
			if (before && isSameChoice(before, found)) {
				const relabel =
					labelWithoutAnnouncement(before.target) !==
					labelWithoutAnnouncement(found.target);
				// The latest target: an element's callbacks may close over a render.
				before.target = found.target;
				if (relabel && before.toggle) this.labelToggle(before.toggle, before);
				next.set(key, before);
				continue;
			}
			next.set(key, {
				choiceId: found.target.id,
				group,
				strategyKey: this.strategyKeyFor(key),
				target: found.target,
				owner: found.owner,
				toggle: null,
			});
		}

		const trackedGroups = new Set(
			Array.from(previous.values(), ({ group }) => group),
		);
		const persisted = this.readPersistedEliminations(
			Array.from(next.values(), ({ group }) => group).filter(
				(group) => restore === "store" || !trackedGroups.has(group),
			),
		);
		this.choices = next;

		for (const [key, before] of previous) {
			if (next.get(key) === before) continue;
			before.toggle?.destroy();
			this.releaseCoverHost(before.target.container);
			// The masking mode's block carries over as an elimination does: an
			// element that supplied the replacement still holds it; a new instance
			// or a legacy choice is blocked again below, by `syncModeBlocks`.
			if (this.modeBlocked.delete(key)) {
				const replacement = next.get(key);
				if (replacement && before.owner && replacement.owner === before.owner) {
					this.modeBlocked.add(key);
				} else if (!replacement && !this.blocksAsEliminated(key)) {
					before.target.setEliminated(false);
				}
			}
			if (!this.eliminated.delete(key)) continue;
			const concealed = this.concealed.delete(key);
			const gone = !next.has(key);
			if (concealed) continue;
			this.strategy.remove(before.strategyKey);
			// A replacement's element still holds the announcement, as it holds
			// the block.
			clearEliminated(before.target, gone);
			if (gone) before.target.setEliminated(false);
		}

		for (const [key, tracked] of next) {
			const wanted = persisted.has(tracked.group)
				? persisted.get(tracked.group)?.has(tracked.choiceId) === true
				: remembered.has(key);
			const before = previous.get(key);
			if (before === tracked) {
				const toggle = tracked.toggle;
				if (toggle && toggle.element.parentElement !== tracked.target.container) {
					this.mountToggle(toggle, tracked);
				}
				if (this.eliminated.has(key) === wanted) {
					this.updateButtonVisibility(key);
				} else if (wanted) {
					this.applyElimination(key, tracked);
				} else {
					this.restoreChoice(key);
				}
				continue;
			}
			this.updateButtonVisibility(key);
			const ownerHolds =
				held.has(key) && !!before?.owner && before.owner === tracked.owner;
			if (wanted && this.applyElimination(key, tracked, !ownerHolds)) continue;
			if (ownerHolds) {
				clearEliminated(tracked.target);
				if (!this.modeBlocked.has(key)) tracked.target.setEliminated(false);
			}
		}

		this.refreshAvailability();
		this.syncConcealment();
		this.syncModeBlocks();

		if (focusedKey !== null) {
			const toggle = this.choices.get(focusedKey)?.toggle;
			const active = document.activeElement;
			if (
				toggle &&
				toggle !== focusedToggle &&
				(active === null || active === document.body)
			) {
				toggle.focus();
			}
		}
	}

	/**
	 * Schedule a selection refresh on the next frame. Deliberately does NOT
	 * cancel-and-reschedule: a burst of mutations coalesces into one pending
	 * refresh, and mutations in later frames each get their own refresh, so a
	 * multi-render commit settles instead of being starved by continuous
	 * churn (e.g. ripple animations). A structural or naming change among them
	 * first rescans, finding choices the element has rendered since and names
	 * that have changed; the strategy then lays its marks out again.
	 */
	private scheduleSelectionRefresh(): void {
		if (this.selectionRefreshFrame !== null) return;
		this.selectionRefreshFrame = requestAnimationFrame(() => {
			this.selectionRefreshFrame = null;
			const questionRoot = this.questionRoot;
			if (this.rescanNeeded && questionRoot) {
				this.rescanNeeded = false;
				this.retrack(questionRoot, "new");
			}
			this.refreshSelectionState();
			// The element's changes may have moved the struck content.
			this.strategy.relayout?.();
		});
	}

	/**
	 * Track live selection changes on the question root so button visibility
	 * follows the selection even when no full re-render occurs.
	 *
	 * Controlled widgets (PIE multiple-choice) update the input's `checked`
	 * *property* on their own render — invisible to a MutationObserver and
	 * later than the native `change` event — so we observe every DOM change
	 * the widget makes (childList + attributes) and re-read on the next frame,
	 * by which point the property has settled. Changes to the nodes the
	 * eliminator added are ignored, so the refresh cannot loop.
	 */
	private attachSelectionListener(questionRoot: HTMLElement): void {
		this.detachSelectionListener();
		this.questionRoot = questionRoot;

		this.selectionChangeHandler = () => this.scheduleSelectionRefresh();
		questionRoot.addEventListener("change", this.selectionChangeHandler);

		if (typeof MutationObserver !== "undefined") {
			this.selectionObserver = new MutationObserver((records) => {
				const relevant = records.filter((record) => !isOwned(record.target));
				if (relevant.length === 0) return;
				// Rescanned at once, before paint, so replaced choices never show
				// without their toggles and a focused toggle's successor takes focus.
				if (this.hasDetachedChoice()) {
					this.retrack(questionRoot, "new");
					return;
				}
				if (relevant.some(callsForRescan)) {
					this.rescanNeeded = true;
				}
				this.scheduleSelectionRefresh();
			});
			this.selectionObserver.observe(questionRoot, {
				subtree: true,
				childList: true,
				attributes: true,
			});
		}
	}

	private detachSelectionListener(): void {
		if (this.selectionRefreshFrame !== null) {
			cancelAnimationFrame(this.selectionRefreshFrame);
			this.selectionRefreshFrame = null;
		}
		this.rescanNeeded = false;
		if (this.selectionObserver) {
			this.selectionObserver.disconnect();
			this.selectionObserver = null;
		}
		if (this.questionRoot && this.selectionChangeHandler) {
			this.questionRoot.removeEventListener(
				"change",
				this.selectionChangeHandler,
			);
		}
		this.questionRoot = null;
		this.selectionChangeHandler = null;
	}

	private cleanupButtons(): void {
		this.detachSelectionListener();
		this.focusedKey = null;

		for (const { toggle, target } of this.choices.values()) {
			toggle?.destroy();
			this.releaseCoverHost(target.container);
		}
		this.choices.clear();
	}

	/**
	 * Enable state restoration from the element tool state store
	 */
	enableStateRestoration(): void {
		this.shouldRestoreState = true;
	}

	/**
	 * Disable state restoration from the element tool state store
	 */
	disableStateRestoration(): void {
		this.shouldRestoreState = false;
	}

	/**
	 * Turn the feature off at the question level.
	 *
	 * Struck-through choices stay struck: their strikethrough, their disabled
	 * (non-selectable) input, and a visible/usable eliminate button all remain
	 * so the student can still undo them. Only the eliminate buttons for
	 * choices that are NOT struck through are hidden. Nothing is destroyed, so
	 * toggling the feature back on simply re-reveals the hidden buttons. The
	 * masking mode ends: the other choices become selectable again, and the
	 * struck ones lose their buttons until it is back on.
	 */
	cleanup(): void {
		this.active = false;
		this.syncModeBlocks();
		this.refreshSelectionState();
	}

	/**
	 * Destroy and cleanup
	 */
	destroy(): void {
		this.restoreAllSelectable();
		this.clearAllEliminations();
		this.cleanupButtons();
		this.strategy.destroy();
	}
}

function createStrategy(type: string): EliminationStrategy {
	switch (type) {
		case "mask":
			return new MaskStrategy();
		case "cross":
			return new CrossStrategy();
		case "hatch":
			return new HatchStrategy();
		default:
			return new StrikethroughStrategy();
	}
}

/** Whether a found choice is the tracked one, in the same markup. */
function isSameChoice(tracked: TrackedChoice, found: FoundChoice): boolean {
	return (
		tracked.owner === found.owner &&
		tracked.target.container === found.target.container &&
		tracked.target.content === found.target.content
	);
}

/**
 * Whether a record may have brought or replaced a choice, or changed what a
 * choice is named: the toolkit labels math inside a control with its speech
 * once SRE answers, after the toggle is named.
 */
function callsForRescan(record: MutationRecord): boolean {
	if (record.type === "attributes") {
		return NAMING_ATTRIBUTES.has(record.attributeName ?? "");
	}
	return changesElementStructure(record);
}

/** Whether a record adds or removes a node that is not the eliminator's. */
function changesElementStructure(record: MutationRecord): boolean {
	if (record.type !== "childList") return false;
	for (const nodes of [record.addedNodes, record.removedNodes]) {
		for (const node of nodes) {
			if (!isOwned(node)) return true;
		}
	}
	return false;
}

const FOCUSABLE =
	'input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

/**
 * Moves focus to a choice's first focusable control outside its toggle. An
 * element lifting its block on the next render gets one frame, unless focus
 * has gone elsewhere by then.
 */
function focusChoice({ target, toggle }: TrackedChoice): void {
	const focus = (): boolean => {
		const { container } = target;
		const candidates = [
			...(container.matches(FOCUSABLE) ? [container] : []),
			...container.querySelectorAll<HTMLElement>(FOCUSABLE),
		];
		const control = candidates.find(
			(candidate) => !toggle?.element.contains(candidate),
		);
		control?.focus({ preventScroll: true });
		return !!control && document.activeElement === control;
	};
	if (focus()) return;
	requestAnimationFrame(() => {
		const active = document.activeElement;
		if (!active || active === document.body || toggle?.element.contains(active)) {
			focus();
		}
	});
}
