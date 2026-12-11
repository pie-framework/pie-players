import type {
	ItemEntity,
	ItemSettings,
} from "@pie-players/pie-players-shared/types";
import type { I18nProvider } from "@pie-players/pie-players-shared/i18n";
import {
	type FeedbackEnvOverride,
	type ItemTryView,
	resolveItemTryView,
} from "@pie-players/pie-players-shared/item-session-control";
import type { SectionCompositionModel } from "../../controllers/types.js";
import {
	getCanonicalItemIdForItem,
	getItemSettingsForItem,
	getSessionForItem,
	getSessionForItemOrEmpty,
	EMPTY_COMPOSITION,
} from "./composition.js";
import type { PlayerElementParams } from "./player-action.js";
import { getRenderablesSignature } from "./player-preload.js";
import { mapRenderablesToItems } from "./section-player-host-runtime.js";
import {
	resolveItemPlayerPropsWithBackend,
	stripItemDeliveryBackendProps,
} from "./section-player-backend-delivery.js";

/**
 * Heading depth as composition context.
 *
 * Where an item's headings belong in a document outline is a fact about the
 * page, not about the item: the same item renders under a host `<h1>` here and
 * three levels down there. The section player is the publisher — it knows the
 * level its own card headings occupy — and each PIE element is a resolver,
 * reading the level off the player host and deriving the outline it emits.
 * `docs/architecture/composition-context.md` states the pattern and its
 * invariants.
 *
 * The two content kinds get different values from the same level, and the
 * difference is not arbitrary:
 *
 * - An item card's heading ("Question 3") *is* the item's heading. The element
 *   must not emit a second one at that level, so it renders no screen-reader
 *   item heading and nests authored content one level below.
 * - A passage card's heading ("Passage") is a group label. The passage's own
 *   title is real content and belongs beneath it, so the passage player's level
 *   is one deeper again.
 *
 * At the default this yields card `h2` -> passage title `h3` -> passage content
 * `h4`, and question `h2` -> prompt content `h3`, which is the outline
 * PIE-159 specifies.
 */
export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

/** Matches the level the cards rendered at before it was configurable. */
export const DEFAULT_SECTION_BASE_HEADING_LEVEL: HeadingLevel = 2;

/**
 * Levels a resolver can still nest under. Above this, passage sub-content
 * clamps at `h6` and the outline flattens rather than nesting, which reads to
 * assistive technology as siblings.
 */
const DEEPEST_NESTABLE_BASE_LEVEL = 4;
const warnedDeepLevels = new Set<number>();

export function normalizeBaseHeadingLevel(value: unknown): HeadingLevel {
	const parsed =
		typeof value === "number"
			? value
			: Number.parseInt(String(value ?? ""), 10);
	if (!Number.isInteger(parsed) || parsed < 1 || parsed > 6) {
		return DEFAULT_SECTION_BASE_HEADING_LEVEL;
	}
	if (parsed > DEEPEST_NESTABLE_BASE_LEVEL && !warnedDeepLevels.has(parsed)) {
		warnedDeepLevels.add(parsed);
		console.warn(
			`[pie-section-player] baseHeadingLevel=${parsed} leaves no room to nest: ` +
				"passage sub-content clamps at h6 and the outline flattens. " +
				"Levels 1-4 keep the full structure.",
		);
	}
	return parsed as HeadingLevel;
}

/** Card heading fills the item's slot, so the element adds none of its own. */
export function itemHeadingContext(
	level: HeadingLevel,
): Record<string, unknown> {
	return { baseHeadingLevel: level, includeSrHeading: false };
}

/** Card heading is a group label; the passage's own title sits one below it. */
export function passageHeadingContext(
	level: HeadingLevel,
): Record<string, unknown> {
	return { baseHeadingLevel: Math.min(6, level + 1) as HeadingLevel };
}

export type LayoutCompositionSnapshot = {
	compositionModel: SectionCompositionModel;
	passages: SectionCompositionModel["passages"];
	items: SectionCompositionModel["items"];
	renderables: ItemEntity[];
	renderablesSignature: string;
};

function getCompositionFromEvent(event: Event): SectionCompositionModel {
	const detail = (
		event as CustomEvent<{ composition?: SectionCompositionModel }>
	).detail;
	return detail?.composition || EMPTY_COMPOSITION;
}

export function deriveLayoutCompositionSnapshot(
	compositionModel: SectionCompositionModel,
): LayoutCompositionSnapshot {
	const renderables = mapRenderablesToItems(compositionModel.renderables || []);
	return {
		compositionModel,
		passages: compositionModel.passages || [],
		items: compositionModel.items || [],
		renderables,
		renderablesSignature: getRenderablesSignature(
			compositionModel.renderables || [],
		),
	};
}

export function getCompositionSnapshotFromEvent(
	event: Event,
): LayoutCompositionSnapshot {
	return deriveLayoutCompositionSnapshot(getCompositionFromEvent(event));
}

