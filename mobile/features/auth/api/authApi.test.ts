import { createAuthApi, type AuthFetch } from "./authApi";

const profile = {
  id: "c124bca0-59fd-4685-8a78-99fd8dd3f100", email: "person@example.test",
  displayName: "Person", preferredGlucoseUnit: "mmol/L", timezone: "Europe/Helsinki"
};
const credentials = { email: "person@example.test", password: "Synthetic-passphrase-42!" };

function response(payload: unknown, status = 200): Response {
  return { ok: status >= 200 && status < 300, status, json: async () => payload } as Response;
}

function setup() {
  const fetchImpl = jest.fn<ReturnType<AuthFetch>, Parameters<AuthFetch>>();
  return { fetchImpl, api: createAuthApi({ baseUrl: "https://api.test", fetchImpl }) };
}

describe("auth API boundary", () => {
  it("sends registration to the versioned endpoint and validates the profile", async () => {
    const { fetchImpl, api } = setup();
    fetchImpl.mockResolvedValue(response(profile, 201));
    await expect(api.register({ ...credentials, displayName: " Person " })).resolves.toEqual(profile);
    expect(fetchImpl).toHaveBeenCalledWith("https://api.test/api/v1/auth/register/", expect.objectContaining({
      method: "POST", body: JSON.stringify({ ...credentials, displayName: "Person" })
    }));
  });

  it("fetches the profile with a bearer token and no request body", async () => {
    const { fetchImpl, api } = setup();
    fetchImpl.mockResolvedValue(response(profile));
    await expect(api.getProfile("access-token")).resolves.toEqual(profile);
    const init = fetchImpl.mock.calls[0]?.[1];
    expect(init?.method).toBe("GET");
    expect(init?.body).toBeUndefined();
    expect(init?.headers).toMatchObject({ Authorization: "Bearer access-token" });
  });

  it("preserves backend field errors for the form hook", async () => {
    const { fetchImpl, api } = setup();
    fetchImpl.mockResolvedValue(response({ email: ["An account with this email already exists."] }, 400));
    await expect(api.register({ ...credentials, displayName: "Person" })).rejects.toMatchObject({
      name: "AuthApiError", status: 400,
      fieldErrors: { email: ["An account with this email already exists."] }
    });
  });

  it("rejects malformed successful token responses at the API boundary", async () => {
    const { fetchImpl, api } = setup();
    fetchImpl.mockResolvedValue(response({ access: "access-without-refresh" }));
    await expect(api.signIn(credentials)).rejects.toMatchObject({ name: "ZodError" });
  });

  it("rejects invalid requests before any network call", async () => {
    const { fetchImpl, api } = setup();
    await expect(api.signIn({ email: "invalid", password: "" })).rejects.toMatchObject({ name: "ZodError" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
