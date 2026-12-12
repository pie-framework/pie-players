/**
 * The published types entry, declaring what `index.ts` exports. The components
 * are Svelte, compiled into this bundle, and typed here without Svelte because
 * hosts install none.
 */
export declare const SharedFloatingPanel: any;
export declare const SessionDbPanel: any;
export declare const DebugPanelToggles: any;
export {
	getSectionControllerFromCoordinator,
	isMatchingSectionControllerLifecycleEvent,
	optionalIdsEqual,
	type SectionControllerLifecycleEventLike,
	type SectionControllerKeyLike,
	type ToolkitCoordinatorWithSectionController,
} from "./section-controller.js";
export {
	createSectionControllerSubscriptionManager,
	type SectionControllerSubscriptionHandlers,
} from "./section-controller-subscription.js";
