import { afterEach, describe, expect, test } from "bun:test";
import {
	deleteSessionDemoSnapshot,
	loadSessionDemoActivity,
	loadSessionDemoSnapshot,
	saveSessionDemoSnapshot,
} from "./session-demo-db-client";

const KEY = { assessmentId: "assessment 1", attemptId: "attempt-1" };

const originalFetch = globalThis.fetch;
afterEach(() => {
	globalThis.fetch = originalFetch;
});

/** Answers every request with `response`, and records what was sent. */
function respondWith(response: () => Response) {
	const sent: Array<{ url: string; method: string; body: unknown }> = [];
	globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
		sent.push({
			url: String(input),
			method: init?.method ?? "GET",
			body: init?.body ? JSON.parse(String(init.body)) : undefined,
		});
		return response();
	}) as typeof fetch;
	return sent;
}

describe("session demo DB client", () => {
	test("sends the key as query parameters on GET and DELETE", async () => {
		const sent = respondWith(() =>
			Response.json({ ok: true, snapshot: { itemSessions: {} } }),
		);

		expect(await loadSessionDemoSnapshot(KEY)).toEqual({ itemSessions: {} });
		await deleteSessionDemoSnapshot(KEY);

		expect(sent).toEqual([
			{
				url: "/api/session-demo/snapshot?assessmentId=assessment+1&attemptId=attempt-1",
				method: "GET",
				body: undefined,
			},
			{
				url: "/api/session-demo/snapshot?assessmentId=assessment+1&attemptId=attempt-1",
				method: "DELETE",
				body: undefined,
			},
		]);
	});

	test("sends the key as body fields on PUT and POST", async () => {
		const sent = respondWith(() => Response.json({ ok: true }));

		await saveSessionDemoSnapshot(KEY, { itemSessions: {} });
		await loadSessionDemoActivity(KEY, true);

		expect(sent).toEqual([
			{
				url: "/api/session-demo/snapshot",
				method: "PUT",
				body: { ...KEY, snapshot: { itemSessions: {} } },
			},
			{
				url: "/api/session-demo/activity/load",
				method: "POST",
				body: { ...KEY, reset: true },
			},
		]);
	});

	test("a missing snapshot, or a failed read, is null", async () => {
		respondWith(() => Response.json({ ok: true, snapshot: null }));
		expect(await loadSessionDemoSnapshot(KEY)).toBeNull();

		respondWith(() => new Response("", { status: 500 }));
		expect(await loadSessionDemoSnapshot(KEY)).toBeNull();
	});

	test("a failed activity load reports the route's error, or its status", async () => {
		respondWith(() =>
			Response.json(
				{ ok: false, error: "assessmentId and attemptId are required" },
				{ status: 400 },
			),
		);
		await expect(loadSessionDemoActivity(KEY, false)).rejects.toThrow(
			"assessmentId and attemptId are required",
		);

		respondWith(() => new Response("", { status: 502 }));
		await expect(loadSessionDemoActivity(KEY, false)).rejects.toThrow(
			"Failed to load session demo activity (502)",
		);
	});

	test("a failed write reports its status", async () => {
		respondWith(() => new Response("", { status: 500 }));

		await expect(saveSessionDemoSnapshot(KEY, null)).rejects.toThrow(
			"Failed to save session snapshot (500)",
		);
		await expect(deleteSessionDemoSnapshot(KEY)).rejects.toThrow(
			"Failed to delete session snapshot (500)",
		);
	});
});
