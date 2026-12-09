/**
 * The session database behind both demo apps' `session-hydrate-db` demo and
 * their `/api/session-demo/*` routes: attempts, their sections and each
 * section's item sessions, in a SQLite file.
 *
 * section-demos keys a snapshot by section and assessment-demos by attempt, so
 * each app's `routes/api/session-demo/db.ts` builds its snapshot API on this
 * core. The `state` and `state/stream` routes read the tables whole and are the
 * same in both apps, so their handlers live here too.
 */

import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { hasLearnerResponse } from "@pie-players/pie-players-shared/pie";
import type { SectionControllerSessionState } from "@pie-players/pie-players-shared/types";

if (typeof window !== "undefined") {
	throw new Error(
		"[session-demo-db] @pie-players/demo-ui/server/session-demo-db is server-only and cannot be imported in browser code",
	);
}

const DEMO_USER_ID = "demo-user-1";

const SCHEMA = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS attempt_sessions (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	assessment_id TEXT NOT NULL,
	attempt_id TEXT NOT NULL,
	demo_user_id TEXT NOT NULL,
	created_at TEXT NOT NULL,
	updated_at TEXT NOT NULL,
	UNIQUE(assessment_id, attempt_id, demo_user_id)
);

CREATE TABLE IF NOT EXISTS section_sessions (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	attempt_session_id INTEGER NOT NULL,
	section_id TEXT NOT NULL,
	current_item_index INTEGER NOT NULL DEFAULT 0,
	visited_item_identifiers TEXT NOT NULL DEFAULT '[]',
	created_at TEXT NOT NULL,
	updated_at TEXT NOT NULL,
	UNIQUE(attempt_session_id, section_id),
	FOREIGN KEY (attempt_session_id) REFERENCES attempt_sessions(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS item_sessions (
	id INTEGER PRIMARY KEY AUTOINCREMENT,
	section_session_id INTEGER NOT NULL,
	item_id TEXT NOT NULL,
	canonical_item_id TEXT NOT NULL,
	session_payload TEXT NOT NULL,
	complete INTEGER NOT NULL DEFAULT 0,
	updated_at TEXT NOT NULL,
	UNIQUE(section_session_id, canonical_item_id),
	FOREIGN KEY (section_session_id) REFERENCES section_sessions(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_attempt_sessions_lookup
	ON attempt_sessions(assessment_id, attempt_id, demo_user_id);

CREATE INDEX IF NOT EXISTS idx_section_sessions_lookup
	ON section_sessions(attempt_session_id, section_id);

CREATE INDEX IF NOT EXISTS idx_item_sessions_lookup
	ON item_sessions(section_session_id, canonical_item_id);
`;

export interface SessionDemoAttemptKey {
	assessmentId: string;
	attemptId: string;
}

/** A section snapshot as the routes take and return it. */
export type SessionDemoSectionSnapshot = SectionControllerSessionState;

export type SessionDemoStateChangeReason =
	| "upsert"
	| "delete"
	| "clear"
	| "seed"
	| "update";

export interface SessionDemoStateChangeEvent {
	reason: SessionDemoStateChangeReason;
	timestamp: number;
}

export interface SessionDemoAttemptRow {
	id: number;
	assessment_id: string;
	attempt_id: string;
	demo_user_id: string;
	created_at: string;
	updated_at: string;
}

export interface SessionDemoSectionRow {
	id: number;
	attempt_session_id: number;
	section_id: string;
	current_item_index: number;
	visited_item_identifiers: string;
	created_at: string;
	updated_at: string;
}

interface ItemSessionRow {
	id: number;
	section_session_id: number;
	item_id: string;
	canonical_item_id: string;
	session_payload: string;
	complete: number;
	updated_at: string;
}

export interface SessionDemoState {
	dbPath: string;
	demoUserId: string;
	tables: {
		attempt_sessions: SessionDemoAttemptRow[];
		section_sessions: Array<
			Omit<SessionDemoSectionRow, "visited_item_identifiers"> & {
				visited_item_identifiers: string[];
			}
		>;
		item_sessions: Array<
			Omit<ItemSessionRow, "session_payload"> & {
				session_payload: Record<string, unknown>;
			}
		>;
	};
	/** Each section's snapshot, keyed `assessmentId:sectionId:attemptId`. */
	reconstructedSnapshots: Record<string, SessionDemoSectionSnapshot>;
}

export interface SessionDemoDbOptions {
	dbPath: string;
	/** Prefixes the log line of a failed state listener. */
	logTag: string;
	/**
	 * Columns an app adds to `attempt_sessions`, by name, each with its SQL
	 * definition. One missing from an existing file is added, so it needs a
	 * default.
	 */
	attemptColumns?: Record<string, string>;
}

const nowIso = (): string => new Date().toISOString();

const clampIndex = (value: unknown): number => {
	if (typeof value !== "number" || !Number.isFinite(value)) return 0;
	return value < 0 ? 0 : Math.floor(value);
};

/** A stored JSON array of identifiers; anything else reads as empty. */
export function parseIdentifierList(raw: string): string[] {
	try {
		const parsed = JSON.parse(raw);
		if (!Array.isArray(parsed)) return [];
		return parsed.filter((id): id is string => typeof id === "string" && !!id);
	} catch {
		return [];
	}
}

function parsePayload(raw: string): Record<string, unknown> {
	try {
		const parsed = JSON.parse(raw);
		return parsed && typeof parsed === "object"
			? (parsed as Record<string, unknown>)
			: {};
	} catch {
		return {};
	}
}

const payloadId = (payload: Record<string, unknown>): string =>
	typeof payload.id === "string" ? payload.id.trim() : "";

/**
 * One `itemSessions` entry as a row: the item it belongs to, its element
 * sessions and whether it is complete. `null` for an entry that is not an
 * object.
 */
function normalizeItemEntry(itemId: string, value: unknown) {
	if (!value || typeof value !== "object") return null;
	const entry = value as Record<string, unknown>;
	const canonicalItemId =
		typeof entry.itemIdentifier === "string" && entry.itemIdentifier
			? entry.itemIdentifier
			: itemId;
	const sessionPayload =
		entry.session && typeof entry.session === "object"
			? (entry.session as Record<string, unknown>)
			: entry;
	const complete =
		typeof entry.isCompleted === "boolean"
			? entry.isCompleted
			: typeof entry.complete === "boolean"
				? entry.complete
				: sessionPayload.complete === true;
	return {
		itemId,
		canonicalItemId,
		sessionPayload,
		complete: complete ? 1 : 0,
	};
}

/**
 * Whether an entry earns a row: it is complete, or one of its element sessions
 * holds a learner response, under whichever key the element keeps it.
 */
const isWorthStoring = (entry: {
	sessionPayload: Record<string, unknown>;
	complete: number;
}): boolean =>
	entry.complete === 1 ||
	(Array.isArray(entry.sessionPayload.data) &&
		hasLearnerResponse(entry.sessionPayload.data));

export function createSessionDemoDb(options: SessionDemoDbOptions) {
	const { dbPath, logTag } = options;
	mkdirSync(dirname(dbPath), { recursive: true });
	const db = new DatabaseSync(dbPath);
	db.exec(SCHEMA);

	const attemptColumnNames = new Set(
		(
			db.prepare(`PRAGMA table_info(attempt_sessions)`).all() as Array<{
				name: string;
			}>
		).map((column) => column.name),
	);
	for (const [name, definition] of Object.entries(
		options.attemptColumns ?? {},
	)) {
		if (!attemptColumnNames.has(name)) {
			db.exec(`ALTER TABLE attempt_sessions ADD COLUMN ${name} ${definition}`);
		}
	}

	const readAttemptByKey = db.prepare(
		`SELECT *
		 FROM attempt_sessions
		 WHERE assessment_id = ? AND attempt_id = ? AND demo_user_id = ?`,
	);
	const insertAttempt = db.prepare(
		`INSERT INTO attempt_sessions (
			 assessment_id, attempt_id, demo_user_id, created_at, updated_at
		 )
		 VALUES (?, ?, ?, ?, ?)`,
	);
	const touchAttempt = db.prepare(
		`UPDATE attempt_sessions SET updated_at = ? WHERE id = ?`,
	);
	const readSectionsByAttempt = db.prepare(
		`SELECT *
		 FROM section_sessions
		 WHERE attempt_session_id = ?`,
	);
	const readSectionByKey = db.prepare(
		`SELECT *
		 FROM section_sessions
		 WHERE attempt_session_id = ? AND section_id = ?`,
	);
	const insertSection = db.prepare(
		`INSERT INTO section_sessions (
			 attempt_session_id, section_id, current_item_index, visited_item_identifiers, created_at, updated_at
		 )
		 VALUES (?, ?, ?, ?, ?, ?)`,
	);
	const updateSection = db.prepare(
		`UPDATE section_sessions
		 SET current_item_index = ?, visited_item_identifiers = ?, updated_at = ?
		 WHERE id = ?`,
	);
	const deleteSectionItems = db.prepare(
		`DELETE FROM item_sessions WHERE section_session_id = ?`,
	);
	const deleteSectionById = db.prepare(
		`DELETE FROM section_sessions WHERE id = ?`,
	);
	const insertItem = db.prepare(
		`INSERT INTO item_sessions (
			 section_session_id, item_id, canonical_item_id, session_payload, complete, updated_at
		 )
		 VALUES (?, ?, ?, ?, ?, ?)`,
	);
	const readSectionItems = db.prepare(
		`SELECT *
		 FROM item_sessions
		 WHERE section_session_id = ?
		 ORDER BY canonical_item_id ASC`,
	);
	const readAllAttempts = db.prepare(
		`SELECT * FROM attempt_sessions ORDER BY id ASC`,
	);
	const readAllSections = db.prepare(
		`SELECT * FROM section_sessions ORDER BY id ASC`,
	);
	const readAllItems = db.prepare(
		`SELECT * FROM item_sessions ORDER BY id ASC`,
	);
	const clearItems = db.prepare(`DELETE FROM item_sessions`);
	const clearSections = db.prepare(`DELETE FROM section_sessions`);
	const clearAttempts = db.prepare(`DELETE FROM attempt_sessions`);

	const listeners = new Set<(event: SessionDemoStateChangeEvent) => void>();
	let pendingReason: SessionDemoStateChangeReason = "update";
	let notifyQueued = false;

	/**
	 * Tells subscribers the tables changed. Calls in one task coalesce into one
	 * event carrying the last reason, so a seed (clear, then writes) is one.
	 */
	function notify(reason: SessionDemoStateChangeReason = "update"): void {
		pendingReason = reason;
		if (notifyQueued) return;
		notifyQueued = true;
		queueMicrotask(() => {
			notifyQueued = false;
			const event: SessionDemoStateChangeEvent = {
				reason: pendingReason,
				timestamp: Date.now(),
			};
			for (const listener of listeners) {
				try {
					listener(event);
				} catch (error) {
					console.error(`[${logTag}] state change listener failed:`, error);
				}
			}
		});
	}

	function subscribe(
		listener: (event: SessionDemoStateChangeEvent) => void,
	): () => void {
		listeners.add(listener);
		return () => {
			listeners.delete(listener);
		};
	}

	function findAttempt(
		key: SessionDemoAttemptKey,
	): SessionDemoAttemptRow | undefined {
		return readAttemptByKey.get(
			key.assessmentId,
			key.attemptId,
			DEMO_USER_ID,
		) as SessionDemoAttemptRow | undefined;
	}

	/** The attempt's row, created when missing and marked updated otherwise. */
	function ensureAttempt(key: SessionDemoAttemptKey): SessionDemoAttemptRow {
		const now = nowIso();
		const existing = findAttempt(key);
		if (existing) {
			touchAttempt.run(now, existing.id);
			return { ...existing, updated_at: now };
		}
		insertAttempt.run(key.assessmentId, key.attemptId, DEMO_USER_ID, now, now);
		const created = findAttempt(key);
		if (!created) {
			throw new Error("Failed to create attempt session record");
		}
		return created;
	}

	function listSections(
		attempt: SessionDemoAttemptRow,
	): SessionDemoSectionRow[] {
		return readSectionsByAttempt.all(
			attempt.id,
		) as unknown as SessionDemoSectionRow[];
	}

	function findSection(
		attempt: SessionDemoAttemptRow,
		sectionId: string,
	): SessionDemoSectionRow | undefined {
		return readSectionByKey.get(attempt.id, sectionId) as
			| SessionDemoSectionRow
			| undefined;
	}

	function ensureSection(
		attempt: SessionDemoAttemptRow,
		sectionId: string,
		snapshot: SessionDemoSectionSnapshot,
	): number {
		const now = nowIso();
		const currentItemIndex = clampIndex(snapshot.currentItemIndex);
		const visited = JSON.stringify(snapshot.visitedItemIdentifiers || []);
		const existing = findSection(attempt, sectionId);
		if (existing) {
			updateSection.run(currentItemIndex, visited, now, existing.id);
			return existing.id;
		}
		insertSection.run(
			attempt.id,
			sectionId,
			currentItemIndex,
			visited,
			now,
			now,
		);
		const created = findSection(attempt, sectionId);
		if (!created) {
			throw new Error("Failed to create section session record");
		}
		return created.id;
	}

	/**
	 * Stores one section of an attempt: its navigation, and its item sessions in
	 * place of the ones stored before. An item entry that is neither complete
	 * nor holding a response gets no row. Every stored item session has an `id`:
	 * its own, the one stored for that item before, or
	 * `attemptId:sectionId:itemId`.
	 */
	function writeSection(
		attempt: SessionDemoAttemptRow,
		sectionId: string,
		snapshot: SessionDemoSectionSnapshot,
	): void {
		const sectionSessionId = ensureSection(attempt, sectionId, snapshot);
		const storedSessionIds = new Map<string, string>();
		for (const row of readSectionItems.all(
			sectionSessionId,
		) as unknown as ItemSessionRow[]) {
			const id = payloadId(parsePayload(row.session_payload));
			if (id) storedSessionIds.set(row.canonical_item_id, id);
		}
		deleteSectionItems.run(sectionSessionId);
		for (const [itemId, rawValue] of Object.entries(
			snapshot.itemSessions || {},
		)) {
			const entry = normalizeItemEntry(itemId, rawValue);
			if (!entry || !isWorthStoring(entry)) continue;
			const payload = payloadId(entry.sessionPayload)
				? entry.sessionPayload
				: {
						...entry.sessionPayload,
						id:
							storedSessionIds.get(entry.canonicalItemId) ||
							`${attempt.attempt_id}:${sectionId}:${entry.canonicalItemId}`,
					};
			insertItem.run(
				sectionSessionId,
				entry.itemId,
				entry.canonicalItemId,
				JSON.stringify(payload),
				entry.complete,
				nowIso(),
			);
		}
	}

	/** A stored section as a snapshot. */
	function readSection(
		section: SessionDemoSectionRow,
	): SessionDemoSectionSnapshot {
		const itemSessions: Record<string, unknown> = {};
		for (const row of readSectionItems.all(
			section.id,
		) as unknown as ItemSessionRow[]) {
			itemSessions[row.canonical_item_id] = {
				itemIdentifier: row.canonical_item_id,
				attemptCount: 1,
				isCompleted: row.complete === 1,
				session: parsePayload(row.session_payload),
			};
		}
		return {
			currentItemIndex: clampIndex(section.current_item_index),
			visitedItemIdentifiers: parseIdentifierList(
				section.visited_item_identifiers,
			),
			itemSessions,
		};
	}

	function deleteSection(section: SessionDemoSectionRow): void {
		deleteSectionItems.run(section.id);
		deleteSectionById.run(section.id);
	}

	/** Empties every table. */
	function clear(): void {
		clearItems.run();
		clearSections.run();
		clearAttempts.run();
		notify("clear");
	}

	function getState(): SessionDemoState {
		const attempts =
			readAllAttempts.all() as unknown as SessionDemoAttemptRow[];
		const sections =
			readAllSections.all() as unknown as SessionDemoSectionRow[];
		const items = readAllItems.all() as unknown as ItemSessionRow[];
		const reconstructedSnapshots: Record<string, SessionDemoSectionSnapshot> =
			{};
		for (const section of sections) {
			const attempt = attempts.find(
				(entry) => entry.id === section.attempt_session_id,
			);
			if (!attempt) continue;
			const key = `${attempt.assessment_id}:${section.section_id}:${attempt.attempt_id}`;
			reconstructedSnapshots[key] = readSection(section);
		}
		return {
			dbPath,
			demoUserId: DEMO_USER_ID,
			tables: {
				attempt_sessions: attempts,
				section_sessions: sections.map((row) => ({
					...row,
					visited_item_identifiers: parseIdentifierList(
						row.visited_item_identifiers,
					),
				})),
				item_sessions: items.map((row) => ({
					...row,
					session_payload: parsePayload(row.session_payload),
				})),
			},
			reconstructedSnapshots,
		};
	}

	return {
		/** For an app's own statements on its own columns. */
		db,
		dbPath,
		notify,
		subscribe,
		findAttempt,
		ensureAttempt,
		listSections,
		findSection,
		writeSection,
		readSection,
		deleteSection,
		clear,
		getState,
	};
}

export type SessionDemoDb = ReturnType<typeof createSessionDemoDb>;

/** `GET /api/session-demo/state`: every table, and each section's snapshot. */
export function sessionDemoStateHandler(
	sessionDb: SessionDemoDb,
): () => Response {
	return () => Response.json({ ok: true, state: sessionDb.getState() });
}

const HEARTBEAT_INTERVAL_MS = 15000;
const encoder = new TextEncoder();

const sseMessage = (eventName: string, payload: unknown): string =>
	`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;

/**
 * `GET /api/session-demo/state/stream`: the state as a `state` Server-Sent
 * Event, once on connect and again after every change, with a comment line
 * every 15 seconds to keep the connection open.
 */
export function sessionDemoStateStreamHandler(
	sessionDb: SessionDemoDb,
): (event: { request: Request }) => Response {
	return ({ request }) => {
		let closeStream: (() => void) | null = null;

		const stream = new ReadableStream<Uint8Array>({
			start(controller) {
				let closed = false;
				let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
				let unsubscribe: (() => void) | null = null;

				const safeEnqueue = (chunk: Uint8Array): boolean => {
					if (closed) return false;
					try {
						controller.enqueue(chunk);
						return true;
					} catch {
						close();
						return false;
					}
				};

				const close = () => {
					if (closed) return;
					closed = true;
					if (heartbeatTimer) clearInterval(heartbeatTimer);
					if (unsubscribe) unsubscribe();
					try {
						controller.close();
					} catch {
						// Ignore close errors during disconnect races.
					}
				};
				closeStream = close;

				const sendStateEvent = () => {
					if (closed) return;
					const payload = { ok: true, state: sessionDb.getState() };
					safeEnqueue(encoder.encode(sseMessage("state", payload)));
				};

				sendStateEvent();
				unsubscribe = sessionDb.subscribe(() => {
					try {
						sendStateEvent();
					} catch {
						close();
					}
				});
				heartbeatTimer = setInterval(() => {
					if (closed) return;
					safeEnqueue(encoder.encode(`: heartbeat ${Date.now()}\n\n`));
				}, HEARTBEAT_INTERVAL_MS);

				request.signal.addEventListener("abort", close, { once: true });
			},
			cancel() {
				closeStream?.();
			},
		});

		return new Response(stream, {
			headers: {
				"content-type": "text/event-stream",
				"cache-control": "no-cache, no-transform",
				connection: "keep-alive",
			},
		});
	};
}
