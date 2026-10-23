import {
  createGlucoseEntriesApi,
  GlucoseApiError
} from "./glucoseEntriesApi";
import type { FetchImplementation } from "./glucoseEntriesApi";
import type { GlucoseEntryCreateRequest, GlucoseEntryResponse } from "../schemas/glucoseApi";

const request: GlucoseEntryCreateRequest = {
  value: 5.55,
  unit: "mmol/L",
  measured_at: "2026-10-16T08:30:00+03:00",
  context: "after_meal",
  note: "Poor sleep last night",
  source: "manual",
  tag_ids: []
};

const response: GlucoseEntryResponse = {
  id: "c124bca0-59fd-4685-8a78-99fd8dd3f100",
  value: 99.9,
  unit: "mg/dL",
  measured_at: "2026-10-16T05:30:00Z",
  context: "after_meal",
  note: "Poor sleep last night",
  source: "manual",
  tag_ids: [],
  created_at: "2026-10-16T05:35:00Z",
  updated_at: "2026-10-16T05:35:00Z"
};
const tagResponse = {
  id: "313e9745-d2e8-4e70-8ddd-d7704d03b3c2",
  name: "Poor sleep",
  archived_at: null,
  created_at: "2026-10-16T05:30:00Z",
  updated_at: "2026-10-16T05:30:00Z"
};

function jsonResponse(payload: unknown, status = 201): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => payload
  } as Response;
}

function makeApi(
  fetchImpl: FetchImplementation,
  getAccessToken: () => Promise<string | null> = async () => "access-token"
) {
  return createGlucoseEntriesApi({
    baseUrl: "https://api.veriwell.test",
    fetchImpl,
    getAccessToken
  });
}

