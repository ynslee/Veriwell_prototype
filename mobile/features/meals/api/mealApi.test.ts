import { createMealApi } from "./mealApi";
import { wireDraft, wireFood, wireMeal, ids } from "../__fixtures__/wire";

const json = (body: unknown, status = 200): Response => ({ ok: status >= 200 && status < 300, status, json: async () => body } as Response);
const transport = () => jest.fn<Promise<Response>, [RequestInfo | URL, RequestInit?]>();
const api = (fetchImpl: ReturnType<typeof transport>, extra = {}) => createMealApi({ baseUrl: "https://api.veriwell.test", getAccessToken: async () => "first", fetchImpl, ...extra });

it("sends stable save keys and does not retry uncertain writes", async () => {
  const fetchImpl = transport().mockResolvedValueOnce(json(wireMeal, 201)).mockRejectedValueOnce(new TypeError("offline"));
  await expect(api(fetchImpl).save(wireDraft, "stable-key")).resolves.toEqual(wireMeal);
  expect(fetchImpl.mock.calls[0][1]?.headers).toMatchObject({ Authorization: "Bearer first", "Idempotency-Key": "stable-key" });
  await expect(api(fetchImpl).save(wireDraft, "stable-key")).rejects.toMatchObject({ kind: "network" });
  expect(fetchImpl).toHaveBeenCalledTimes(2);
});

it("copies with source revision and stable key, preserving frozen ingredients through token refresh", async () => {
  const fetchImpl = transport().mockResolvedValueOnce(json({}, 401)).mockResolvedValueOnce(json(wireMeal, 201));
  const changes = { image_ids: [ids.food], ingredients: [{ entry_id: ids.entry, reuse_snapshot: true as const }] };
  await expect(api(fetchImpl, { refreshAccessToken: jest.fn(async () => "renewed") }).copyMeal(ids.meal, changes, 3, "copy-key")).resolves.toEqual(wireMeal);
  expect(fetchImpl).toHaveBeenCalledTimes(2);
  for (const [url, config] of fetchImpl.mock.calls) {
    expect(url).toBe(`https://api.veriwell.test/api/v1/meals/${ids.meal}/copy`);
    expect(config?.method).toBe("POST");
    expect(config?.headers).toMatchObject({ "If-Match": '"3"', "Idempotency-Key": "copy-key" });
    expect(JSON.parse(String(config?.body))).toEqual(changes);
  }
  expect(fetchImpl.mock.calls[1][1]?.headers).toMatchObject({ Authorization: "Bearer renewed" });
});

it.each(["network", "timeout", "conflict"])("does not automatically retry a copy after %s", async failure => {
  const fetchImpl = transport();
  if (failure === "network") fetchImpl.mockRejectedValue(new TypeError("Offline"));
  else if (failure === "timeout") fetchImpl.mockImplementation((_url, config) => new Promise((_resolve, reject) => config?.signal?.addEventListener("abort", () => reject(new Error("Aborted")))));
  else fetchImpl.mockResolvedValue(json({ error: { code: "REVISION_CONFLICT", message: "Reload", details: {} } }, 412));
  await expect(api(fetchImpl, { timeoutMs: 5 }).copyMeal(ids.meal, { image_ids: [] }, 1, "copy-key")).rejects.toMatchObject({ kind: failure === "conflict" ? "http" : failure, ...(failure === "conflict" ? { status: 412 } : {}) });
  expect(fetchImpl).toHaveBeenCalledTimes(1);
});

it("validates copy keys, revisions and attachment limits before transport", async () => {
  const fetchImpl = transport();
  const client = api(fetchImpl);
  await expect(client.copyMeal(ids.meal, { name: "Copy" }, 1, "bad key")).rejects.toThrow();
  await expect(client.copyMeal(ids.meal, { name: "Copy" }, 0, "key")).rejects.toThrow();
  await expect(client.copyMeal(ids.meal, { image_ids: Array(11).fill(ids.food) }, 1, "key")).rejects.toThrow();
  expect(fetchImpl).not.toHaveBeenCalled();
});

