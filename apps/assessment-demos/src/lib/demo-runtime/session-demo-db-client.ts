import {
	deleteSessionDemoSnapshot,
	loadSessionDemoActivity as loadActivity,
	loadSessionDemoSnapshot,
	saveSessionDemoSnapshot,
} from "@pie-players/demo-ui/session-demo-db-client";
import type { SectionControllerSessionState } from "@pie-players/pie-players-shared/types";

/**
 * The canonical section snapshot, not a local restatement of its first three
 * fields: a demo that round-trips a narrower shape cannot validate hydration of
 * the `tries` or `timedMedia` slices.
 */
export type SectionSessionSnapshot = SectionControllerSessionState;

export interface AssessmentSessionSnapshot {
	version: 1;
	assessmentAttemptSessionIdentifier: string;
	assessmentId: string;
	startedAt: string;
	updatedAt: string;
	navigationState: {
		currentSectionIndex: number;
		visitedSectionIdentifiers: string[];
		currentSectionIdentifier?: string;
	};
	realization: {
		seed: string;
		sectionIdentifiers: string[];
	};
	sectionSessions: Record<
		string,
		{
			sectionIdentifier: string;
			updatedAt: string;
			session: SectionSessionSnapshot | null;
		}
	>;
	contextVariables?: Record<string, unknown>;
	[key: string]: unknown;
}

export interface SessionDemoSeedPayload {
	assessmentId: string;
	attemptId: string;
	snapshot: AssessmentSessionSnapshot;
}

export interface SessionDemoActivityLoadResponse {
	ok: boolean;
	activitySessionId: string;
	assessment: Record<string, unknown> | null;
	sessionState: AssessmentSessionSnapshot | null;
	activityDefinition: {
		sections: Array<Record<string, unknown>>;
		stats: {
			totalItems: number;
			totalSections: number;
		};
	};
}

export const SESSION_DEMO_SECTION_IDS = [
	"assessment-session-db-section-one",
	"assessment-session-db-section-two",
] as const;

function nowIso(): string {
	return new Date().toISOString();
}

function createAttemptSessionIdentifier(
	assessmentId: string,
	attemptId: string,
): string {
	return `aas_v1_${assessmentId.replace(/[^a-zA-Z0-9_-]/g, "-")}_${attemptId.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
}

export function createSessionDemoSeedPayload(
	assessmentId: string,
	attemptId: string,
): SessionDemoSeedPayload {
	const startedAt = nowIso();
	const sectionSessions = Object.fromEntries(
		SESSION_DEMO_SECTION_IDS.map((sectionId) => [
			sectionId,
			{
				sectionIdentifier: sectionId,
				updatedAt: startedAt,
				session: {
					currentItemIndex: 0,
					visitedItemIdentifiers: [],
					itemSessions: {},
				},
			},
		]),
	) as AssessmentSessionSnapshot["sectionSessions"];
	return {
		assessmentId,
		attemptId,
		snapshot: {
			version: 1,
			assessmentAttemptSessionIdentifier: createAttemptSessionIdentifier(
				assessmentId,
				attemptId,
			),
			assessmentId,
			startedAt,
			updatedAt: startedAt,
			navigationState: {
				currentSectionIndex: 0,
				visitedSectionIdentifiers: [],
				currentSectionIdentifier: "assessment-session-db-section-one",
			},
			realization: {
				seed: `${assessmentId}:${attemptId}`,
				sectionIdentifiers: [...SESSION_DEMO_SECTION_IDS],
			},
			sectionSessions,
		},
	};
}

/** An attempt, the way the assessment-demos routes key a snapshot. */
interface AttemptSnapshotKey {
	assessmentId: string;
	attemptId: string;
}

const keyFields = ({ assessmentId, attemptId }: AttemptSnapshotKey) => ({
	assessmentId,
	attemptId,
});

export async function loadSessionDemoActivity(
	args: AttemptSnapshotKey & { reset?: boolean },
): Promise<SessionDemoActivityLoadResponse> {
	return (await loadActivity(
		keyFields(args),
		args.reset === true,
	)) as SessionDemoActivityLoadResponse;
}

export async function loadSnapshotFromSessionDb(
	args: AttemptSnapshotKey,
): Promise<AssessmentSessionSnapshot | null> {
	return (await loadSessionDemoSnapshot(
		keyFields(args),
	)) as AssessmentSessionSnapshot | null;
}

export function saveSnapshotToSessionDb(
	args: AttemptSnapshotKey & { snapshot: AssessmentSessionSnapshot | null },
): Promise<void> {
	return saveSessionDemoSnapshot(keyFields(args), args.snapshot);
}

export function deleteSnapshotFromSessionDb(
	args: AttemptSnapshotKey,
): Promise<void> {
	return deleteSessionDemoSnapshot(keyFields(args));
}
