/**
 * The rotate handle and tap controls of a tool placed with
 * `createOverlayPlacement`, and the timing of its live region. Source, resolved
 * through `svelte-source-aliases.ts`, so each tool compiles them into its own
 * bundle.
 */
export {
	createLiveAnnouncer,
	LIVE_ANNOUNCEMENT_MS,
	type LiveAnnouncer,
} from "./live-announcer.js";
export { default as OverlayPlacementControls } from "./OverlayPlacementControls.svelte";
export { default as OverlayRotateHandle } from "./OverlayRotateHandle.svelte";
