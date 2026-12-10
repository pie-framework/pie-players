/**
 * The polite live region of a tool placed over content: what it reads out when
 * the learner moves, turns or resizes the tool. Plain TypeScript, so a tool
 * keeps the region's text in its own state and this owns only the timing.
 */

/** How long an announcement stays in the live region before it clears. */
export const LIVE_ANNOUNCEMENT_MS = 1000;

export interface LiveAnnouncer {
	/**
	 * Puts `message` in the region, replacing what it held, and clears it
	 * `clearAfterMs` later, so the same message reads out again next time.
	 */
	announce(message: string): void;
	/** Cancels a pending clear, for the tool's teardown. */
	dispose(): void;
}

/**
 * One timer for the region, so an earlier announcement's clear cannot blank a
 * later one. `show` receives each message, then `""` when it clears.
 */
export function createLiveAnnouncer(
	show: (text: string) => void,
	clearAfterMs: number = LIVE_ANNOUNCEMENT_MS,
): LiveAnnouncer {
	let timer: ReturnType<typeof setTimeout> | null = null;
	const cancel = () => {
		if (timer !== null) clearTimeout(timer);
		timer = null;
	};
	return {
		announce(message) {
			cancel();
			show(message);
			timer = setTimeout(() => {
				timer = null;
				show("");
			}, clearAfterMs);
		},
		dispose: cancel,
	};
}
