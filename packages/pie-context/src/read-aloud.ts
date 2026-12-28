import { createContext } from "./types.js";

/**
 * What the player's read-aloud can read, for the PIE elements inside it to
 * choose markup it does not lose.
 *
 * The assessment toolkit answers for every element inside it. A host without
 * the toolkit can answer from any element around the player, and then vouches
 * for whatever reads its page aloud. An element requests it with
 * `subscribe: true`; an unanswered request, or an absent field, leaves the
 * ability unknown, and the element keeps markup every version reads. A pinned element meets older and
 * newer players alike, so this is asked and never inferred from a version.
 *
 * Fields are added, never removed or redefined, because pinned element
 * versions keep reading the shape they shipped with.
 */
export interface ReadAloudContextValue {
	/**
	 * Text hidden with `aria-hidden="true"` is read when the same element
	 * carries `data-tts-read`. An element that names a control with
	 * `aria-label` can then hide the label it shows.
	 */
	readsMarkedHiddenText?: boolean;
}

/**
 * `Symbol.for`, so every element's bundled copy of this package requests the
 * same key the player provides.
 */
export const readAloudContext = createContext<ReadAloudContextValue>(
	Symbol.for("pie.readAloud"),
);
