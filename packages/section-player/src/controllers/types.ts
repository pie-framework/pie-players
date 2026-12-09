import type { TestAttemptSession } from "@pie-players/pie-assessment-toolkit";
import type {
	ItemSessionUpdateIntent,
	SessionCommitReason,
} from "@pie-players/pie-players-shared";
import type {
	AssessmentItemRef,
	AssessmentSection,
	ItemEntity,
	PassageEntity,
	RubricBlock,
} from "@pie-players/pie-players-shared";
import type {
	ConfigContainerEntity,
	ItemSettings,
} from "@pie-players/pie-players-shared/types";
import type {
	ItemSessionControlPolicy,
	TrySectionProjection,
} from "@pie-players/pie-players-shared/item-session-control";
import type { TimedMediaSectionProjection } from "@pie-players/pie-players-shared/timed-media";
import type {
	SectionControllerEvent,
	SectionControllerLoadedRenderable,
	SectionControllerSessionState,
} from "./toolkit-section-contracts.js";

export type SectionView =
	| "candidate"
	| "scorer"
	| "author"
	| "proctor"
	| "testConstructor"
	| "tutor";

export interface SectionContentModel {
	passages: PassageEntity[];
	items: ItemEntity[];
	rubricBlocks: RubricBlock[];
	instructions: RubricBlock[];
	renderables: SectionRenderable[];
	adapterItemRefs: Array<{
		identifier: string;
		item: {
			id?: string;
			identifier?: string;
		};
		/**
		 * The item ref's item session control override, carried through because this
		 * projection is where the canonical identifier is decided. Resolving
		 * policy from the raw `assessmentItemRefs` instead would mean recomputing
		 * that identifier, and two implementations of one mapping.
		 */
		itemSessionControl?: ItemSessionControlPolicy;
		/** The item ref's policy settings, carried for the same reason. */
		settings?: ItemSettings;
	}>;
	/**
	 * How an authored `timedMedia.stimulusRef` resolves to a renderable.
	 *
	 * Keyed by every spelling a section may reference the stimulus under — the
	 * rubric block identifier, the authored passage id, and the normalized id —
	 * mapping to the normalized passage id the renderables carry. Empty for a
	 * section with no stimulus rubric block, which is what makes an unresolvable
	 * `stimulusRef` detectable rather than silently cue-less.
	 */
	stimulusRenderableIdsByRef: Record<string, string>;
}

export type SectionRenderableFlavor = "item" | "passage" | "rubric";

export interface SectionRenderable {
	flavor: SectionRenderableFlavor;
	entity: ConfigContainerEntity;
}

export interface SectionControllerInput {
	section: AssessmentSection | null;
	view: SectionView;
	assessmentId: string;
	sectionId: string;
}

export interface SectionViewModel extends SectionContentModel {
	currentItemIndex: number;
	/**
	 * Rendering/pagination hint derived from the QTI 3
	 * `qti-assessment-section@keep-together` property. When `true`, a section's
	 * items are intended to be rendered together (not split across pages).
	 *
	 * This is a PURE rendering hint: it does NOT disable item-level navigation,
	 * current-item tracking, or `item-selected` events. Layouts MAY branch on
	 * this to enable page-mode-only affordances (e.g., scroll-current-into-view),
	 * but the controller continues to surface `currentItem`, `canNext`,
	 * `canPrevious`, and navigation events exactly as in paginated mode.
	 */
	isPageMode: boolean;
}

export interface SectionCompositionModel {
	section: AssessmentSection | null;
	assessmentItemRefs: AssessmentItemRef[];
	passages: PassageEntity[];
	items: ItemEntity[];
	rubricBlocks: RubricBlock[];
	instructions: RubricBlock[];
	renderables: SectionRenderable[];
	currentItemIndex: number;
	currentItem: ItemEntity | null;
	/**
	 * Rendering/pagination hint derived from `keepTogether`. Purely informational
	 * for composition snapshots — see `SectionViewModel.isPageMode` for the full
	 * contract.
	 */
	isPageMode: boolean;
	itemSessionsByItemId: Record<string, unknown>;
	testAttemptSession: TestAttemptSession | null;
	itemViewModels: SectionCanonicalItemViewModel[];
	/**
	 * Item session control projection, keyed by canonical item id. Absent reads
	 * exactly as `null`: no item in the section enables item session control, which is
	 * every section authored without an `itemSessionControl` policy. Optional so anything
	 * else assembling this model — a host layout, a test double — omits the
	 * field instead of declaring a feature it does not use.
	 *
	 * Layouts read it from here rather than calling the controller: the runtime
	 * republishes the composition model on every controller event, so a recorded
	 * Try reaches the cards through the channel that already exists.
	 */
	tries?: TrySectionProjection | null;
	/**
	 * Timed-media projection: cues, enforcement, which items a cue has revealed,
	 * and the gate holding playback. `null` for every section that is not timed
	 * media, and for one whose `timedMedia` failed validation — a layout that reads
	 * `null` renders exactly as it does today, which is what keeps the addition
	 * invisible to existing content.
	 */
	timedMedia?: TimedMediaSectionProjection | null;
}

