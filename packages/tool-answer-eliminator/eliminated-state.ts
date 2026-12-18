import type { ChoiceTarget } from "./choice-targets.js";
import { own } from "./owned-nodes.js";

/** Interface-locale wording the eliminated state is announced with. */
export interface EliminationChrome {
	/** Announced after an eliminated choice's label. */
	eliminatedText: string;
	/** Stamps the interface `lang` and `dir` on the announcement. */
	stamp(element: Element): void;
}

/** On the container while the choice is eliminated: the hook hosts style. */
export const ELIMINATED_ATTR = "data-pie-answer-eliminated";
const ANNOUNCEMENT_CLASS = "pie-answer-eliminator-sr-announcement";

type MarkedParts = Pick<
	ChoiceTarget,
	"container" | "content" | "setEliminatedText"
>;

function findAnnouncement(content: Element): Element | null {
	for (const child of content.children) {
		if (child.classList.contains(ANNOUNCEMENT_CLASS)) return child;
	}
	return null;
}

function labelAnnouncement(
	announcement: Element,
	chrome: EliminationChrome,
): void {
	// The leading space separates it from the label text it follows; the stamp's
	// `dir` isolates it from that text's direction. Unchanged text is not
	// rewritten: every write is a mutation the core observes.
	const text = ` ${chrome.eliminatedText}`;
	if (announcement.textContent !== text) announcement.textContent = text;
	chrome.stamp(announcement);
}

/**
 * Marks a choice eliminated, whatever strategy paints it. The container takes
 * the attribute, and the announcement read after the choice's label goes to
 * the element's `setEliminatedText` where it has one, else into the content.
 * The container is never `aria-disabled`: it holds the toggle that restores the
 * choice. The element blocks selection itself, through `setEliminated`.
 * `notify` is false where the element already holds the wording: an element
 * that re-renders from `setEliminatedText` would otherwise never settle.
 */
export function markEliminated(
	{ container, content, setEliminatedText }: MarkedParts,
	chrome: EliminationChrome,
	notify = true,
): void {
	if (container.getAttribute(ELIMINATED_ATTR) !== "true") {
		container.setAttribute(ELIMINATED_ATTR, "true");
	}
	if (setEliminatedText) {
		if (notify) setEliminatedText(chrome.eliminatedText);
		return;
	}
	const existing = findAnnouncement(content);
	if (existing) {
		labelAnnouncement(existing, chrome);
		return;
	}
	const announcement = own(document.createElement("span"));
	announcement.className = ANNOUNCEMENT_CLASS;
	labelAnnouncement(announcement, chrome);
	content.appendChild(announcement);
}

/** Clears the mark; `notify` as `markEliminated` takes it. */
export function clearEliminated(
	{ container, content, setEliminatedText }: MarkedParts,
	notify = true,
): void {
	if (container.hasAttribute(ELIMINATED_ATTR)) {
		container.removeAttribute(ELIMINATED_ATTR);
	}
	if (setEliminatedText) {
		if (notify) setEliminatedText("");
		return;
	}
	findAnnouncement(content)?.remove();
}

/**
 * A choice's label without the announcement this package wrote into its
 * content, which an element naming the choice from that content reads too.
 */
export function labelWithoutAnnouncement({
	label,
	content,
}: Pick<ChoiceTarget, "label" | "content">): string {
	const announced = findAnnouncement(content)?.textContent?.trim();
	const trimmed = label.trimEnd();
	if (!announced || !trimmed.endsWith(announced)) return label;
	return trimmed.slice(0, -announced.length).trimEnd();
}

/**
 * Relabels a marked choice's announcement in place, for a change of locale or
 * interaction.
 */
export function relabelEliminated(
	{ content, setEliminatedText }: MarkedParts,
	chrome: EliminationChrome,
): void {
	if (setEliminatedText) {
		setEliminatedText(chrome.eliminatedText);
		return;
	}
	const announcement = findAnnouncement(content);
	if (announcement) labelAnnouncement(announcement, chrome);
}
