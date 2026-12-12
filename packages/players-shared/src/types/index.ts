/**
 * The PIE content and assessment model the players share: item, passage and
 * section configs, the QTI-aligned assessment structure, session snapshots,
 * accessibility catalogs and media references, `Env`, the element controller
 * contract and authoring asset events.
 *
 * The `*Entity` shapes mirror content-store records and may be shallower than
 * them. The module depends on nothing beyond this package's own type modules,
 * so front-end and server code can both import it.
 */
import type {
	ItemSessionControlPolicy,
	TrySectionSlice,
} from "../item-session-control/types.js";
import type {
	TimedMediaSectionData,
	TimedMediaSectionSessionSlice,
} from "../timed-media/types.js";
import type {
	AdaptationLink,
	CurriculumStandard,
	LanguagePolicy,
	SkillLevel,
} from "./interchange.js";

export type { ItemSessionControlPolicy };
export type { TimedMediaSectionData };
export type {
	AdaptationLink,
	ContentSubstitution,
	CurriculumStandard,
	LanguagePolicy,
	ServedContentIdentity,
	SkillLevel,
} from "./interchange.js";

export interface BaseEntity {
	id?: string;
	createdAt?: Date;
	updatedAt?: Date;
}

export interface SemVerPrerelease {
	tag: string;
	version: number;
}

export interface SemVer {
	major: number;
	minor: number;
	patch: number;
	prerelease?: SemVerPrerelease;
}

export interface VersionEntity extends BaseEntity {
	baseId: string;
	signature?: string;
	version: SemVer;
}

export interface ConfigElements {
	[key: string]: string;
}

export interface PieModel {
	id: string;
	element: string;
	/**
	 * QTI/APIP-style accessibility catalogs owned by this model's renderable fields
	 * (prompt, choices, feedback, rationale, etc.).
	 */
	accessibilityCatalogs?: AccessibilityCatalog[];

	[key: string]: any;
}

export interface ConfigEntity {
	id?: string;
	markup: string;
	elements: ConfigElements;
	models: PieModel[];
	/** Configure settings for authoring mode. */
	configuration?: Record<string, any>;

	/**
	 * QTI 3.0: Extracted accessibility catalogs from embedded SSML.
	 * Written by SSMLExtractor when a host's preprocessing runs it over content
	 * holding <speak> tags; the players register what this carries.
	 */
	extractedCatalogs?: AccessibilityCatalog[];

	[key: string]: any;
}

export interface ConfigContainerEntity extends BaseEntity {
	config: ConfigEntity;
}

export interface PassageEntity extends VersionEntity, ConfigContainerEntity {
	name: string;
	/**
	 * BCP 47 tag of the content's language (QTI `xml:lang`). The players render
	 * and score it under this language; absent, the section's `env.locale` holds.
	 */
	language?: string;
	/** The source a translated version was adapted from. No player reads it. */
	isAdaptationOf?: AdaptationLink;
	/** QTI/APIP-style accessibility catalogs owned by this passage content. */
	accessibilityCatalogs?: AccessibilityCatalog[];
	/**
	 * Standards and skills the content is aligned to. Absent means no data; `[]`
	 * means the writer states that none applies. No player reads it.
	 */
	curriculumStandards?: CurriculumStandard[];
	/** DOK and Bloom's classifications, on the same terms. No player reads it. */
	skillLevels?: SkillLevel[];
	retired?: boolean;
	published?: boolean;
}

