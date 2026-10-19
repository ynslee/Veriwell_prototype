import { createAuthSession } from "./authSession";

const profile = {
  id: "c124bca0-59fd-4685-8a78-99fd8dd3f100", email: "person@example.test", displayName: "Person",
  preferredGlucoseUnit: "mmol/L", timezone: "Europe/Helsinki"
};

function response(payload: unknown, status = 200): Response {
  return { ok: status >= 200 && status < 300, status, json: async () => payload } as Response;
}

describe("auth session", () => {
  it("does not treat token HTTP 200 as a completed login if profile loading fails", async () => {
    const store = { get: jest.fn(async () => null), set: jest.fn(async () => undefined), clear: jest.fn(async () => undefined) };
    const fetchImpl = jest.fn<Promise<Response>, [input: RequestInfo | URL, init?: RequestInit]>()
      .mockResolvedValueOnce(response({ access: "access-1", refresh: "refresh-1" }))
      .mockResolvedValueOnce(response({ detail: "Profile unavailable" }, 503));
    const session = createAuthSession({ baseUrl: "https://api.test", fetchImpl, tokenStore: store });

    await expect(session.signIn({ email: "person@example.test", password: "Synthetic-passphrase-42!" }))
      .rejects.toMatchObject({ name: "AuthApiError", status: 503 });
    expect(fetchImpl.mock.calls[1]?.[0]).toBe("https://api.test/api/v1/me/");
    expect(fetchImpl.mock.calls[1]?.[1]?.method).toBe("GET");
  });

  it("registers and signs in with the same credentials without retaining the password", async () => {
    const store = { get: jest.fn(async () => null), set: jest.fn(async () => undefined), clear: jest.fn(async () => undefined) };
    const fetchImpl = jest.fn<Promise<Response>, [input: RequestInfo | URL, init?: RequestInit]>()
      .mockResolvedValueOnce(response(profile, 201))
      .mockResolvedValueOnce(response({ access: "access-1", refresh: "refresh-1" }))
      .mockResolvedValueOnce(response(profile));
    const session = createAuthSession({ baseUrl: "https://api.test", fetchImpl, tokenStore: store });

    await expect(session.registerAndSignIn({ email: "person@example.test", password: "Passphrase1!", displayName: "Person" })).resolves.toEqual(profile);
    expect(store.set).toHaveBeenCalledWith("refresh-1");
    expect(await session.getAccessToken()).toBe("access-1");
    expect(store.set).toHaveBeenCalledTimes(1);
  });

  it("rejects malformed registration input before sending it to the API", async () => {
    const fetchImpl = jest.fn<Promise<Response>, [input: RequestInfo | URL, init?: RequestInit]>();
    const session = createAuthSession({ baseUrl: "https://api.test", fetchImpl });

    await expect(session.registerAndSignIn({ email: "not-an-email", password: "", displayName: " " }))
      .rejects.toMatchObject({ name: "ZodError" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("rotates refresh credentials and shares concurrent refresh requests", async () => {
    const store = { get: jest.fn(async () => "refresh-old"), set: jest.fn(async () => undefined), clear: jest.fn(async () => undefined) };
    const fetchImpl = jest.fn<Promise<Response>, [input: RequestInfo | URL, init?: RequestInit]>()
      .mockResolvedValue(response({ access: "access-new", refresh: "refresh-new" }));
    const session = createAuthSession({ baseUrl: "https://api.test", fetchImpl, tokenStore: store });

    await expect(Promise.all([session.refreshAccessToken(), session.refreshAccessToken()])).resolves.toEqual(["access-new", "access-new"]);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(store.set).toHaveBeenCalledWith("refresh-new");
  });

  it("keeps a refresh token when restore fails because the API is unreachable", async () => {
    const store = { get: jest.fn(async () => "refresh-valid"), set: jest.fn(async () => undefined), clear: jest.fn(async () => undefined) };
    const fetchImpl = jest.fn<Promise<Response>, [input: RequestInfo | URL, init?: RequestInit]>().mockRejectedValue(new TypeError("offline"));
    const session = createAuthSession({ baseUrl: "https://api.test", fetchImpl, tokenStore: store });

    await expect(session.restore()).rejects.toMatchObject({ name: "AuthApiError" });
    expect(store.clear).not.toHaveBeenCalled();
  });

  it("clears credentials on logout even when revocation fails", async () => {
    const store = { get: jest.fn(async () => "refresh-valid"), set: jest.fn(async () => undefined), clear: jest.fn(async () => undefined) };
    const fetchImpl = jest.fn<Promise<Response>, [input: RequestInfo | URL, init?: RequestInit]>()
      .mockResolvedValueOnce(response({ access: "access-valid", refresh: "refresh-valid" }))
      .mockRejectedValueOnce(new TypeError("offline"));
    const session = createAuthSession({ baseUrl: "https://api.test", fetchImpl, tokenStore: store });
    await session.refreshAccessToken();

    await expect(session.signOut()).rejects.toMatchObject({ name: "AuthApiError" });
    expect(store.clear).toHaveBeenCalledTimes(1);
    expect(await session.getAccessToken()).toBeNull();
  });
});

it("notifies the app and clears credentials when refresh expires", async () => {
  const store = { get: jest.fn(async () => "expired"), set: jest.fn(async () => undefined), clear: jest.fn(async () => undefined) };
  const fetchImpl = jest.fn().mockResolvedValue(response({ detail: "Expired" }, 401));
  const session = createAuthSession({ baseUrl: "https://api.test", fetchImpl, tokenStore: store });
  const invalidated = jest.fn();
  session.subscribeInvalidation(invalidated);
  await expect(session.refreshAccessToken()).resolves.toBeNull();
  expect(invalidated).toHaveBeenCalledTimes(1);
  expect(store.clear).toHaveBeenCalledTimes(1);
  expect(await session.getAccessToken()).toBeNull();
});

it("discards a refresh response that arrives after logout", async () => {
  let finish!: (value: Response) => void;
  let started!: () => void;
  const requested = new Promise<void>(resolve => { started = resolve; });
  const store = { get: jest.fn(async () => "refresh-old"), set: jest.fn(async () => undefined), clear: jest.fn(async () => undefined) };
  const fetchImpl = jest.fn(() => { started(); return new Promise<Response>(resolve => { finish = resolve; }); });
  const session = createAuthSession({ baseUrl: "https://api.test", fetchImpl, tokenStore: store });
  const pending = session.refreshAccessToken();
  await requested;
  await session.signOut();
  finish(response({ access: "access-late", refresh: "refresh-late" }));
  await expect(pending).resolves.toBeNull();
  expect(store.set).not.toHaveBeenCalled();
  expect(await session.getAccessToken()).toBeNull();
});

it("does not commit a late login after logout", async () => {
  let finish!: (value: Response) => void;
  let started!: () => void;
  const requested = new Promise<void>(resolve => { started = resolve; });
  const store = { get: jest.fn(async () => null), set: jest.fn(async () => undefined), clear: jest.fn(async () => undefined) };
  const fetchImpl = jest.fn().mockResolvedValueOnce(response({ access: "access", refresh: "refresh" }))
    .mockImplementationOnce(() => { started(); return new Promise<Response>(resolve => { finish = resolve; }); });
  const session = createAuthSession({ baseUrl: "https://api.test", fetchImpl, tokenStore: store });
  const pending = session.signIn({ email: profile.email, password: "Synthetic-password!" });
  const rejected = expect(pending).rejects.toThrow("cancelled");
  await requested;
  await session.signOut();
  finish(response(profile));
  await rejected;
  expect(store.set).not.toHaveBeenCalled();
  expect(await session.getAccessToken()).toBeNull();
});

it("clears a credential write already in progress when logout occurs", async () => {
  let stored: string | null = "refresh-old";
  let finishWrite!: () => void;
  let writeStarted!: () => void;
  const writing = new Promise<void>(resolve => { writeStarted = resolve; });
  const store = {
    get: async () => stored,
    set: async (value: string) => {
      writeStarted();
      await new Promise<void>(resolve => { finishWrite = resolve; });
      stored = value;
    },
    clear: async () => { stored = null; }
  };
  const fetchImpl = jest.fn().mockResolvedValue(response({ access: "access-new", refresh: "refresh-new" }));
  const session = createAuthSession({ baseUrl: "https://api.test", fetchImpl, tokenStore: store });
  const refreshing = session.refreshAccessToken();
  await writing;
  const logout = session.signOut();
  finishWrite();
  await logout;
  await expect(refreshing).resolves.toBeNull();
  expect(stored).toBeNull();
  expect(await session.getAccessToken()).toBeNull();
});
