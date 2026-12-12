import { describe, expect, test } from "bun:test";
import {
	createSessionDemoDb,
	type SessionDemoStateChangeEvent,
	sessionDemoStateHandler,
	sessionDemoStateStreamHandler,
} from "./session-demo-db";

const KEY = { assessmentId: "assessment-1", attemptId: "attempt-1" };

const openDb = (attemptColumns?: Record<string, string>) =>
	createSessionDemoDb({ dbPath: ":memory:", logTag: "test", attemptColumns });

/** An `itemSessions` entry as the section controller saves one. */
const entry = (data: unknown[], extra: Record<string, unknown> = {}) => ({
	itemIdentifier: undefined,
	isCompleted: false,
	session: { data },
	...extra,
});

function writeAndRead(itemSessions: Record<string, unknown>) {
	const sessionDb = openDb();
	const attempt = sessionDb.ensureAttempt(KEY);
	sessionDb.writeSection(attempt, "section-1", {
		currentItemIndex: 1,
		visitedItemIdentifiers: ["item-1", "item-2"],
		itemSessions,
	});
	const section = sessionDb.findSection(attempt, "section-1");
	if (!section) throw new Error("section was not stored");
	return { sessionDb, attempt, snapshot: sessionDb.readSection(section) };
}

describe("which item entries are stored", () => {
	test("a response under any key, or a complete item, gets a row", () => {
		const { snapshot } = writeAndRead({
			choice: entry([{ id: "mc", element: "pie-mc", value: ["a"] }]),
			tokens: entry([
				{
					id: "st",
					element: "pie-select-text",
					selectedTokens: [{ start: 0 }],
				},
			]),
			finished: entry([], { isCompleted: true }),
		});

		expect(Object.keys(snapshot.itemSessions).sort()).toEqual([
			"choice",
			"finished",
			"tokens",
		]);
	});

	test("an entry with nothing the learner put there gets none", () => {
		const { snapshot } = writeAndRead({
			untouched: entry([{ id: "mc", element: "pie-mc" }]),
			cleared: entry([{ id: "mc", element: "pie-mc", value: [] }]),
			blank: entry([{ id: "ete", element: "pie-ete", value: "  " }]),
			shuffled: entry([
				{ id: "mc", element: "pie-mc", shuffledValues: [2, 1] },
			]),
			noData: { itemIdentifier: "noData", session: { id: "s" } },
			notAnObject: "value",
		});

		expect(snapshot.itemSessions).toEqual({});
	});
});

describe("stored item sessions", () => {
	test("read back with the section's navigation", () => {
		const { snapshot } = writeAndRead({
			"item-1": entry([{ id: "mc", value: ["a"] }], {
				itemIdentifier: "canonical-1",
				isCompleted: true,
			}),
		});

		expect(snapshot).toEqual({
			currentItemIndex: 1,
			visitedItemIdentifiers: ["item-1", "item-2"],
			itemSessions: {
				"canonical-1": {
					itemIdentifier: "canonical-1",
					attemptCount: 1,
					isCompleted: true,
					session: {
						id: "attempt-1:section-1:canonical-1",
						data: [{ id: "mc", value: ["a"] }],
					},
				},
			},
		});
	});

	test("keep their own id, else the one stored before, else a derived one", () => {
		const { sessionDb, attempt } = writeAndRead({
			own: entry([{ id: "mc", value: ["a"] }], {
				session: { id: "player-id", data: [{ id: "mc", value: ["a"] }] },
			}),
			derived: entry([{ id: "mc", value: ["b"] }]),
		});
		sessionDb.writeSection(attempt, "section-1", {
			itemSessions: {
				own: entry([{ id: "mc", value: ["c"] }]),
				derived: entry([{ id: "mc", value: ["d"] }]),
				fresh: entry([{ id: "mc", value: ["e"] }]),
			},
		});
		const section = sessionDb.findSection(attempt, "section-1");
		if (!section) throw new Error("section was not stored");

		const ids = Object.fromEntries(
			Object.entries(sessionDb.readSection(section).itemSessions).map(
				([itemId, value]) => [
					itemId,
					(value as { session: { id: string } }).session.id,
				],
			),
		);
		expect(ids).toEqual({
			own: "player-id",
			derived: "attempt-1:section-1:derived",
			fresh: "attempt-1:section-1:fresh",
		});
	});
});

describe("tables", () => {
	test("an app's attempt columns are added with their defaults", () => {
		const sessionDb = openDb({
			navigation: "TEXT NOT NULL DEFAULT '[]'",
		});
		sessionDb.ensureAttempt(KEY);

		expect(sessionDb.getState().tables.attempt_sessions[0]).toMatchObject({
			assessment_id: "assessment-1",
			attempt_id: "attempt-1",
			navigation: "[]",
		});
	});

	test("the state reconstructs every section under assessment:section:attempt", () => {
		const { sessionDb } = writeAndRead({
			"item-1": entry([{ id: "mc", value: ["a"] }]),
		});

		const state = sessionDb.getState();

		expect(state.dbPath).toBe(":memory:");
		expect(state.tables.section_sessions[0]?.visited_item_identifiers).toEqual([
			"item-1",
			"item-2",
		]);
		expect(Object.keys(state.reconstructedSnapshots)).toEqual([
			"assessment-1:section-1:attempt-1",
		]);
	});

	test("clear empties every table", () => {
		const { sessionDb } = writeAndRead({
			"item-1": entry([{ id: "mc", value: ["a"] }]),
		});

		sessionDb.clear();

		expect(sessionDb.getState().tables).toEqual({
			attempt_sessions: [],
			section_sessions: [],
			item_sessions: [],
		});
	});
});

describe("change notifications", () => {
	test("changes in one task reach a subscriber as one event with the last reason", async () => {
		const sessionDb = openDb();
		const events: SessionDemoStateChangeEvent[] = [];
		const unsubscribe = sessionDb.subscribe((event) => events.push(event));

		sessionDb.clear();
		sessionDb.notify("upsert");
		sessionDb.notify("seed");
		await Promise.resolve();
		unsubscribe();
		sessionDb.notify("delete");
		await Promise.resolve();

		expect(events.map((event) => event.reason)).toEqual(["seed"]);
	});
});

describe("state routes", () => {
	test("the state route answers every table", async () => {
		const sessionDb = openDb();

		const response = sessionDemoStateHandler(sessionDb)();

		expect(await response.json()).toEqual({
			ok: true,
			state: sessionDb.getState(),
		});
	});

	test("the stream sends the state on connect and after a change", async () => {
		const sessionDb = openDb();
		const disconnect = new AbortController();
		const response = sessionDemoStateStreamHandler(sessionDb)({
			request: new Request("http://demo.test/api/session-demo/state/stream", {
				signal: disconnect.signal,
			}),
		});
		const reader = response.body?.getReader();
		if (!reader) throw new Error("the stream has no body");
		const decoder = new TextDecoder();
		const next = async () =>
			decoder.decode((await reader.read()).value ?? new Uint8Array());

		expect(response.headers.get("content-type")).toBe("text/event-stream");
		expect(await next()).toStartWith("event: state\ndata: ");

		sessionDb.ensureAttempt(KEY);
		sessionDb.notify("upsert");
		const update = await next();
		expect(update).toStartWith("event: state\ndata: ");
		expect(update).toContain('"attempt_id":"attempt-1"');

		disconnect.abort();
		expect((await reader.read()).done).toBe(true);
	});
});
