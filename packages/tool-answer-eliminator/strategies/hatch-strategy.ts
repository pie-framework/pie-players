import type {
	EliminationStrategy,
	EliminationTarget,
} from "./elimination-strategy.js";

const HATCH_CLASS = "pie-answer-eliminator-hatched";

/**
 * A hatched box over the whole choice, its text greyed by the dim every
 * strategy shares: the look of a masking mode. A class on the container does
 * it, so the hatch spans the choice's control and text alike.
 */
export class HatchStrategy implements EliminationStrategy {
	readonly name = "hatch";

	private hatched = new Map<string, HTMLElement>();

	initialize(): void {}

	destroy(): void {
		this.clearAll();
	}

	apply(choiceId: string, { container }: EliminationTarget): void {
		this.remove(choiceId);
		container.classList.add(HATCH_CLASS);
		this.hatched.set(choiceId, container);
	}

	remove(choiceId: string): void {
		this.hatched.get(choiceId)?.classList.remove(HATCH_CLASS);
		this.hatched.delete(choiceId);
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
