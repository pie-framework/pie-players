/**
 * Item session control vocabulary.
 *
 * A **Try** is one submitted-for-checking pass over a single item. It is not
 * `TestAttemptSession` (the assessment administration) and not
 * `TestAttemptItemSession.attemptCount` (a count of distinct PIE session ids for
 * an item). Both of those already own the word "attempt" in this codebase, at
 * two different scopes, which is why this contract does not use it.
 *
 * See `docs/prds/item-session-control-contract.md` for the ratified contract and
 * its QTI 3 mapping.
 */

/** How many Tries a learner gets on one item. */
export type TryLimit = number | "unlimited";

/**
 * What the learner sees after a Try.
 *
 * PIE does not render feedback — it selects the render mode the element already
 * implements. `"correctness"` projects `role: "student"` with
 * `revealCorrectResponse: false`, which asks the element to mark the learner's
 * own response and withhold the correct one. `"solution"` projects
 * `role: "instructor"`, the element convention for also revealing the authored
 * correct response.
 */
export type FeedbackReveal = "none" | "correctness" | "solution";

/** When a reveal happens: after every Try, or only once Tries are spent. */
export type FeedbackRevealTiming = "on-try" | "on-final-try";

/**
 * Authored policy. Lives on `AssessmentSection.itemSessionControl` as the section
 * default and on `AssessmentItemRef.itemSessionControl` as a per-item override.
 */
export interface ItemSessionControlPolicy {
	/**
	 * Absent or `false` leaves delivery exactly as it is without this contract:
	 * no control, no projection, no state.
	 */
	enabled?: boolean;
	/** Default 1. */
	maxTries?: TryLimit;
	/** Default `"correctness"`. */
	feedback?: FeedbackReveal;
	/** Default `"on-try"`. */
	revealOn?: FeedbackRevealTiming;
}

/** The policy after built-in defaults, section, and item ref are merged. */
export interface ResolvedItemSessionControlPolicy {
	enabled: boolean;
	maxTries: TryLimit;
	feedback: FeedbackReveal;
	revealOn: FeedbackRevealTiming;
}

/**
 * `"unknown"` is the honest state for an item no loaded controller can score —
 * one holding a rubric element, or one whose element bundle exposes no
 * `outcome`. It is never collapsed into `"incorrect"`.
 */
export type TryCorrectness =
	| "correct"
	| "partial"
	| "incorrect"
	| "unknown";

/**
 * The subset of an element outcome that aggregation reads. `OutcomeResponse` is
 * assignable to this; the structural type keeps this module free of a
 * dependency on the entity types, which import policy types from here.
 */
export interface ScoredElementOutcome {
	score?: number;
	max?: number;
	[key: string]: unknown;
}

/** The recorded result of one Try. */
export interface TryOutcome {
	correctness: TryCorrectness;
	points?: number;
	max?: number;
	scoredElementCount: number;
	totalElementCount: number;
	/**
	 * The per-element outcomes the aggregate was derived from, for a host that
	 * renders its own feedback instead of the element's evaluate-mode rendering.
	 *
	 * Element-shaped and unvalidated beyond "an object" — each entry carries
	 * whatever that element's controller returned, keyed to a model by its own
	 * `id`. Empty slots (`provideScore()` leaves one per model with no element or
	 * controller) are dropped; `totalElementCount` still counts them.
	 *
	 * A trade: this persists inside the session slice, so a snapshot grows by
	 * whatever the elements put in their outcomes — some include a scoring trace.
	 */
	elementOutcomes?: ScoredElementOutcome[];
}

/** Per-item delivery state. Persisted; see `TrySectionSlice`. */
export interface ItemTryState {
	version: 1;
	itemIdentifier: string;
	tryCount: number;
	/**
	 * Whether feedback is on screen right now. Live delivery state rather than a
	 * fact about the response: it distinguishes "checked, feedback shown,
	 * editing locked" from "editable again after a retry", and it persists so a
	 * reload restores the screen the learner left.
	 */
	revealed: boolean;
	lastOutcome?: TryOutcome;
	/** 1-based Try on which the item first scored full credit. Never overwritten. */
	firstCorrectTry?: number;
	/**
	 * Reveal level in force for this item, when a host forced the reveal rather
	 * than the learner earning it. Overrides the policy's `feedback` for the env
	 * projection only — the policy still decides Tries.
	 *
	 * Set by `revealItemFeedback`, cleared by `hideItemFeedback` and by a
	 * learner retry, so a teacher-driven "show the answer" does not silently
	 * upgrade every later reveal on that item.
	 */
	revealOverride?: FeedbackReveal;
}

/** The persisted slice, carried on `SectionControllerSessionState.tries`. */
export interface TrySectionSlice {
	version: 1;
	items: Record<string, ItemTryState>;
}

/** Projected over the section env for one revealed item. */
export interface FeedbackEnvOverride {
	mode: "evaluate";
	role: "student" | "instructor";
	/**
	 * Optional, like every member this contract adds, but item session control
	 * always sets it, so a value the host put on its own env cannot leak through.
	 * `false` under `"correctness"`: an element that honours it marks the
	 * learner's own response and shows nothing of the correct one, and an older
	 * element ignores it. `true` under `"solution"`, which reveals the key.
	 */
	revealCorrectResponse?: boolean;
}

/**
 * What a rendering component needs, derived once so no component reimplements
 * the predicate. Carries no copy — wording belongs to the rendering package.
 */
export interface ItemTryView {
	enabled: boolean;
	tryCount: number;
	triesRemaining: number | "unlimited";
	canCheck: boolean;
	canRetry: boolean;
	revealed: boolean;
	envOverride?: FeedbackEnvOverride;
	lastOutcome?: TryOutcome;
}

/** Section rollup over Try outcomes. */
export interface MasteryRollup {
	version: 1;
	totalItems: number;
	/**
	 * Items not known to be unscorable — total minus those whose last outcome
	 * was `"unknown"`. An untried item counts here: nothing yet says it cannot
	 * be scored.
	 */
	scorableItems: number;
	masteredItems: number;
	triedItems: number;
	/** Mean `firstCorrectTry` across mastered items. */
	averageTriesToMastery?: number;
	complete: boolean;
}

/** The composition-model projection layouts read. */
export interface TrySectionProjection {
	version: 1;
	enabled: boolean;
	policies: Record<string, ResolvedItemSessionControlPolicy>;
	states: Record<string, ItemTryState>;
	mastery: MasteryRollup;
}

/** The two learner actions a rendering component can request. */
export type TryAction = "check" | "retry";