export interface ItemEntity extends VersionEntity, ConfigContainerEntity {
	name?: string;
	/**
	 * BCP 47 tag of the content's language (QTI `xml:lang`). The players render
	 * and score it under this language; absent, the section's `env.locale` holds.
	 */
	language?: string;
	/** The source a translated version was adapted from. No player reads it. */
	isAdaptationOf?: AdaptationLink;
	/**
	 * `null` as well as absent, because importers write it: JSON has no
	 * `undefined`, so an item transformed from another format carries an
	 * explicit `passage: null` for "no passage", and the runtime tests for it.
	 */
	passage?: string | PassageEntity | null;
	/** QTI/APIP-style accessibility catalogs owned by the item root. */
	accessibilityCatalogs?: AccessibilityCatalog[];
	/**
	 * Standards and skills the content is aligned to. Absent means no data; `[]`
	 * means the writer states that none applies. No player reads it.
	 */
	curriculumStandards?: CurriculumStandard[];
	/** DOK and Bloom's classifications, on the same terms. No player reads it. */
	skillLevels?: SkillLevel[];
	/**
	 * Search metadata, as PIE stores it with the item. No player reads it; a host's
	 * tool context resolver can, as `calculatorResolverFromMetadata` does.
	 */
	searchMetaData?: Record<string, unknown>;
	retired?: boolean;
	published?: boolean;
	configuration?: any;
}

/**
 * `baseId` and `version` are optional on an entity a section references. They
 * identify a stored version, which a host building a section from an item
 * config does not have, and no player reads either.
 */
type WithOptionalVersion<T extends VersionEntity> = Omit<
	T,
	"baseId" | "version"
> &
	Partial<Pick<VersionEntity, "baseId" | "version">>;

/**
 * A passage as a section's item references it. `name` is optional on the same
 * ground: the section player reads it only as a fallback for a missing `id`.
 */
export type ReferencedPassageEntity = Omit<
	WithOptionalVersion<PassageEntity>,
	"name"
> & {
	name?: string;
};

/** An item as `AssessmentItemRef.item` references it. */
export type ReferencedItemEntity = Omit<
	WithOptionalVersion<ItemEntity>,
	"passage"
> & {
	passage?: string | ReferencedPassageEntity | null;
};

// ============================================================================
// QTI-aligned assessment model. Structure and names follow QTI 3.0, the
// version this format targets (`qtiVersion`, `contextDeclarations`, `testParts`);
// the shared section and rubric-block shapes remain compatible with their
// QTI 2.x counterparts.
// ============================================================================

/**
 * QTI 3 `qti-rubric-block@view` roles — the complete token set of the QTI 3.0
 * ASI information model (v3p0p1). QTI 3 kebab-cases element names but keeps
 * these camelCase attribute values unchanged from QTI 2.x.
 */
export type RubricBlockView =
	| "author"
	| "candidate"
	| "proctor"
	| "scorer"
	| "testConstructor"
	| "tutor";

export interface RubricBlock {
	identifier?: string;
	/** QTI spec: space-separated list of roles; stored as an array */
	view: RubricBlockView[];
	class?: "stimulus" | "instructions" | "rubric";

	/**
	 * Versioned ID reference to the passage (when class="stimulus").
	 */
	passageVId?: string;

	/**
	 * Embedded passage entity (PIE-native approach).
	 * The passage is rendered using the same ItemPlayer infrastructure as items.
	 * Contains a PIE config with markup, elements, and models.
	 */
	passage?: PassageEntity;

	/**
	 * Simple HTML content string (for basic use cases).
	 * Alternative to the passage entity approach.
	 */
	content?: string;
}

/**
 * QTI-aligned assessment item reference (maps to qti-assessment-item-ref).
 * References an item within a section. The item property contains the resolved
 * ItemEntity with its PIE config.
 */
export interface AssessmentItemRef extends BaseEntity {
	id?: string;
	identifier: string;
	title?: string;
	required?: boolean;

	/**
	 * Item virtual ID - stable identifier for the item across versions
	 */
	itemVId?: string;

	/**
	 * Resolved item entity with PIE config.
	 * This is populated by the client before passing to the player.
	 */
	item?: ReferencedItemEntity;

	/** Item-level settings for tool requirements and customization */
	settings?: ItemSettings;

	/**
	 * Item session control override for this item. Every field overrides the
	 * section's `itemSessionControl` policy independently, which is the order QTI 3 uses
	 * for `qti-item-session-control` on an item ref versus its section.
	 *
	 * See `docs/prds/item-session-control-contract.md`.
	 */
	itemSessionControl?: ItemSessionControlPolicy;
}