it("preserves the key and body through one explicit 401 refresh replay", async () => {
  const fetchImpl = transport().mockResolvedValueOnce(json({},401)).mockResolvedValueOnce(json(wireMeal,201));
  const refreshAccessToken = jest.fn(async () => "renewed");
  await api(fetchImpl,{ refreshAccessToken }).save(wireDraft,"same-key");
  expect(refreshAccessToken).toHaveBeenCalledTimes(1);
  expect(fetchImpl.mock.calls[1][1]?.headers).toMatchObject({ Authorization: "Bearer renewed", "Idempotency-Key": "same-key" });
  expect(fetchImpl.mock.calls[0][1]?.body).toBe(fetchImpl.mock.calls[1][1]?.body);
});

it("sends revision preconditions and reports conflicts without replay", async () => {
  const fetchImpl = transport().mockResolvedValue(json({ error: { code: "REVISION_CONFLICT", message: "Refresh", details: {} } },412));
  await expect(api(fetchImpl).updateMeal(ids.meal,{ notes: null },2)).rejects.toMatchObject({ kind: "http", status: 412, code: "REVISION_CONFLICT" });
  expect(fetchImpl.mock.calls[0][1]?.headers).toMatchObject({ "If-Match": '"2"' });
  expect(fetchImpl).toHaveBeenCalledTimes(1);
});

it("rejects invalid and deferred inputs before transport", async () => {
  const fetchImpl = transport();
  await expect(api(fetchImpl).save({ ...wireDraft, image_ids: Array(11).fill(ids.food) },"key")).rejects.toBeDefined();
  await expect(api(fetchImpl).save({ ...wireDraft, ingredients: [{ ...wireDraft.ingredients[0], portion: { kind: "measured", quantity: "0", unit: "g" } }] },"key")).rejects.toBeDefined();
  expect(fetchImpl).not.toHaveBeenCalled();
});

it("sends uploaded image IDs in the meal payload and validates them on retrieval", async () => {
  const response = { ...wireMeal, image_ids: [ids.food] };
  const fetchImpl = transport().mockResolvedValue(json(response, 201));
  expect((await api(fetchImpl).save({ ...wireDraft, image_ids: [ids.food] }, "with-photo")).image_ids).toEqual([ids.food]);
  expect(JSON.parse(String(fetchImpl.mock.calls[0][1]?.body)).image_ids).toEqual([ids.food]);
});

it("rejects a response that replaces unavailable GI with zero/moderate", async () => {
  const fetchImpl = transport().mockResolvedValue(json({ ...wireMeal, nutrition: { ...wireMeal.nutrition,
    gi: { ...wireMeal.nutrition.gi, value: "0", category: "moderate" } } }));
  await expect(api(fetchImpl).getMeal(ids.meal)).rejects.toMatchObject({ kind: "invalid_response" });
});

it("encodes provider filters and cursor tokens without credentials in the URL", async () => {
  const fetchImpl = transport().mockResolvedValue(json({ items: [wireFood], next_cursor: null, partial: false, provider_failures: [] }));
  await api(fetchImpl).searchFoods({ q: "rice & beans", sources: ["fineli","fdc"], cursor: "signed+token" });
  const url = String(fetchImpl.mock.calls[0][0]);
  expect(url).toContain("q=rice+%26+beans");
  expect(url).toContain("sources=fineli%2Cfdc");
  expect(url).toContain("cursor=signed%2Btoken");
  expect(url).not.toContain("first");
});

it("preserves leading zeroes in barcode lookups", async () => {
  const fetchImpl = transport().mockResolvedValue(json({ gtin14: "00077034085228", candidates: [], partial: false, provider_failures: [] }));
  await api(fetchImpl).lookupBarcode("077034085228");
  expect(String(fetchImpl.mock.calls[0][0])).toContain("/foods/barcode/077034085228");
});

it("accepts empty delete responses and reports timeouts without replay", async () => {
  const fetchImpl = transport().mockResolvedValueOnce(json(undefined,204)).mockImplementationOnce((_url, init) => new Promise((_resolve,reject) => init?.signal?.addEventListener("abort",() => reject(new Error("aborted")))));
  await expect(api(fetchImpl).deleteMeal(ids.meal,1)).resolves.toBeUndefined();
  await expect(api(fetchImpl,{ timeoutMs: 5 }).getMeal(ids.meal)).rejects.toMatchObject({ kind: "timeout" });
  expect(fetchImpl).toHaveBeenCalledTimes(2);
});
