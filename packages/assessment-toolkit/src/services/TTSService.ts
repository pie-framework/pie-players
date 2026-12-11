/**
 * TTSService
 *
 * Owns one read-aloud session: the installed provider, playback state, and the
 * word and sentence highlights painted through HighlightCoordinator.
 *
 * Layout:
 * - Provider and host wiring: initialize, setCatalogResolver, the highlight
 *   target resolver and math-speech sources.
 * - Content resolution: catalog spoken card, then catalog-composed chunks
 *   (script and/or recording with a plain fallback), then generated speech.
 * - Speech plan: structural pauses, seek segments, sentence segments and the
 *   normalized-to-DOM position map.
 * - Playback: speakContent → executeSpeakPlayback, the run guard (speakRunId,
 *   runOwner), the pause hold and the playback-start barrier.
 * - Highlight painting: boundary handling, the host resolver remap, catalog
 *   highlight plans.
 * - Controls and state: pause/resume/stop/seek/rate, setState and listeners.
 */

import type {
	ITTSProvider,
	ITTSProviderImplementation,
	TTSConfig,
	TTSPlaybackStart,
	TTSSpeechSegment,
} from "@pie-players/pie-tts";
import {
	DEFAULT_LOCALE,
	getDefaultI18n,
} from "@pie-players/pie-players-shared/i18n/provider";
import type {
	I18nProvider,
	MessageKey,
} from "@pie-players/pie-players-shared/i18n/types";
import {
	applyMediaFragment,
	enforceMediaFragment,
} from "@pie-players/pie-players-shared/media";
import {
	createPieLogger,
	isTtsDebugEnabled,
} from "@pie-players/pie-players-shared/pie";
import type {
	AccessibilityCatalogResolver,
	CatalogLookupContext,
} from "./AccessibilityCatalogResolver.js";
import {
	resolveSpokenAudioMedia,
	type SpokenAudioMedia,
} from "./spoken-audio-cards.js";
import type { HighlightCoordinatorApi, SpeakOptions } from "./interfaces.js";
import {
	DEFAULT_CONTENT_LANGUAGE,
	findContentLanguage,
	findHeldContentLanguage,
	findLangAttribute,
} from "../runtime/content-language.js";
import { isSsmlDocument } from "./tts/ssml/spoken-text.js";
import {
	composedContains,
	composedParentElement,
	flatQuerySelectorAll,
	flatTextContent,
	flatTreeChildNodes,
	flatTreeParentElement,
	flatTreeTextNodes,
	rangeHoldsTextPosition,
	rangeIntersectsComposedNode,
} from "./tts/flat-tree.js";
import type {
	TTSHighlightContext,
	TTSHighlightTargetResolver,
	TTSHighlightTargetResolverProvider,
	TTSHighlightTargetResolverRuntime,
} from "./tts/highlight-target-resolver.js";
import {
	type BoundarySpacingMode,
	collectRangeTextForSpeech,
	collectVisibleTextAndMap,
	CLOSING_PUNCTUATION_RUN,
	DRAWN_BLANK_BREAK_MS,
	answerBlankWordOf,
	fillsLineAlone,
	drawnGapsIn,
	explicitBreakMsOf,
	flatTreeTextNodesWithBreaks,
	isElementHiddenForTTS,
	isNodeExcludedFromSpeech,
	isNodeSuppressedForTTS,
	isScreenReaderAlternate,
	type NormalizedTextMap,
	normalizeTextForSpeech,
	normalizeTextPartsWithMap,
	rangeHoldsSpeakableElement,
	rangeShowingScreenReaderAlternates,
	readsScreenReaderAlternate,
	speakableTextOf,
	type TextSource,
	textInRange,
} from "./tts/text-processing.js";
import {
	createCatalogSpanAlignment,
	type CatalogChunkPlaybackMode,
	type CatalogSpanAlignment,
} from "./tts/catalog-span-alignment.js";
import {
	createMathAwareAlignment,
	type MathAwareAlignment,
} from "./tts/math-alignment/index.js";
import { collectMathAwareTextAndMap } from "./tts/math-aware-text-processing.js";
import {
	buildGeneratedSpeechFromRoot,
	buildProseChunk,
	createMemoizedMathSpeechResolver,
	planToCompositionChunkInputs,
	type MathSpeechResolver,
} from "./tts/generated-speech/index.js";
import {
	normalizeSREMathSpeechOptions,
	type SREMathSpeechOptions,
} from "./tts/math-speech.js";
import type {
	ToolkitTTSConfig,
	ToolkitTTSProviderOptions,
} from "./tts/provider-options.js";
import {
	type SpelledLetterText,
	spelledBoundary,
	spellOutLetterRuns,
} from "./tts/spelled-letters.js";
import { toTTSStartFailure } from "./tts/start-failure.js";
import {
	segmentSentences as segmentTextToSentences,
	type SentenceSegment as SharedSentenceSegment,
	splitTextToLength,
} from "./tts/text-segmentation.js";
import {
	createTTSHighlightPlan,
	normalizeSpeechChunks,
	resolveReadableRegion,
	type HighlightDecision,
	type RenderableHighlightTarget,
} from "./tts/highlight-pipeline/index.js";
import { createRangesFromVisibleMap } from "./tts/highlight-pipeline/visible-map-range.js";

// Debug lines need `PIE_TTS_DEBUG=1` or `globalThis.__PIE_TTS_DEBUG__ = true`.
const logger = createPieLogger("tts-service", isTtsDebugEnabled);

/**
 * Playback state
 */
export enum PlaybackState {
	IDLE = "idle",
	LOADING = "loading",
	PLAYING = "playing",
	PAUSED = "paused",
	ERROR = "error",
}

type StructuralPauseStrength = "minor" | "section" | "major";

interface StructuralPauseProfile {
	baseMs: number;
	units: Record<StructuralPauseStrength, number>;
	minMs: number;
	maxMs: number;
}

const DEFAULT_STRUCTURAL_PAUSE_PROFILE: StructuralPauseProfile = {
	baseMs: 280,
	units: { minor: 0.65, section: 1.0, major: 1.35 },
	minMs: 120,
	maxMs: 900,
};

const MIN_PLAYBACK_RATE = 0.25;
const MAX_PLAYBACK_RATE = 4;

type HighlightMode = "word" | "sentence";
type PlanRange = NonNullable<TTSPlaybackStart["planRange"]>;

/** What a speak reads, once {@link TTSService.speak} has resolved its target. */
interface SpeakContentOptions {
	catalogId?: string;
	catalogContext?: CatalogLookupContext;
	/** The read's locale: text processing, catalog lookups and math speech read it. */
	language: string;
	/** The content language, when markup, the host or a pinned `lang_id` names one. */
	contentLanguage?: string;
	/** The content read, and the frame the highlight offsets index. */
	contentElement: Element;
	/** The selection inside `contentElement` that is read; the text spoken is its text. */
	contentRange?: Range;
	wordBoundaryOffset?: number;
}

interface HostLocales {
	locale?: string;
	textNormalization?: string;
	segmenter?: string;
}

const optionalString = (value: unknown): string | undefined =>
	typeof value === "string" && value.trim() ? value.trim() : undefined;

const hostLocalesOf = (
	options: ToolkitTTSProviderOptions | undefined,
	previous: HostLocales = {},
): HostLocales => {
	if (!options) return previous;
	return {
		locale: "locale" in options ? optionalString(options.locale) : previous.locale,
		textNormalization:
			options.textNormalization && "locale" in options.textNormalization
				? optionalString(options.textNormalization.locale)
				: previous.textNormalization,
		segmenter:
			options.segmenter && "locale" in options.segmenter
				? optionalString(options.segmenter.locale)
				: previous.segmenter,
	};
};

/** The catalog key of the word read-aloud says at an answer blank. */
const ANSWER_BLANK_MESSAGE: MessageKey = "tools.textToSpeech.spoken.answerBlank";

/**
 * The longest a read waits for its content language's catalog to load: past
 * it, the read says the built-in words.
 */
const SPOKEN_WORDS_LOAD_WAIT_MS = 1500;

/** A language tag's primary subtag, lower-cased: `es` for `es-MX`. */
const primaryLanguageOf = (tag: string): string =>
	tag.trim().toLowerCase().split(/[-_]/)[0] ?? "";

const isRange = (target: Range | Element): target is Range =>
	"commonAncestorContainer" in target;

/**
 * A structural pause, whether it is only an authored pause, and how many answer
 * blanks the content draws it stands for, which read-aloud may name.
 */
type SpeechPlanBoundary = { units: number; pauseOnly: boolean; blanks?: number };

/**
 * A segment of the speech plan; an announced one says a word the content does
 * not show, such as "blank" for an answer blank, and highlights nothing.
 */
type PlanSegment = TTSSpeechSegment & { announced?: boolean };

type StructuralBreaks = {
	/** The pause before each text node, or atom, that adds to the spoken text. */
	atNode: Map<Text | Element, SpeechPlanBoundary>;
	/** The answer blanks after the last of them, which end the text. */
	trailingBlanks: number;
	/**
	 * The pauses at gaps drawn in a text node, each at the node offset where
	 * the speech resumes after the gap, in order, and whether it is a blank
	 * read-aloud may name: one not alone on its line, as a separator rule is.
	 */
	inNode: Map<Text, Array<DrawnGapPause>>;
};

type DrawnGapPause = { offset: number; units: number; named: boolean };

/** A copy of `inNode`'s gaps, to take each from once the speech reaches it. */
const drawnGapsLeftOf = (
	inNode: StructuralBreaks["inNode"],
): StructuralBreaks["inNode"] =>
	new Map(Array.from(inNode, ([node, gaps]) => [node, [...gaps]]));

/** The gaps of `left` the speech has passed at `mapping`, taken from it. */
const takeDrawnGapsReached = (
	left: StructuralBreaks["inNode"],
	mapping: { node: Text; offset: number },
): DrawnGapPause[] => {
	const gaps = left.get(mapping.node);
	const reached: DrawnGapPause[] = [];
	while (gaps?.length && mapping.offset >= gaps[0].offset) {
		const gap = gaps.shift();
		if (gap) reached.push(gap);
	}
	return reached;
};

/** Where in `map`'s text the speech resumes after each gap of `inNode`. */
const drawnGapResumeIndexes = (
	map: NormalizedTextMap,
	inNode: StructuralBreaks["inNode"],
): Array<{ index: number; units: number; named: boolean }> => {
	if (inNode.size === 0) return [];
	const found: Array<{ index: number; units: number; named: boolean }> = [];
	const left = drawnGapsLeftOf(inNode);
	for (const index of [...map.keys()].sort((a, b) => a - b)) {
		const mapping = map.get(index);
		if (!mapping) continue;
		for (const { units, named } of takeDrawnGapsReached(left, mapping)) {
			found.push({ index, units, named });
		}
	}
	return found;
};

interface SpeechCompositionChunk {
	speechText: string;
	visibleText: string;
	sourceElement: Element | null;
	regionElement?: Element | null;
	regionRange?: Range;
	speechMatchesVisibleText: boolean;
	playbackMode?: CatalogChunkPlaybackMode;
	alignment?: CatalogSpanAlignment;
	mathAlignment?: MathAwareAlignment;
	mathAlignments?: Array<{ element: Element; alignment: MathAwareAlignment }>;
	visibleMap?: NormalizedTextMap;
	/**
	 * Where each character of `speechText` was read from, for text gathered
	 * between catalog nodes, which takes no `visibleMap`.
	 */
	speechTextMap?: NormalizedTextMap;
	/**
	 * Recorded speech for this node, in place of synthesis. Present only for a
	 * `spoken` card whose payload resolved to playable audio; `speechText` still
	 * carries the reading script (or the visible text) so seek and offset
	 * bookkeeping is unaffected.
	 */
	audio?: SpokenAudioMedia;
	// Variant for speak-time fallback, retried once if speaking this chunk throws.
	// Two producers: a generated SSML math chunk falls back to its precomputed
	// plain text, and a recorded-audio chunk falls back to the reading script —
	// which is exactly why QTI's guidance keeps the script alongside the audio.
	plainFallback?: SpeechCompositionChunk;
	/** Structural pause after this chunk, already scaled by the speech rate. */
	pauseMsAfter?: number;
}

interface ResolvedSpeechContent {
	contentToSpeak: string;
	speechText: string;
	visibleText: string;
	highlightText: string;
	usedCatalogSpoken: boolean;
	speechSource: "catalog-spoken" | "dom-or-input";
	normalizedText: string;
	containsMathMarkup: boolean;
	speechMatchesVisibleText: boolean;
	speechChunks?: SpeechCompositionChunk[];
}

const sameRange = (left: Range, right: Range): boolean =>
	left === right ||
	(left.startContainer === right.startContainer &&
		left.startOffset === right.startOffset &&
		left.endContainer === right.endContainer &&
		left.endOffset === right.endOffset);

const sameRenderableHighlightTarget = (
	left: RenderableHighlightTarget | null,
	right: RenderableHighlightTarget | null,
): boolean => {
	if (left === right) return true;
	if (
		!left ||
		!right ||
		left.type !== right.type ||
		left.quality !== right.quality
	) {
		return false;
	}
	if (left.type === "range" && right.type === "range") {
		return sameRange(left.range, right.range);
	}
	if (left.type === "element" && right.type === "element") {
		return left.element === right.element;
	}
	if (left.type === "text-range" && right.type === "text-range") {
		return (
			left.node === right.node &&
			left.startOffset === right.startOffset &&
			left.endOffset === right.endOffset
		);
	}
	return false;
};

/**
 * Where two texts first differ, with 20 characters of context each side;
 * debug tracing only.
 */
const firstDifference = (spoken: string, normalized: string) => {
	for (let i = 0; i < Math.min(spoken.length, normalized.length); i++) {
		if (spoken[i] !== normalized[i]) {
			return {
				index: i,
				spokenChar: spoken[i],
				normalizedChar: normalized[i],
				spokenContext: spoken.substring(Math.max(0, i - 20), i + 20),
				normalizedContext: normalized.substring(Math.max(0, i - 20), i + 20),
			};
		}
	}
	return null;
};

const isBlockDisplay = (element: Element): boolean => {
	if (typeof window === "undefined") return false;
	const display = window.getComputedStyle(element).display;
	return (
		display === "block" ||
		display === "list-item" ||
		display.startsWith("table") ||
		display === "flex" ||
		display === "grid"
	);
};

/** An inline-level box that lays out its own content: inline-block and kin. */
const isAtomicInlineDisplay = (element: Element): boolean => {
	if (typeof window === "undefined") return false;
	const display = window.getComputedStyle(element).display;
	return display.startsWith("inline-");
};

/** How much closing punctuation starts `text`, which a pause before it waits for. */
const closingPunctuationLength = (text: string): number =>
	text.match(CLOSING_PUNCTUATION_RUN)?.[0].length ?? 0;

/** `[start, end)` of `text` with its surrounding whitespace excluded. */
const trimSpan = (text: string, start: number, end: number) => {
	const raw = text.substring(start, end);
	return {
		start: start + (raw.match(/^\s*/)?.[0].length || 0),
		end: end - (raw.match(/\s*$/)?.[0].length || 0),
	};
};

/**
 * Text of punctuation alone, which a voice given it by itself reads aloud. A
 * dash or a mark such as `/` or `%` is read as a word, which may be meant, as
 * the minus of "3 - 5" written between two equations: it is no closing mark.
 */
