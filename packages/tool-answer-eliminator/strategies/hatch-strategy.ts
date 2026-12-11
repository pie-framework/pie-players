import { TOGGLE_CLASS } from "../choice-toggle.js";
import { own } from "../owned-nodes.js";
import type {
	EliminationStrategy,
	EliminationTarget,
} from "./elimination-strategy.js";

const HATCH_CLASS = "pie-answer-eliminator-hatched";
const INLINE_CLASS = "pie-answer-eliminator-hatched--inline";
const LAYER_CLASS = "pie-answer-eliminator-hatch";

interface Hatched {
	container: HTMLElement;
	/** The layer the theme paints the hatch on; null for an inline container. */
	layer: HTMLElement | null;
	/** The container's inline `position` before the layer positioned it. */
	restorePosition: string | null;
}

/**
 * A hatched box over the whole choice, control and text alike, its text
 * greyed by the dim every strategy shares: the look of a masking mode. The
 * hatch is a layer of its own over the container, since an element may paint
 * an opaque background on the boxes inside it, as legacy multiple choice does
 * on its row. An inline container, such as a token in running text, spans its
 * first line fragment to its last, so it takes the hatch as its background,
 * which paints each fragment.
 */
export class HatchStrategy implements EliminationStrategy {
	readonly name = "hatch";

	private hatched = new Map<string, Hatched>();

	initialize(): void {}

	destroy(): void {
		this.clearAll();
	}

	apply(choiceId: string, { container }: EliminationTarget): void {
		this.remove(choiceId);
		container.classList.add(HATCH_CLASS);
		const { display, position } = getComputedStyle(container);
		if (display === "inline" || display === "contents") {
			container.classList.add(INLINE_CLASS);
			this.hatched.set(choiceId, {
				container,
				layer: null,
				restorePosition: null,
			});
			return;
		}

		// The layer is positioned against the container.
		const restorePosition =
			position === "static" ? container.style.position : null;
		if (restorePosition !== null) container.style.position = "relative";
		const layer = own(document.createElement("span"));
		layer.className = LAYER_CLASS;
		layer.setAttribute("aria-hidden", "true");
		// Layout, not paint, so set here: the layer keeps out of the flow and the
		// pointer's way under any stylesheet, including an older theme.
		layer.style.position = "absolute";
		layer.style.inset = "0";
		layer.style.pointerEvents = "none";
		// Ahead of the toggle, which stays the container's last child.
		container.insertBefore(
			layer,
			container.querySelector(`:scope > .${TOGGLE_CLASS}`),
		);
		this.hatched.set(choiceId, { container, layer, restorePosition });
	}

	remove(choiceId: string): void {
		const hatched = this.hatched.get(choiceId);
		if (!hatched) return;
		this.hatched.delete(choiceId);
		const { container, layer, restorePosition } = hatched;
		container.classList.remove(HATCH_CLASS, INLINE_CLASS);
		layer?.remove();
		if (restorePosition !== null) container.style.position = restorePosition;
	}

	isEliminated(choiceId: string): boolean {
		return this.hatched.has(choiceId);
	}

	clearAll(): void {
		for (const choiceId of this.getEliminatedIds()) this.remove(choiceId);
	}

	getEliminatedIds(): string[] {
		return Array.from(this.hatched.keys());
	}
}
