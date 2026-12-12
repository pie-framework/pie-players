import { tmpdir } from "node:os";
import { join } from "node:path";
import {
	createSessionDemoDb,
	parseIdentifierList,
	type SessionDemoAttemptKey,
	type SessionDemoAttemptRow,
	type SessionDemoSectionRow,
	type SessionDemoSectionSnapshot,
	sessionDemoStateHandler,
	sessionDemoStateStreamHandler,
} from "@pie-players/demo-ui/server/session-demo-db";

/** The assessment-demos snapshot is a whole attempt, every section in it. */
export type SessionDemoKey = SessionDemoAttemptKey;

export interface AssessmentSessionSnapshot {
	version?: number;
	assessmentAttemptSessionIdentifier?: string;
	assessmentId?: string;
	startedAt?: string;
	updatedAt?: string;
	completedAt?: string;
	navigationState?: {
		currentSectionIndex?: number;
		visitedSectionIdentifiers?: string[];
		currentSectionIdentifier?: string;
	};
	realization?: {
		seed?: string;
		sectionIdentifiers?: string[];
	};
	sectionSessions?: Record<string, unknown>;
	contextVariables?: Record<string, unknown>;
	[key: string]: unknown;
}

/** An attempt row with the navigation this app keeps on it. */
type AttemptSessionRow = SessionDemoAttemptRow & {
	current_section_identifier: string;
	visited_section_identifiers: string;
	section_identifiers: string;
};

const sessionDb = createSessionDemoDb({
	dbPath: join(tmpdir(), "pie-assessment-demos", "session-hydrate-demo.sqlite"),
	logTag: "AssessmentSessionDemoDB",
	attemptColumns: {
		current_section_identifier: "TEXT NOT NULL DEFAULT ''",
		visited_section_identifiers: "TEXT NOT NULL DEFAULT '[]'",
		section_identifiers: "TEXT NOT NULL DEFAULT '[]'",
	},
});

const updateAttemptNavigation = sessionDb.db.prepare(
	`UPDATE attempt_sessions
	 SET updated_at = ?,
		 current_section_identifier = ?,
		 visited_section_identifiers = ?,
		 section_identifiers = ?
	 WHERE id = ?`,
);

export const getSessionDemoState = sessionDb.getState;
export const clearAllSessionDemoData = sessionDb.clear;
export const stateHandler = sessionDemoStateHandler(sessionDb);
export const stateStreamHandler = sessionDemoStateStreamHandler(sessionDb);

