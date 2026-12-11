import type { MathAwareSpeechChunk } from "../math-aware-text-processing.js";
import {
	createReadSreLoad,
	type ResolveMathSpeechOptions,
	resolveMathSpeechFromChunks,
	type ResolvedMathSpeech,
	type SREMathSpeechOptions,
} from "../math-speech.js";
import { speakableMathPartsOf } from "../math-box-blanks.js";
import {
	DRAWN_BLANK_BREAK_MS,
	normalizeTextForSpeech,
} from "../text-processing.js";
import { segmentSentences as segmentTextToSentences } from "../text-segmentation.js";
import type { AssembledSegment, AssembledSpeech } from "./types.js";

type MathChunk = Extract<MathAwareSpeechChunk, { type: "math" }>;

/**
 * Resolves spoken text for a single math chunk. Injectable so the runtime can
 * supply a memoized resolver (deterministic caching) and tests can stub SRE.
 * Mirrors `resolveMathSpeechFromChunks([chunk], options)`.
 */
export type MathSpeechResolver = (
	chunk: MathChunk,
	options: {
		language?: string;
		produceSsml?: boolean;
		mathSpeech?: SREMathSpeechOptions;
		/** The read's one engine load, shared by its equations. */
		loadSre?: ResolveMathSpeechOptions["loadSre"];
	},
) => Promise<ResolvedMathSpeech>;

const defaultMathSpeechResolver: MathSpeechResolver = (chunk, options) =>
	resolveMathSpeechFromChunks([chunk], options);

const normalizeLocale = (language?: string): string =>
	(language || "en").split("-")[0].toLowerCase() || "en";

const PRESERVE_PROSE_CHUNK_TAGS = new Set([
	"H1",
	"H2",
	"H3",
	"H4",
	"H5",
	"H6",
	"LI",
	"LABEL",
	"BUTTON",
]);

const PRESERVE_PROSE_CHUNK_ROLES = new Set([
	"heading",
	"listitem",
	"option",
	"radio",
]);

const shouldPreserveProseChunk = (chunk: MathAwareSpeechChunk): boolean => {
	if (chunk.type !== "text" || !chunk.sourceElement) return false;
	const tagName = chunk.sourceElement.tagName.toUpperCase();
	const role = (chunk.sourceElement.getAttribute("role") || "").toLowerCase();
	return (
		PRESERVE_PROSE_CHUNK_TAGS.has(tagName) ||
		PRESERVE_PROSE_CHUNK_ROLES.has(role)
	);
};

/**
 * A run of punctuation that closes or punctuates what came before it: sentence
 * and clause marks, closing brackets and closing quotes. Sentence segmentation
 * leaves such a run as a sentence of its own after an equation, as the `.` of
 * "is \(50 + 8\). Select", and a voice given it alone reads it aloud ("dot").
 */