export function getPassagePlayerParams(args: {
	passage: any;
	resolvedPlayerEnv: Record<string, unknown>;
	resolvedPlayerAttributes: Record<string, string>;
	resolvedPlayerProps: Record<string, unknown>;
	playerStrategy: string;
	baseHeadingLevel?: HeadingLevel;
	/** The interface-locale provider the toolkit published, for the player's own chrome. */
	i18n?: I18nProvider | null;
	/** The toolkit's `contentLanguageDefault`, for content that declares no language. */
	contentLanguage?: string;
}): PlayerElementParams {
	// Keep passage visuals aligned with item defaults by sharing the same
	// runtime env shape; passage content remains non-response by content model.
	// Strategy is propagated verbatim: with the deep ElementLoader primitive,
	// aggregate pre-warming is a performance optimization rather than a
	// correctness-critical coordination mechanism, so embedded items keep the
	// host's requested strategy and independently call ensureRegistered /
	// assertRegistered.
	return {
		config: args.passage.config || {},
		env: narrowContentEnv(args.resolvedPlayerEnv, {
			language: args.passage.language,
		}),
		attributes: {
			...(args.resolvedPlayerAttributes || {}),
			strategy: args.playerStrategy,
		},
		// Heading context first: a host that names either prop through
		// `runtime.player` is overriding the composition default deliberately.
		props: {
			...passageHeadingContext(
				args.baseHeadingLevel ?? DEFAULT_SECTION_BASE_HEADING_LEVEL,
			),
			// The toolkit's provider, so a nested player's own chrome follows the
			// section's locale and the host's messages instead of building a third
			// English provider. The stable instance, not `resolveInterfaceI18n`'s
			// facade: the facade's identity changes on every republish and would
			// re-set the property on each.
			i18n: args.i18n ?? undefined,
			// The section's default for undeclared content: a nested player sets
			// no `locale`, so it cannot derive the default itself.
			contentLanguage: args.contentLanguage,
			...stripItemDeliveryBackendProps(args.resolvedPlayerProps || {}),
		},
	};
}

/**
 * The Try view for one item, or `null` when the section does not enable
 * item session control.
 *
 * Derived here rather than in a component so the card, the env projection, and
 * any future consumer read one predicate. The projection arrives on the
 * composition model, which the runtime republishes on every controller event, so
 * this is recomputed from fresh state on each render pass.
 */
export function getItemTryView(args: {
	compositionModel: SectionCompositionModel;
	canonicalItemId: string;
}): ItemTryView | null {
	const projection = args.compositionModel?.tries;
	if (!projection?.enabled) return null;
	const policy = projection.policies?.[args.canonicalItemId];
	if (!policy?.enabled) return null;
	return resolveItemTryView({
		policy,
		state: projection.states?.[args.canonicalItemId],
	});
}

/**
 * What a card needs to know about the cue timeline, or `null` when the section is
 * not timed media.
 *
 * Derived here rather than in a component for the same reason the Try view
 * is: two derivations of one predicate can disagree about whether an item is on
 * screen.
 */
export interface TimedMediaItemView {
	/** Awaiting its cue. Kept mounted; see `SectionItemsPane`. */
	pending: boolean;
	/** This item is what a currently held gate is waiting for. */
	isGateTarget: boolean;
	/** The gate is enforced rather than advisory — playback is really stopped. */
	gateEnforced: boolean;
}

export function getTimedMediaItemView(args: {
	compositionModel: SectionCompositionModel;
	canonicalItemId: string;
}): TimedMediaItemView | null {
	const projection = args.compositionModel?.timedMedia;
	if (!projection) return null;
	// `sequencedItemIds`, not a scan over `cues`: an item is pending only where the
	// timeline decides its delivery, and a `metadata` cue decides nothing. Reading
	// every cue's `itemRefs` counted a metadata cue's items as sequenced while
	// `revealedItemIds` never revealed them, which hid them for the whole section.
	const pending =
		projection.sequencedItemIds.includes(args.canonicalItemId) &&
		!projection.revealedItemIds.includes(args.canonicalItemId);
	const gate = projection.gate;
	const isGateTarget =
		gate?.holding === true && gate.itemRefs.includes(args.canonicalItemId);
	return {
		pending,
		isGateTarget,
		gateEnforced: isGateTarget && gate?.enforcement === "enforced",
	};
}

/**
 * Narrow the section env for one item or passage.
 *
 * The section env stays section-wide and this is the only place it is narrowed,
 * which is what keeps env resolution out of every layout. Two facts narrow it:
 *
 * - The content's declared `language` becomes `env.locale`, so a Spanish variant
 *   beside an English item scores and stamps as Spanish. Content that declares no
 *   language keeps the section's locale.
 * - A revealed item's feedback override. Its `revealCorrectResponse` always wins
 *   over a value the host set on the section env, except that correctness
 *   feedback does not withhold the correct response from a host whose own env
 *   says `role: "instructor"` (see {@link feedbackEnvFor}).
 *
 * `applyPlayerParams` diffs env by signature, so either narrowing reaches a
 * mounted player as a property assignment rather than a remount — the item keeps
 * its session across a reveal and across the retry that withdraws it.
 */