const isPunctuationOnly = (text: string): boolean =>
	/^\s*\p{P}[\p{P}\s]*$/u.test(text) && !/[\p{Pd}/&%#*@\\]/u.test(text);

/** `chunk` with `punctuation` said at its end, SSML and fallback included. */
const withPunctuationAppended = (
	chunk: SpeechCompositionChunk,
	punctuation: string,
): SpeechCompositionChunk => {
	let { speechText } = chunk;
	if (isSsmlDocument(speechText)) {
		const close = speechText.lastIndexOf("</speak>");
		if (close >= 0) {
			const escaped = punctuation.replace(/&/g, "&amp;");
			speechText = `${speechText.slice(0, close)}${escaped}${speechText.slice(close)}`;
		}
	} else {
		speechText += punctuation;
	}
	return {
		...chunk,
		speechText,
		plainFallback:
			chunk.plainFallback &&
			withPunctuationAppended(chunk.plainFallback, punctuation),
	};
};

/** The node a chunk reads first or last: its text, else its element. */
const chunkEndNode = (
	chunk: SpeechCompositionChunk,
	end: "first" | "last",
): Node | null => {
	const map = chunk.visibleMap;
	if (map?.size) {
		let index: number | undefined;
		for (const key of map.keys()) {
			if (index === undefined || (end === "first" ? key < index : key > index)) {
				index = key;
			}
		}
		return (index !== undefined && map.get(index)?.node) || chunk.sourceElement;
	}
	return chunk.sourceElement;
};

/**
 * The nearest block box `node` lays out in, above `node` itself, which may be a
 * block, as an equation displayed as one; `within` when none comes before it.
 * A screen-reader alternate reads within its counterpart's block.
 */
const enclosingBlock = (node: Node, within?: Element): Element | null => {
	let current = flatTreeParentElement(node);
	while (current && current !== within) {
		if (!isScreenReaderAlternate(current) && isBlockDisplay(current)) {
			return current;
		}
		current = flatTreeParentElement(current);
	}
	return within ?? null;
};

/**
 * Whether punctuation alone in `chunk` closes `previous`: the block it lays out
 * in holds what `previous` read last, a block wrapping an equation included.
 * Punctuation that is a block of its own, such as an answer choice `?` or a
 * table cell `—`, closes nothing, as such a block keeps its segment on the plan
 * path.
 */
const closesPrevious = (
	previous: SpeechCompositionChunk,
	chunk: SpeechCompositionChunk,
): boolean => {
	const before = chunkEndNode(previous, "last");
	const after = chunkEndNode(chunk, "first");
	const block = after && enclosingBlock(after);
	return !before || !block || composedContains(block, before);
};

/**
 * Joins each chunk of punctuation alone to the chunk before it, which it
 * closes: sentence segmentation leaves the `.` of "is 50 + 8. Select" a chunk of
 * its own after the equation, which a voice reads as "dot". A prose chunk it
 * joins highlights it too; with nothing before it, it is dropped. An equation's
 * alignment indexes its speech from the start, so what is appended leaves it
 * intact.
 */
const joinLonePunctuation = (
	chunks: SpeechCompositionChunk[],
): SpeechCompositionChunk[] => {
	const out: SpeechCompositionChunk[] = [];
	for (const chunk of chunks) {
		const punctuation = chunk.speechText.trim();
		if (chunk.audio || !isPunctuationOnly(chunk.speechText)) {
			out.push(chunk);
			continue;
		}
		const previous = out[out.length - 1];
		if (!previous) continue;
		if (previous.audio || !closesPrevious(previous, chunk)) {
			out.push(chunk);
			continue;
		}
		const pauseMsAfter = Math.max(
			previous.pauseMsAfter ?? 0,
			chunk.pauseMsAfter ?? 0,
		);
		const prose =
			!previous.mathAlignment &&
			!previous.plainFallback &&
			!!previous.visibleMap?.size &&
			chunk.visibleMap &&
			previous.speechText === previous.visibleText;
		if (prose && previous.visibleMap && chunk.visibleMap) {
			const text = `${previous.visibleText}${punctuation}`;
			const lead = chunk.visibleText.indexOf(punctuation);
			const visibleMap: NormalizedTextMap = new Map(previous.visibleMap);
			for (let index = 0; index < punctuation.length; index++) {
				const mapping = chunk.visibleMap.get(lead + index);
				if (mapping) {
					visibleMap.set(previous.visibleText.length + index, mapping);
				}
			}
			out[out.length - 1] = {
				...buildProseChunk(text, {
					sourceElement: previous.sourceElement,
					regionElement: previous.regionElement ?? null,
					visibleMap,
				}),
				pauseMsAfter,
			};
			continue;
		}
		out[out.length - 1] = {
			...withPunctuationAppended(previous, punctuation),
			pauseMsAfter,
		};
	}
	return out;
};

/**
 * Instantiable service for text-to-speech functionality.
 * Each instance manages its own playback state.
 */
export class TTSService {
	// currentProvider is the provider the host installed; provider is the
	// implementation its initialize() returned, which does the speaking.
	private currentProvider: ITTSProvider | null = null;
	private provider: ITTSProviderImplementation | null = null;
	private highlightCoordinator: HighlightCoordinatorApi | null = null;
	private highlightTargetResolverProvider: TTSHighlightTargetResolverProvider | null =
		null;
	private catalogResolver: AccessibilityCatalogResolver | null = null;
	private state: PlaybackState = PlaybackState.IDLE;
	// The state a resume returns to: loading when the pause came before the
	// audio started sounding.
	private resumeState: PlaybackState.LOADING | PlaybackState.PLAYING =
		PlaybackState.PLAYING;
	private ttsConfig: Partial<ToolkitTTSConfig> = {};
	// The locales the host configured. A read naming a language sets all three
	// to it; a read naming none restores these.
	private hostLocales: HostLocales = {};
	// The locale of the read in progress, which segmentation reads.
	private readLocale: string = DEFAULT_CONTENT_LANGUAGE;
	private disposed = false;
	private readinessGate: (() => Promise<void>) | null = null;
	private mathSpeechSource: (() => unknown) | null = null;
	private spokenWordCatalogs: I18nProvider = getDefaultI18n();
	/** Each content language's catalog load, kept once made, failed ones too. */
	private readonly spokenWordLoads = new Map<string, Promise<void>>();
	private currentText: string | null = null;
	private currentContentElement: Element | null = null;
	// Offsets in the normalized visible text of the element being read, mapped
	// to DOM text positions; word boundaries resolve through it.
	private normalizedToDOM: Map<number, { node: Text; offset: number }> =
		new Map();
	private listeners = new Set<(state: PlaybackState) => void>();
	private lastError: string | null = null;
	// Bumped by every new run and by stop, restart and dispose; an async step
	// that resumes under an older id has been superseded and returns.
	private speakRunId = 0;
	// The run a seek or speed change restarted. While it loads, a seek counts
	// from its target, so repeated presses add up.
	private restartRunId: number | null = null;
	private runOwner: string | null = null;
	// currentBoundaryOffset is the spoken-text offset the run has reached, which
	// seek and word boundaries count from; activeWordBoundaryOffset is where the
	// spoken text starts in the element's visible text, nonzero for a selection.
	private currentBoundaryOffset = 0;
	private activeWordBoundaryOffset = 0;
	private seekSegments: PlanSegment[] = [];
	private playbackChunks: SpeechCompositionChunk[] = [];
	// The recording currently playing, if any. `cancel` settles the pending play
	// promise as well as stopping the element, so stop/seek cannot wedge the
	// chunk loop on a run that has already been superseded. `play` starts it, or
	// starts it again after a pause.
	private activeRecordedAudio: {
		element: HTMLAudioElement;
		cancel: () => void;
		play: () => void;
	} | null = null;
	private sentenceHighlightSegments: TTSSpeechSegment[] = [];
	private activeSentenceStartOffset: number | null = null;
	private playbackStartDeferredRunId: number | null = null;
	private pendingPlaybackStartHighlights: Array<() => void> = [];
	private playbackStartBarrierCleanup: (() => void) | null = null;
	// A pause between two parts of a run, in a structural gap or while the next
	// part loads, holds the run here until resume.
	private pauseHold: { promise: Promise<void>; release: () => void } | null =
		null;
	private structuralPause: {
		timer: ReturnType<typeof setTimeout>;
		finish: () => void;
	} | null = null;
	private playbackRateWriteQueue: Promise<void> = Promise.resolve();
	private playbackRateRequestId = 0;
	private pendingPlaybackRateRequest: {
		rate: number;
		promise: Promise<void>;
	} | null = null;
	private activePlaybackRate: number | null = null;
	// Whether the playing clip voices a plan range a provider synthesized ahead
	// (`TTSPlaybackStart.planRange`). Its speed is baked in, as is the speed of
	// the clip fetched while it plays, so a speed change restarts the read even
	// while it is paused.
	private playbackSynthesizedAhead = false;
	// The run whose playback is set up: its seek segments and text are the ones
	// a speed change would restart. A newer run that is still preparing its
	// content takes the new speed with its first request instead.
	private playbackSetupRunId: number | null = null;
	private activeHighlightMode: HighlightMode = "word";
	// What the plan part being spoken paints in sentence mode.
	private wordlessPartHighlight: (() => void) | null = null;
	private lastRenderedRegionTarget: RenderableHighlightTarget | null = null;
	// The read's own plan range for one a provider reports in spelled segments.
	private spokenPlanRange: ((range: PlanRange) => PlanRange) | null = null;
	// What a playback without word boundaries paints for its plan range while
	// composed chunks are read as segments: the chunk the range starts in.
	private wordlessChunkHighlight: {
		runId: number;
		paint: (range: PlanRange) => void;
	} | null = null;
	private telemetryReporter:
		| ((
				eventName: string,
				payload?: Record<string, unknown>,
		  ) => void | Promise<void>)
		| null = null;

	// Memoized SRE resolver for the runtime generated-speech path.
	// Caches DOM-free spoken text keyed by SRE settings and MathML source across
	// utterances within this service instance.
	private readonly generatedMathSpeechResolver: MathSpeechResolver =
		createMemoizedMathSpeechResolver();

	private clearPlaybackStartBarrier(
		cleanup = this.playbackStartBarrierCleanup,
	): void {
		cleanup?.();
		if (this.playbackStartBarrierCleanup === cleanup) {
			this.playbackStartBarrierCleanup = null;
		}
	}

	private notifyPlaybackStarted(
		runId: number,
		playback?: TTSPlaybackStart,
	): void {
		if (
			this.playbackStartDeferredRunId !== runId ||
			runId !== this.speakRunId
		) {
			return;
		}
		if (this.state === PlaybackState.PAUSED) {
			// The learner paused before this part began: it holds where it started.
			this.activeRecordedAudio?.element.pause();
			this.provider?.pause();
		}
		// A provider reports the plan range in the spelled segments it was given.
		const planRange =
			playback?.planRange &&
			(this.spokenPlanRange?.(playback.planRange) ?? playback.planRange);
		// A seek before this playback's first word starts from its first segment.
		if (planRange) {
			this.currentBoundaryOffset = planRange.start;
		}
		this.playbackSynthesizedAhead = Boolean(planRange);
		this.markPlaying();
		const pendingHighlights = this.pendingPlaybackStartHighlights.splice(0);
		for (const applyHighlight of pendingHighlights) {
			applyHighlight();
		}
		if (playback?.wordBoundaries === false) {
			this.highlightWordlessPlayback(planRange);
		}
	}

	/**
	 * A word-mode part whose playback sends no boundaries, such as a server
	 * response without speech marks, highlights as a sentence-mode read does:
	 * the plan range a plan-speaking provider reports, else the part being read.
	 * Catalog chunks and a single speak highlight the same in both modes.
	 */
	private highlightWordlessPlayback(
		planRange?: TTSPlaybackStart["planRange"],
	): void {
		if (
			planRange &&
			this.wordlessChunkHighlight?.runId === this.speakRunId
		) {
			this.highlightCoordinator?.clearTTSWord();
			this.wordlessChunkHighlight.paint(planRange);
			return;
		}
		if (this.activeHighlightMode !== "word") return;
		const paint = planRange
			? () =>
					this.highlightSpokenRange(
						planRange.start,
						planRange.end - planRange.start,
					)
			: this.wordlessPartHighlight;
		if (!paint) return;
		this.highlightCoordinator?.clearTTSWord();
		paint();
	}

	/**
	 * Defers marking the run playing, and the highlights queued through
	 * runWhenPlaybackStarts, until the provider or the recording signals that
	 * audio started. Returns the barrier's cleanup, or null when nothing will
	 * signal a start, in which case the caller marks the run playing itself.
	 */
	private installPlaybackStartBarrier(
		runId: number,
		hasMediaStartSignal = false,
	): (() => void) | null {
		this.clearPlaybackStartBarrier();
		const provider = this.provider;
		const startAwareProvider =
			provider && "onPlaybackStart" in provider ? provider : null;
		if (!startAwareProvider && !hasMediaStartSignal) return null;

		const previousOnPlaybackStart = startAwareProvider?.onPlaybackStart;
		const onPlaybackStart = (playback?: TTSPlaybackStart) => {
			try {
				this.notifyPlaybackStarted(runId, playback);
			} finally {
				previousOnPlaybackStart?.(playback);
			}
		};
		if (startAwareProvider) {
			startAwareProvider.onPlaybackStart = onPlaybackStart;
		}
		this.playbackStartDeferredRunId = runId;

		const cleanup = () => {
			if (startAwareProvider?.onPlaybackStart === onPlaybackStart) {
				startAwareProvider.onPlaybackStart = previousOnPlaybackStart;
			}
			if (this.playbackStartDeferredRunId === runId) {
				this.playbackStartDeferredRunId = null;
				this.pendingPlaybackStartHighlights = [];
			}
		};
		this.playbackStartBarrierCleanup = cleanup;
		return cleanup;
	}

	private runWhenPlaybackStarts(runId: number, callback: () => void): void {
		if (this.playbackStartDeferredRunId === runId) {
			this.pendingPlaybackStartHighlights.push(callback);
			return;
		}
		callback();
	}

	/** Resolves when run `runId` may start its next part: at once unless paused. */
	private async waitWhilePaused(runId: number): Promise<void> {
		while (this.state === PlaybackState.PAUSED && runId === this.speakRunId) {
			if (!this.pauseHold) {
				let release: () => void = () => {};
				const promise = new Promise<void>((resolve) => {
					release = resolve;
				});
				this.pauseHold = { promise, release };
			}
			await this.pauseHold.promise;
		}
	}

	private releasePauseHold(): void {
		const hold = this.pauseHold;
		this.pauseHold = null;
		hold?.release();
	}

	private async waitChunkPause(
		chunk: SpeechCompositionChunk,
		runId: number,
	): Promise<void> {
		const pauseMs = chunk.pauseMsAfter ?? 0;
		if (pauseMs > 0 && runId === this.speakRunId) {
			await this.waitStructuralPause(pauseMs);
		}
	}

	private waitStructuralPause(pauseMs: number): Promise<void> {
		this.cancelStructuralPause();
		return new Promise<void>((resolve) => {
			const finish = () => {
				if (this.structuralPause?.finish === finish) {
					clearTimeout(this.structuralPause.timer);
					this.structuralPause = null;
				}
				resolve();
			};
			this.structuralPause = { timer: setTimeout(finish, pauseMs), finish };
		});
	}

	private cancelStructuralPause(): void {
		this.structuralPause?.finish();
	}

	/**
	 * Release what a superseded run still holds: its start barrier, a recorded
	 * clip still playing, a structural gap and a pause hold. Its loops then see
	 * the new run id and return.
	 */
	private abandonRun(): void {
		this.clearPlaybackStartBarrier();
		this.cancelRecordedAudio();
		this.cancelStructuralPause();
		this.releasePauseHold();
	}

	/**
	 * Start a run and enter loading. From here a pause or stop applies to the
	 * run, whatever it is still waiting for: the provider, its content or the
	 * provider's audio.
	 */
	private beginRun(owner: string | null): number {
		// A recorded clip that starts the new run would otherwise play over the
		// previous run's synthesis, which only the provider's next speak stops.
		const supersedesPlayback =
			this.state === PlaybackState.LOADING ||
			this.state === PlaybackState.PLAYING ||
			this.state === PlaybackState.PAUSED;
		const runId = ++this.speakRunId;
		this.runOwner = owner;
		this.playbackSynthesizedAhead = false;
		this.abandonRun();
		if (supersedesPlayback) this.provider?.stop();
		// Announced even from loading, so a listener sees the owner change.
		this.setState(PlaybackState.LOADING, true);
		return runId;
	}

	/** The run's audio is sounding; under a pause, it sounds again on resume. */
	private markPlaying(): void {
		if (this.state === PlaybackState.PAUSED) {
			this.resumeState = PlaybackState.PLAYING;
			return;
		}
		this.setState(PlaybackState.PLAYING);
	}

	private assertNotDisposed(): void {
		if (this.disposed) {
			throw toTTSStartFailure(new Error("TTS service disposed"));
		}
	}

	private async emitTelemetry(
		eventName: string,
		payload?: Record<string, unknown>,
	): Promise<void> {
		try {
			await this.telemetryReporter?.(eventName, payload);
		} catch (error) {
			console.warn("[TTSService] telemetry callback failed:", error);
		}
	}

	/**
	 * Initialize TTS service with a provider
	 */
	async initialize(
		provider: ITTSProvider,
		config: Partial<ToolkitTTSConfig> = {},
	): Promise<void> {
		if (this.disposed) throw new Error("TTS service disposed");
		this.currentProvider = provider;
		this.ttsConfig = { ...config };
		this.hostLocales = hostLocalesOf(
			config.providerOptions as ToolkitTTSProviderOptions | undefined,
		);
		const telemetry = this.providerOptions().__pieTelemetry;
		this.telemetryReporter = typeof telemetry === "function" ? telemetry : null;

		// A provider that fails to start throws to the caller, which owns any
		// fallback. Playback and synthesis errors surface the same way.
		this.provider = await provider.initialize(config as TTSConfig);
	}

	/**
	 * Update rate, pitch, volume, voice or provider options without
	 * reinitializing.
	 * `providerOptions` merge over the ones already configured.
	 */
	async updateSettings(settings: Partial<TTSConfig>): Promise<void> {
		if (!this.provider) {
			throw new Error("TTSService not initialized. Call initialize() first.");
		}
		const mergedSettings: Partial<TTSConfig> = {
			...settings,
			...(settings.providerOptions
				? {
						providerOptions: {
							...this.providerOptions(),
							...settings.providerOptions,
						},
					}
				: {}),
		};
		await this.provider.updateSettings(mergedSettings);
		this.ttsConfig = { ...this.ttsConfig, ...mergedSettings };
		this.hostLocales = hostLocalesOf(
			settings.providerOptions as ToolkitTTSProviderOptions | undefined,
			this.hostLocales,
		);
	}

	/**
	 * Set highlight coordinator for word highlighting
	 */
	setHighlightCoordinator(coordinator: HighlightCoordinatorApi): void {
		this.highlightCoordinator = coordinator;
	}

	/**
	 * Starts the service when a caller speaks before it is initialized; a gate
	 * that rejects fails the speak with its error. The coordinator installs one
	 * that runs its own text-to-speech start.
	 */
	setReadinessGate(gate: (() => Promise<void>) | null): void {
		this.readinessGate = gate;
	}

	/**
	 * Where the configured math speech options come from before, and apart from,
	 * initialization, so math names do not depend on when speech started.
	 */
	setMathSpeechSource(source: (() => unknown) | null): void {
		this.mathSpeechSource = source;
	}

	/**
	 * The interface-i18n provider whose catalogs hold the words read-aloud says
	 * itself, such as "blank". They are looked up in the language of the content
	 * being read, so a Spanish item in an English interface hears Spanish. Null
	 * restores the English-only default.
	 */
	setSpokenWordCatalogs(provider: I18nProvider | null): void {
		this.spokenWordCatalogs = provider ?? getDefaultI18n();
		this.spokenWordLoads.clear();
	}

	/**
	 * The catalog view serving `language`, or null when no catalog the provider
	 * holds is in that language.
	 */
	private spokenWordsIn(language: string): I18nProvider | null {
		const catalogs = this.spokenWordCatalogs;
		const view = catalogs.withLocale?.(language) ?? catalogs;
		return primaryLanguageOf(view.getLocale()) === primaryLanguageOf(language)
			? view
			: null;
	}

	/**
	 * What a read waits for the catalog of `language` to load, when the provider
	 * declares one and it is not resident; null when there is nothing to wait
	 * for. One load is made per language: a read while it is in flight waits on
	 * it, and after it fails, a read waits for nothing and says the built-in
	 * words. No read waits longer than {@link SPOKEN_WORDS_LOAD_WAIT_MS}.
	 */
	private loadSpokenWords(language: string): Promise<void> | null {
		if (this.ttsConfig.answerBlanks === "pause") return null;
		const catalogs = this.spokenWordCatalogs;
		const view = catalogs.withLocale?.(language);
		if (!view || view === catalogs || view.isLocaleLoaded?.(language) !== false)
			return null;
		const primary = primaryLanguageOf(language);
		const declared = (catalogs.getAvailableLocales?.() ?? []).some(
			(tag) => primaryLanguageOf(tag) === primary,
		);
		if (!declared) return null;
		let load = this.spokenWordLoads.get(language);
		if (!load) {
			load = Promise.resolve()
				.then(() => view.setLocale(language))
				.catch(() => undefined);
			this.spokenWordLoads.set(language, load);
		}
		let timer: ReturnType<typeof setTimeout> | undefined;
		return Promise.race([
			load,
			new Promise<void>((resolve) => {
				timer = setTimeout(resolve, SPOKEN_WORDS_LOAD_WAIT_MS);
			}),
		]).finally(() => clearTimeout(timer));
	}

	/** The start a speak must wait for, or null when it can speak now without yielding. */
	private pendingReadiness(): Promise<void> | null {
		if (this.provider || !this.readinessGate) return null;
		return this.readinessGate().catch((error: unknown) => {
			throw toTTSStartFailure(error);
		});
	}

	/**
	 * Set a late-bound provider for optional host TTS highlight target remapping.
	 *
	 * The returned disposer is the only thing that clears the registration: the
	 * caller owns the lifetime, and a provider installed once keeps remapping
	 * across stops, seek-restarts and later playbacks. Playback termination used to
	 * clear it in `stop()` and on both exits of `restartFromSeekIndex`, which left a
	 * host that installs before mount — the case a late-bound provider exists for —
	 * remapping exactly one playback and then silently falling back to identity.
	 *
	 * Installing again replaces the previous provider, so a caller that reinstalls
	 * per playback needs no disposal between them. A stale provider cannot paint
	 * outside its scope in any case: targets are validated by containment in
	 * `context.scopeElement` and a failing one falls back to its native range.
	 */
	setHighlightTargetResolverProvider(
		provider: TTSHighlightTargetResolverProvider | null,
	): () => void {
		this.highlightTargetResolverProvider = provider;
		return () => {
			if (this.highlightTargetResolverProvider === provider) {
				this.highlightTargetResolverProvider = null;
			}
		};
	}

	/**
	 * Set accessibility catalog resolver for spoken content
	 *
	 * When set, the speak() method will check for pre-authored spoken
	 * content in catalogs before falling back to generated TTS.
	 */
	setCatalogResolver(resolver: AccessibilityCatalogResolver): void {
		this.catalogResolver = resolver;
	}

	private getHighlightResolverRuntime(): {
		context: TTSHighlightContext;
		resolver: TTSHighlightTargetResolver | null;
	} {
		let provided: TTSHighlightTargetResolverRuntime | null | undefined = null;
		try {
			provided = this.highlightTargetResolverProvider?.() ?? null;
		} catch {
			provided = null;
		}
		const providedContext = provided?.context ?? {};
		const fallbackScope =
			typeof HTMLElement !== "undefined" &&
			this.currentContentElement instanceof HTMLElement
				? this.currentContentElement
				: null;
		return {
			context: {
				...providedContext,
				scopeElement: providedContext.scopeElement ?? fallbackScope,
			},
			resolver: provided?.resolver ?? null,
		};
	}

	private getNodeElement(node: Node | null): Element | null {
		if (!node) return null;
		return node.nodeType === Node.ELEMENT_NODE
			? (node as Element)
			: composedParentElement(node);
	}

	private isElementWithinScope(
		element: Element,
		scope: Element | null | undefined,
	): boolean {
		if (!scope) return true;
		return composedContains(scope, element);
	}

	private isRangeWithinScope(
		range: Range,
		scope: Element | null | undefined,
	): boolean {
		const startElement = this.getNodeElement(range.startContainer);
		const endElement = this.getNodeElement(range.endContainer);
		if (!startElement || !endElement) return false;
		return (
			this.isElementWithinScope(startElement, scope) &&
			this.isElementWithinScope(endElement, scope)
		);
	}

	private resolveWordHighlightRange(nativeRange: Range): {
		range: Range;
		remapped: boolean;
	} {
		const { context, resolver } = this.getHighlightResolverRuntime();
		const scope = context.scopeElement ?? this.currentContentElement;
		try {
			const resolved = resolver?.resolveWordRange?.(nativeRange, context);
			if (resolved && this.isRangeWithinScope(resolved, scope)) {
				return { range: resolved, remapped: !sameRange(nativeRange, resolved) };
			}
		} catch {
			// Fail open: custom resolver failures must not interrupt TTS playback.
		}
		return { range: nativeRange, remapped: false };
	}

	private resolveSentenceHighlightTargets(nativeRanges: Range[]): {
		ranges: Range[];
		elements: Element[];
	} {
		const { context, resolver } = this.getHighlightResolverRuntime();
		const scope = context.scopeElement ?? this.currentContentElement;
		try {
			const resolved = resolver?.resolveSentenceRanges?.(nativeRanges, context);
			if (!resolved) return { ranges: nativeRanges, elements: [] };
			const ranges: Range[] = [];
			const elements: Element[] = [];
			for (const target of resolved) {
				if (typeof Range !== "undefined" && target instanceof Range) {
					if (!this.isRangeWithinScope(target, scope)) {
						return { ranges: nativeRanges, elements: [] };
					}
					ranges.push(target);
					continue;
				}
				if (typeof Element !== "undefined" && target instanceof Element) {
					if (!this.isElementWithinScope(target, scope)) {
						return { ranges: nativeRanges, elements: [] };
					}
					elements.push(target);
					continue;
				}
				return { ranges: nativeRanges, elements: [] };
			}
			return { ranges, elements };
		} catch {
			// Fail open: custom resolver failures must not interrupt TTS playback.
			return { ranges: nativeRanges, elements: [] };
		}
	}

	private createTextRange(
		node: Text,
		startOffset: number,
		endOffset: number,
	): Range | null {
		if (typeof document === "undefined") return null;
		if (typeof document.createRange !== "function") return null;
		try {
			const range = document.createRange();
			range.setStart(node, startOffset);
			range.setEnd(node, endOffset);
			if (range.startContainer !== node || range.endContainer !== node) {
				return null;
			}
			return range;
		} catch {
			return null;
		}
	}

	/**
	 * Paint the spoken word, each range offered to the host's resolver. A word
	 * split across inline elements is one range over its text nodes; across
	 * shadow trees, one range per tree.
	 */
	private paintTTSWord(nativeRanges: Range[]): void {
		if (!this.highlightCoordinator || nativeRanges.length === 0) return;
		this.highlightCoordinator.highlightTTSWord(
			nativeRanges.map(
				(range) =>
					this.resolveWordHighlightRange(
						rangeShowingScreenReaderAlternates(range),
					).range,
			),
		);
	}

	private paintTTSSentenceRanges(nativeRanges: Range[]): void {
		if (!this.highlightCoordinator) return;
		const { ranges, elements } = this.resolveSentenceHighlightTargets(
			nativeRanges.map(rangeShowingScreenReaderAlternates),
		);
		if (elements.length > 0 && ranges.length === 0) {
			this.highlightCoordinator.highlightTTSSentenceElements(elements);
			return;
		}
		const paintedRanges = [...ranges];
		for (const element of elements) {
			const elementRange = document.createRange();
			elementRange.selectNodeContents(element);
			paintedRanges.push(elementRange);
		}
		this.highlightCoordinator.highlightTTSSentence(paintedRanges);
	}

	private providerOptions(): ToolkitTTSProviderOptions {
		const options = this.ttsConfig.providerOptions;
		return options && typeof options === "object" ? options : {};
	}

	/** The longest text the provider accepts in one speak, when it declares one. */
	private maxTextLength(): number | undefined {
		const limit = this.currentProvider?.getCapabilities?.().maxTextLength;
		return typeof limit === "number" && limit > 0 ? limit : undefined;
	}

	/**
	 * Speak `text`, in pieces when it exceeds the provider's `maxTextLength`. Word
	 * boundaries keep indexing the whole text. An SSML document cannot be cut, so
	 * one over the limit fails and the chunk's plain fallback reads instead.
	 * `sourceAt` places `text` in the content when it is the content's own text:
	 * words it spells out in screen-reader alternates read as letter names.
	 */
	private async speakWithinLimit(
		text: string,
		runId: number,
		sourceAt?: TextSource,
	): Promise<void> {
		const provider = this.provider;
		if (!provider) return;
		const limit = this.maxTextLength();
		const spelled = this.spellOut(text, sourceAt);
		const spoken = spelled?.text ?? text;
		if (!limit || spoken.length <= limit) {
			await this.waitWhilePaused(runId);
			if (runId !== this.speakRunId || this.provider !== provider) return;
			await this.speakPiece(provider, text, spelled, spoken, 0);
			return;
		}
		if (isSsmlDocument(text)) {
			throw new Error(
				`[tts] SSML of ${text.length} characters exceeds the provider's limit of ${limit}`,
			);
		}
		const onWordBoundary = provider.onWordBoundary;
		try {
			for (const piece of splitTextToLength(spoken, limit, {
				locale: this.readLocale,
			})) {
				await this.waitWhilePaused(runId);
				if (runId !== this.speakRunId || this.provider !== provider) return;
				provider.onWordBoundary = onWordBoundary;
				await this.speakPiece(
					provider,
					text,
					spelled,
					piece.text,
					piece.offset,
				);
			}
		} finally {
			if (this.provider === provider && runId === this.speakRunId) {
				provider.onWordBoundary = onWordBoundary;
			}
		}
	}

	/**
	 * `text` with the words `sourceAt` places in screen-reader alternates spelled
	 * out as initials, or null when it has none to spell.
	 */
	private spellOut(
		text: string,
		sourceAt: TextSource | undefined,
	): SpelledLetterText | null {
		if (!sourceAt || isSsmlDocument(text)) return null;
		return spellOutLetterRuns(
			text,
			this.readLocale,
			readsScreenReaderAlternate(text, sourceAt),
		);
	}

	/**
	 * Speak `piece`, which starts at `offset` in `text` as spoken, that is in
	 * `spelled` when it spells words out. Word boundaries index `text`.
	 */
	private async speakPiece(
		provider: ITTSProviderImplementation,
		text: string,
		spelled: SpelledLetterText | null,
		piece: string,
		offset: number,
	): Promise<void> {
		const onWordBoundary = provider.onWordBoundary;
		if (!onWordBoundary || (!spelled && offset === 0)) {
			await provider.speak(piece);
			return;
		}
		const installed: NonNullable<
			ITTSProviderImplementation["onWordBoundary"]
		> = (word, position, length) => {
			if (!spelled) {
				onWordBoundary(word, position + offset, length);
				return;
			}
			onWordBoundary(
				...spelledBoundary(text, spelled, word, position + offset, length),
			);
		};
		provider.onWordBoundary = installed;
		try {
			await provider.speak(piece);
		} finally {
			if (provider.onWordBoundary === installed) {
				provider.onWordBoundary = onWordBoundary;
			}
		}
	}

	/**
	 * Where the read's spoken text, from `offset`, sits in the content: it is the
	 * content's visible text, which a selection indexes from
	 * `activeWordBoundaryOffset`.
	 */
	private readTextSource(offset: number): TextSource | undefined {
		const element = this.currentContentElement;
		if (!element) return undefined;
		return (index) => {
			// The highlight position map, which a read without highlighting lacks.
			if (this.normalizedToDOM.size === 0) {
				this.normalizedToDOM = collectVisibleTextAndMap(
					element,
					this.getTextProcessingOptions(this.readLocale),
				).map;
			}
			return this.normalizedToDOM.get(
				index + offset + this.activeWordBoundaryOffset,
			);
		};
	}

	/** Where `chunk`'s speech sits in the content, when it is the content's text. */
	private chunkTextSource(
		chunk: SpeechCompositionChunk,
	): TextSource | undefined {
		const map =
			chunk.speechTextMap ??
			(chunk.speechMatchesVisibleText ? chunk.visibleMap : undefined);
		return map ? (index) => map.get(index) : undefined;
	}

	/**
	 * `segments` with the words they spell out in screen-reader alternates written
	 * as initials, each segment's offset moved past the initials and announced
	 * words before it, and the boundary and plan range in the read's text that a
	 * boundary or plan range in them reads. A boundary in an announced word reads
	 * nothing: the word is not in the text.
	 */
	private spellOutSegments(segments: PlanSegment[]): {
		segments: TTSSpeechSegment[];
		boundary: (
			word: string,
			position: number,
			length?: number,
		) => [string, number, number | undefined] | null;
		planRange?: (range: PlanRange) => PlanRange;
	} {
		let shift = 0;
		const entries = segments.map((segment) => {
			const spelled = segment.announced
				? null
				: this.spellOut(
						segment.text,
						this.readTextSource(segment.startOffset),
					);
			const startOffset = segment.startOffset + shift;
			if (spelled) shift += spelled.text.length - segment.text.length;
			if (segment.announced) shift += segment.text.length;
			return { segment, spelled, startOffset };
		});
		const asProvided = ({ text, startOffset, pauseMsAfter }: TTSSpeechSegment) => ({
			text,
			startOffset,
			pauseMsAfter,
		});
		if (!entries.some((entry) => entry.spelled || entry.segment.announced)) {
			return {
				segments: segments.map(asProvided),
				boundary: (word, position, length) => [word, position, length],
			};
		}
		const ownerOf = (position: number) => {
			let owner = entries[0];
			for (const entry of entries) {
				if (entry.startOffset > position) break;
				owner = entry;
			}
			return owner;
		};
		const sourceOffset = (position: number): number => {
			const owner = ownerOf(position);
			const local = owner.segment.announced ? 0 : position - owner.startOffset;
			return (
				owner.segment.startOffset +
				(owner.spelled ? owner.spelled.sourceIndexOf(local) : local)
			);
		};
		return {
			segments: entries.map(({ segment, spelled, startOffset }) =>
				asProvided({
					...segment,
					text: spelled?.text ?? segment.text,
					startOffset,
				}),
			),
			boundary: (word, position, length) => {
				const owner = ownerOf(position);
				if (owner.segment.announced) return null;
				const local = position - owner.startOffset;
				if (!owner.spelled) {
					return [word, owner.segment.startOffset + local, length];
				}
				const [sourceWord, sourcePosition, sourceLength] = spelledBoundary(
					owner.segment.text,
					owner.spelled,
					word,
					local,
					length,
				);
				return [
					sourceWord,
					owner.segment.startOffset + sourcePosition,
					sourceLength,
				];
			},
			// The end is exclusive, so it maps through the last character it holds.
			planRange: ({ start, end }) => ({
				start: sourceOffset(start),
				end: end > start ? sourceOffset(end - 1) + 1 : sourceOffset(end),
			}),
		};
	}

	/** Segments no longer than the provider's `maxTextLength`, offsets kept. */
	private segmentsWithinLimit(
		segments: TTSSpeechSegment[],
	): TTSSpeechSegment[] {
		const limit = this.maxTextLength();
		if (!limit) return segments;
		return segments.flatMap((segment) => {
			if (segment.text.length <= limit) return [segment];
			const pieces = splitTextToLength(segment.text, limit, {
				locale: this.readLocale,
			});
			return pieces.map((piece, index) => ({
				text: piece.text,
				startOffset: segment.startOffset + piece.offset,
				pauseMsAfter:
					index === pieces.length - 1 ? segment.pauseMsAfter : undefined,
			}));
		});
	}

	/**
	 * Text-collection options for `locale`, with the provider's boundary-spacing
	 * mode when it names a known one.
	 */
	private getTextProcessingOptions(locale: string): {
		locale: string;
		boundarySpacingMode?: BoundarySpacingMode;
	} {
		const mode = this.providerOptions().textNormalization?.boundarySpacingMode;
		const boundarySpacingMode: BoundarySpacingMode | undefined =
			mode === "none" || mode === "alnum" || mode === "segmenterPreferred"
				? mode
				: undefined;
		return { locale, boundarySpacingMode };
	}

	/**
	 * The language a read of `node` is in. Its content language is the nearest
	 * `lang` between it and its shell, else for an element the `lang` the content
	 * roots it holds share, else the language the speak names, else a pinned
	 * `lang_id`. Its locale is that content language, else the host's configured
	 * locale, else en-US.
	 */
	private resolveReadLanguage(
		node: Node,
		named: string | undefined,
	): { contentLanguage?: string; locale: string } {
		const contentLanguage =
			findContentLanguage(node) ??
			(node.nodeType === 1 ? findHeldContentLanguage(node as Element) : undefined) ??
			(named?.trim() || undefined) ??
			optionalString(this.providerOptions().lang_id);
		return {
			contentLanguage,
			locale:
				contentLanguage ??
				this.hostLocales.locale ??
				this.hostLocales.textNormalization ??
				DEFAULT_CONTENT_LANGUAGE,
		};
	}

	/**
	 * The host's SRE options for math speech: from the installed source, else as
	 * this service was initialized with.
	 */
	getMathSpeechOptions(): SREMathSpeechOptions | undefined {
		if (this.mathSpeechSource) {
			return normalizeSREMathSpeechOptions(this.mathSpeechSource());
		}
		return normalizeSREMathSpeechOptions(this.providerOptions().mathSpeech);
	}

	/**
	 * Rebuilds normalizedToDOM from `element`'s visible text; traced runs also
	 * log how it differs from `spokenText`.
	 */
	private buildPositionMap(
		element: Element,
		spokenText: string,
		language: string,
	): void {
		this.normalizedToDOM.clear();
		const { text: normalizedDomText, map } = collectVisibleTextAndMap(
			element,
			this.getTextProcessingOptions(language),
		);
		this.normalizedToDOM = map;

		// The comparison below diffs the whole text, so it runs only when traced.
		if (!isTtsDebugEnabled()) return;

		logger.debug("Text comparison:", {
			spokenLength: spokenText.length,
			normalizedDomLength: normalizedDomText.length,
			match: spokenText === normalizedDomText,
			spokenPreview: spokenText.substring(0, 150),
			normalizedPreview: normalizedDomText.substring(0, 150),
			differAtIndex:
				spokenText === normalizedDomText
					? null
					: firstDifference(spokenText, normalizedDomText),
		});

		logger.debug("Position map built:", {
			entries: this.normalizedToDOM.size,
			spokenTextLength: spokenText.length,
			normalizedDomLength: normalizedDomText.length,
			mapLengthMatchesSpoken: this.normalizedToDOM.size === spokenText.length,
			firstFewMappings: Array.from(this.normalizedToDOM.entries())
				.slice(0, 10)
				.map(([pos, { node, offset }]) => ({
					pos,
					offset,
					char: node.textContent?.[offset],
					expected: spokenText[pos],
				})),
		});
	}

	private getStructuralPauseProfile(): StructuralPauseProfile {
		const custom = this.providerOptions().structuralPauses || {};
		const customUnits = custom.units || {};
		const toNumber = (value: unknown, fallback: number): number => {
			if (typeof value === "number" && Number.isFinite(value)) return value;
			if (typeof value === "string" && value.trim()) {
				const parsed = Number(value);
				return Number.isFinite(parsed) ? parsed : fallback;
			}
			return fallback;
		};
		const defaults = DEFAULT_STRUCTURAL_PAUSE_PROFILE;
		return {
			baseMs: toNumber(custom.baseMs, defaults.baseMs),
			units: {
				minor: toNumber(customUnits.minor, defaults.units.minor),
				section: toNumber(customUnits.section, defaults.units.section),
				major: toNumber(customUnits.major, defaults.units.major),
			},
			minMs: toNumber(custom.minMs, defaults.minMs),
			maxMs: toNumber(custom.maxMs, defaults.maxMs),
		};
	}

	private resolvePauseMsFromUnits(units: number): number {
		const profile = this.getStructuralPauseProfile();
		const rate = Math.max(
			MIN_PLAYBACK_RATE,
			Math.min(MAX_PLAYBACK_RATE, Number(this.ttsConfig.rate || 1)),
		);
		const raw = (profile.baseMs * Math.max(0, units)) / rate;
		return Math.max(profile.minMs, Math.min(profile.maxMs, Math.round(raw)));
	}

	private resolveHighlightMode(): HighlightMode {
		const configuredMode = this.providerOptions().highlightMode;
		if (configuredMode === "word" || configuredMode === "sentence") {
			return configuredMode;
		}
		const capabilities = this.currentProvider?.getCapabilities();
		if (capabilities?.defaultHighlightMode) {
			return capabilities.defaultHighlightMode;
		}
		return capabilities?.supportsWordBoundary ? "word" : "sentence";
	}

	private hasExplicitBreakSemantics(text: string): boolean {
		if (!text.includes("<")) return false;
		return /<\s*break\b|<\s*speak\b|<\s*prosody\b|<\s*p\b|<\s*s\b/i.test(text);
	}

	private getBoundaryStrength(element: Element): StructuralPauseStrength {
		if (explicitBreakMsOf(element) !== null) return "major";
		const tagName = element.tagName.toUpperCase();
		if (tagName.match(/^H[1-6]$/)) return "major";
		const role = (element.getAttribute("role") || "").toLowerCase();
		if (role === "heading") return "major";
		if (
			role === "listitem" ||
			role === "row" ||
			role === "option" ||
			role === "radio" ||
			tagName === "LI"
		) {
			return "section";
		}
		return "minor";
	}

	/**
	 * Whether all of `box`'s spoken text sits in one block below it, such as a
	 * filled answer blank holding one `<p>`. Such a box reads with the text
	 * around it; a box holding several blocks, such as a stacked fraction or an
	 * element's whole layout, keeps the pauses between them.
	 */
	private holdsOneSpokenBlock(box: Element, root: Element): boolean {
		let only: Element | null = null;
		for (const textNode of flatTreeTextNodes(box)) {
			if (
				!speakableTextOf(textNode).trim() ||
				isNodeExcludedFromSpeech(textNode, root)
			) {
				continue;
			}
			const block = enclosingBlock(textNode, box);
			if (only && only !== block) return false;
			only = block;
		}
		return true;
	}

	private getBoundaryAnchor(
		node: Text | Element,
		root: Element,
		oneBlockBoxes: Map<Element, boolean>,
	): { anchor: Element; units: number } | null {
		let current =
			node.nodeType === 1 ? (node as Element) : flatTreeParentElement(node);
		let best: Element | null = null;
		while (current && current !== root) {
			// An alternate reads in place of its counterpart, within the counterpart's
			// block. The absolute positioning that clips it out of sight computes its
			// display as `block`, which is no reason to cut the speech around it.
			if (isScreenReaderAlternate(current)) {
				current = flatTreeParentElement(current);
				continue;
			}
			if (isElementHiddenForTTS(current)) return null;
			// The one block inside an inline-block box, such as a filled answer
			// blank holding a `<p>`, flows with the text around the box.
			if (best && isAtomicInlineDisplay(current)) {
				let oneBlock = oneBlockBoxes.get(current);
				if (oneBlock === undefined) {
					oneBlock = this.holdsOneSpokenBlock(current, root);
					oneBlockBoxes.set(current, oneBlock);
				}
				if (oneBlock) best = null;
			}
			const explicitBreakMs = explicitBreakMsOf(current);
			if (explicitBreakMs !== null) {
				return {
					anchor: current,
					units: explicitBreakMs / this.getStructuralPauseProfile().baseMs,
				};
			}
			const role = (current.getAttribute("role") || "").toLowerCase();
			const tagName = current.tagName.toUpperCase();
			if (
				tagName.match(/^H[1-6]$/) ||
				role === "heading" ||
				role === "listitem" ||
				tagName === "LI"
			) {
				best = current;
				break;
			}
			if (!best && isBlockDisplay(current)) best = current;
			current = flatTreeParentElement(current);
		}
		if (!best) return null;
		const strength = this.getBoundaryStrength(best);
		return {
			anchor: best,
			units: this.getStructuralPauseProfile().units[strength],
		};
	}

	/**
	 * `textOffset` is where `normalizedText` starts in the element's visible text:
	 * boundaries are collected over the whole element, and a selection speaks only
	 * part of it.
	 */
	private createSpeechPlan(
		contentElement: Element,
		normalizedText: string,
		textOffset: number,
		language: string,
	): PlanSegment[] {
		const word = this.answerBlankWordFor(language);
		const boundaries = this.collectSpeechPlanBoundaries(
			contentElement,
			language,
			word,
		);
		if (textOffset === 0) {
			return this.createSpeechPlanSegments(normalizedText, boundaries, word);
		}
		// A blank before the selection is no part of it.
		const shifted = new Map<number, SpeechPlanBoundary>();
		for (const [point, boundary] of boundaries) {
			if (point > textOffset) shifted.set(point - textOffset, boundary);
		}
		return this.createSpeechPlanSegments(normalizedText, shifted, word);
	}

	/**
	 * The word read-aloud says for an answer blank in `language`, or null when
	 * it pauses alone: the host chose pauses, or the language has no word.
	 */
	private answerBlankWordFor(language: string): string | null {
		if (this.ttsConfig.answerBlanks === "pause") return null;
		const word = this.spokenWordsIn(language)?.t(ANSWER_BLANK_MESSAGE).trim();
		if (!word || word === ANSWER_BLANK_MESSAGE) return answerBlankWordOf(language);
		// A catalog without the key answers in its fallback locale, English.
		const english = primaryLanguageOf(language) === "en";
		const fallback = english
			? null
			: (this.spokenWordCatalogs.withLocale?.(DEFAULT_LOCALE) ??
					null
				)?.t(ANSWER_BLANK_MESSAGE).trim();
		return fallback && word === fallback ? answerBlankWordOf(language) : word;
	}

	private collectSpeechPlanBoundaries(
		contentElement: Element,
		language: string,
		word: string | null,
	): Map<number, SpeechPlanBoundary> {
		const boundaries = new Map<number, SpeechPlanBoundary>();
		// The same locale the position map used, so the boundary offsets index the
		// text the map built.
		const { text, map } = collectVisibleTextAndMap(
			contentElement,
			this.getTextProcessingOptions(language),
		);
		const nodeStartOffsets = this.createNodeStartOffsets(map);
		// A blank read-aloud names keeps the punctuation closing it for the word;
		// one that only pauses falls after that punctuation.
		const add = (
			point: number,
			units: number,
			pauseOnly: boolean,
			blanks = 0,
		) => {
			const named = blanks > 0 && !!word;
			const boundaryPoint =
				pauseOnly && !named
					? point + closingPunctuationLength(text.slice(point))
					: point;
			if (boundaryPoint > 0 || named) {
				const existing = boundaries.get(boundaryPoint);
				boundaries.set(boundaryPoint, {
					units: Math.max(existing?.units ?? 0, units),
					pauseOnly: (existing?.pauseOnly ?? true) && pauseOnly,
					blanks: (existing?.blanks ?? 0) + (named ? blanks : 0),
				});
			}
		};
		const { atNode, inNode, trailingBlanks } = this.collectStructuralBreaks(
			contentElement,
			(node) => nodeStartOffsets.has(node as Text),
		);
		for (const [node, { units, pauseOnly, blanks }] of atNode) {
			add(nodeStartOffsets.get(node as Text) ?? 0, units, pauseOnly, blanks);
		}
		for (const { index, units, named } of drawnGapResumeIndexes(map, inNode)) {
			add(index, units, true, named ? 1 : 0);
		}
		if (trailingBlanks > 0) {
			add(
				text.length,
				DRAWN_BLANK_BREAK_MS / this.getStructuralPauseProfile().baseMs,
				true,
				trailingBlanks,
			);
		}
		return boundaries;
	}

	/**
	 * The structural pause before each text node that adds to the spoken text,
	 * as `contributes` tells: its units, and whether it is only an authored pause,
	 * which closing punctuation at the node's start is spoken before.
	 *
	 * A boundary falls where the spoken text enters a block other than the one
	 * the previous spoken text was in, and after a `<br>`, which pauses as
	 * briefly as a minor block. Every contributing node records its block, the
	 * first one included: inline markup such as `<u>` or `<i>` starts a new text
	 * node in the same block, which is no place to cut the speech or pause it. A
	 * node that adds nothing, such as whitespace collapsed into the space before
	 * it, records nothing and carries a line break on, so the boundary falls on
	 * the first word after it. An element with `data-tts-break-ms` and no spoken
	 * text, such as an empty answer blank, pauses at the first word after it for
	 * its authored time, scaled by the rate and clamped like every structural
	 * pause. An element in `atoms` takes a text node's place, as one unit. A
	 * gap drawn in a text node pauses as an empty answer blank does, where the
	 * speech resumes after it: within the node, or before the next one.
	 */
	private collectStructuralBreaks(
		contentElement: Element,
		contributes: (node: Text | Element) => boolean,
		atoms: ReadonlySet<Element> = new Set(),
	): StructuralBreaks {
		const breaks = new Map<Text | Element, SpeechPlanBoundary>();
		const inNode: StructuralBreaks["inNode"] = new Map();
		const profile = this.getStructuralPauseProfile();
		const gapUnits = DRAWN_BLANK_BREAK_MS / profile.baseMs;
		const lineBreakUnits = profile.units.minor;
		let previousBoundaryAnchor: Element | null = null;
		let pendingLineBreak = false;
		let pendingBreakMs = 0;
		let pendingBlanks = 0;
		// Whether the last text spoken lies outside what is read, as text before
		// or past a selection does: no blank from there to the next text read is
		// part of the read.
		let pastUnread = false;
		const oneBlockBoxes = new Map<Element, boolean>();
		const entries = flatTreeTextNodesWithBreaks(contentElement, atoms);
		for (const {
			node: textNode,
			afterLineBreak,
			breakMsBefore,
			blanksBefore,
		} of entries) {
			pendingLineBreak ||= afterLineBreak;
			pendingBreakMs = Math.max(pendingBreakMs, breakMsBefore);
			pendingBlanks += blanksBefore;
			if (
				!flatTreeParentElement(textNode) ||
				isNodeExcludedFromSpeech(textNode, contentElement)
			) {
				continue;
			}
			// A gap drawn in the text pauses where the speech resumes after it, in
			// this node or, when nothing follows it here, before the next one.
			// A gap alone on its line, as a separator rule is, pauses and is no
			// blank to name.
			let gapsEndingNode = 0;
			let blanksEndingNode = 0;
			if (textNode.nodeType === 3) {
				const speakable = speakableTextOf(textNode as Text);
				let alone: boolean | undefined;
				for (const { end, endsHere, named } of drawnGapsIn(textNode as Text)) {
					// A gap markup splits pauses once, where it ends.
					if (!endsHere) continue;
					alone ??= fillsLineAlone(textNode as Text);
					const resume = speakable.slice(end).search(/\S/);
					if (resume === -1) {
						gapsEndingNode++;
						if (!alone && named) blanksEndingNode++;
						continue;
					}
					const gaps = inNode.get(textNode as Text) ?? [];
					gaps.push({
						offset: end + resume,
						units: gapUnits,
						named: !alone && named,
					});
					inNode.set(textNode as Text, gaps);
				}
			}
			if (!contributes(textNode)) {
				// Text that speaks and is not read lies outside what is read; a gap
				// alone in its node speaks nothing, and is read with the text around.
				if (
					textNode.nodeType !== 3 ||
					speakableTextOf(textNode as Text).trim()
				) {
					pastUnread = true;
				}
				if (pastUnread) pendingBlanks = 0;
				if (gapsEndingNode > 0) {
					pendingBreakMs = Math.max(pendingBreakMs, DRAWN_BLANK_BREAK_MS);
					if (!pastUnread) pendingBlanks += blanksEndingNode;
				}
				continue;
			}
			if (pastUnread) pendingBlanks = 0;
			pastUnread = false;
			const boundary = this.getBoundaryAnchor(
				textNode,
				contentElement,
				oneBlockBoxes,
			);
			const blockUnits =
				boundary && boundary.anchor !== previousBoundaryAnchor
					? boundary.units
					: null;
			if (blockUnits !== null || pendingLineBreak || pendingBreakMs > 0) {
				breaks.set(textNode, {
					units: Math.max(
						blockUnits ?? 0,
						pendingLineBreak ? lineBreakUnits : 0,
						pendingBreakMs / profile.baseMs,
					),
					pauseOnly:
						blockUnits === null && !pendingLineBreak && pendingBreakMs > 0,
					blanks: pendingBlanks,
				});
			}
			if (boundary) previousBoundaryAnchor = boundary.anchor;
			pendingLineBreak = false;
			pendingBreakMs = gapsEndingNode > 0 ? DRAWN_BLANK_BREAK_MS : 0;
			pendingBlanks = blanksEndingNode;
		}
		// Blanks an element draws after the last text, as one ending a sentence does.
		return {
			atNode: breaks,
			inNode,
			trailingBlanks: pastUnread ? 0 : pendingBlanks + entries.blanksAfter,
		};
	}

	/**
	 * Generated math speech plays chunk by chunk, so it pauses between chunks:
	 * a prose chunk is cut where the plan path would cut visible text, and a
	 * pause before a chunk's first text falls after the chunk before it. A math
	 * chunk is never cut. Punctuation alone then joins the chunk before it.
	 */
	private addStructuralPausesToChunks(
		chunks: SpeechCompositionChunk[],
		contentElement: Element,
		word: string | null = null,
	): SpeechCompositionChunk[] {
		// An equation is one unit: its pause falls before it, also when its
		// MathJax output holds no spoken text node.
		const atoms = new Set<Element>();
		const chunkTextNodes = chunks.map((chunk): Array<Text | Element> => {
			if (chunk.visibleMap) {
				return Array.from(
					new Set(
						Array.from(chunk.visibleMap.values(), (mapping) => mapping.node),
					),
				);
			}
			if (!chunk.sourceElement) return [];
			if (chunk.mathAlignment) {
				atoms.add(chunk.sourceElement);
				return [chunk.sourceElement];
			}
			return flatTreeTextNodes(chunk.sourceElement);
		});
		const contributing = new Set(chunkTextNodes.flat());
		const {
			atNode: breaks,
			inNode,
			trailingBlanks,
		} = this.collectStructuralBreaks(
			contentElement,
			(node) => contributing.has(node),
			atoms,
		);
		// A pause the plan put after a chunk, such as at an answer blank math
		// draws, scales with the rate as every structural pause does.
		const baseMs = this.getStructuralPauseProfile().baseMs;
		const plannedUnits = (chunk: SpeechCompositionChunk) =>
			chunk.pauseMsAfter ? chunk.pauseMsAfter / baseMs : undefined;
		const withPlannedPause = (
			chunk: SpeechCompositionChunk,
		): SpeechCompositionChunk => {
			const units = plannedUnits(chunk);
			return units === undefined
				? { ...chunk }
				: { ...chunk, pauseMsAfter: this.resolvePauseMsFromUnits(units) };
		};
		if (
			breaks.size === 0 &&
			inNode.size === 0 &&
			!(word && trailingBlanks > 0)
		) {
			const planned = joinLonePunctuation(chunks.map(withPlannedPause));
			const last = planned[planned.length - 1];
			if (last) last.pauseMsAfter = 0;
			return planned;
		}
		// Each gap drawn in a text node, by where the speech resumes after it.
		const gapsLeft = drawnGapsLeftOf(inNode);
		const out: SpeechCompositionChunk[] = [];
		const pauseAfterLast = (units: number) => {
			const previous = out[out.length - 1];
			if (!previous) return;
			previous.pauseMsAfter = Math.max(
				previous.pauseMsAfter ?? 0,
				this.resolvePauseMsFromUnits(units),
			);
		};
		// "(pause) blank (pause)": the word, with the punctuation closing the
		// blank, is a chunk of its own, which shows nothing to highlight.
		const announceBlank = (units: number, closing = "") => {
			if (!word) return;
			const pauseMsAfter = this.resolvePauseMsFromUnits(units);
			out.push({
				...buildProseChunk(`${word}${closing.trim()}`, {
					sourceElement: null,
					regionElement: null,
					visibleMap: new Map(),
				}),
				pauseMsAfter,
			});
		};
		const pauseAtBlank = (cut: SpeechPlanBoundary) => {
			pauseAfterLast(cut.units);
			for (let blank = 0; blank < (cut.blanks ?? 0); blank++) {
				announceBlank(cut.units);
			}
		};
		const started = new Set<Text | Element>();
		chunks.forEach((chunk, chunkIndex) => {
			const map = chunk.visibleMap;
			const splittable =
				!!map &&
				!chunk.audio &&
				!chunk.plainFallback &&
				chunk.speechText === chunk.visibleText;
			if (!splittable) {
				const first = chunkTextNodes[chunkIndex].find((node) => breaks.has(node));
				const leading = first && !started.has(first) ? breaks.get(first) : null;
				if (leading) pauseAtBlank(leading);
				for (const node of chunkTextNodes[chunkIndex]) started.add(node);
				out.push(withPlannedPause(chunk));
				return;
			}
			const text = chunk.visibleText;
			const cuts = new Map<number, SpeechPlanBoundary>();
			// A blank read-aloud names keeps the punctuation closing it for the
			// word, so it cuts before that punctuation.
			const cutAt = (index: number, cut: SpeechPlanBoundary) => {
				const named = !!word && (cut.blanks ?? 0) > 0;
				const point =
					cut.pauseOnly && !named
						? index + closingPunctuationLength(text.slice(index))
						: index;
				if (point === 0) {
					if (!named) {
						pauseAfterLast(cut.units);
						return;
					}
					// The words follow what was read before this chunk.
					pauseAfterLast(cut.units);
					const closing = closingPunctuationLength(text);
					for (let blank = 1; blank <= (cut.blanks ?? 0); blank++) {
						announceBlank(
							cut.units,
							blank === cut.blanks ? text.slice(0, closing) : "",
						);
					}
					skipTo = Math.max(skipTo, closing);
					return;
				}
				// A pause after the chunk's last word falls after the chunk.
				const at = Math.min(point, text.length);
				const existing = cuts.get(at);
				cuts.set(at, {
					units: Math.max(existing?.units ?? 0, cut.units),
					pauseOnly: (existing?.pauseOnly ?? true) && cut.pauseOnly,
					blanks: (existing?.blanks ?? 0) + (named ? (cut.blanks ?? 0) : 0),
				});
			};
			let skipTo = 0;
			for (let index = 0; index < text.length; index++) {
				const mapping = map.get(index);
				if (!mapping) continue;
				// Gaps before a node's first character read, as before a selection
				// starting in it, are no part of the read.
				if (!started.has(mapping.node)) {
					const gaps = gapsLeft.get(mapping.node);
					while (gaps?.length && gaps[0].offset < mapping.offset) gaps.shift();
				}
				for (const gap of takeDrawnGapsReached(gapsLeft, mapping)) {
					cutAt(index, {
						units: gap.units,
						pauseOnly: true,
						blanks: gap.named ? 1 : 0,
					});
				}
				if (started.has(mapping.node)) continue;
				started.add(mapping.node);
				const nodeBreak = breaks.get(mapping.node);
				if (nodeBreak) cutAt(index, nodeBreak);
			}
			// A chunk whose closing punctuation a named blank took reads on after it.
			if (cuts.size === 0 && skipTo === 0) {
				out.push(withPlannedPause(chunk));
				return;
			}
			// Pieces between the cuts; punctuation alone after an authored pause
			// joins the piece before it, as on the plan path.
			// Each piece with the blanks named after it, each by the punctuation
			// closing it, which is said with its word.
			const pieces: Array<{
				start: number;
				end: number;
				units?: number;
				blanks: string[];
			}> = [];
			let start = skipTo;
			const points = [...cuts.keys()]
				.filter((point) => point < text.length && point > skipTo)
				.sort((a, b) => a - b);
			const maxUnits = (a?: number, b?: number) =>
				a === undefined ? b : b === undefined ? a : Math.max(a, b);
			for (const end of [...points, text.length]) {
				const span = trimSpan(text, start, end);
				const cut = cuts.get(end);
				const units = cut?.units;
				const afterPauseOnly = cuts.get(start)?.pauseOnly ?? false;
				start = end;
				const blanks: string[] = [];
				if (cut?.blanks) {
					const closing = closingPunctuationLength(text.slice(end));
					for (let blank = 1; blank < cut.blanks; blank++) blanks.push("");
					blanks.push(text.slice(end, end + closing));
					start = end + closing;
				}
				const previous = pieces[pieces.length - 1];
				if (span.end <= span.start) {
					if (previous) {
						previous.units = maxUnits(previous.units, units);
						previous.blanks.push(...blanks);
					} else if (units !== undefined) {
						pauseAfterLast(units);
						for (const closing of blanks) announceBlank(units, closing);
					}
					continue;
				}
				if (
					previous &&
					afterPauseOnly &&
					/^[\p{P}\s]+$/u.test(text.slice(span.start, span.end))
				) {
					previous.end = span.end;
					previous.units = maxUnits(previous.units, units);
					previous.blanks.push(...blanks);
					continue;
				}
				pieces.push({ ...span, units, blanks });
			}
			const lastPiece = pieces[pieces.length - 1];
			if (lastPiece) {
				lastPiece.units = maxUnits(lastPiece.units, plannedUnits(chunk));
			}
			for (const piece of pieces) {
				const pieceMap: NormalizedTextMap = new Map();
				for (let index = piece.start; index < piece.end; index++) {
					const mapping = map.get(index);
					if (mapping) pieceMap.set(index - piece.start, mapping);
				}
				out.push({
					...buildProseChunk(text.slice(piece.start, piece.end), {
						sourceElement: chunk.sourceElement,
						regionElement: chunk.regionElement ?? null,
						visibleMap: pieceMap,
					}),
					pauseMsAfter:
						piece.units === undefined
							? 0
							: this.resolvePauseMsFromUnits(piece.units),
				});
				for (const closing of piece.blanks) {
					announceBlank(piece.units ?? 0, closing);
				}
			}
		});
		// Blanks that end the text follow everything read.
		pauseAtBlank({
			units: DRAWN_BLANK_BREAK_MS / this.getStructuralPauseProfile().baseMs,
			pauseOnly: true,
			blanks: word ? trailingBlanks : 0,
		});
		const joined = joinLonePunctuation(out);
		// A pause at the end of the text has nothing to separate.
		const last = joined[joined.length - 1];
		if (last) last.pauseMsAfter = 0;
		return joined;
	}

	private createNodeStartOffsets(
		map: Map<number, { node: Text; offset: number }>,
	): Map<Text, number> {
		const nodeStartOffsets = new Map<Text, number>();
		for (const [normalizedIndex, mapping] of map.entries()) {
			if (!nodeStartOffsets.has(mapping.node)) {
				nodeStartOffsets.set(mapping.node, normalizedIndex);
			}
		}
		return nodeStartOffsets;
	}

	private createSpeechPlanSegments(
		normalizedText: string,
		boundaries: Map<number, SpeechPlanBoundary>,
		word: string | null = null,
	): PlanSegment[] {
		// A blank named at either end of the text still says its word.
		const points = Array.from(boundaries.keys())
			.filter((point) =>
				boundaries.get(point)?.blanks
					? point <= normalizedText.length
					: point > 0 && point < normalizedText.length,
			)
			.sort((a, b) => a - b);
		const segments: Array<PlanSegment & { afterPauseOnly: boolean }> = [];
		let start = 0;
		for (const point of points) {
			const { start: segmentStart, end: segmentEnd } = trimSpan(
				normalizedText,
				start,
				point,
			);
			const pauseMsAfter = this.resolvePauseMsFromUnits(
				boundaries.get(point)?.units ?? 0,
			);
			if (segmentEnd > segmentStart) {
				segments.push({
					text: normalizedText.substring(segmentStart, segmentEnd),
					startOffset: segmentStart,
					pauseMsAfter,
					afterPauseOnly: boundaries.get(start)?.pauseOnly ?? false,
				});
			} else {
				// Two boundaries with only space between them, such as an empty
				// blank beside a token gap, pause once, for the longer time.
				const previous = segments[segments.length - 1];
				if (previous) {
					previous.pauseMsAfter = Math.max(previous.pauseMsAfter ?? 0, pauseMsAfter);
				}
			}
			start = point;
			const blanks = word ? (boundaries.get(point)?.blanks ?? 0) : 0;
			if (blanks > 0) {
				// "(pause) blank (pause)" for each, the punctuation closing the last
				// said with its word.
				const closing = closingPunctuationLength(normalizedText.slice(point));
				for (let blank = 1; blank <= blanks; blank++) {
					const tail =
						blank === blanks
							? normalizedText.slice(point, point + closing).trim()
							: "";
					segments.push({
						text: `${word}${tail}`,
						startOffset: point,
						pauseMsAfter,
						announced: true,
						afterPauseOnly: false,
					});
				}
				start = point + closing;
			}
		}
		const tail = normalizedText.substring(start);
		const tailLeading = tail.match(/^\s*/)?.[0].length || 0;
		const tailStart = start + tailLeading;
		if (tailStart < normalizedText.length) {
			segments.push({
				text: normalizedText.substring(tailStart).trimEnd(),
				startOffset: tailStart,
				pauseMsAfter: 0,
				afterPauseOnly: boundaries.get(start)?.pauseOnly ?? false,
			});
		}
		// Punctuation alone after an authored pause, such as the comma between
		// two empty blanks in `[blank], [blank], and`, joins the segment before
		// it: a voice can say a lone mark as "comma". A block holding only a
		// mark, such as an answer choice `?`, keeps its own segment.
		const joined: PlanSegment[] = [];
		for (const { afterPauseOnly, ...segment } of segments) {
			const previous = joined[joined.length - 1];
			if (
				previous &&
				!previous.announced &&
				afterPauseOnly &&
				/^[\p{P}\s]+$/u.test(segment.text)
			) {
				previous.text = normalizedText.substring(
					previous.startOffset,
					segment.startOffset + segment.text.length,
				);
				previous.pauseMsAfter = Math.max(
					previous.pauseMsAfter ?? 0,
					segment.pauseMsAfter ?? 0,
				);
				continue;
			}
			joined.push(segment);
		}
		// A blank that ends the text has nothing after it to pause before.
		const last = joined[joined.length - 1];
		if (last?.announced) last.pauseMsAfter = 0;
		return joined;
	}

	private segmentSentences(text: string): SharedSentenceSegment[] {
		return segmentTextToSentences(text, { locale: this.readLocale });
	}

	private createSeekSegmentsFromText(text: string): TTSSpeechSegment[] {
		return this.segmentSentences(text)
			.map((segment) => {
				const leadingWhitespace = segment.text.match(/^\s*/)?.[0].length || 0;
				const trimmed = segment.text.trim();
				return {
					text: trimmed,
					startOffset: segment.offset + leadingWhitespace,
					pauseMsAfter: 0,
				};
			})
			.filter((segment) => segment.text.length > 0);
	}

	private splitSegmentsAtBoundaries(
		segments: TTSSpeechSegment[],
		boundaryOffsets: number[],
		sourceText: string,
	): TTSSpeechSegment[] {
		if (segments.length === 0 || boundaryOffsets.length === 0) return segments;
		const normalizedBoundaries = Array.from(new Set(boundaryOffsets))
			.filter((offset) => Number.isFinite(offset) && offset > 0)
			.sort((left, right) => left - right);
		if (normalizedBoundaries.length === 0) return segments;
		const result: TTSSpeechSegment[] = [];
		for (const segment of segments) {
			const segmentStart = segment.startOffset;
			const segmentEnd = segment.startOffset + segment.text.length;
			const splitPoints = normalizedBoundaries.filter(
				(offset) => offset > segmentStart && offset < segmentEnd,
			);
			if (splitPoints.length === 0) {
				result.push(segment);
				continue;
			}
			let cursor = segmentStart;
			for (const point of [...splitPoints, segmentEnd]) {
				const { start: startOffset, end: endOffset } = trimSpan(
					sourceText,
					cursor,
					point,
				);
				if (endOffset > startOffset) {
					result.push({
						text: sourceText.substring(startOffset, endOffset),
						startOffset,
						pauseMsAfter: 0,
					});
				}
				cursor = point;
			}
		}
		return result;
	}

	private createSentenceHighlightSegments(args: {
		contentToSpeak: string;
		shouldUsePlan: boolean;
		playbackSegments: TTSSpeechSegment[];
	}): TTSSpeechSegment[] {
		const grammaticalSegments = this.createSeekSegmentsFromText(
			args.contentToSpeak,
		);
		if (!args.shouldUsePlan || args.playbackSegments.length === 0) {
			return grammaticalSegments;
		}
		const structuralBoundaries = args.playbackSegments
			.map((segment) => segment.startOffset)
			.filter((offset) => offset > 0);
		return this.splitSegmentsAtBoundaries(
			grammaticalSegments,
			structuralBoundaries,
			args.contentToSpeak,
		);
	}

	private createSeekSegmentsFromSpeechChunks(
		chunks: SpeechCompositionChunk[],
	): TTSSpeechSegment[] {
		// One seek segment per chunk, at offsets into a virtual text that joins the
		// chunks with one separator character. A chunk whose speech is SSML is
		// measured by its plain fallback or visible text.
		let offset = 0;
		return chunks.map((chunk) => {
			const speechText =
				chunk.plainFallback?.speechText ||
				(this.hasExplicitBreakSemantics(chunk.speechText)
					? chunk.visibleText
					: chunk.speechText) ||
				chunk.visibleText;
			const text =
				normalizeTextForSpeech(speechText) || chunk.visibleText || "";
			const segment = {
				text,
				startOffset: offset,
				pauseMsAfter: chunk.pauseMsAfter ?? 0,
			};
			offset += text.length + 1;
			return segment;
		});
	}

	private getCurrentSeekSegmentIndex(): number {
		return Math.max(
			0,
			this.getSegmentIndexForOffset(
				this.seekSegments,
				this.currentBoundaryOffset,
			),
		);
	}

	private async speakWithPlan(
		segments: PlanSegment[],
		runId: number,
		options?: { highlightMode?: HighlightMode },
	): Promise<void> {
		if (!this.provider || segments.length === 0) return;
		const shouldTrackSentenceProgress = options?.highlightMode === "sentence";
		const providerWithPlan = this.provider;
		if (
			!shouldTrackSentenceProgress &&
			typeof providerWithPlan.speakSegments === "function"
		) {
			await this.waitWhilePaused(runId);
			if (runId !== this.speakRunId || this.provider !== providerWithPlan) {
				return;
			}
			// Until a word sounds, a seek or speed change counts from where this run
			// starts, a restart's target included; the boundary handler below adds
			// no offset of its own.
			this.currentBoundaryOffset = segments[0].startOffset;
			const spoken = this.spellOutSegments(segments);
			const originalOnWordBoundary = this.provider.onWordBoundary;
			this.provider.onWordBoundary = (
				spokenWord: string,
				spokenPosition: number,
				spokenLength?: number,
			) => {
				const read = spoken.boundary(spokenWord, spokenPosition, spokenLength);
				// An announced word, such as "blank", has nothing to highlight.
				if (!read) return;
				const [word, position, length] = read;
				// Positions index the whole plan, so the highlight handler adds no
				// part offset; between boundaries the offset is the spoken position,
				// which a seek starts from.
				const reached = this.currentBoundaryOffset;
				this.currentBoundaryOffset = 0;
				try {
					originalOnWordBoundary?.(word, position, length);
				} finally {
					this.currentBoundaryOffset = Number.isFinite(position)
						? position
						: reached;
				}
			};
			const planRange = spoken.planRange ?? null;
			this.spokenPlanRange = planRange;
			try {
				await providerWithPlan.speakSegments(
					this.segmentsWithinLimit(spoken.segments),
				);
			} finally {
				if (this.spokenPlanRange === planRange) this.spokenPlanRange = null;
				if (runId === this.speakRunId && this.provider === providerWithPlan) {
					this.provider.onWordBoundary = originalOnWordBoundary;
				}
			}
			return;
		}
		this.configureWordBoundaryHighlighting({
			highlightMode: options?.highlightMode || "word",
			wordBoundaryOffset: this.activeWordBoundaryOffset,
		});
		for (const segment of segments) {
			await this.waitWhilePaused(runId);
			if (runId !== this.speakRunId) return;
			this.currentBoundaryOffset = segment.startOffset;
			if (segment.announced) {
				// A word the content does not show, such as "blank", highlights
				// nothing.
				const provider = this.provider;
				const onWordBoundary = provider.onWordBoundary;
				provider.onWordBoundary = undefined;
				try {
					await this.speakWithinLimit(segment.text, runId, undefined);
				} finally {
					if (provider.onWordBoundary === undefined) {
						provider.onWordBoundary = onWordBoundary;
					}
				}
			} else {
				await this.speakPlanSegment(segment, runId, shouldTrackSentenceProgress);
			}
			const pauseMs = segment.pauseMsAfter ?? 0;
			if (pauseMs > 0 && runId === this.speakRunId) {
				await this.waitStructuralPause(pauseMs);
			}
		}
	}

	/** Speak one segment of the plan's text, highlighting it as it plays. */
	private async speakPlanSegment(
		segment: TTSSpeechSegment,
		runId: number,
		shouldTrackSentenceProgress: boolean,
	): Promise<void> {
		const highlightSegment = () => {
			this.highlightSentenceSegment(segment.startOffset, segment.text);
		};
		if (shouldTrackSentenceProgress) {
			this.runWhenPlaybackStarts(runId, highlightSegment);
		}
		this.wordlessPartHighlight = highlightSegment;
		try {
			await this.speakWithinLimit(
				segment.text,
				runId,
				this.readTextSource(segment.startOffset),
			);
		} finally {
			if (this.wordlessPartHighlight === highlightSegment) {
				this.wordlessPartHighlight = null;
			}
		}
	}

	/**
	 * `startOffset` indexes the spoken text; the position map indexes the whole
	 * content element, which for a selection starts `activeWordBoundaryOffset`
	 * characters earlier.
	 */
	private highlightSentenceSegment(startOffset: number, text: string): void {
		this.highlightSpokenRange(startOffset, text.trimEnd().length);
	}

	/** Paint `length` characters of the spoken text from `startOffset`. */
	private highlightSpokenRange(startOffset: number, length: number): void {
		if (!this.highlightCoordinator || typeof document === "undefined") return;
		if (length <= 0) return;
		const mapStart = startOffset + this.activeWordBoundaryOffset;
		const start = this.normalizedToDOM.get(mapStart);
		const end = this.normalizedToDOM.get(mapStart + length - 1);
		if (!start || !end) return;
		// One range per tree: a sentence running into a shadow root paints in both.
		const ranges = createRangesFromVisibleMap(
			this.normalizedToDOM,
			mapStart,
			mapStart + length,
		);
		if (ranges.length === 0) return;
		this.paintTTSSentenceRanges(ranges);
		this.activeSentenceStartOffset = startOffset;
	}

	private getSegmentIndexForOffset(
		segments: TTSSpeechSegment[],
		offset: number,
	): number {
		if (segments.length === 0) return -1;
		let index = -1;
		for (let i = 0; i < segments.length; i++) {
			if (segments[i].startOffset <= offset) {
				index = i;
			} else {
				break;
			}
		}
		return index;
	}

	private highlightSentenceForOffset(offset: number): void {
		const segments = this.sentenceHighlightSegments;
		if (!this.highlightCoordinator || segments.length === 0) return;
		const segmentIndex = this.getSegmentIndexForOffset(segments, offset);
		if (segmentIndex < 0) return;
		const segment = segments[segmentIndex];
		if (!segment) return;
		if (this.activeSentenceStartOffset === segment.startOffset) return;
		this.highlightSentenceSegment(segment.startOffset, segment.text);
	}

	/**
	 * Read `target` aloud: a range reads the text it selects, an element its
	 * content. A node with a spoken card that the target holds whole reads its
	 * card, `catalogId` names the card of the content root, and math reads as
	 * math speech.
	 *
	 * Content marked not-to-be-spoken is never read, a named card included. When
	 * the target holds nothing speakable, nothing is spoken and playback already
	 * running continues.
	 */
	async speak(
		target: Range | Element,
		options: SpeakOptions = {},
	): Promise<void> {
		this.assertNotDisposed();
		const pendingReadiness = this.pendingReadiness();
		// A speak waiting on its provider is already the current run, so a pause
		// or stop issued meanwhile applies to it.
		const owner = options.ownerId ?? null;
		const waitingRunId = pendingReadiness ? this.beginRun(owner) : null;
		if (pendingReadiness) {
			try {
				await pendingReadiness;
			} catch (error) {
				if (waitingRunId === this.speakRunId) this.setState(PlaybackState.IDLE);
				throw error;
			}
			this.assertNotDisposed();
			if (waitingRunId !== this.speakRunId) return;
		}
		if (!this.provider) {
			if (waitingRunId !== null) this.setState(PlaybackState.IDLE);
			throw toTTSStartFailure(new Error("TTS service not initialized"));
		}
		const language = this.resolveReadLanguage(
			isRange(target) ? target.startContainer : target,
			options.language,
		);
		const content = isRange(target)
			? this.resolveRangeTarget(target, options, language)
			: this.resolveElementTarget(target, options, language);
		if (!content) {
			if (waitingRunId !== null) this.setState(PlaybackState.IDLE);
			return;
		}
		const runId = waitingRunId ?? this.beginRun(owner);
		// The words read-aloud says itself, in the content's language, load
		// within the run, so a pause, stop or newer read applies meanwhile.
		const spokenWordsLoad = this.loadSpokenWords(language.locale);
		if (spokenWordsLoad) {
			await spokenWordsLoad;
			this.assertNotDisposed();
			if (runId !== this.speakRunId) return;
		}
		if (
			options.rate !== undefined ||
			options.pitch !== undefined ||
			options.volume !== undefined
		) {
			await this.applyRunSettings(options);
			if (runId !== this.speakRunId) return;
		}
		await this.speakContent(content.text, content.options, runId);
	}

	/**
	 * Sets the rate, pitch and volume a run starts at, after any rate write in
	 * flight. The run has no playback yet, so nothing restarts.
	 */
	private async applyRunSettings(
		options: Pick<SpeakOptions, "rate" | "pitch" | "volume">,
	): Promise<void> {
		await this.playbackRateWriteQueue;
		const settings: Partial<TTSConfig> = {};
		if (options.rate !== undefined) {
			const nextRate = this.normalizePlaybackRate(options.rate);
			const currentRate = this.normalizePlaybackRate(
				Number(this.ttsConfig.rate ?? 1),
			);
			if (nextRate !== currentRate) settings.rate = nextRate;
		}
		if (options.pitch !== undefined && options.pitch !== this.ttsConfig.pitch) {
			settings.pitch = options.pitch;
		}
		if (
			options.volume !== undefined &&
			options.volume !== this.ttsConfig.volume
		) {
			settings.volume = options.volume;
		}
		if (Object.keys(settings).length > 0) await this.updateSettings(settings);
	}

	/**
	 * Suppression is read from the live ancestors of what is read, because the
	 * element carrying it may sit above the content root.
	 */
	private isSuppressedTarget(node: Node): boolean {
		if (!isNodeSuppressedForTTS(node)) return false;
		console.warn(
			"[tts] the content to read lies inside content marked not-to-be-spoken; nothing was spoken.",
		);
		return true;
	}

	private resolveElementTarget(
		root: Element,
		options: SpeakOptions,
		language: { contentLanguage?: string; locale: string },
	): { text: string; options: SpeakContentOptions } | null {
		if (this.isSuppressedTarget(root)) return null;
		const contentOptions: SpeakContentOptions = {
			catalogId: options.catalogId,
			catalogContext: options.catalogContext,
			language: language.locale,
			contentLanguage: language.contentLanguage,
			contentElement: root,
		};
		// Math-aware, so an element holding only an equation still reads; a spoken
		// card reads for content with no text, an image among them.
		const text = collectMathAwareTextAndMap(
			root,
			this.getTextProcessingOptions(language.locale),
		).visibleText.trim();
		if (!text && !this.holdsSpokenCard(root, contentOptions)) {
			console.warn(
				"[tts] the content to read holds no speakable text; nothing was spoken.",
			);
			return null;
		}
		return { text, options: contentOptions };
	}

	/** Whether the root's card, or a card of a node inside it, would be read. */
	private holdsSpokenCard(root: Element, options: SpeakContentOptions): boolean {
		if (!this.catalogResolver) return false;
		if (options.catalogId) {
			const card = this.catalogResolver.getAlternative(options.catalogId, {
				type: "spoken",
				language: options.language,
				useFallback: true,
				context: options.catalogContext,
				form: "content",
			});
			if (card?.content !== undefined) return true;
		}
		return this.collectCatalogSpeechChunks(root, options).some(
			(chunk) => chunk.sourceElement,
		);
	}

	private resolveRangeTarget(
		range: Range,
		options: SpeakOptions,
		language: { contentLanguage?: string; locale: string },
	): { text: string; options: SpeakContentOptions } | null {
		if (this.isSuppressedTarget(range.commonAncestorContainer)) return null;
		// Highlighting stays scoped to the content root when one is named, else to
		// the selection's nearest element.
		const ancestor = range.commonAncestorContainer;
		const root =
			options.contentRoot ||
			(ancestor.nodeType === Node.ELEMENT_NODE
				? (ancestor as Element)
				: composedParentElement(ancestor));
		if (!root) return null;

		const selected = collectRangeTextForSpeech(range, root);
		const selectedText = selected.text.trim();
		if (!selectedText) {
			if (selected.filtered) {
				console.warn(
					"[tts] every part of the selection is either hidden or marked not-to-be-spoken; nothing was spoken.",
				);
			}
			return null;
		}

		// The spoken text and its offset come from the root's visible-text map, which
		// the highlight position map and the structural speech plan index too. Joined
		// from raw text nodes instead, a selection loses the space the map inserts
		// between blocks, and every offset after that boundary drifts.
		const mapped = this.selectMappedRangeText(range, root, language.locale);
		let text = selectedText;
		let offset = mapped?.offset ?? 0;
		if (mapped) {
			text = mapped.text;
		} else {
			// Filtered the same way as the speech itself: the offset indexes into the
			// highlight text, which comes from the exclusion-aware collectors.
			const beforeRange = document.createRange();
			beforeRange.selectNodeContents(root);
			beforeRange.setEnd(range.startContainer, range.startOffset);
			const textBeforeRange = collectRangeTextForSpeech(beforeRange, root).text;
			const normalizedTextBeforeRange = normalizeTextForSpeech(textBeforeRange);
			offset =
				normalizedTextBeforeRange.length +
				(/\s$/.test(textBeforeRange) && normalizedTextBeforeRange ? 1 : 0);
		}

		logger.debug("selection offset calculation:", {
			selectedText: text,
			mapped: !!mapped,
			offset,
			rootTag: root.tagName,
		});

		return {
			text,
			options: {
				// The root's card reads only when the selection holds all of the root.
				catalogId:
					options.catalogId && rangeHoldsSpeakableElement(range, root, root)
						? options.catalogId
						: undefined,
				catalogContext: options.catalogContext,
				language: language.locale,
				contentLanguage: language.contentLanguage,
				contentElement: root,
				contentRange: range,
				wordBoundaryOffset: offset,
			},
		};
	}

	private async speakContent(
		text: string,
		options: SpeakContentOptions,
		runId: number,
	): Promise<void> {
		let playbackStartBarrier: (() => void) | null = null;
		try {
			await this.applyLanguageSettings(options);
			if (runId !== this.speakRunId) return;
			const resolvedContent = await this.resolveSpeechContent(text, options);
			if (runId !== this.speakRunId) return;
			const {
				contentToSpeak,
				speechText,
				highlightText,
				normalizedText,
				usedCatalogSpoken,
				speechSource,
				speechMatchesVisibleText,
				speechChunks,
			} = resolvedContent;
			this.logResolvedSpeechContent({
				contentToSpeak,
				speechSource,
				catalogId: options.catalogId,
			});
			this.initializeSpeakTracking(highlightText, options);
			const highlightMode = speechMatchesVisibleText
				? this.resolveHighlightMode()
				: "sentence";
			this.activeHighlightMode = highlightMode;
			const wordBoundaryOffset = options.wordBoundaryOffset || 0;
			this.activeWordBoundaryOffset = wordBoundaryOffset;
			const hasExplicitBreaks = this.hasExplicitBreakSemantics(contentToSpeak);
			const shouldUsePlan =
				!!this.currentContentElement &&
				!usedCatalogSpoken &&
				!hasExplicitBreaks &&
				speechMatchesVisibleText;
			this.playbackChunks = speechChunks?.length ? speechChunks : [];
			if (this.playbackChunks.length) {
				this.seekSegments = this.createSeekSegmentsFromSpeechChunks(
					this.playbackChunks,
				);
			} else if (hasExplicitBreaks || !speechMatchesVisibleText) {
				// Authored SSML breaks, and speech that differs from the visible text,
				// leave no visible-text offsets to seek to.
				this.seekSegments = [];
			} else if (shouldUsePlan && this.currentContentElement) {
				this.seekSegments = this.createSpeechPlan(
					this.currentContentElement,
					normalizedText,
					wordBoundaryOffset,
					options.language,
				);
			} else {
				this.seekSegments = this.createSeekSegmentsFromText(highlightText);
			}
			this.sentenceHighlightSegments = hasExplicitBreaks
				? []
				: this.createSentenceHighlightSegments({
						contentToSpeak: highlightText,
						shouldUsePlan,
						playbackSegments: this.seekSegments,
					});
			playbackStartBarrier = this.installPlaybackStartBarrier(
				runId,
				!!this.playbackChunks[0]?.audio,
			);
			this.prepareHighlightsForSpeak({
				contentToSpeak: highlightText,
				options,
				highlightMode,
				shouldUsePlan,
				runId,
			});

			if (speechMatchesVisibleText) {
				this.configureWordBoundaryHighlighting({
					highlightMode,
					wordBoundaryOffset,
				});
			} else {
				this.clearWordBoundaryHighlighting();
			}
			if (!playbackStartBarrier) this.markPlaying();
			this.activePlaybackRate = this.normalizePlaybackRate(
				Number(this.ttsConfig.rate ?? 1),
			);
			this.playbackSynthesizedAhead = false;
			this.playbackSetupRunId = runId;
			await this.executeSpeakPlayback({
				shouldUsePlan,
				runId,
				highlightMode,
				contentToSpeak: speechText,
				speechMatchesVisibleText,
				speechChunks,
			});
			if (runId !== this.speakRunId) return;
			this.setState(PlaybackState.IDLE);
			this.clearHighlightsAndTracking();
		} catch (error) {
			// A superseded run's failure is the abort that superseded it.
			if (runId !== this.speakRunId) return;
			console.error("TTS error:", error);
			this.lastError = error instanceof Error ? error.message : String(error);
			this.setState(PlaybackState.ERROR);
			this.clearHighlightsAndTracking();
			throw error;
		} finally {
			this.clearPlaybackStartBarrier(playbackStartBarrier);
		}
	}

	/**
	 * Hand the read's language to the provider. A read in a named content language
	 * sets the provider's locales and `contentLanguage` to it, so a browser voice
	 * follows it; a read naming none restores the host's locales and clears
	 * `contentLanguage`, so the browser voice follows the browser's language.
	 */
	private async applyLanguageSettings(
		options: SpeakContentOptions,
	): Promise<void> {
		if (!this.provider) return;
		this.readLocale = options.language;
		const named = options.contentLanguage;
		const providerOptions = this.providerOptions();
		const next = {
			locale: named ?? this.hostLocales.locale,
			textNormalization: named ?? this.hostLocales.textNormalization,
			segmenter: named ?? this.hostLocales.segmenter,
		};
		if (
			providerOptions.contentLanguage === named &&
			optionalString(providerOptions.locale) === next.locale &&
			optionalString(providerOptions.textNormalization?.locale) ===
				next.textNormalization &&
			optionalString(providerOptions.segmenter?.locale) === next.segmenter
		) {
			return;
		}
		// Every key is set, undefined included: providers merge options shallowly.
		const mergedProviderOptions: ToolkitTTSProviderOptions = {
			...providerOptions,
			locale: next.locale,
			textNormalization: {
				...providerOptions.textNormalization,
				locale: next.textNormalization,
			},
			segmenter: { ...providerOptions.segmenter, locale: next.segmenter },
			contentLanguage: named,
		};
		this.ttsConfig = {
			...this.ttsConfig,
			providerOptions: mergedProviderOptions,
		};
		await this.provider.updateSettings({
			providerOptions: mergedProviderOptions,
		});
	}

	private async resolveSpeechContent(
		text: string,
		options: SpeakContentOptions,
	): Promise<ResolvedSpeechContent> {
		const normalizedInputText = normalizeTextForSpeech(text);
		if (options.catalogId && this.catalogResolver) {
			const catalogContent = this.catalogResolver.getAlternative(
				options.catalogId,
				{
					type: "spoken",
					language: options.language,
					useFallback: true,
					context: options.catalogContext,
					form: "content",
				},
			);
			// A card with no string form has nothing to speak — a signing card, for
			// instance. Fall through to generated TTS rather than speaking "".
			const spokenText = catalogContent?.content;
			if (catalogContent && spokenText !== undefined) {
				const visibleText =
					collectMathAwareTextAndMap(
						options.contentElement,
						this.getTextProcessingOptions(options.language),
					).visibleText || normalizedInputText;
				const normalizedCatalogText = normalizeTextForSpeech(spokenText);
				logger.debug(
					`Using catalog content for "${options.catalogId}" (${catalogContent.language})`,
				);
				return {
					contentToSpeak: spokenText,
					speechText: spokenText,
					visibleText,
					highlightText: visibleText,
					usedCatalogSpoken: true,
					speechSource: "catalog-spoken",
					normalizedText: visibleText,
					containsMathMarkup: false,
					speechMatchesVisibleText: normalizedCatalogText === visibleText,
				};
			}
			logger.debug(
				`No catalog found for "${options.catalogId}", falling back to generated TTS`,
			);
		}

		const composed = this.resolveCatalogComposedSpeechContent(
			options.contentElement,
			normalizedInputText,
			options,
		);
		if (composed) return composed;
		const generated = await this.resolveGeneratedSpeechContent(
			options.contentElement,
			normalizedInputText,
			options.language,
			options.contentRange,
		);
		return {
			...generated,
			usedCatalogSpoken: false,
			speechSource: "dom-or-input",
		};
	}

	private resolveCatalogComposedSpeechContent(
		contentElement: Element,
		normalizedInputText: string,
		options: SpeakContentOptions,
	): ResolvedSpeechContent | null {
		if (!this.catalogResolver) return null;
		const chunks = this.collectCatalogSpeechChunks(contentElement, options);
		if (!chunks.some((chunk) => chunk.sourceElement)) return null;
		const speechText = normalizeTextForSpeech(
			chunks.map((chunk) => chunk.speechText).join(" "),
		);
		// A selection's visible text is the text it holds, which the caller passes:
		// the highlight offsets index it from `wordBoundaryOffset`.
		const visibleText = options.contentRange
			? normalizedInputText
			: collectMathAwareTextAndMap(
					contentElement,
					this.getTextProcessingOptions(options.language),
				).visibleText || normalizedInputText;
		return {
			contentToSpeak: speechText,
			speechText,
			visibleText,
			highlightText: visibleText,
			usedCatalogSpoken: true,
			speechSource: "catalog-spoken",
			normalizedText: visibleText,
			containsMathMarkup: false,
			speechMatchesVisibleText: chunks.every(
				(chunk) => chunk.speechMatchesVisibleText,
			),
			speechChunks: chunks,
		};
	}

	private collectCatalogSpeechChunks(
		root: Element,
		options: SpeakContentOptions,
	): SpeechCompositionChunk[] {
		const catalogResolver = this.catalogResolver;
		if (!catalogResolver) return [];
		const chunks: SpeechCompositionChunk[] = [];
		let textParts: Array<{ node: Text; start: number; text: string }> = [];
		const flushTextBuffer = () => {
			const visibleText = normalizeTextForSpeech(
				textParts.map((part) => ` ${part.text}`).join(""),
			);
			const mapped = normalizeTextPartsWithMap(textParts);
			textParts = [];
			if (!visibleText) return;
			chunks.push({
				speechText: visibleText,
				visibleText,
				sourceElement: null,
				speechMatchesVisibleText: true,
				speechTextMap: mapped.text === visibleText ? mapped.map : undefined,
			});
		};
		// A docked node's spoken alternate can be a reading script, a recording, or
		// both — the last being APIP's pattern, which QTI's migration guidance
		// keeps because the script is the recording's fallback.
		type SpokenAlternate = { script?: string; audio?: SpokenAudioMedia };
		const range = options.contentRange;
		const resolveCatalog = (element: Element): SpokenAlternate | null => {
			const catalogIdRef = element.getAttribute("data-catalog-idref");
			if (!catalogIdRef) return null;
			// A card reads its whole node, so it stands in for a selection's part of
			// the node only when the selection holds all of it. A part reads as the
			// visible text selected.
			if (range && !rangeHoldsSpeakableElement(range, element, root)) {
				return null;
			}
			const lookup = {
				type: "spoken",
				// The node's own language first: a `lang` inside the read content
				// names the language of the part it marks.
				language: findLangAttribute(element, root) || options.language,
				useFallback: true,
				context: options.catalogContext,
			} as const;
			// Two lookups rather than one, because `form` is a preference: asking for
			// the payload form happily returns a script card when no recording
			// exists, so the answer has to be checked rather than assumed.
			const audioCard = catalogResolver.getAlternative(catalogIdRef, {
				...lookup,
				form: "payload",
			});
			const audio = audioCard?.payload
				? (resolveSpokenAudioMedia({ payload: audioCard.payload }) ?? undefined)
				: undefined;
			const scriptCard = catalogResolver.getAlternative(catalogIdRef, {
				...lookup,
				form: "content",
			});
			// Only a card with a string form can contribute synthesized speech. The
			// same docking node may also carry a signing card; that one is not ours.
			const script = scriptCard?.content;
			if (audio === undefined && script === undefined) return null;
			return { script, audio };
		};
		const getSingleMathElementForAlignment = (
			element: Element,
			visibleText: string,
		): Element | null => {
			const mathElements = getMathElementsForAlignment(element);
			if (mathElements.length !== 1) return null;
			const mathElement = mathElements[0];
			const mathVisibleText =
				collectMathAwareTextAndMap(
					mathElement,
					this.getTextProcessingOptions(options.language),
				).visibleText || normalizeTextForSpeech(mathElement.textContent || "");
			const compact = (value: string) =>
				normalizeTextForSpeech(value).replace(/\s+/g, "");
			return compact(mathVisibleText) === compact(visibleText)
				? mathElement
				: null;
		};
		const getMathElementsForAlignment = (element: Element): Element[] => {
			const mathElements = flatQuerySelectorAll(element, "math");
			if (element.localName?.toLowerCase() === "math") {
				return [element, ...mathElements];
			}
			return mathElements;
		};
		const visit = (node: Node) => {
			// Before `resolveCatalog`, so suppression beats an authored `spoken`
			// card on the same node: the card says how to speak this content, the
			// suppression says it must not be spoken at all.
			if (isNodeExcludedFromSpeech(node, root)) return;
			if (node.nodeType === Node.TEXT_NODE) {
				const textNode = node as Text;
				if (!range) {
					textParts.push({
						node: textNode,
						start: 0,
						text: speakableTextOf(textNode),
					});
				} else if (rangeIntersectsComposedNode(range, node)) {
					textParts.push({
						node: textNode,
						start: textNode === range.startContainer ? range.startOffset : 0,
						text: textInRange(textNode, range),
					});
				}
				return;
			}
			if (node.nodeType !== Node.ELEMENT_NODE) return;
			const element = node as Element;
			const catalog = resolveCatalog(element);
			if (catalog) {
				flushTextBuffer();
				const collectedVisible = collectMathAwareTextAndMap(
					element,
					this.getTextProcessingOptions(options.language),
				);
				const visibleText =
					collectedVisible.visibleText ||
					normalizeTextForSpeech(flatTextContent(element));
				const regionElement = resolveReadableRegion(element, root);
				// The script chunk doubles as the recording's fallback: word-level
				// alignment is meaningful only on the synthesized path, which is the one
				// that runs if the audio cannot play.
				let scriptChunk: SpeechCompositionChunk | null = null;
				if (catalog.script !== undefined) {
					const script = catalog.script;
					const alignment = createCatalogSpanAlignment({
						speechText: script,
						visibleText,
					});
					const mathElement = getSingleMathElementForAlignment(
						element,
						visibleText,
					);
					const mathAlignment = mathElement
						? createMathAwareAlignment({
								mathElement,
								speechText: script,
							})
						: undefined;
					const mathAlignments = mathAlignment
						? undefined
						: getMathElementsForAlignment(element).map((candidate) => ({
								element: candidate,
								alignment: createMathAwareAlignment({
									mathElement: candidate,
									speechText: script,
								}),
							}));
					scriptChunk = {
						speechText: script,
						visibleText,
						sourceElement: element,
						regionElement,
						speechMatchesVisibleText:
							normalizeTextForSpeech(script) === visibleText,
						playbackMode: alignment.playbackMode,
						alignment,
						mathAlignment,
						mathAlignments,
						visibleMap: collectedVisible.map,
					};
				}
				if (catalog.audio) {
					chunks.push(
						scriptChunk
							? {
									...scriptChunk,
									audio: catalog.audio,
									plainFallback: scriptChunk,
								}
							: {
									// No script to fall back to, and nothing synthesizes the
									// recording's words, so `speechText` exists only to keep seek
									// and offset bookkeeping consistent with the visible text.
									speechText: visibleText,
									visibleText,
									sourceElement: element,
									regionElement,
									speechMatchesVisibleText: false,
									visibleMap: collectedVisible.map,
									audio: catalog.audio,
								},
					);
					return;
				}
				if (scriptChunk) chunks.push(scriptChunk);
				return;
			}
			for (const child of flatTreeChildNodes(element)) {
				visit(child);
			}
		};
		visit(root);
		flushTextBuffer();
		return chunks;
	}

	/**
	 * Decide the playback format for the generated (no authored catalog) math
	 * path. SSML is only emitted to providers that report `supportsSSML`: the
	 * browser Web Speech API speaks tags literally (capability `false`), and the
	 * server bridge reports `true` only for SSML-reliable backends (Polly,
	 * Google) — the `custom`/SchoolCity transport stays plain.
	 *
	 * A speak-time plain fallback (`SpeechCompositionChunk.plainFallback`) is the
	 * defensive net if a capable provider still rejects a given SSML payload.
	 */
	private resolveGeneratedPlaybackFormat(): "plain" | "ssml" {
		const provider = this.currentProvider;
		if (!provider) return "plain";
		return provider.getCapabilities?.().supportsSSML ? "ssml" : "plain";
	}

	/**
	 * With `range`, the selection only: an equation it holds whole reads as math
	 * speech, and a selection without one reads the selected text, `normalizedInputText`.
	 */
	private async resolveGeneratedSpeechContent(
		contentElement: Element,
		normalizedInputText: string,
		language: string,
		range?: Range,
	): Promise<
		Pick<
			ResolvedSpeechContent,
			| "contentToSpeak"
			| "speechText"
			| "visibleText"
			| "highlightText"
			| "normalizedText"
			| "containsMathMarkup"
			| "speechMatchesVisibleText"
			| "speechChunks"
		>
	> {
		// Delegate to the generated-speech module: a pure plan assembly + SRE
		// memoization core, plus a DOM adapter that binds live-DOM anchors and
		// emits playback chunks. The aggregate `contentToSpeak` stays plain text
		// (`plan.plainSpeechText`) so seek/structural-pause planning is unaffected.
		const playbackFormat = this.resolveGeneratedPlaybackFormat();
		const {
			plan,
			containsMathMarkup,
			visibleText: collectedVisibleText,
		} = await buildGeneratedSpeechFromRoot({
			contentRoot: contentElement,
			range,
			language,
			mathSpeech: this.getMathSpeechOptions(),
			textProcessingOptions: this.getTextProcessingOptions(language),
			produceSsml: playbackFormat === "ssml",
			resolveMathSpeech: this.generatedMathSpeechResolver,
			answerBlankWord: this.answerBlankWordFor(language),
		});
		if (!containsMathMarkup) {
			// The input text is the selection's text in the root's visible-text map,
			// which its highlight offsets index.
			const visibleText = range
				? normalizedInputText
				: collectedVisibleText || normalizedInputText;
			return {
				contentToSpeak: visibleText,
				speechText: visibleText,
				visibleText,
				highlightText: visibleText,
				normalizedText: visibleText,
				containsMathMarkup: false,
				speechMatchesVisibleText: true,
			};
		}
		const visibleText = collectedVisibleText || normalizedInputText;
		const speechChunks = this.addStructuralPausesToChunks(
			planToCompositionChunkInputs(plan, { format: playbackFormat }),
			contentElement,
			this.answerBlankWordFor(language),
		);
		const speechText = plan.plainSpeechText;
		return {
			contentToSpeak: speechText,
			speechText,
			visibleText,
			highlightText: visibleText,
			normalizedText: visibleText,
			containsMathMarkup: true,
			speechMatchesVisibleText: speechText === visibleText,
			speechChunks,
		};
	}

	private logResolvedSpeechContent(args: {
		contentToSpeak: string;
		speechSource: "catalog-spoken" | "dom-or-input";
		catalogId?: string;
	}): void {
		const preview = args.contentToSpeak
			.replace(/\s+/g, " ")
			.trim()
			.slice(0, 200);
		logger.debug("Speak resolved content", {
			source: args.speechSource,
			catalogId: args.catalogId || null,
			length: args.contentToSpeak.length,
			preview,
		});
	}

	private initializeSpeakTracking(
		contentToSpeak: string,
		options: SpeakContentOptions,
	): void {
		this.currentText = contentToSpeak;
		this.currentContentElement = options.contentElement;
		this.lastError = null;
		this.currentBoundaryOffset = 0;
		this.playbackChunks = [];
		this.activeSentenceStartOffset = null;
	}

	private prepareHighlightsForSpeak(args: {
		contentToSpeak: string;
		options: SpeakContentOptions;
		highlightMode: HighlightMode;
		shouldUsePlan: boolean;
		runId: number;
	}): void {
		if (!this.currentContentElement || !this.highlightCoordinator) return;
		this.buildPositionMap(
			this.currentContentElement,
			args.contentToSpeak,
			args.options.language,
		);
		if (args.highlightMode === "sentence" && args.shouldUsePlan) {
			return;
		}
		const initialSegment =
			this.sentenceHighlightSegments[0] || this.seekSegments[0];
		this.runWhenPlaybackStarts(args.runId, () => {
			if (initialSegment) {
				this.highlightSentenceSegment(
					initialSegment.startOffset,
					initialSegment.text,
				);
				logger.debug("Applied initial sentence highlighting");
			} else {
				try {
					const range = document.createRange();
					range.selectNodeContents(this.currentContentElement!);
					this.paintTTSSentenceRanges([range]);
				} catch {
					// No-op fallback when DOM range creation fails.
				}
			}
		});
	}

	private configureWordBoundaryHighlighting(args: {
		highlightMode: HighlightMode;
		wordBoundaryOffset: number;
	}): void {
		if (!this.provider) return;
		// A sentence-mode read paints no words, so it takes no word boundaries.
		if (args.highlightMode === "sentence") {
			this.provider.onWordBoundary = undefined;
			return;
		}
		if (!this.highlightCoordinator || !this.currentContentElement) return;
		// Browser boundaries and the server provider's time-scaled boundaries index
		// the same spoken text.
		this.provider.onWordBoundary = (
			word: string,
			charIndex: number,
			length?: number,
		) => {
			const wordLength = length || word.length;
			const spokenIndex = charIndex + this.currentBoundaryOffset;
			const globalIndex = spokenIndex + args.wordBoundaryOffset;
			this.highlightSentenceForOffset(spokenIndex);
			const ranges = createRangesFromVisibleMap(
				this.normalizedToDOM,
				globalIndex,
				globalIndex + wordLength,
			);
			if (ranges.length === 0) {
				logger.debug(
					`no text at position ${globalIndex}, length ${wordLength}, to highlight`,
				);
				return;
			}
			logger.debug(
				`Highlighting "${ranges.join("")}" (word: "${word}") at position ${globalIndex}`,
			);
			this.paintTTSWord(ranges);
		};
	}

	private clearWordBoundaryHighlighting(): void {
		if (this.provider) {
			this.provider.onWordBoundary = undefined;
		}
	}

	/** The ranges a chunk's region highlight paints. */
	private chunkRegionRanges(chunk: SpeechCompositionChunk): Range[] {
		if (chunk.regionRange) {
			const ranges = createRangesFromVisibleMap(
				chunk.visibleMap,
				0,
				chunk.visibleText.length,
			);
			return ranges.length > 1 ? ranges : [chunk.regionRange];
		}
		const element = chunk.regionElement || chunk.sourceElement;
		if (!element) return [];
		const range = document.createRange();
		range.selectNodeContents(element);
		return [range];
	}

	private highlightCatalogRegion(chunk: SpeechCompositionChunk): void {
		this.paintChunkRegions([chunk]);
	}

	/** Paints the regions of `chunks` as one sentence highlight. */
	private paintChunkRegions(chunks: SpeechCompositionChunk[]): void {
		if (!this.highlightCoordinator) return;
		try {
			const ranges = chunks.flatMap((chunk) => this.chunkRegionRanges(chunk));
			if (ranges.length === 0) return;
			this.lastRenderedRegionTarget = null;
			this.highlightCoordinator.clearTTSWord();
			this.paintTTSSentenceRanges(ranges);
		} catch {
			// Continue playback even when a detached node cannot be highlighted.
		}
	}

	private highlightRenderableRegionTarget(
		target: RenderableHighlightTarget | null,
	): void {
		if (
			!this.highlightCoordinator ||
			!target ||
			typeof document === "undefined"
		) {
			return;
		}
		if (
			!this.highlightTargetResolverProvider &&
			sameRenderableHighlightTarget(this.lastRenderedRegionTarget, target)
		) {
			return;
		}
		try {
			const range = document.createRange();
			if (target.type === "element") {
				range.selectNodeContents(target.element);
			} else if (target.type === "range") {
				this.paintTTSSentenceRanges(target.ranges ?? [target.range]);
				this.lastRenderedRegionTarget = target;
				return;
			} else {
				range.setStart(target.node, target.startOffset);
				range.setEnd(target.node, target.endOffset);
			}
			this.paintTTSSentenceRanges([range]);
			this.lastRenderedRegionTarget = target;
		} catch {
			// Continue playback even when a detached node cannot be highlighted.
		}
	}

	private highlightRenderableActiveTarget(
		target: RenderableHighlightTarget | null,
	): void {
		if (!this.highlightCoordinator || typeof document === "undefined") {
			return;
		}
		if (!target) {
			// No active word for this boundary — an unresolved prose word, an SSML
			// break/pause, or a token-mode equation still awaiting its first token.
			// Clear the word layer so the previously spoken word does not stay
			// highlighted. (The "hold last token" behavior returns a non-null
			// target, so it does not reach here.)
			this.highlightCoordinator.clearTTSWord();
			return;
		}
		if (target.type === "text-range") {
			const nativeRange = this.createTextRange(
				target.node,
				target.startOffset,
				target.endOffset,
			);
			if (nativeRange) this.paintTTSWord([nativeRange]);
			return;
		}
		if (target.type === "range") {
			this.paintTTSWord(target.ranges ?? [target.range]);
			return;
		}
		const elementNativeRange = document.createRange();
		elementNativeRange.selectNodeContents(target.element);
		const resolvedElementRange =
			this.resolveWordHighlightRange(elementNativeRange);
		if (resolvedElementRange.remapped) {
			this.highlightCoordinator.highlightTTSWord([resolvedElementRange.range]);
			return;
		}
		// Element targets are atomic: a resolved math token, a whole-expression
		// fallback, or a replaced element (image/svg). Paint exactly the resolved
		// element. Native MathML / HTML tokens that expose a single text node keep
		// the CSS-range underline (it reads more precisely than an element box);
		// everything else — notably MathJax CHTML tokens (`<mjx-mi><mjx-c/>`),
		// which have no text node, and expression fallbacks — is marked on the
		// element itself. Crucially we no longer escalate to the enclosing
		// `<math>` / `<mjx-container>`: that escalation is why MathJax math only
		// ever highlighted as a full block while native MathML tracked per-token.
		const onlyChild =
			target.element.childNodes.length === 1 ? target.element.firstChild : null;
		if (
			target.quality === "semantic-token" &&
			onlyChild?.nodeType === Node.TEXT_NODE
		) {
			const tokenRange = document.createRange();
			tokenRange.selectNodeContents(onlyChild);
			this.highlightCoordinator.highlightTTSWord([tokenRange]);
			return;
		}
		this.highlightCoordinator.highlightTTSWordElement(target.element);
	}

	private renderHighlightDecision(decision: HighlightDecision): void {
		this.highlightRenderableRegionTarget(decision.regionTarget);
		this.highlightRenderableActiveTarget(decision.activeTarget);
	}

	/**
	 * Speak `chunks`, which start at seek segment `firstIndex`: as one plan when
	 * they qualify for it, else one speak per chunk.
	 */
	private async speakChunksFrom(
		chunks: SpeechCompositionChunk[],
		firstIndex: number,
		runId: number,
	): Promise<void> {
		if (await this.speakChunksAsSegments(chunks, firstIndex, runId)) return;
		for (let index = 0; index < chunks.length; index++) {
			await this.waitWhilePaused(runId);
			if (runId !== this.speakRunId) return;
			const segment = this.seekSegments[firstIndex + index];
			if (segment) {
				this.currentBoundaryOffset = segment.startOffset;
			}
			await this.speakCatalogChunk(chunks[index], runId);
			await this.waitChunkPause(chunks[index], runId);
		}
	}

	/**
	 * Speak `chunks`, which start at seek segment `firstIndex`, in one
	 * `speakSegments` call, so a provider that batches a plan reads them in as
	 * few requests as it can. Each word boundary paints in the chunk it falls
	 * in, as that chunk does when spoken alone; a playback without boundaries
	 * paints every chunk it voices.
	 *
	 * Word boundaries are what follow the read from chunk to chunk, so the
	 * provider must highlight words: a sentence-mode provider, as the browser's
	 * voices by default, keeps a speak per chunk, whose start paints it. So does
	 * a chunk that is no plain speech its seek segment repeats: a recording,
	 * SSML or spelled-out letters. Returns false, having spoken nothing, when
	 * the chunks do not qualify or the provider takes no plan.
	 */
	private async speakChunksAsSegments(
		chunks: SpeechCompositionChunk[],
		firstIndex: number,
		runId: number,
	): Promise<boolean> {
		const provider = this.provider;
		if (
			!provider ||
			typeof provider.speakSegments !== "function" ||
			this.resolveHighlightMode() !== "word"
		) {
			return false;
		}
		const segments = this.seekSegments.slice(
			firstIndex,
			firstIndex + chunks.length,
		);
		const qualifies =
			segments.length === chunks.length &&
			chunks.every(
				(chunk, index) =>
					!chunk.audio &&
					!chunk.plainFallback &&
					!!chunk.speechText.trim() &&
					!isSsmlDocument(chunk.speechText) &&
					segments[index].text === chunk.speechText &&
					!this.spellOut(chunk.speechText, this.chunkTextSource(chunk)),
			);
		if (!qualifies) return false;

		const highlighting: Array<
			ReturnType<TTSService["catalogChunkHighlighting"]> | undefined
		> = [];
		const highlightingOf = (index: number) => {
			highlighting[index] ??= this.catalogChunkHighlighting(chunks[index]);
			return highlighting[index];
		};
		const ownerOf = (position: number): number => {
			let owner = 0;
			for (let index = 0; index < segments.length; index++) {
				if (segments[index].startOffset > position) break;
				owner = index;
			}
			return owner;
		};
		let current = -1;
		const enter = (index: number) => {
			if (index === current) return;
			current = index;
			this.lastRenderedRegionTarget = null;
			highlightingOf(index).highlightStart();
		};

		await this.waitWhilePaused(runId);
		if (runId !== this.speakRunId || this.provider !== provider) return true;
		this.currentBoundaryOffset = segments[0].startOffset;
		this.runWhenPlaybackStarts(runId, () => enter(0));
		const previousOnWordBoundary = provider.onWordBoundary;
		const installedHandler: NonNullable<
			ITTSProviderImplementation["onWordBoundary"]
		> = (word, position, length) => {
			if (runId !== this.speakRunId) return;
			const index = ownerOf(position);
			enter(index);
			this.currentBoundaryOffset = position;
			highlightingOf(index).onBoundary?.(
				word,
				position - segments[index].startOffset,
				length,
			);
		};
		// A playback without boundaries, such as a server response without speech
		// marks, voices the chunks its range covers: it paints them all.
		const wordlessChunkHighlight = {
			runId,
			paint: (range: PlanRange) => {
				const covered = segments.flatMap((segment, index) =>
					segment.startOffset < range.end &&
					segment.startOffset + segment.text.length > range.start
						? [index]
						: [],
				);
				if (covered.length <= 1) {
					enter(covered[0] ?? ownerOf(range.start));
					return;
				}
				current = -1;
				this.paintChunkRegions(covered.map((index) => chunks[index]));
			},
		};
		provider.onWordBoundary = installedHandler;
		this.wordlessChunkHighlight = wordlessChunkHighlight;
		// The last chunk's pause is waited here, as a speak per chunk waits it:
		// a provider waits only the pauses between its segments.
		const last = segments.length - 1;
		try {
			await provider.speakSegments(
				this.segmentsWithinLimit(
					segments.map(({ text, startOffset, pauseMsAfter }, index) => ({
						text,
						startOffset,
						pauseMsAfter: index === last ? 0 : pauseMsAfter,
					})),
				),
			);
		} finally {
			if (
				this.provider === provider &&
				provider.onWordBoundary === installedHandler
			) {
				provider.onWordBoundary = previousOnWordBoundary;
			}
			if (this.wordlessChunkHighlight === wordlessChunkHighlight) {
				this.wordlessChunkHighlight = null;
			}
		}
		await this.waitChunkPause(chunks[last], runId);
		return true;
	}

	private async speakCatalogChunk(
		chunk: SpeechCompositionChunk,
		runId: number,
	): Promise<void> {
		try {
			await this.speakCatalogChunkOnce(chunk, runId);
		} catch (error) {
			// A chunk with a plainFallback retries once with it when speaking fails:
			// a rejected SSML math chunk falls back to its plain-text variant, a
			// recording that cannot play to its script. The fallback carries no
			// fallback of its own, so this cannot recurse.
			if (chunk.plainFallback && runId === this.speakRunId) {
				logger.debug("SSML chunk speak failed; retrying plain text", {
					message: error instanceof Error ? error.message : String(error),
				});
				// A run that began with a recording holds the start barrier for the
				// recording's start signal. A provider with no start signal of its own
				// would never release it, so drop the recording's queued highlight and
				// mark the run playing now.
				if (
					this.playbackStartDeferredRunId === runId &&
					this.provider &&
					!("onPlaybackStart" in this.provider)
				) {
					this.pendingPlaybackStartHighlights = [];
					this.clearPlaybackStartBarrier();
					this.markPlaying();
				}
				await this.speakCatalogChunkOnce(chunk.plainFallback, runId);
				return;
			}
			throw error;
		}
	}

	/**
	 * Play a recorded spoken alternate, resolving when it finishes.
	 *
	 * Rejects if the clip cannot play, which is what routes playback to the
	 * chunk's `plainFallback` — the reading script — in `speakCatalogChunk`.
	 * Highlighting is the docked node as a block for the clip's duration: a
	 * recording emits no word boundaries, and inventing them from its duration
	 * would highlight the wrong words confidently rather than the right region
	 * vaguely.
	 */
	private async playRecordedAudio(
		media: SpokenAudioMedia,
		onPlaybackStart?: () => void,
	): Promise<void> {
		if (typeof document === "undefined") {
			throw new Error("[tts] no document available to play recorded audio");
		}
		const source = media.sources[0];
		const element = document.createElement("audio");
		element.preload = "auto";
		element.src = applyMediaFragment(source.src, media.fragment);
		element.playbackRate = this.normalizePlaybackRate(
			Number(this.ttsConfig.rate || 1),
		);
		await new Promise<void>((resolve, reject) => {
			let disposeFragment: (() => void) | undefined;
			let didStart = false;
			let settled = false;
			const markStarted = () => {
				if (settled || didStart) return;
				didStart = true;
				onPlaybackStart?.();
			};
			const cleanup = () => {
				element.removeEventListener("ended", onEnded);
				element.removeEventListener("error", onError);
				element.removeEventListener("playing", markStarted);
				disposeFragment?.();
				if (this.activeRecordedAudio?.element === element) {
					this.activeRecordedAudio = null;
				}
			};
			const onEnded = () => {
				if (settled) return;
				settled = true;
				cleanup();
				resolve();
			};
			const onError = () => {
				if (settled) return;
				settled = true;
				cleanup();
				reject(new Error(`[tts] recorded audio failed to play: ${source.src}`));
			};
			// A pause before the clip starts rejects its play with an AbortError;
			// resume plays it, so that rejection is no failure of the clip.
			const play = () => {
				Promise.resolve(element.play())
					.then(markStarted)
					.catch((error: unknown) => {
						const aborted =
							(error as { name?: unknown } | null)?.name === "AbortError";
						if (aborted && this.state === PlaybackState.PAUSED) return;
						onError();
					});
			};
			// Cancellation has to settle this promise, not just stop the element:
			// `stop()` bumps the run id, and a pending play that never resolves would
			// wedge the chunk loop on a run nobody is listening to any more.
			this.activeRecordedAudio = {
				element,
				cancel: () => {
					if (settled) return;
					settled = true;
					cleanup();
					element.pause();
					resolve();
				},
				play,
			};
			element.addEventListener("ended", onEnded);
			element.addEventListener("error", onError);
			element.addEventListener("playing", markStarted);
			// Reaching the slice's end is this clip finishing, so the chunk sequence
			// advances rather than the element merely pausing.
			disposeFragment = enforceMediaFragment(element, media.fragment, onEnded);
			play();
		}).finally(() => {
			if (this.activeRecordedAudio?.element === element) {
				this.activeRecordedAudio = null;
			}
			element.pause();
			element.removeAttribute("src");
		});
	}

	private cancelRecordedAudio(): void {
		const active = this.activeRecordedAudio;
		if (!active) return;
		this.activeRecordedAudio = null;
		active.cancel();
	}

	private async speakCatalogChunkOnce(
		chunk: SpeechCompositionChunk,
		runId: number,
	): Promise<void> {
		if (!this.provider) return;
		this.lastRenderedRegionTarget = null;
		if (chunk.audio) {
			this.runWhenPlaybackStarts(runId, () => {
				this.highlightCatalogRegion(chunk);
			});
			await this.playRecordedAudio(chunk.audio, () => {
				this.notifyPlaybackStarted(runId);
			});
			return;
		}
		const highlighting = this.catalogChunkHighlighting(chunk);
		this.runWhenPlaybackStarts(runId, highlighting.highlightStart);
		const provider = this.provider;
		const previousOnWordBoundary = provider.onWordBoundary;
		const onBoundary = highlighting.onBoundary;
		const installedHandler:
			| ITTSProviderImplementation["onWordBoundary"]
			| undefined = onBoundary
			? (word, position, length) => {
					if (runId !== this.speakRunId) return;
					onBoundary(word, position, length);
				}
			: undefined;
		provider.onWordBoundary = installedHandler;
		try {
			await this.speakWithinLimit(
				chunk.speechText,
				runId,
				this.chunkTextSource(chunk),
			);
		} finally {
			if (
				this.provider === provider &&
				runId === this.speakRunId &&
				provider.onWordBoundary === installedHandler
			) {
				provider.onWordBoundary = previousOnWordBoundary;
			}
		}
	}

	/**
	 * How a spoken chunk highlights: what it paints when its speech starts, and,
	 * when it highlights word by word, what a word boundary in its speech text
	 * paints.
	 */
	private catalogChunkHighlighting(chunk: SpeechCompositionChunk): {
		highlightStart: () => void;
		onBoundary: ITTSProviderImplementation["onWordBoundary"];
	} {
		const contentRoot =
			chunk.regionElement || chunk.sourceElement || this.currentContentElement;
		const pipelineChunk = contentRoot
			? normalizeSpeechChunks({
					contentRoot,
					chunks: [chunk],
				})[0]
			: null;
		// Carried through the config channel (see buildRuntimeTTSConfig); defaults
		// to per-token math highlighting unless a host explicitly disables it.
		const mathTokenHighlighting =
			this.ttsConfig.mathTokenHighlighting !== false;
		const highlightPlan = pipelineChunk
			? createTTSHighlightPlan({
					chunks: [pipelineChunk],
					mathTokenHighlighting,
				})
			: null;
		const providerOffsetSpace =
			!pipelineChunk || pipelineChunk.offsetSpace === "unsupported"
				? "unknown"
				: pipelineChunk.offsetSpace;
		const highlightStart = () => {
			if (highlightPlan && pipelineChunk && chunk.mathAlignment) {
				this.renderHighlightDecision(
					highlightPlan.resolveInitial(pipelineChunk.id),
				);
			} else {
				this.highlightCatalogRegion(chunk);
			}
		};
		// A sentence-mode read takes no word boundaries, aligned chunk or not.
		const canUseChunkBoundaries =
			this.resolveHighlightMode() === "word" &&
			chunk.sourceElement &&
			((chunk.mathAlignment && chunk.mathAlignment.speech.tokens.length > 0) ||
				(chunk.mathAlignments && chunk.mathAlignments.length > 0) ||
				(chunk.alignment &&
					chunk.visibleMap &&
					(chunk.playbackMode === "exact-word" ||
						chunk.playbackMode === "anchor-span")));
		if (!canUseChunkBoundaries || !highlightPlan || !pipelineChunk) {
			return { highlightStart, onBoundary: undefined };
		}
		return {
			highlightStart,
			onBoundary: (word, position, length) => {
				this.renderHighlightDecision(
					highlightPlan.resolveBoundary({
						chunkId: pipelineChunk.id,
						word,
						position,
						length,
						providerOffsetSpace,
					}),
				);
			},
		};
	}

	private async executeSpeakPlayback(args: {
		shouldUsePlan: boolean;
		runId: number;
		highlightMode: HighlightMode;
		contentToSpeak: string;
		speechMatchesVisibleText: boolean;
		speechChunks?: SpeechCompositionChunk[];
	}): Promise<void> {
		if (args.speechChunks?.length && this.provider) {
			await this.speakChunksFrom(args.speechChunks, 0, args.runId);
			return;
		}
		if (
			args.shouldUsePlan &&
			this.currentContentElement &&
			this.seekSegments.length > 0
		) {
			await this.speakWithPlan(this.seekSegments, args.runId, {
				highlightMode: args.highlightMode,
			});
			return;
		}
		await this.speakWithinLimit(
			args.contentToSpeak,
			args.runId,
			args.speechMatchesVisibleText ? this.readTextSource(0) : undefined,
		);
	}

	private clearHighlightsAndTracking(): void {
		// A finished run leaves no handler for the next read to inherit.
		this.clearWordBoundaryHighlighting();
		this.pendingPlaybackStartHighlights = [];
		this.activePlaybackRate = null;
		this.playbackSynthesizedAhead = false;
		if (this.highlightCoordinator) {
			this.highlightCoordinator.clearTTS();
		}
		this.lastRenderedRegionTarget = null;
		this.currentContentElement = null;
		this.normalizedToDOM.clear();
		this.currentBoundaryOffset = 0;
		this.activeWordBoundaryOffset = 0;
		this.seekSegments = [];
		this.playbackChunks = [];
		this.sentenceHighlightSegments = [];
		this.activeSentenceStartOffset = null;
		this.wordlessPartHighlight = null;
	}

	/**
	 * The selected part of `root`'s normalized visible text and where it starts, or
	 * null when the map is unavailable or holds no selected character.
	 */
	private selectMappedRangeText(
		range: Range,
		root: Element,
		language: string,
	): { text: string; offset: number } | null {
		if (typeof range.comparePoint !== "function") return null;
		const { text: rootText, map } = collectVisibleTextAndMap(
			root,
			this.getTextProcessingOptions(language),
		);
		let start = -1;
		let end = -1;
		for (const [index, { node, offset }] of map) {
			if (index >= rootText.length) continue;
			if (!rangeHoldsTextPosition(range, node, offset)) continue;
			if (start === -1 || index < start) start = index;
			if (index > end) end = index;
		}
		if (start === -1) return null;
		const raw = rootText.slice(start, end + 1);
		const leading = raw.length - raw.trimStart().length;
		const text = raw.trim();
		return text ? { text, offset: start + leading } : null;
	}

	/**
	 * Pause playback. A pause while the read is loading holds it: its audio does
	 * not start until {@link resume}.
	 */
	pause(): void {
		if (
			this.state !== PlaybackState.PLAYING &&
			this.state !== PlaybackState.LOADING
		) {
			return;
		}
		this.resumeState = this.state;
		this.activeRecordedAudio?.element.pause();
		this.provider?.pause();
		// Between two parts, nothing is playing to pause: the run holds before
		// its next part instead.
		this.setState(PlaybackState.PAUSED);
	}

	/**
	 * Resume playback, back to loading when the pause came before the audio
	 * started.
	 */
	resume(): void {
		if (this.state !== PlaybackState.PAUSED) return;
		// State first: audio that starts during resume reports into it.
		this.setState(this.resumeState);
		this.activeRecordedAudio?.play();
		this.provider?.resume();
		this.releasePauseHold();
	}

	private normalizePlaybackRate(rate: number): number {
		if (!Number.isFinite(rate)) return 1;
		return Math.max(MIN_PLAYBACK_RATE, Math.min(MAX_PLAYBACK_RATE, rate));
	}

	private async restartFromSeekIndex(targetIndex: number): Promise<void> {
		if (!this.provider || this.seekSegments.length === 0) return;
		const safeTargetIndex = Math.max(
			0,
			Math.min(this.seekSegments.length - 1, targetIndex),
		);
		const restartChunks = this.playbackChunks.length
			? this.playbackChunks.slice(safeTargetIndex)
			: null;

		// A seek under a pause moves the cursor and stays paused: the restarted
		// run holds before its first part until resume.
		const holdPaused = this.state === PlaybackState.PAUSED;
		this.speakRunId += 1;
		this.abandonRun();
		this.provider.onWordBoundary = undefined;
		this.provider.stop();
		const runId = ++this.speakRunId;
		this.restartRunId = runId;
		const restartSegments = this.seekSegments.slice(safeTargetIndex);
		this.highlightCoordinator?.clearTTS();
		this.activeSentenceStartOffset = null;
		this.currentBoundaryOffset = this.seekSegments[safeTargetIndex].startOffset;

		if (!holdPaused) this.setState(PlaybackState.LOADING);
		const playbackStartBarrier = this.installPlaybackStartBarrier(
			runId,
			!!restartChunks?.[0]?.audio,
		);
		if (holdPaused) {
			this.resumeState = playbackStartBarrier
				? PlaybackState.LOADING
				: PlaybackState.PLAYING;
		} else if (!playbackStartBarrier) {
			this.setState(PlaybackState.PLAYING);
		}
		this.activePlaybackRate = this.normalizePlaybackRate(
			Number(this.ttsConfig.rate ?? 1),
		);
		this.playbackSynthesizedAhead = false;
		this.playbackSetupRunId = runId;
		try {
			this.configureWordBoundaryHighlighting({
				highlightMode: this.activeHighlightMode,
				wordBoundaryOffset: this.activeWordBoundaryOffset,
			});
			if (restartChunks) {
				await this.speakChunksFrom(restartChunks, safeTargetIndex, runId);
			} else {
				await this.speakWithPlan(restartSegments, runId, {
					highlightMode: this.activeHighlightMode,
				});
			}
			if (runId !== this.speakRunId) return;
			this.setState(PlaybackState.IDLE);
			this.clearHighlightsAndTracking();
		} catch (error) {
			// A superseded run's failure is the abort that superseded it.
			if (runId !== this.speakRunId) {
				logger.debug("Superseded seek restart failed:", error);
				return;
			}
			this.lastError = error instanceof Error ? error.message : String(error);
			this.setState(PlaybackState.ERROR);
			this.clearHighlightsAndTracking();
			throw error;
		} finally {
			this.clearPlaybackStartBarrier(playbackStartBarrier);
		}
	}

	async setPlaybackRate(rate: number): Promise<void> {
		if (!this.provider) {
			throw new Error("TTSService not initialized. Call initialize() first.");
		}
		const nextRate = this.normalizePlaybackRate(rate);
		const pendingRequest = this.pendingPlaybackRateRequest;
		if (pendingRequest?.rate === nextRate) {
			await pendingRequest.promise;
			return;
		}

		const requestId = ++this.playbackRateRequestId;
		const settingsWrite = this.playbackRateWriteQueue.then(async () => {
			const playbackRunId = this.speakRunId;
			// A newer distinct target supersedes queued work before it mutates either
			// provider settings or playback. An already-running write cannot be
			// cancelled, so its post-write generation check still suppresses restart.
			if (requestId !== this.playbackRateRequestId) {
				return { didUpdate: false, playbackRunId };
			}
			// An omitted rate is the provider-default 1× rate. Re-check inside the
			// serialized operation so overlapping callers observe the preceding write.
			const currentRate = this.normalizePlaybackRate(
				Number(this.ttsConfig.rate ?? 1),
			);
			if (nextRate === currentRate) {
				return { didUpdate: false, playbackRunId };
			}
			await this.updateSettings({ rate: nextRate });
			return { didUpdate: true, playbackRunId };
		});
		this.playbackRateWriteQueue = settingsWrite.then(
			() => undefined,
			() => undefined,
		);

		const operation = settingsWrite.then(async (result) => {
			if (
				requestId !== this.playbackRateRequestId ||
				result.playbackRunId !== this.speakRunId
			) {
				return;
			}
			const activePlaybackNeedsRate =
				this.activePlaybackRate !== null &&
				this.activePlaybackRate !== nextRate;
			if (!result.didUpdate && !activePlaybackNeedsRate) return;
			// Paused, a provider that reads the rate for each utterance picks it up
			// on resume; a clip synthesized ahead, and the one fetched after it, do
			// not. Neither does audio requested before the pause that nobody has
			// heard yet. Those restart from the current segment, still paused, but
			// only for the run whose playback is set up.
			const restartsPausedRead =
				this.state === PlaybackState.PAUSED &&
				this.playbackSetupRunId === this.speakRunId &&
				(this.playbackSynthesizedAhead ||
					this.resumeState === PlaybackState.LOADING);
			const restartsRead =
				this.state === PlaybackState.PLAYING ||
				this.state === PlaybackState.LOADING ||
				restartsPausedRead;
			if (
				!restartsRead ||
				!this.currentText ||
				this.seekSegments.length === 0 ||
				this.hasExplicitBreakSemantics(this.currentText)
			) {
				return;
			}
			await this.restartFromSeekIndex(this.getCurrentSeekSegmentIndex());
		});
		let trackedOperation: Promise<void>;
		trackedOperation = operation.finally(() => {
			if (this.pendingPlaybackRateRequest?.promise === trackedOperation) {
				this.pendingPlaybackRateRequest = null;
			}
		});
		this.pendingPlaybackRateRequest = {
			rate: nextRate,
			promise: trackedOperation,
		};
		await trackedOperation;
	}

	private async seekBy(units: number): Promise<void> {
		if (!this.provider || !this.currentText) return;
		// A restart that is still loading has set the cursor to its target. The
		// first load of a read has not, so a seek waits for it to play.
		const restartLoading =
			this.state === PlaybackState.LOADING &&
			this.restartRunId === this.speakRunId;
		if (
			this.state !== PlaybackState.PLAYING &&
			this.state !== PlaybackState.PAUSED &&
			!restartLoading
		) {
			return;
		}
		if (this.hasExplicitBreakSemantics(this.currentText)) return;
		if (this.seekSegments.length === 0) return;

		const delta = Number.isFinite(units) ? Math.trunc(units) : 0;
		if (delta === 0) return;

		const currentIndex = this.getCurrentSeekSegmentIndex();
		const targetIndex = Math.max(
			0,
			Math.min(this.seekSegments.length - 1, currentIndex + delta),
		);
		if (targetIndex === currentIndex) return;

		await this.restartFromSeekIndex(targetIndex);
	}

	async seekForward(units = 1): Promise<void> {
		const step = Number.isFinite(units) ? Math.max(1, Math.trunc(units)) : 1;
		await this.seekBy(step);
	}

	async seekBackward(units = 1): Promise<void> {
		const step = Number.isFinite(units) ? Math.max(1, Math.trunc(units)) : 1;
		await this.seekBy(-step);
	}

	/**
	 * Stop playback and release the run owner. A run that ends on its own keeps
	 * its owner, so the owning control can replay it.
	 */
	stop(): void {
		this.speakRunId += 1;
		this.abandonRun();
		this.provider?.stop();
		this.clearHighlightsAndTracking();
		this.currentText = null;
		// Announced even from idle, so a listener sees the owner released.
		const releasedOwner = this.runOwner !== null;
		this.runOwner = null;
		this.setState(PlaybackState.IDLE, releasedOwner);
	}

	/**
	 * Stop playback and drop the provider, whose owner destroys it. A later speak
	 * waits on the readiness gate, as before the first {@link initialize}.
	 */
	releaseProvider(): void {
		this.stop();
		this.provider = null;
		this.currentProvider = null;
	}

	/**
	 * Stop, release the provider and drop every listener, hook and pending timer.
	 * A disposed service cannot speak or be initialized again.
	 */
	dispose(): void {
		if (this.disposed) return;
		this.releaseProvider();
		this.disposed = true;
		this.speakRunId += 1;
		this.abandonRun();
		this.playbackRateRequestId += 1;
		this.pendingPlaybackRateRequest = null;
		this.listeners.clear();
		this.readinessGate = null;
		this.mathSpeechSource = null;
		this.highlightTargetResolverProvider = null;
		this.highlightCoordinator = null;
		this.catalogResolver = null;
		this.telemetryReporter = null;
	}

	/**
	 * Get current state
	 */
	getState(): PlaybackState {
		return this.state;
	}

	getRunOwner(): string | null {
		return this.runOwner;
	}

	/**
	 * Subscribe to playback state changes. The returned function unsubscribes;
	 * each subscription is its own, so the same callback can be subscribed twice.
	 */
	onStateChange(callback: (state: PlaybackState) => void): () => void {
		const listener = (state: PlaybackState) => callback(state);
		this.listeners.add(listener);
		return () => {
			this.listeners.delete(listener);
		};
	}

	/**
	 * Set state and notify listeners. `announceUnchanged` notifies listeners even
	 * when the state does not change; telemetry fires only on a change.
	 */
	private setState(newState: PlaybackState, announceUnchanged = false): void {
		const previousState = this.state;
		if (previousState === newState && !announceUnchanged) return;
		this.state = newState;

		for (const listener of [...this.listeners]) {
			listener(newState);
		}
		if (previousState === newState) return;

		void this.emitTelemetry("pie-tool-playback-state-changed", {
			toolId: "textToSpeech",
			previousState,
			state: newState,
		});

		if (newState === PlaybackState.PLAYING) {
			const eventName =
				previousState === PlaybackState.PAUSED
					? "pie-tool-playback-resume"
					: "pie-tool-playback-start";
			void this.emitTelemetry(eventName, {
				toolId: "textToSpeech",
				previousState,
				state: newState,
			});
			return;
		}

		if (newState === PlaybackState.PAUSED) {
			void this.emitTelemetry("pie-tool-playback-pause", {
				toolId: "textToSpeech",
				previousState,
				state: newState,
			});
			return;
		}

		if (newState === PlaybackState.ERROR) {
			void this.emitTelemetry("pie-tool-playback-error", {
				toolId: "textToSpeech",
				previousState,
				state: newState,
				message: this.lastError || undefined,
			});
			return;
		}

		if (
			newState === PlaybackState.IDLE &&
			(previousState === PlaybackState.PLAYING ||
				previousState === PlaybackState.PAUSED ||
				previousState === PlaybackState.LOADING)
		) {
			void this.emitTelemetry("pie-tool-playback-stop", {
				toolId: "textToSpeech",
				previousState,
				state: newState,
			});
		}
	}
}
