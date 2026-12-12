/**
 * The floating window the debug and inspection panels share: a draggable,
 * resizable panel with minimize and close controls, raised above the other
 * panels when it is pressed. Svelte source, resolved through
 * `svelte-source-aliases.ts`, so each panel compiles it into its own bundle.
 */
export { default as SharedFloatingPanel } from "./SharedFloatingPanel.svelte";
export { default as PanelWindowControls } from "./PanelWindowControls.svelte";
export { default as PanelResizeHandle } from "./PanelResizeHandle.svelte";
export {
	claimNextFloatingPanelZIndex,
	computePanelSizeFromViewport,
	createFloatingPanelPointerController,
	PANEL_MIN_ON_SCREEN_HEIGHT,
	type FloatingPanelPointerController,
	type FloatingPanelState,
	type FloatingPanelViewportSizing,
} from "./floating-panel.js";