export interface AssessmentSection extends BaseEntity {
	id?: string;
	identifier: string;
	title?: string;
	visible?: boolean;
	required?: boolean;
	/**
	 * QTI 3 pagination hint (`qti-assessment-section@keep-together`).
	 *
	 * Indicates that the delivery system SHOULD render this section's items
	 * together rather than splitting them across pages. This is strictly a
	 * rendering/layout hint — it does NOT disable item-level navigation,
	 * current-item tracking, or `item-selected` events in the section player.
	 * Paginated and keep-together sections both support Next/Back,
	 * `getCurrentItem()`, and `item-selected` events.
	 */
	keepTogether?: boolean;

	sections?: AssessmentSection[];

	/**
	 * QTI 3.0: Assessment item references (items in this section).
	 * Maps to qti-assessment-item-ref in QTI 3.0 XML.
	 */
	assessmentItemRefs?: AssessmentItemRef[];

	// Shared context (passages/instructions/rubrics) for this section
	rubricBlocks?: RubricBlock[];

	/**
	 * Item session control policy for this section: how many Tries a learner gets
	 * on each item, when feedback is revealed, and whether the behavior is on at
	 * all. Absent or `enabled: false` delivers exactly as a section without this
	 * field — no control, no state, no env override.
	 *
	 * Individual items override it through `AssessmentItemRef.itemSessionControl`. See
	 * `docs/prds/item-session-control-contract.md`.
	 */
	itemSessionControl?: ItemSessionControlPolicy;

	/**
	 * The section flavor. Absent for every section authored so far, and the only
	 * value is `"timed-media"`, which pairs with `timedMedia` below.
	 *
	 * A discriminator on data, not a renderer selector: the host still picks the
	 * layout tag, as every integration that renders a section already does. See
	 * `docs/prds/timed-media-section-contract.md#delivery-attachment`.
	 */
	sectionType?: "timed-media";

	/**
	 * Cue timeline and playback policy for a timed-media section. Carries no media
	 * payload — `stimulusRef` names the `class: "stimulus"` rubric block whose
	 * passage supplies the time source, so the media keeps a Catalog Owner and its
	 * captions, transcript and signed alternates resolve through the
	 * accessibility-catalog rail.
	 *
	 * Ignored unless `sectionType` is `"timed-media"`.
	 */
	timedMedia?: TimedMediaSectionData;

	sort?: string;
}

export interface TestPart {
	id?: string;
	identifier: string;
	/**
	 * QTI 3.0 import metadata (`qti-test-part@navigation-mode`), declared for
	 * structural fidelity and read by no player. PIE delivery is index-linear
	 * over the flattened section plan whatever this says, so it stays optional
	 * rather than requiring a value the runtime cannot honor.
	 */
	navigationMode?: "linear" | "nonlinear";
	/**
	 * QTI 3.0 import metadata (`qti-test-part@submission-mode`), declared for
	 * structural fidelity and read by no player. How an item commits its
	 * response is delivery policy (ADR 0005, `sessionCommitContext`), not this
	 * field.
	 */
	submissionMode?: "individual" | "simultaneous";
	sections: AssessmentSection[];
}

// ============================================================================
// Section and assessment session state
// ============================================================================

/**
 * The host-facing persistence snapshot for one section, returned by
 * `SectionControllerHandle.getSession()` and accepted by `applySession()`.
 *
 * Canonical here, beside `AssessmentSection`: both entry paths need it, and the
 * toolkit complements a player and sits beneath both of them. The delivery
 * slices it carries live in this package too, so they reference it as a type.
 */
