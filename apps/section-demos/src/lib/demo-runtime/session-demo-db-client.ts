import {
	deleteSessionDemoSnapshot,
	loadSessionDemoActivity as loadActivity,
	loadSessionDemoSnapshot,
	saveSessionDemoSnapshot,
} from "@pie-players/demo-ui/session-demo-db-client";
import type { SectionControllerSessionState } from "@pie-players/pie-players-shared/types";

export interface SessionDemoSeedPayload {
	assessmentId: string;
	attemptId: string;
	sections: Array<{
		sectionId: string;
		snapshot: {
			currentItemIndex: number;
			visitedItemIdentifiers: string[];
			itemSessions: Record<string, unknown>;
		};
	}>;
}

/**
 * The canonical section snapshot, not a local restatement of its first three
 * fields: a demo that round-trips a narrower shape cannot validate hydration of
 * the `tries` or `timedMedia` slices it exists to demonstrate.
 */
export type SectionSessionSnapshot = SectionControllerSessionState;

export const SESSION_DEMO_SECTION_IDS = [
	"session-persistence-page-one",
	"session-persistence-page-two",
] as const;

export interface SessionDemoActivityLoadResponse {
	ok: boolean;
	activityDefinition: {
		sections: Array<Record<string, unknown>>;
		stats: {
			totalItems: number;
			totalSections: number;
		};
	};
	itemToSession: Record<string, { id: string; data: unknown[] }>;
	itemToJs: Record<string, { view: string[] }>;
	activitySessionId: string;
	section: Record<string, unknown> | null;
	sessionState: SectionSessionSnapshot | null;
}

export function createSessionDemoSeedPayload(
	assessmentId: string,
	attemptId: string,
): SessionDemoSeedPayload {
	return createSessionDemoEmptySeedPayload(assessmentId, attemptId);
}

export function createSessionDemoEmptySeedPayload(
	assessmentId: string,
	attemptId: string,
): SessionDemoSeedPayload {
	return {
		assessmentId,
		attemptId,
		sections: SESSION_DEMO_SECTION_IDS.map((sectionId) => ({
			sectionId,
			snapshot: {
				currentItemIndex: 0,
				visitedItemIdentifiers: [],
				itemSessions: {},
			},
		})),
	};
}

/** A section of an attempt, the way the section-demos routes key a snapshot. */
interface SectionSnapshotKey {
	assessmentId: string;
	sectionId: string;
	attemptId: string;
}

const keyFields = ({
	assessmentId,
	sectionId,
	attemptId,
}: SectionSnapshotKey) => ({
	assessmentId,
	sectionId,
	attemptId,
});

export async function loadSessionDemoActivity(
	args: SectionSnapshotKey & { reset?: boolean },
): Promise<SessionDemoActivityLoadResponse> {
	return (await loadActivity(
		keyFields(args),
		args.reset === true,
	)) as SessionDemoActivityLoadResponse;
}

export async function loadSnapshotFromSessionDb(
	args: SectionSnapshotKey,
): Promise<SectionSessionSnapshot | null> {
	return (await loadSessionDemoSnapshot(
		keyFields(args),
	)) as SectionSessionSnapshot | null;
}

export function saveSnapshotToSessionDb(
	args: SectionSnapshotKey & { snapshot: SectionSessionSnapshot | null },
): Promise<void> {
	return saveSessionDemoSnapshot(
		keyFields(args),
		args.snapshot || { itemSessions: {} },
	);
}

export function deleteSnapshotFromSessionDb(
	args: SectionSnapshotKey,
): Promise<void> {
	return deleteSessionDemoSnapshot(keyFields(args));
}