const CLOSING_PUNCTUATION = /^[.,;:!?…\p{Pe}\p{Pf}"']+$/u;

/**
 * Joins a closing-punctuation run to the segment it punctuates, the previous
 * one. With nothing before it, or a pause between, it closes nothing that is
 * spoken and is dropped.
 */
const attachClosingPunctuation = (
	segments: AssembledSegment[],
	punctuation: string,
): void => {
	const previous = segments[segments.length - 1]?.segment;
	if (!previous || previous.pauseMsAfter) return;
	previous.spokenText += punctuation;
	if (previous.kind === "math" && previous.ssml) {
		const close = previous.ssml.lastIndexOf("</speak>");
		if (close >= 0) {
			previous.ssml = `${previous.ssml.slice(0, close)}${punctuation}${previous.ssml.slice(close)}`;
		}
	}
};

/**
 * Assemble an anchor-free speech plan from already-collected math-aware chunks.
 *
 * PURE: no DOM walking, no app-service imports. Preserves the spoken-text and
 * visible-span bookkeeping from the inline generated path, so the runtime output
 * is stable once serialized to plain text.
 */
export const assembleGeneratedSpeech = async (args: {
	chunks: ReadonlyArray<MathAwareSpeechChunk>;
	visibleText: string;
	language?: string;
	mathSpeech?: SREMathSpeechOptions;
	/** Request SRE SSML per math equation (used by the SSML playback format). */
	produceSsml?: boolean;
	resolveMathSpeech?: MathSpeechResolver;
	/**
	 * The word said for an answer blank, between two pauses; null or omitted
	 * pauses alone.
	 */
	answerBlankWord?: string | null;
}): Promise<AssembledSpeech> => {
	const resolveMathSpeech = args.resolveMathSpeech ?? defaultMathSpeechResolver;
	const loadSre = createReadSreLoad(args.mathSpeech);
	const { visibleText } = args;
	const segments: AssembledSegment[] = [];

	// Cursor-based span tracking:
	// locate each chunk's normalized text within the aggregate visible text,
	// advancing a cursor so math fallbacks reserve their span even though only
	// prose spans are sliced for highlighting.
	let visibleCursor = 0;
	const nextVisibleSpan = (text: string): { start: number; end: number } => {
		const normalized = normalizeTextForSpeech(text);
		const found = visibleText.indexOf(normalized, visibleCursor);
		const start = found >= 0 ? found : visibleCursor;
		const end = start + normalized.length;
		visibleCursor = end;
		return { start, end };
	};

	for (let index = 0; index < args.chunks.length; index++) {
		const chunk = args.chunks[index];
		if (chunk.type === "text") {
			const proseSegments = shouldPreserveProseChunk(chunk)
				? [{ text: chunk.text, offset: 0 }]
				: segmentTextToSentences(chunk.text, {
						locale: args.language,
					});
			for (const prose of proseSegments) {
				const text = normalizeTextForSpeech(prose.text);
				if (!text) continue;
				const visibleSpan = nextVisibleSpan(text);
				if (CLOSING_PUNCTUATION.test(text)) {
					attachClosingPunctuation(segments, text);
					continue;
				}
				segments.push({
					sourceChunkIndex: index,
					segment: {
						kind: "prose",
						spokenText: text,
						visibleText: text,
						visibleSpan,
					},
				});
			}
			continue;
		}
		const visibleSpan = nextVisibleSpan(chunk.fallbackText);
		const speak = (mathml: string) =>
			resolveMathSpeech(
				{ ...chunk, mathml },
				{
					language: args.language,
					produceSsml: args.produceSsml,
					mathSpeech: args.mathSpeech,
					loadSre,
				},
			);
		// An answer blank math draws is read with the blank word in its place.
		// With no word, it pauses, as one drawn in text does: the equation is
		// read in parts around it, and whole when any part goes unread.
		const parts = speakableMathPartsOf(chunk.mathml, args.answerBlankWord ?? null);
		if (parts) {
			// A blank read as space reads as the engine's "empty"; where the
			// engine says nothing for it, the part reads it as a box, named.
			const speakPart = async (
				part: Extract<(typeof parts)[number], { mathml: string }>,
			) => {
				const [generated, unnamed] = await Promise.all([
					speak(part.mathml),
					part.named && part.unnamed ? speak(part.unnamed) : null,
				]);
				const named =
					part.named && unnamed && generated.speechText === unnamed.speechText
						? part.named
						: null;
				return named
					? { mathml: named, ...(await speak(named)) }
					: { mathml: part.mathml, ...generated };
			};
			const spoken = await Promise.all(
				parts.map((part) => ("mathml" in part ? speakPart(part) : null)),
			);
			// A part read from its visible fallback would say the whole equation.
			if (
				spoken.every(
					(generated) =>
						generated === null ||
						(generated.speechText && !generated.usedFallback),
				)
			) {
				parts.forEach((part, partIndex) => {
					const generated = spoken[partIndex];
					if (!("mathml" in part) || !generated) {
						// Parts are cut at a blank only where no word is said for it.
						const previous = segments[segments.length - 1]?.segment;
						if (previous) previous.pauseMsAfter = DRAWN_BLANK_BREAK_MS;
						return;
					}
					segments.push({
						sourceChunkIndex: index,
						segment: {
							kind: "math",
							spokenText: generated.speechText,
							mathml: generated.mathml,
							fallbackText: chunk.fallbackText,
							visibleSpan,
							usedFallback: false,
							ssml: generated.ssml,
						},
					});
				});
				continue;
			}
		}
		const generated = await speak(chunk.mathml);
		const usedFallback = !generated.speechText;
		const spokenText = generated.speechText || chunk.fallbackText;
		segments.push({
			sourceChunkIndex: index,
			segment: {
				kind: "math",
				spokenText,
				mathml: chunk.mathml,
				fallbackText: chunk.fallbackText,
				visibleSpan,
				usedFallback,
				ssml: generated.ssml,
			},
		});
	}

	return {
		segments,
		locale: normalizeLocale(args.language),
		visibleText,
		plainSpeechText: normalizeTextForSpeech(
			segments.map(({ segment }) => segment.spokenText).join(" "),
		),
	};
};