export interface SectionCanonicalItemViewModel {
	item: ItemEntity;
	itemId: string;
	canonicalItemId: string;
	index: number;
	isCurrent: boolean;
	session: unknown;
	/**
	 * The item ref's policy settings, which the item's scope registers; they
	 * govern the item's own toolbar.
	 */
	settings?: ItemSettings;
}

export interface SessionChangedResult {
	testAttemptSession: TestAttemptSession;
	itemSessions: Record<string, any>;
	sessionState: SectionControllerSessionState;
	eventDetail: {
		itemId: string;
		session: unknown;
		intent?: ItemSessionUpdateIntent;
		complete?: boolean;
		component?: string;
		elementId?: string;
		sessionCommitReason?: SessionCommitReason;
		timestamp: number;
	};
}

export interface NavigationResult {
	nextIndex: number;
	// Intra-section item navigation event detail (not section-to-section routing).
	eventDetail: {
		previousItemId: string;
		currentItemId: string;
		itemIndex: number;
		totalItems: number;
		timestamp: number;
		/** Human-readable label for the destination item, derived from item.title. Used by aria-live announcements and host focus policies. */
		itemLabel?: string;
	};
	testAttemptSession: TestAttemptSession;
}

export interface SectionNavigationState {
	currentIndex: number;
	totalItems: number;
	canNext: boolean;
	canPrevious: boolean;
	isLoading: boolean;
}

/** A renderable's kind, as `content-loaded` and `section-error` report it. */
export type SectionContentKind =
	SectionControllerLoadedRenderable["contentKind"];

/**
 * The controller's events are the toolkit's `SectionControllerEvent`, the union a
 * host's `subscribe` listener receives. These name its members for the code that
 * builds them.
 */
type ControllerEvent<Type extends SectionControllerEvent["type"]> = Extract<
	SectionControllerEvent,
	{ type: Type }
>;

export type ItemSessionDataChangedEvent =
	ControllerEvent<"item-session-data-changed">;
export type ItemSessionMetaChangedEvent =
	ControllerEvent<"item-session-meta-changed">;
export type ItemSelectedEvent = ControllerEvent<"item-selected">;
export type SectionNavigationChangeEvent =
	ControllerEvent<"section-navigation-change">;
export type SectionSessionAppliedEvent =
	ControllerEvent<"section-session-applied">;
export type ContentLoadedEvent = ControllerEvent<"content-loaded">;
export type ItemPlayerErrorEvent = ControllerEvent<"item-player-error">;
export type ItemCompleteChangedEvent = ControllerEvent<"item-complete-changed">;
export type SectionLoadingCompleteEvent =
	ControllerEvent<"section-loading-complete">;
export type SectionItemsCompleteChangedEvent =
	ControllerEvent<"section-items-complete-changed">;
export type SectionErrorEvent = ControllerEvent<"section-error">;
export type ItemTryRecordedEvent = ControllerEvent<"item-try-recorded">;
export type ItemFeedbackRevealChangedEvent =
	ControllerEvent<"item-feedback-reveal-changed">;
export type SectionMasteryChangedEvent =
	ControllerEvent<"section-mastery-changed">;
export type TimedMediaCueChangedEvent =
	ControllerEvent<"timed-media-cue-changed">;
export type TimedMediaAudioStartedEvent =
	ControllerEvent<"timed-media-audio-started">;
export type TimedMediaPolicyDegradedEvent =
	ControllerEvent<"timed-media-policy-degraded">;
export type TimedMediaInvalidEvent = ControllerEvent<"timed-media-invalid">;

export type SectionControllerChangeListener = (
	event: SectionControllerEvent,
) => void;
