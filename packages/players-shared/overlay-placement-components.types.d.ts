/**
 * The types the tools that place themselves check
 * `src/components/overlay-placement/index.ts` against. Their `rootDir` stops at
 * their own package, so they cannot compile this package's Svelte source.
 */
import type { Component } from "svelte";
import type {
	OverlayPlacementController,
	OverlaySizeControl,
	OverlayTapTarget,
} from "@pie-players/pie-players-shared";
import type { I18nProvider } from "@pie-players/pie-players-shared/i18n/types";

export declare const OverlayRotateHandle: Component<
	{
		controller: OverlayPlacementController;
		classPrefix: string;
	},
	{}
>;

/** `src/components/overlay-placement/live-announcer.ts`; its test checks the two agree. */
export declare const LIVE_ANNOUNCEMENT_MS: number;

export interface LiveAnnouncer {
	announce(message: string): void;
	dispose(): void;
}

export declare function createLiveAnnouncer(
	show: (text: string) => void,
	clearAfterMs?: number,
): LiveAnnouncer;

export declare const OverlayPlacementControls: Component<
	{
		controller: OverlayTapTarget;
		i18n: I18nProvider;
		classPrefix: string;
		sizes?: OverlaySizeControl[];
		element?: HTMLDivElement;
	},
	{},
	"element"
>;
