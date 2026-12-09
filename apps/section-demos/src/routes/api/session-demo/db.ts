import { tmpdir } from "node:os";
import { join } from "node:path";
import {
	createSessionDemoDb,
	type SessionDemoSectionSnapshot,
	sessionDemoStateHandler,
	sessionDemoStateStreamHandler,
} from "@pie-players/demo-ui/server/session-demo-db";

/** The section-demos snapshot is one section of one attempt. */
export interface SessionDemoKey {
	assessmentId: string;
	sectionId: string;
	attemptId: string;
}

export type SessionDemoSnapshot = SessionDemoSectionSnapshot;

const sessionDb = createSessionDemoDb({
	dbPath: join(tmpdir(), "pie-section-demos", "session-hydrate-demo.sqlite"),
	logTag: "SessionDemoDB",
});

export const getSessionDemoState = sessionDb.getState;
export const clearAllSessionDemoData = sessionDb.clear;
export const stateHandler = sessionDemoStateHandler(sessionDb);
export const stateStreamHandler = sessionDemoStateStreamHandler(sessionDb);

function findSectionRow(key: SessionDemoKey) {
	const attempt = sessionDb.findAttempt(key);
	return attempt ? sessionDb.findSection(attempt, key.sectionId) : undefined;
}

export function upsertSectionSnapshot(
	key: SessionDemoKey,
	snapshot: SessionDemoSnapshot,
): void {
	sessionDb.writeSection(sessionDb.ensureAttempt(key), key.sectionId, snapshot);
	sessionDb.notify("upsert");
}

export function getSectionSnapshot(
	key: SessionDemoKey,
): SessionDemoSnapshot | null {
	const section = findSectionRow(key);
	return section ? sessionDb.readSection(section) : null;
}

export function deleteSectionSnapshot(key: SessionDemoKey): void {
	const section = findSectionRow(key);
	if (!section) return;
	sessionDb.deleteSection(section);
	sessionDb.notify("delete");
}

export function seedSessionDemoData(args: {
	assessmentId: string;
	attemptId: string;
	sections: Array<{ sectionId: string; snapshot: SessionDemoSnapshot }>;
}): void {
	clearAllSessionDemoData();
	for (const sectionEntry of args.sections) {
		upsertSectionSnapshot(
			{
				assessmentId: args.assessmentId,
				attemptId: args.attemptId,
				sectionId: sectionEntry.sectionId,
			},
			sectionEntry.snapshot,
		);
	}
	sessionDb.notify("seed");
}

export function parseSessionDemoKeyFromSearch(
	searchParams: URLSearchParams,
): SessionDemoKey {
	return {
		assessmentId: searchParams.get("assessmentId") || "",
		sectionId: searchParams.get("sectionId") || "",
		attemptId: searchParams.get("attemptId") || "",
	};
}

export function isValidSessionDemoKey(key: SessionDemoKey): boolean {
	return Boolean(key.assessmentId && key.sectionId && key.attemptId);
}