export interface SectionControllerSessionState {
	currentItemIndex?: number;
	visitedItemIdentifiers?: string[];
	itemSessions: Record<string, unknown>;
	/**
	 * Try state — Try counts and reveal state per item.
	 *
	 * Optional, and its absence is indistinguishable from a snapshot saved
	 * before item session control existed, which is what keeps existing persisted
	 * sessions valid. A slice with an unrecognized `version` is rejected whole
	 * and Try state starts clean; `itemSessions` in the same snapshot is
	 * unaffected, so a Try slice version bump never costs a learner responses.
	 */
	tries?: TrySectionSlice;
	/**
	 * Timed-media delivery state — media progress, cue visits and completions.
	 *
	 * Same posture as `tries`: optional, absence indistinguishable from a
	 * pre-timed-media snapshot, and an unrecognized `version` rejected whole so
	 * cue progress restarts while item sessions in the same snapshot are applied
	 * untouched.
	 */
	timedMedia?: TimedMediaSectionSessionSlice;
}

export interface AssessmentSessionNavigationState {
	currentSectionIndex: number;
	visitedSectionIdentifiers: string[];
	currentSectionIdentifier?: string;
}

export interface AssessmentSessionRealization {
	seed: string;
	sectionIdentifiers: string[];
}

export interface AssessmentSectionSessionState {
	sectionIdentifier: string;
	updatedAt: string;
	/**
	 * The full section snapshot. Typing this as anything narrower drops the
	 * delivery slices without a compiler error at the point of loss.
	 */
	session: SectionControllerSessionState | null;
}

export interface AssessmentSession {
	version: 1;
	assessmentAttemptSessionIdentifier: string;
	assessmentId: string;
	startedAt: string;
	updatedAt: string;
	completedAt?: string;
	navigationState: AssessmentSessionNavigationState;
	realization: AssessmentSessionRealization;
	sectionSessions: Record<string, AssessmentSectionSessionState>;
	contextVariables?: Record<string, unknown>;
}

// ============================================================================
// QTI 3.0 Types
// ============================================================================

export interface ContextDeclaration {
	identifier: string;
	baseType:
		| "boolean"
		| "integer"
		| "float"
		| "string"
		| "identifier"
		| "point"
		| "pair"
		| "directedPair"
		| "duration"
		| "file"
		| "uri";
	cardinality: "single" | "multiple" | "ordered" | "record";
	defaultValue?: any;
}

// ----------------------------------------------------------------------------
// Media asset references
// ----------------------------------------------------------------------------

export type MediaKind = "image" | "audio" | "video" | "other";

export interface MediaSource {
	src: string;
	type?: string;
	width?: number;
	height?: number;
	bitrate?: number;
}

export interface TextTrackRef {
	src: string;
	kind: "captions" | "subtitles" | "descriptions" | "chapters" | "metadata";
	lang: string;
	label: string;
	default?: boolean;
}

export interface TranscriptRef {
	src?: string;
	html?: string;
	plainText?: string;
	lang?: string;
}

/**
 * A referenced media asset and its accessible alternates.
 *
 * Deliberately one vocabulary for every media consumer (accessibility catalog
 * cards today, stimulus media later) rather than per-consumer media fields.
 * Which fields are *required* is resolved per consumer instead of by making
 * everything optional at the type level — a type where nothing is required
 * stops catching anything. For a sign-language card, `sources` carries the
 * signing recording, `poster`/`durationSeconds` are not applicable, and
 * `tracks`/`transcript` are meaningless (captions on a signing video would be
 * the English text already on screen).
 */
export interface MediaAssetRef {
	version: 1;
	id: string;
	kind: MediaKind;
	sources: MediaSource[];
	poster?: string;
	thumbnail?: string;
	durationSeconds?: number;
	tracks?: TextTrackRef[];
	transcript?: TranscriptRef;
	label?: string;
	description?: string;
	lang?: string;
}

/**
 * Time slice of a longer recording, so one file can serve several content
 * nodes. Mirrors QTI 3's Media Fragments URI usage, which replaced APIP's
 * separate start/end cue elements.
 */
export interface MediaFragmentRange {
	startSeconds: number;
	endSeconds?: number;
}

