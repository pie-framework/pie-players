/**
 * Store key per PIE element, by the element's model id (which is also its DOM
 * id). A choice persists under the key of the nearest ancestor listed here.
 */
export type ElementStateKeys = Readonly<Record<string, string>>;

/** Inputs shared by the component and its native element declaration. */
export interface AnswerEliminatorProps {
	visible?: boolean;
	/**
	 * How an eliminated choice is painted: `strikethrough` strikes its text and
	 * crosses out its images and math, `cross` draws an X over block content and
	 * a line through inline content, `mask` dims and blurs it, and `hatch` lays
	 * a hatched box over the whole choice with its text greyed.
	 */
	strategy?: 'strikethrough' | 'cross' | 'mask' | 'hatch';
	/**
	 * How the learner eliminates: `toggle` gives each choice its own toggle
	 * beside its control, and `masking` makes the tool a masking mode, where the
	 * whole choice is the toggle and no choice can be selected until the tool
	 * is turned off. In `masking`, an eliminated choice can be restored only with
	 * the tool on. With `alwaysOn` the tool takes `toggle`, since the mode could
	 * never be turned off.
	 */
	interaction?: 'toggle' | 'masking';
	alwaysOn?: boolean;
	elementStateKeys?: ElementStateKeys;
	/**
	 * Model ids of the PIE elements whose choices take a toggle. Unset, every
	 * element's choices do.
	 */
	elementIds?: readonly string[];
}

export type EliminationStrategyName = NonNullable<AnswerEliminatorProps['strategy']>;

export type EliminationInteraction = NonNullable<AnswerEliminatorProps['interaction']>;

/**
 * On the tool element, `false` while the item offers no choice to eliminate,
 * as outside gather mode, and `true` once it does.
 */
export const AVAILABLE_ATTR = "data-available";

/**
 * Dispatched on the tool element, with `{ available }` as its detail, each
 * time `data-available` changes.
 */
export const AVAILABILITY_CHANGE_EVENT =
	"pie-answer-eliminator-availability-change";
