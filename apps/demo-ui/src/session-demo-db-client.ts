/**
 * Browser calls to the `/api/session-demo/*` routes both demo apps serve for
 * their `session-hydrate-db` demo.
 *
 * `key` names a snapshot the way the app's routes do: `assessmentId` and
 * `attemptId`, and `sectionId` in section-demos. It travels as query parameters
 * on GET and DELETE and as body fields on PUT and POST. Each app's
 * `session-demo-db-client.ts` types the answers.
 */

type SessionDemoKeyFields = Record<string, string>;

const SESSION_DEMO_API = "/api/session-demo";

async function routeFailure(
	response: Response,
	fallback: string,
): Promise<Error> {
	const payload = await response.json().catch(() => ({}));
	return new Error(
		typeof payload?.error === "string"
			? payload.error
			: `${fallback} (${response.status})`,
	);
}

/**
 * Seeds the attempt when the app's route finds it missing, or when `reset` is
 * set, and returns the activity the route answers with.
 */
export async function loadSessionDemoActivity(
	key: SessionDemoKeyFields,
	reset: boolean,
): Promise<unknown> {
	const response = await fetch(`${SESSION_DEMO_API}/activity/load`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({ ...key, reset }),
	});
	if (!response.ok) {
		throw await routeFailure(response, "Failed to load session demo activity");
	}
	return response.json();
}

/** The stored snapshot; `null` when there is none or the request fails. */
export async function loadSessionDemoSnapshot(
	key: SessionDemoKeyFields,
): Promise<unknown> {
	const response = await fetch(
		`${SESSION_DEMO_API}/snapshot?${new URLSearchParams(key)}`,
	);
	if (!response.ok) return null;
	const payload = await response.json().catch(() => ({}));
	return payload?.snapshot || null;
}

export async function saveSessionDemoSnapshot(
	key: SessionDemoKeyFields,
	snapshot: unknown,
): Promise<void> {
	const response = await fetch(`${SESSION_DEMO_API}/snapshot`, {
		method: "PUT",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({ ...key, snapshot }),
	});
	if (!response.ok) {
		throw new Error(`Failed to save session snapshot (${response.status})`);
	}
}

export async function deleteSessionDemoSnapshot(
	key: SessionDemoKeyFields,
): Promise<void> {
	const response = await fetch(
		`${SESSION_DEMO_API}/snapshot?${new URLSearchParams(key)}`,
		{ method: "DELETE" },
	);
	if (!response.ok) {
		throw new Error(`Failed to delete session snapshot (${response.status})`);
	}
}