/**
 * Payload for a `sign-language` catalog card.
 *
 * A signing video cannot be expressed as a string, so it does not use the
 * card's `content` field at all. This payload carries what QTI 3 expresses
 * inside `qti-card-entry` — multiple sources, MIME types, poster, and an
 * optional time range.
 *
 * It carries no `kind` discriminant: the card's `catalog` field is QTI's
 * `qti-card@support` and is the only discriminator. Restating it here would
 * create a second source of truth that can disagree with the first.
 */
export interface SignLanguageCardPayload {
	/**
	 * ISO 639-3 sign language code of the *adaptation*, not of the item's base
	 * content (AfA/PNP's `languageOfAdaptation` distinction). A Spanish item's
	 * signed alternate is LSM, not ASL, so this must never be inferred from the
	 * item or assessment content language.
	 *
	 * Optional: when absent, the card's `language` stands in, so author it only
	 * where the two differ. The sign-language tool reads every signing card in
	 * the owner's scope and selects on this value: a card in the requested sign
	 * language wins, a card naming no language is the fallback, and a card in
	 * another sign language is never shown. It also names the language in the
	 * region's accessible label.
	 */
	signLang?: string;
	media: MediaAssetRef;
	fragment?: MediaFragmentRange;
}

/**
 * Payload for a `spoken` catalog card that is a recording rather than a script.
 *
 * QTI 3 treats recorded audio and synthesized speech as the *same* support:
 * both are `spoken`, and a card holds recorded audio through `qti-file-href`
 * plus a MIME type. A recording is the other form that accommodation takes.
 *
 * A node commonly carries both this and a `content` card in the same language —
 * APIP's pattern, which QTI's migration guidance keeps, because the script is
 * both what the audio was generated from and the fallback for when the audio
 * cannot play. Resolution picks between them with `CatalogLookupOptions.form`.
 *
 * No `kind` discriminant, for the same reason `SignLanguageCardPayload` has
 * none: the card's `catalog` already says what this is.
 */
export interface SpokenAudioCardPayload {
	media: MediaAssetRef;
	fragment?: MediaFragmentRange;
}

/**
 * Structured payloads a catalog card may carry instead of a `content` string.
 *
 * Which member applies is decided by the card's `catalog`, not by a field
 * inside the payload, so this union carries no discriminant. Consumers select a
 * card by catalog type and then validate the payload structurally — which they
 * must do regardless, since catalog data is authored, wire-facing, and
 * untrusted.
 */
export type CatalogCardPayload =
	| SignLanguageCardPayload
	| SpokenAudioCardPayload;

/**
 * One alternate representation of a content node, keyed to it by
 * `data-catalog-idref`.
 *
 * Maps onto QTI 3's `qti-card`: `catalog` is `@support`, `language` is the card
 * entry's `xml:lang`, and QTI's single content slot is represented by exactly
 * one of `content` or `payload`.
 *
 * One generic `payload` slot, not a field per accommodation. This is the shape
 * `pie-elements-ng` and the PIE API service's Learnosity importer restate
 * structurally; all three read the same authored JSON and none of them takes a
 * package dependency on the others, so keeping the declarations identical is
 * the only thing holding interop together; a `signLanguage` input alias, folded
 * in on the resolution path but not the enumeration path, once had an imported
 * card render its signing video while reporting no signed alternate. Both
 * producers now emit `payload`.
 */
export interface CatalogCard {
	catalog: string; // 'spoken', 'sign-language', 'braille', etc.
	language?: string;
	/**
	 * Optional presentation policy carried by catalog-backed UI such as an audio
	 * transcript. Unknown values remain authored metadata for the capability that
	 * understands them; the generic catalog resolver does not reinterpret them.
	 */
	visibility?: string;
	/**
	 * The string form of the card's content, for catalog types a string can
	 * express: SSML for `spoken`, plain text for `simplified-language`, and so
	 * on. Absent on cards that carry a structured `payload` instead — nothing
	 * is projected or mirrored into it, so there is never a second copy of the
	 * payload's data to fall out of sync.
	 */
	content?: string;
	/**
	 * The structured form, for catalog types a string cannot express. Interpreted
	 * according to `catalog`.
	 */
	payload?: CatalogCardPayload;
}

