/**
 * A @dnd-kit draggable inside a PIE element. It is one `:is()` compound, so it
 * composes into larger selectors: `scope ${DND_DRAGGABLE}`,
 * `[role="button"]:not(${DND_DRAGGABLE})`, `:has(${DND_DRAGGABLE})`.
 *
 * `@pie-lib/drag` 5.0.9 leaves @dnd-kit's `aria-roledescription="draggable"` on
 * each draggable; the 5.0.10 prereleases drop it and mark the draggable with
 * `data-dnd-draggable` instead. Element versions built on either can render on
 * one page, so the selector matches both.
 */
export const DND_DRAGGABLE =
	':is([aria-roledescription="draggable"], [data-dnd-draggable])';