describe("glucose entry API client", () => {
  it("loads a validated history page with a safely encoded cursor", async () => {
    const fetchImpl = jest.fn<Promise<Response>, [input: RequestInfo | URL, init?: RequestInit]>()
      .mockResolvedValue(jsonResponse({ items: [response], next_cursor: "older" }, 200));
    await expect(makeApi(fetchImpl).listEntries({ cursor: "signed+cursor" })).resolves.toEqual({ items: [response], next_cursor: "older" });
    expect(fetchImpl.mock.calls[0][0]).toBe("https://api.veriwell.test/api/v1/glucose-entries?limit=50&cursor=signed%2Bcursor");
  });

  it("supports paginated archived tag reads for historical associations", async () => {
    const fetchImpl = jest.fn<Promise<Response>, [input: RequestInfo | URL, init?: RequestInit]>()
      .mockResolvedValue(jsonResponse({ items: [{ ...tagResponse, usage_count: 2, recent_usage_count: 2 }], next_cursor: null }, 200));
    await makeApi(fetchImpl).listTagPage({ includeArchived: true, cursor: "older" });
    expect(fetchImpl.mock.calls[0][0]).toBe("https://api.veriwell.test/api/v1/tags?limit=100&include_archived=true&cursor=older");
  });

  it("reports invalid history responses as contract errors", async () => {
    const fetchImpl = jest.fn<Promise<Response>, [input: RequestInfo | URL, init?: RequestInit]>()
      .mockResolvedValue(jsonResponse({ items: [{ ...response, value: "112.125" }], next_cursor: null }, 200));
    await expect(makeApi(fetchImpl).listEntries()).rejects.toMatchObject({ kind: "invalid_response" });
  });

  it.each([-1, 0.5, "3", undefined])("rejects an invalid recent tag count: %s", async (recentUsageCount) => {
    const fetchImpl = jest.fn<Promise<Response>, [input: RequestInfo | URL, init?: RequestInit]>()
      .mockResolvedValue(jsonResponse({ items: [{ ...tagResponse, usage_count: 10, recent_usage_count: recentUsageCount }], next_cursor: null }, 200));
    await expect(makeApi(fetchImpl).listTagPage()).rejects.toMatchObject({ kind: "invalid_response" });
  });

  it("posts the validated request with bearer authentication and parses the response", async () => {
    const fetchImpl = jest.fn<Promise<Response>, [input: RequestInfo | URL, init?: RequestInit]>()
      .mockResolvedValue(jsonResponse(response));
    const api = makeApi(fetchImpl);

    await expect(api.create(request)).resolves.toEqual(response);

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(url).toBe("https://api.veriwell.test/api/v1/glucose-entries");
    expect(init?.method).toBe("POST");
    expect(init?.headers).toEqual({
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: "Bearer access-token"
    });
    expect(JSON.parse(String(init?.body))).toEqual(request);
  });

  it("patches one glucose entry with the validated request", async () => {
    const fetchImpl = jest.fn<Promise<Response>, [input: RequestInfo | URL, init?: RequestInit]>()
      .mockResolvedValue(jsonResponse(response, 200));
    const api = makeApi(fetchImpl);

    await expect(api.updateEntry(response.id, request)).resolves.toEqual(response);
    expect(fetchImpl.mock.calls[0]?.[0]).toBe(`https://api.veriwell.test/api/v1/glucose-entries/${response.id}`);
    expect(fetchImpl.mock.calls[0]?.[1]?.method).toBe("PATCH");
    expect(JSON.parse(String(fetchImpl.mock.calls[0]?.[1]?.body))).toEqual(request);
  });

  it("deletes one glucose entry and accepts the API's empty success response", async () => {
    const fetchImpl = jest.fn<Promise<Response>, [input: RequestInfo | URL, init?: RequestInit]>()
      .mockResolvedValue(jsonResponse(undefined, 204));
    const api = makeApi(fetchImpl);

    await expect(api.deleteEntry(response.id)).resolves.toBeUndefined();
    expect(fetchImpl.mock.calls[0]?.[0]).toBe(`https://api.veriwell.test/api/v1/glucose-entries/${response.id}`);
    expect(fetchImpl.mock.calls[0]?.[1]?.method).toBe("DELETE");
    expect(fetchImpl.mock.calls[0]?.[1]?.body).toBeUndefined();
  });

  it("lists the user's active tags using the authenticated API", async () => {
    const fetchImpl = jest.fn<Promise<Response>, [input: RequestInfo | URL, init?: RequestInit]>()
      .mockResolvedValue(jsonResponse({ items: [{ ...tagResponse, usage_count: 3, recent_usage_count: 3 }], next_cursor: null }, 200));
    const api = makeApi(fetchImpl);

    await expect(api.listTags()).resolves.toEqual([{ ...tagResponse, usage_count: 3, recent_usage_count: 3 }]);
    expect(fetchImpl.mock.calls[0]?.[0]).toBe("https://api.veriwell.test/api/v1/tags?limit=100");
    expect(fetchImpl.mock.calls[0]?.[1]?.method).toBe("GET");
  });

  it("creates a tag with a validated server response", async () => {
    const fetchImpl = jest.fn<Promise<Response>, [input: RequestInfo | URL, init?: RequestInit]>()
      .mockResolvedValue(jsonResponse(tagResponse));
    const api = makeApi(fetchImpl);

    await expect(api.createTag("Poor sleep")).resolves.toEqual(tagResponse);
    expect(fetchImpl.mock.calls[0]?.[0]).toBe("https://api.veriwell.test/api/v1/tags");
    expect(JSON.parse(String(fetchImpl.mock.calls[0]?.[1]?.body))).toEqual({ name: "Poor sleep" });
  });

  it("does not make a request when there is no access token", async () => {
    const fetchImpl = jest.fn<Promise<Response>, [input: RequestInfo | URL, init?: RequestInit]>();
    const api = makeApi(fetchImpl, async () => null);

    await expect(api.create(request)).rejects.toMatchObject({
      name: "GlucoseApiError",
      kind: "authentication",
      status: 401,
      code: "AUTHENTICATION_REQUIRED"
    });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("validates requests before making a network call", async () => {
    const fetchImpl = jest.fn<Promise<Response>, [input: RequestInfo | URL, init?: RequestInit]>();
    const api = makeApi(fetchImpl);

    await expect(api.create({ ...request, value: 5.555 })).rejects.toMatchObject({
      name: "ZodError"
    });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("converts API error envelopes into typed HTTP errors", async () => {
    const fetchImpl = jest.fn<Promise<Response>, [input: RequestInfo | URL, init?: RequestInit]>().mockResolvedValue(jsonResponse({
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid request",
        details: { context: ["Invalid choice."] }
      }
    }, 422));
    const api = makeApi(fetchImpl);

    await expect(api.create(request)).rejects.toMatchObject({
      name: "GlucoseApiError",
      kind: "http",
      status: 422,
      code: "VALIDATION_ERROR",
      details: { context: ["Invalid choice."] }
    });
  });

  it("classifies an expired or rejected bearer token as an authentication error", async () => {
    const fetchImpl = jest.fn<Promise<Response>, [input: RequestInfo | URL, init?: RequestInit]>().mockResolvedValue(jsonResponse({
      error: { code: "AUTHENTICATION_REQUIRED", message: "Authentication credentials were not provided.", details: {} }
    }, 401));
    const api = makeApi(fetchImpl);

    await expect(api.create(request)).rejects.toMatchObject({ kind: "authentication", status: 401 });
  });

  it("refreshes and retries exactly once after a 401 response", async () => {
    const fetchImpl = jest.fn<Promise<Response>, [input: RequestInfo | URL, init?: RequestInit]>()
      .mockResolvedValueOnce(jsonResponse({ error: { code: "AUTHENTICATION_REQUIRED", message: "Expired", details: {} } }, 401))
      .mockResolvedValueOnce(jsonResponse(response));
    const refreshAccessToken = jest.fn(async () => "renewed-access-token");
    const api = createGlucoseEntriesApi({
      baseUrl: "https://api.veriwell.test", fetchImpl,
      getAccessToken: async () => "expired-access-token", refreshAccessToken
    });

    await expect(api.create(request)).resolves.toEqual(response);
    expect(refreshAccessToken).toHaveBeenCalledTimes(1);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(fetchImpl.mock.calls[1]?.[1]?.headers).toMatchObject({ Authorization: "Bearer renewed-access-token" });
  });

  it("uses a safe fallback for an unstructured HTTP error", async () => {
    const fetchImpl = jest.fn<Promise<Response>, [input: RequestInfo | URL, init?: RequestInit]>()
      .mockResolvedValue(jsonResponse("upstream details", 503));
    const api = makeApi(fetchImpl);

    await expect(api.create(request)).rejects.toMatchObject({
      kind: "http",
      status: 503,
      code: "REQUEST_FAILED",
      message: "The glucose request failed."
    });
  });

  it("reports an invalid successful response as a contract error", async () => {
    const fetchImpl = jest.fn<Promise<Response>, [input: RequestInfo | URL, init?: RequestInit]>()
      .mockResolvedValue(jsonResponse({ ...response, value: "99.900" }));
    const api = makeApi(fetchImpl);

    await expect(api.create(request)).rejects.toMatchObject({
      kind: "invalid_response",
      status: 201
    });
  });

  it("wraps network failures without exposing request data", async () => {
    const fetchImpl = jest.fn<Promise<Response>, [input: RequestInfo | URL, init?: RequestInit]>()
      .mockRejectedValue(new TypeError("network unavailable"));
    const api = makeApi(fetchImpl);

    let thrown: unknown;
    try {
      await api.create(request);
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(GlucoseApiError);
    expect(thrown).toMatchObject({ kind: "network", message: "Could not reach the VeriWell API." });
    expect((thrown as Error).message).not.toContain(request.note);
  });

  it("times out a stalled request and does not retry the write", async () => {
    const fetchImpl = jest.fn<Promise<Response>, [input: RequestInfo | URL, init?: RequestInit]>(
      (_input, init) => new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          const error = new Error("Aborted");
          error.name = "AbortError";
          reject(error);
        });
      })
    );
    const api = createGlucoseEntriesApi({
      baseUrl: "https://api.veriwell.test",
      fetchImpl,
      getAccessToken: async () => "access-token",
      timeoutMs: 1
    });

    await expect(api.create(request)).rejects.toMatchObject({
      kind: "timeout",
      code: "REQUEST_TIMEOUT"
    });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("propagates an aborted request so callers can cancel it", async () => {
    const controller = new AbortController();
    controller.abort();
    const abortError = new Error("Aborted");
    abortError.name = "AbortError";
    const fetchImpl = jest.fn<Promise<Response>, [input: RequestInfo | URL, init?: RequestInit]>()
      .mockRejectedValue(abortError);
    const api = makeApi(fetchImpl);

    await expect(api.create(request, { signal: controller.signal })).rejects.toBe(abortError);
  });
});