export interface AccessibilityCatalog {
	identifier: string;
	cards: CatalogCard[];
}

/**
 * A learner's personal needs profile, in tool ids. An AfA PNP 3.0 record maps to
 * it through the AfA adapter the packaged tool set exports.
 */
export interface PersonalNeedsProfile {
	/** Tools the learner may turn on. */
	supports: string[];
	/** Tools withheld from the learner; a prohibition outranks a support. */
	prohibitedSupports?: string[];
	/**
	 * Tools granted as `supports` grants them and turned on when the learner's
	 * toolbar first shows them. A block withdraws them as it withdraws a support.
	 */
	activateAtInit?: string[];
	/**
	 * Parameters by tool id, the lowest layer: the assessment's and an item's
	 * `toolParameters` override them key by key.
	 */
	toolParameters?: ToolParameters;
}

export interface AssessmentEntity extends BaseEntity {
	name?: string;
	title?: string;
	identifier?: string;
	description?: string;

	/** Enhanced structured settings for assessment configuration */
	settings?: AssessmentSettings;

	/** QTI version - '3.0' for QTI 3.0 format */
	qtiVersion?: "3.0";

	/** QTI 3.0: Context declarations (global shared variables) */
	contextDeclarations?: ContextDeclaration[];

	/** QTI 3.0: Integrated APIP accessibility catalogs */
	accessibilityCatalogs?: AccessibilityCatalog[];

	/**
	 * A learner's Personal Needs Profile in PIE tool ids — the AfA PNP 3.0
	 * vocabulary, shaped through the adapter in `@pie-players/default-tool-loaders`
	 * (`createPersonalNeedsProfileFromAfa`). This is not a QTI structure and not
	 * an AfA record itself.
	 */
	personalNeedsProfile?: PersonalNeedsProfile;

	/**
	 * The languages the assessment is offered in, read by a backend that
	 * resolves language variants. No player reads it.
	 */
	languagePolicy?: LanguagePolicy;

	/**
	 * QTI 3.0: testParts structure (authoritative for QTI format).
	 */
	testParts?: TestPart[];
}

/**
 * Assessment settings the tool policy reads: district policy, test
 * administration and per-tool parameters.
 */
export interface AssessmentSettings {
	/** District/organization policies */
	districtPolicy?: {
		blockedTools?: string[]; // Tool ids blocked for every student
		requiredTools?: string[]; // Tool ids required for every student
	};

	/** Test administration configuration */
	testAdministration?: {
		/**
		 * Per-session override by tool id. `false` withdraws the tool and
		 * outranks every policy level except a district block. `true` grants it
		 * below a district block, an item's `restrictedTools` and the profile's
		 * `prohibitedSupports`, and above requirements and profile supports.
		 */
		toolOverrides?: Record<string, boolean>;
	};

	/**
	 * Parameters by tool id, handed to the tool wherever policy shows it. They
	 * override the profile's `toolParameters` key by key, and an item's
	 * `toolParameters` override them on that item's own toolbar. Provider
	 * configuration belongs in the toolkit's `tools.providers`.
	 */
	toolParameters?: ToolParameters;
}

/**
 * Parameter shapes by tool id. A tool outside the stock set may add its own by
 * declaration merging, with a type literal as the value.
 *
 * The values come from authored content, so a tool still checks what it reads.
 */
export interface ToolParameterMap {
	calculator: { type?: "basic" | "scientific" | "graphing" };
	/**
	 * `strategy` paints an eliminated choice; `interaction: "masking"` makes the
	 * tool a masking mode, where the whole choice is the toggle and no choice
	 * can be selected while it is on.
	 */
	answerEliminator: {
		strategy?: "strikethrough" | "cross" | "mask" | "hatch";
		interaction?: "toggle" | "masking";
	};
	signLanguage: { signLang?: string };
	/**
	 * `language` is the BCP 47 content language the learner reads items in. A
	 * host passes it to delivery as `requestedLanguages`.
	 */
	itemTranslation: { language?: string };
	/**
	 * `rate` multiplies every playback speed, 1 being the provider's normal
	 * speed; `pitch` runs 0–2 with 1 normal; `volume` runs 0–1.
	 */
	textToSpeech: { rate?: number; pitch?: number; volume?: number };
	/** `zoom` is the lens's starting magnification, 2 meaning twice the size. */
	magnification: { zoom?: number };
}

