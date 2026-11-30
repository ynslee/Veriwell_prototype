import { File, Paths } from "expo-file-system";
import { storeContent as nativeStore } from "./storedContent.native";

const { storeContent: browserStore } = jest.requireActual<typeof import("./storedContent")>("./storedContent.ts");
jest.mock("expo-file-system", () => ({ File: jest.fn(), Paths: { cache: { uri: "file:///cache/" } } }));
jest.mock("expo", () => ({ uuid: { v4: () => "qa-image-id" } }));

const bytes = new Uint8Array([1, 2, 3, 4]);
const response = () => ({ arrayBuffer: async () => bytes.buffer } as Response);
const createURL = jest.fn(() => "blob:private-image");
const revokeURL = jest.fn();
let originalCreate: PropertyDescriptor | undefined, originalRevoke: PropertyDescriptor | undefined;
beforeAll(() => {
  originalCreate = Object.getOwnPropertyDescriptor(URL, "createObjectURL");
  originalRevoke = Object.getOwnPropertyDescriptor(URL, "revokeObjectURL");
  Object.defineProperty(URL, "createObjectURL", { configurable: true, value: createURL });
  Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: revokeURL });
});
afterAll(() => {
  if (originalCreate) Object.defineProperty(URL, "createObjectURL", originalCreate);
  else Reflect.deleteProperty(URL, "createObjectURL");
  if (originalRevoke) Object.defineProperty(URL, "revokeObjectURL", originalRevoke);
  else Reflect.deleteProperty(URL, "revokeObjectURL");
});
beforeEach(() => { jest.clearAllMocks(); jest.mocked(File).mockReset(); });

function cacheFile() {
  const file = { uri: "file:///cache/meal-image-qa-image-id.image", exists: false, create: jest.fn(), write: jest.fn(), delete: jest.fn() };
  file.create.mockImplementation(() => { file.exists = true; });
  file.delete.mockImplementation(() => { file.exists = false; });
  jest.mocked(File).mockImplementation(() => file as unknown as File);
  return file;
}

it("retains exact bytes under the native cache and releases the file idempotently", async () => {
  const file = cacheFile();
  const content = await nativeStore(response());
  expect(File).toHaveBeenCalledWith(Paths.cache, "meal-image-qa-image-id.image");
  expect(file.write).toHaveBeenCalledWith(bytes);
  expect(content.uri).toBe(file.uri);
  expect(file.exists).toBe(true);
  await content.release(); await content.release();
  expect(file.delete).toHaveBeenCalledTimes(1);
  expect(file.exists).toBe(false);
});

it.each(["create", "write"] as const)("removes a partially retained file when %s fails", async stage => {
  const file = cacheFile();
  const failure = new Error("Cache full");
  file[stage].mockImplementationOnce(() => { file.exists = true; throw failure; });
  await expect(nativeStore(response())).rejects.toBe(failure);
  expect(file.delete).toHaveBeenCalledTimes(1);
  expect(file.exists).toBe(false);
});

it("does not allocate a cache file if response bytes cannot be read", async () => {
  await expect(nativeStore({ arrayBuffer: async () => { throw new Error("Read failed"); } } as unknown as Response)).rejects.toThrow("Read failed");
  expect(File).not.toHaveBeenCalled();
});

it("retains browser bytes as a Blob URL and revokes only that URL on release", async () => {
  const blob = new Blob(["private bytes"], { type: "image/jpeg" });
  const content = await browserStore({ blob: async () => blob } as Response);
  expect(createURL).toHaveBeenCalledWith(blob);
  expect(content.uri).toBe("blob:private-image");
  expect(revokeURL).not.toHaveBeenCalled();
  await content.release();
  expect(revokeURL).toHaveBeenCalledWith("blob:private-image");
  expect(File).not.toHaveBeenCalled();
});
