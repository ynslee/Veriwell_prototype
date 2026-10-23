import { createAuthSession } from "../features/auth/services/authSession";
import { createGlucoseBackend } from "../features/glucose/services/glucoseHistory";
import type { NewGlucoseMeasurement } from "../features/glucose/types";

// Integrate the real services, HTTP clients and schemas. Only transport and
// secure storage are replaced; these tests do not exercise Django or PostgreSQL.
const profile = {
  id: "c124bca0-59fd-4685-8a78-99fd8dd3f100", email: "person@example.test",
  displayName: "Person", preferredGlucoseUnit: "mmol/L", timezone: "Europe/Helsinki"
};
const draft: NewGlucoseMeasurement = {
  value: 6.4, unit: "mmol/L", measuredAt: "2026-10-16T08:30:00+03:00",
  context: "fasting", source: "manual", tags: ["Morning walk"]
};
const tag = {
  id: "313e9745-d2e8-4e70-8ddd-d7704d03b3c2", name: "Morning walk",
  archived_at: null, created_at: "2026-10-16T05:30:00Z", updated_at: "2026-10-16T05:30:00Z"
};
// Tag-list responses include usage metadata; create responses return the tag itself.
const tagSummary = { ...tag, usage_count: 1, recent_usage_count: 1 };
const entry = {
  id: "c124bca0-59fd-4685-8a78-99fd8dd3f101", value: 115.2, unit: "mg/dL",
  measured_at: "2026-10-16T05:30:00Z", context: "fasting", source: "manual",
  note: null, tag_ids: [tag.id], created_at: "2026-10-16T05:31:00Z", updated_at: "2026-10-16T05:31:00Z"
};
function response(payload: unknown, status = 200): Response {
  return { ok: status >= 200 && status < 300, status, json: async () => payload } as Response;
}
function setup() {
  let storedRefresh: string | null = null;
  const tokenStore = {
    get: async () => storedRefresh,
    set: async (value: string) => { storedRefresh = value; },
    clear: async () => { storedRefresh = null; }
  };
  const fetchImpl = jest.fn<Promise<Response>, [RequestInfo | URL, RequestInit?]>();
  const options = { baseUrl: "https://api.veriwell.test", fetchImpl, tokenStore };
  const session = createAuthSession(options);
  const backendFor = (auth: typeof session) => createGlucoseBackend({
    ...options, getAccessToken: auth.getAccessToken, refreshAccessToken: auth.refreshAccessToken
  });
  async function login() {
    fetchImpl.mockResolvedValueOnce(response({ access: "access-first", refresh: "refresh-first" }))
      .mockResolvedValueOnce(response(profile));
    await expect(session.signIn({ email: profile.email, password: "Synthetic-passphrase-42!" })).resolves.toEqual(profile);
  }
  return { fetchImpl, options, session, backendFor, login, tokenStore };
}

it("logs in, creates a tagged reading and reloads its canonical value through history", async () => {
  const { fetchImpl, session, backendFor, login } = setup();
  await login();
  const backend = backendFor(session);
  fetchImpl.mockResolvedValueOnce(response({ items: [], next_cursor: null }))
    .mockResolvedValueOnce(response(tag, 201)).mockResolvedValueOnce(response(entry, 201))
    .mockResolvedValueOnce(response({ items: [entry], next_cursor: null }))
    .mockResolvedValueOnce(response({ items: [tagSummary], next_cursor: null }));
  const saved = await backend.submit(draft);
  const history = await backend.listPage();
  expect(saved).toMatchObject({ id: entry.id, value: 115.2, unit: "mg/dL", tags: [tag.name], measuredAt: entry.measured_at });
  expect(history).toEqual({ measurements: [saved], nextCursor: null });
  const [url, init] = fetchImpl.mock.calls[4]!;
  expect(url).toBe("https://api.veriwell.test/api/v1/glucose-entries");
  expect(JSON.parse(String(init?.body))).toMatchObject({ value: 6.4, unit: "mmol/L", tag_ids: [tag.id] });
  for (const [, request] of fetchImpl.mock.calls.slice(2)) {
    expect(request?.headers).toMatchObject({ Authorization: "Bearer access-first" });
  }
  expect(fetchImpl).toHaveBeenCalledTimes(7);
});

it("restores a new session with rotated credentials before loading saved history", async () => {
  const { fetchImpl, options, session, backendFor, login, tokenStore } = setup();
  await login();
  const restored = createAuthSession(options);
  expect(await restored.getAccessToken()).toBeNull();
  fetchImpl.mockResolvedValueOnce(response({ access: "access-restored", refresh: "refresh-rotated" }))
    .mockResolvedValueOnce(response(profile))
    .mockResolvedValueOnce(response({ items: [entry], next_cursor: null }))
    .mockResolvedValueOnce(response({ items: [tagSummary], next_cursor: null }));
  await expect(restored.restore()).resolves.toEqual(profile);
  expect((await backendFor(restored).listPage()).measurements[0].id).toBe(entry.id);
  expect(fetchImpl.mock.calls[4]?.[1]?.headers).toMatchObject({ Authorization: "Bearer access-restored" });
  expect(await tokenStore.get()).toBe("refresh-rotated");
  expect(await session.getAccessToken()).toBe("access-first");
});

it("rejects a failed submission without retrying the write or changing the draft", async () => {
  const { fetchImpl, session, backendFor, login } = setup();
  await login();
  const original = { ...draft, tags: [...draft.tags!] };
  fetchImpl.mockResolvedValueOnce(response({ items: [tagSummary], next_cursor: null }))
    .mockRejectedValueOnce(new TypeError("Network disconnected"));
  await expect(backendFor(session).submit(draft)).rejects.toMatchObject({ kind: "network" });
  expect(draft).toEqual(original);
  const writes = fetchImpl.mock.calls.filter(([url, init]) =>
    String(url).endsWith("/glucose-entries") && init?.method === "POST");
  expect(writes).toHaveLength(1);
  expect(fetchImpl).toHaveBeenCalledTimes(4);
});