function narrowContentEnv(
	env: Record<string, unknown>,
	args: {
		language?: string;
		tryView?: ItemTryView | null;
	},
): Record<string, unknown> {
	const language = args.language?.trim();
	const override = args.tryView?.envOverride;
	if (!language && !override) return env;
	return {
		...env,
		...(language ? { locale: language } : {}),
		...(override ? feedbackEnvFor(env, override) : {}),
	};
}

/**
 * The feedback override as it applies over `env`.
 *
 * Withholding the correct response is for a learner. A host whose own env says
 * `role: "instructor"` renders for a scorer or reviewer, who still needs the key
 * on a revealed item, so correctness feedback leaves `revealCorrectResponse` to
 * the host's env: absent, the element shows its correct-answer view as it did
 * before the field existed. `role` selects a rendering and is no authorization
 * boundary, so a host rendering for a learner must not send `"instructor"`.
 */
function feedbackEnvFor(
	env: Record<string, unknown>,
	override: FeedbackEnvOverride,
): Partial<FeedbackEnvOverride> {
	if (override.revealCorrectResponse === false && env.role === "instructor") {
		const { mode, role } = override;
		return { mode, role };
	}
	return override;
}

function copyItemSessionForPlayer(
	session: Record<string, unknown>,
): Record<string, unknown> {
	const data = Array.isArray(session.data) ? session.data : [];
	return {
		...session,
		data: data.map((entry) =>
			entry && typeof entry === "object"
				? { ...(entry as Record<string, unknown>) }
				: entry,
		),
	};
}

export function getItemPlayerParams(args: {
	item: ItemEntity;
	compositionModel: SectionCompositionModel;
	resolvedPlayerEnv: Record<string, unknown>;
	resolvedPlayerAttributes: Record<string, string>;
	resolvedPlayerProps: Record<string, unknown>;
	playerStrategy: string;
	itemIndex?: number;
	baseHeadingLevel?: HeadingLevel;
	tryView?: ItemTryView | null;
	/** The interface-locale provider the toolkit published, for the player's own chrome. */
	i18n?: I18nProvider | null;
	/** The toolkit's `contentLanguageDefault`, for content that declares no language. */
	contentLanguage?: string;
}): PlayerElementParams {
	const rawItemSession = getSessionForItem(args.compositionModel, args.item);
	const itemSession = getSessionForItemOrEmpty(
		args.compositionModel,
		args.item,
	);
	const canonicalItemId = getCanonicalItemIdForItem(
		args.compositionModel,
		args.item,
	);
	const env = narrowContentEnv(args.resolvedPlayerEnv, {
		language: args.item.language,
		tryView: args.tryView,
	});
	return {
		config: args.item.config || {},
		env,
		// `<pie-item-player>` keeps its host's session container live, so it gets a
		// copy: the composition's object is the section's state, and writing an
		// item's entries into it would put them in what `persist()` saves.
		session: copyItemSessionForPlayer(itemSession),
		attributes: {
			...(args.resolvedPlayerAttributes || {}),
			strategy: args.playerStrategy,
		},
		// Heading context first: a host that names either prop through
		// `runtime.player` is overriding the composition default deliberately.
		props: resolveItemPlayerPropsWithBackend({
			resolvedPlayerProps: {
				...itemHeadingContext(
					args.baseHeadingLevel ?? DEFAULT_SECTION_BASE_HEADING_LEVEL,
				),
				// The toolkit's provider, so a nested item player's own chrome — its
				// error states and the resize-handle labels — follows the section's
				// locale and the host's messages instead of building a third English
				// provider. The stable instance, not `resolveInterfaceI18n`'s
				// facade: the facade's identity changes on every republish and
				// would re-set the property on each.
				i18n: args.i18n ?? undefined,
				// The section's default for undeclared content: a nested item
				// player sets no `locale`, so it cannot derive the default itself.
				contentLanguage: args.contentLanguage,
				...(args.resolvedPlayerProps || {}),
			},
			item: args.item,
			canonicalItemId,
			itemSession:
				rawItemSession && typeof rawItemSession === "object"
					? (rawItemSession as Record<string, unknown>)
					: undefined,
			itemIndex: args.itemIndex,
			sectionId: args.compositionModel.section?.identifier,
			// The section env, deliberately not the feedback override. This value
			// is context for a host's `resolveBackend` callback, and which delivery
			// backend serves an item is not a function of whether its feedback is
			// currently on screen. Passing the override would let a reveal flip a
			// host's backend selection mid-session.
			env: args.resolvedPlayerEnv,
		}),
	};
}

export function getCanonicalItemId(args: {
	compositionModel: SectionCompositionModel;
	item: ItemEntity;
}): string {
	return getCanonicalItemIdForItem(args.compositionModel, args.item);
}

/** The policy settings the item's card registers through its item scope. */
export function getItemSettings(args: {
	compositionModel: SectionCompositionModel;
	item: ItemEntity;
}): ItemSettings | null {
	return getItemSettingsForItem(args.compositionModel, args.item);
}