/** The parameter shape of tool `K`: its {@link ToolParameterMap} entry, else open. */
export type ToolParametersFor<K extends string> = K extends keyof ToolParameterMap
	? ToolParameterMap[K]
	: Record<string, unknown>;

/** Parameters by tool id: typed for the ids {@link ToolParameterMap} names. */
export type ToolParameters = {
	[K in keyof ToolParameterMap]?: ToolParameterMap[K];
} & { [toolId: string]: Record<string, unknown> | undefined };

/**
 * Item-level settings for tool requirements.
 * Used in AssessmentItemRef.settings to specify item-specific tool needs.
 */
export interface ItemSettings {
	requiredTools?: string[]; // Tool ids required for this item
	restrictedTools?: string[]; // Tool ids blocked for this item
	/** Parameters by tool id; override the assessment's key by key. */
	toolParameters?: ToolParameters;
}

export type PlayerMode = "gather" | "view" | "evaluate" | "author";

export type PlayerRole = "student" | "instructor";

export interface Env {
	mode: PlayerMode;
	role: PlayerRole;
	partialScoring?: boolean;
	/**
	 * `false` asks an element in `evaluate` mode to mark a student's own response
	 * and withhold the correct one; absent or `true` keeps the element's
	 * correct-answer view, and `role: "instructor"` always gets it. Item session
	 * control sets it on a reveal: `false` under `feedback: "correctness"`, `true`
	 * under `"solution"`. Elements that do not honour it ignore it. A rendering
	 * request, not answer-key protection: the item model still reaches the browser.
	 */
	revealCorrectResponse?: boolean;
	/**
	 * BCP 47 tag of the language the item's content is written in, when the
	 * delivery knows it. The player reflects it onto the content subtree as
	 * `lang`/`dir`; a host that emits nothing leaves the content unstamped.
	 * The interface locale never travels here — it is the player's `locale`
	 * attribute and the `pie.interfaceLocale` context.
	 */
	locale?: string;
}

/** The `detail` of the `player-error` event `pie-item-player` dispatches. */
export interface PieItemPlayerErrorDetail {
	/** The failure, e.g. `ITEM_PLAYER_LOAD_ERROR` or `PIE_CONTROLLER_RUNTIME_ERROR`. */
	code: string;
	message: string;
	/**
	 * True when the item stays usable: a failed update leaves it as it was, and
	 * a failed controller falls back to the authored model. False when the
	 * player has no item to show.
	 */
	recoverable: boolean;
	/** On a load error, the loading step that failed, and the strategy and mode it loaded under. */
	stage?: string;
	strategy?: string;
	mode?: string;
	cause?: unknown;
	/** On a controller error, the element's tag and id, and what the controller looked like. */
	elementName?: string;
	elementId?: string;
	controllerShape?: string;
}

export interface OutcomeResponse {
	id: string;
	element: string;
	score?: number;
	empty?: boolean;
	completed?: boolean;

	[key: string]: any;
}

/**
 * Persists `properties` into the stored session `id` of element `element`. The
 * player passes it to `model()`, as `PieUpdateSession` in
 * `@pie-element/shared-types` declares.
 */
export type PieUpdateSession = (
	id: string,
	element: string,
	properties: Record<string, unknown>,
) => Promise<void>;

export interface PieController {
	model(
		model: PieModel,
		sessionData: any[],
		env?: any,
		updateSession?: PieUpdateSession,
	): Promise<PieModel>;

	outcome(
		modelOrSessionData: PieModel | any[],
		sessionOrEnv?: any,
		env?: any,
	): Promise<OutcomeResponse>;

