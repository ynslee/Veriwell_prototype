import { imageBody as nativeBody } from "./imageBody.native";

// Explicitly load the browser implementation; the native Jest preset resolves .native first.
const { imageBody: browserBody } = jest.requireActual<typeof import("./imageBody")>("./imageBody.ts");
const prepared = { uri: "file:///prepared.jpg", width: 800, height: 600, contentType: "image/jpeg" as const };

afterEach(() => jest.restoreAllMocks());

it("builds the native file field from the prepared URI without fetching bytes", async () => {
  const append = jest.fn();
  const form = { append } as unknown as FormData;
  jest.spyOn(globalThis, "FormData").mockImplementation(() => form);
  const fetch = jest.spyOn(globalThis, "fetch").mockRejectedValue(new Error("Unexpected network"));
  expect(await nativeBody(prepared)).toBe(form);
  expect(append).toHaveBeenCalledTimes(1);
  expect(append).toHaveBeenCalledWith("file", { uri: prepared.uri, name: "image.jpg", type: "image/jpeg" });
  expect(fetch).not.toHaveBeenCalled();
});

it("builds the browser file field from the local URI's Blob with the expected filename", async () => {
  const blob = new Blob(["prepared bytes"], { type: "image/jpeg" });
  const fetch = jest.spyOn(globalThis, "fetch").mockResolvedValue({ ok: true, blob: async () => blob } as Response);
  const append = jest.fn();
  const form = { append } as unknown as FormData;
  jest.spyOn(globalThis, "FormData").mockImplementation(() => form);
  expect(await browserBody({ ...prepared, uri: "blob:prepared" })).toBe(form);
  expect(fetch).toHaveBeenCalledWith("blob:prepared");
  expect(append).toHaveBeenCalledTimes(1);
  expect(append).toHaveBeenCalledWith("file", blob, "image.jpg");
});

it("rejects an unavailable browser source without constructing an upload body", async () => {
  jest.spyOn(globalThis, "fetch").mockResolvedValue({ ok: false } as Response);
  const form = jest.spyOn(globalThis, "FormData");
  await expect(browserBody(prepared)).rejects.toThrow("IMAGE_FILE_UNAVAILABLE");
  expect(form).not.toHaveBeenCalled();
});
