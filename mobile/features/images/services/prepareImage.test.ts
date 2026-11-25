import { ImageManipulator } from "expo-image-manipulator";
import { prepareImage } from "./prepareImage";

jest.mock("expo-image-manipulator", () => ({ ImageManipulator: { manipulate: jest.fn() }, SaveFormat: { JPEG: "jpeg" } }));
jest.mock("../api/preparedFiles", () => ({ discardPreparedImage: jest.fn() }));

it.each([
  [4000, 3000, { width: 2048, height: null }],
  [3000, 4000, { height: 2048, width: null }],
  [800, 600, null]
])("bounds %s×%s using decoded dimensions without upscaling", async (width, height, resize) => {
  const saveAsync = jest.fn(async () => ({ uri: "file:///prepared.jpg", width: 2048, height: 1536 }));
  const release = jest.fn();
  const context = { renderAsync: jest.fn().mockResolvedValueOnce({ width, height, release }).mockResolvedValueOnce({ saveAsync, release }), resize: jest.fn(), release };
  jest.mocked(ImageManipulator.manipulate).mockReturnValue(context as unknown as ReturnType<typeof ImageManipulator.manipulate>);
  expect((await prepareImage({ uri: "file:///original.heic", width: 1, height: 1 })).contentType).toBe("image/jpeg");
  if (resize) expect(context.resize).toHaveBeenCalledWith(resize);
  else expect(context.resize).not.toHaveBeenCalled();
  expect(saveAsync).toHaveBeenCalledWith({ format: "jpeg", compress: 0.85 });
});