	score: (config: object, session: object, env: object) => Promise<object>;
	createCorrectResponseSession: (
		config: object,
		env: object,
	) => Promise<object>;
	validate: (model: object, config: object) => any;
}

export interface PieItemElement {
	[elementName: string]: string;
}

export type BundleInfo = {
	url: string;
	hash: string;
};

export type ItemSession = {
	id: string;
	data: any[];
};

export interface PieDefaultModel {
	// supports 'excess' properties as may be defined in pie models
	// https://github.com/Microsoft/TypeScript/wiki/Breaking-Changes#strict-object-literal-assignment-checking
	[x: string]: any;
}

export interface PieContent {
	id: string;
	/**
	 * Set of elements to include in the pie, provided in the format `{'element-name': 'mpm-package-name'}`
	 */
	elements: PieItemElement;

	/** Models for each PIE included in the item */
	models: PieModel[];

	markup: string;

	bundle?: BundleInfo;

	resources?: ConfigResource;

	defaultExtraModels?: {
		[key: string]: PieDefaultModel;
	};
}

export interface ConfigResource {
	stylesheets?: {
		url: string;
	}[];
	containerClass?: string;
	passageContainerClass?: string;
}

export interface AdvancedItemConfig {
	id: string;
	pie: PieContent;
	passage?: PieContent;
	instructorResources?: [PieContent];
	defaultExtraModels?: {
		[key: string]: PieDefaultModel;
	};
}

export type ItemConfig = PieContent | AdvancedItemConfig;

/**
 * Appended to an element's tag name to register the bundle's editor component
 * as a custom element of its own when PIE bundles load.
 */
export const editorPostFix = "-pie-editor--";

export type ModelUpdatedDetail = {
	update: any;
	reset: boolean;
};

export class ModelUpdatedEvent extends CustomEvent<ModelUpdatedDetail> {
	static TYPE = "model.updated";

	constructor(
		readonly update: any,
		readonly reset: boolean = false,
	) {
		super(ModelUpdatedEvent.TYPE, { bubbles: true, detail: { update, reset } });
	}
}

export type DeleteDone = (e?: Error) => void;

export type DeleteImageDetail = {
	src: string;
	done: DeleteDone;
};

export class DeleteImageEvent extends CustomEvent<DeleteImageDetail> {
	static TYPE = "delete.image";

	constructor(
		readonly src: string,
		readonly done: DeleteDone,
	) {
		super(DeleteImageEvent.TYPE, { bubbles: true, detail: { src, done } });
	}
}

export interface ImageHandler {
	isPasted?: boolean;
	cancel: () => void;
	done: (err?: Error, src?: string) => void;
	fileChosen: (file: File) => void;
	progress: (percent: number, bytes: number, total: number) => void;
}

export class InsertImageEvent extends CustomEvent<ImageHandler> {
	static TYPE = "insert.image";

	constructor(readonly handler: ImageHandler) {
		super(InsertImageEvent.TYPE, { bubbles: true, detail: handler });
	}
}

export type DeleteSoundDetail = {
	src: string;
	done: DeleteDone;
};

export class DeleteSoundEvent extends CustomEvent<DeleteSoundDetail> {
	static TYPE = "delete.sound";

	constructor(
		readonly src: string,
		readonly done: DeleteDone,
	) {
		super(DeleteSoundEvent.TYPE, { bubbles: true, detail: { src, done } });
	}
}

export interface SoundHandler {
	cancel: () => void;
	done: (err?: Error, src?: string) => void;
	fileChosen: File;
	progress: (percent: number, bytes: number, total: number) => void;
}

export class InsertSoundEvent extends CustomEvent<SoundHandler> {
	static TYPE = "insert.sound";

	constructor(readonly handler: SoundHandler) {
		super(InsertSoundEvent.TYPE, { bubbles: true, detail: handler });
	}
}

export interface PieElement extends HTMLElement {
	model: PieModel;
	configuration: any;
	session: any[];
}