function createAttemptSessionIdentifier(
	assessmentId: string,
	attemptId: string,
): string {
	return `aas_v1_${assessmentId.replace(/[^a-zA-Z0-9_-]/g, "-")}_${attemptId.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
}

function materializeAssessmentSnapshot(
	key: SessionDemoKey,
	attempt: AttemptSessionRow,
	sections: SessionDemoSectionRow[],
): AssessmentSessionSnapshot {
	const sectionSessions: Record<
		string,
		{
			sectionIdentifier: string;
			updatedAt: string;
			session: SessionDemoSectionSnapshot | null;
		}
	> = {};
	const orderedSections = [...sections].sort((a, b) =>
		a.updated_at.localeCompare(b.updated_at),
	);
	const sectionIdentifiers: string[] = [];
	for (const section of orderedSections) {
		sectionIdentifiers.push(section.section_id);
		sectionSessions[section.section_id] = {
			sectionIdentifier: section.section_id,
			updatedAt: section.updated_at,
			session: sessionDb.readSection(section),
		};
	}
	const persistedSectionIdentifiers = parseIdentifierList(
		attempt.section_identifiers,
	);
	const orderedSectionIdentifiers =
		persistedSectionIdentifiers.length > 0
			? persistedSectionIdentifiers
			: sectionIdentifiers;
	const fallbackCurrentSection =
		orderedSections[0]?.section_id || orderedSectionIdentifiers[0] || "";
	const persistedCurrentSection =
		typeof attempt.current_section_identifier === "string"
			? attempt.current_section_identifier
			: "";
	const currentSectionIdentifier =
		persistedCurrentSection &&
		orderedSectionIdentifiers.includes(persistedCurrentSection)
			? persistedCurrentSection
			: fallbackCurrentSection;
	const currentSectionIndex = Math.max(
		0,
		orderedSectionIdentifiers.indexOf(currentSectionIdentifier),
	);
	const persistedVisitedSections = parseIdentifierList(
		attempt.visited_section_identifiers,
	);
	const visitedSectionIdentifiers =
		persistedVisitedSections.length > 0
			? persistedVisitedSections.filter((sectionId) =>
					orderedSectionIdentifiers.includes(sectionId),
				)
			: [currentSectionIdentifier].filter(Boolean);

	return {
		version: 1,
		assessmentAttemptSessionIdentifier: createAttemptSessionIdentifier(
			key.assessmentId,
			key.attemptId,
		),
		assessmentId: key.assessmentId,
		startedAt: attempt.created_at,
		updatedAt: attempt.updated_at,
		navigationState: {
			currentSectionIndex,
			visitedSectionIdentifiers,
			currentSectionIdentifier,
		},
		realization: {
			seed: `${key.assessmentId}:${key.attemptId}`,
			sectionIdentifiers: orderedSectionIdentifiers,
		},
		sectionSessions,
	};
}

function resolveNavigationState(snapshot: AssessmentSessionSnapshot): {
	currentSectionIdentifier: string;
	visitedSectionIdentifiers: string[];
	sectionIdentifiers: string[];
} {
	const navigation = snapshot.navigationState || {};
	const realizationSections = Array.isArray(
		snapshot.realization?.sectionIdentifiers,
	)
		? snapshot.realization?.sectionIdentifiers?.filter(
				(sectionId): sectionId is string =>
					typeof sectionId === "string" && sectionId.length > 0,
			)
		: [];
	const sectionPayload = (snapshot.sectionSessions || {}) as Record<
		string,
		unknown
	>;
	const sectionSessionIds = Object.keys(sectionPayload).filter(Boolean);
	const sectionIdentifiers =
		realizationSections.length > 0 ? realizationSections : sectionSessionIds;
	const currentSectionIdentifier =
		typeof navigation.currentSectionIdentifier === "string" &&
		navigation.currentSectionIdentifier.length > 0
			? navigation.currentSectionIdentifier
			: sectionIdentifiers[0] || "";
	const rawVisited = Array.isArray(navigation.visitedSectionIdentifiers)
		? navigation.visitedSectionIdentifiers.filter(
				(sectionId): sectionId is string =>
					typeof sectionId === "string" && sectionId.length > 0,
			)
		: [];
	const visitedSectionIdentifiers =
		rawVisited.length > 0
			? rawVisited
			: [currentSectionIdentifier].filter(Boolean);
	return {
		currentSectionIdentifier,
		visitedSectionIdentifiers,
		sectionIdentifiers,
	};
}

export function upsertAssessmentSnapshot(
	key: SessionDemoKey,
	snapshot: AssessmentSessionSnapshot,
): void {
	const attempt = sessionDb.ensureAttempt(key);
	const sectionPayload = (snapshot?.sectionSessions || {}) as Record<
		string,
		{
			sectionIdentifier?: string;
			session?: SessionDemoSectionSnapshot | null;
		}
	>;
	const targetSectionIds = new Set<string>();
	const existingSections = sessionDb.listSections(attempt);

	for (const [keySectionId, rawValue] of Object.entries(sectionPayload)) {
		if (!rawValue || typeof rawValue !== "object") continue;
		const sectionId =
			(typeof rawValue.sectionIdentifier === "string" &&
				rawValue.sectionIdentifier) ||
			keySectionId;
		if (!sectionId) continue;
		targetSectionIds.add(sectionId);
		sessionDb.writeSection(
			attempt,
			sectionId,
			rawValue.session || {
				currentItemIndex: 0,
				visitedItemIdentifiers: [],
				itemSessions: {},
			},
		);
	}

	for (const existing of existingSections) {
		if (targetSectionIds.has(existing.section_id)) continue;
		sessionDb.deleteSection(existing);
	}
	const navigationState = resolveNavigationState(snapshot);
	updateAttemptNavigation.run(
		new Date().toISOString(),
		navigationState.currentSectionIdentifier,
		JSON.stringify(navigationState.visitedSectionIdentifiers),
		JSON.stringify(navigationState.sectionIdentifiers),
		attempt.id,
	);
	sessionDb.notify("upsert");
}

export function getAssessmentSnapshot(
	key: SessionDemoKey,
): AssessmentSessionSnapshot | null {
	const attempt = sessionDb.findAttempt(key) as AttemptSessionRow | undefined;
	if (!attempt) return null;
	const sections = sessionDb.listSections(attempt);
	if (sections.length === 0) return null;
	return materializeAssessmentSnapshot(key, attempt, sections);
}

export function deleteAssessmentSnapshot(key: SessionDemoKey): void {
	const attempt = sessionDb.findAttempt(key);
	if (!attempt) return;
	for (const section of sessionDb.listSections(attempt)) {
		sessionDb.deleteSection(section);
	}
	sessionDb.notify("delete");
}

export function seedSessionDemoData(args: {
	assessmentId: string;
	attemptId: string;
	snapshot: AssessmentSessionSnapshot;
}): void {
	clearAllSessionDemoData();
	upsertAssessmentSnapshot(
		{
			assessmentId: args.assessmentId,
			attemptId: args.attemptId,
		},
		args.snapshot,
	);
	sessionDb.notify("seed");
}

export function parseSessionDemoKeyFromSearch(
	searchParams: URLSearchParams,
): SessionDemoKey {
	return {
		assessmentId: searchParams.get("assessmentId") || "",
		attemptId: searchParams.get("attemptId") || "",
	};
}

export function isValidSessionDemoKey(key: SessionDemoKey): boolean {
	return Boolean(key.assessmentId && key.attemptId);
}
