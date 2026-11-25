import { ImageManipulator } from "expo-image-manipulator";
import { prepareImage } from "./prepareImage";

jest.mock("expo-image-manipulator", () => ({ ImageManipulator: { manipulate: jest.fn() }, SaveFormat: { JPEG: "jpeg" } }));
jest.mock("../api/preparedFiles", () => ({ discardPreparedImage: jest.fn() }));

it.each([
  [4000, 3000, { width: 2048, height: null }, 2048, 1536],
  [3000, 4000, { height: 2048, width: null }, 1536, 2048],
  [800, 600, null, 800, 600],
  [2048, 2048, null, 2048, 2048]
])("bounds %s×%s using decoded dimensions without upscaling", async (width, height, resize, savedWidth, savedHeight) => {
  const saved = { uri: "file:///prepared.jpg", width: savedWidth, height: savedHeight };
  const saveAsync = jest.fn(async () => saved);
  const originalRelease = jest.fn(), renderedRelease = jest.fn();
  const context = { renderAsync: jest.fn().mockResolvedValueOnce({ width, height, release: originalRelease }).mockResolvedValueOnce({ saveAsync, release: renderedRelease }), resize: jest.fn(), release: jest.fn() };
  jest.mocked(ImageManipulator.manipulate).mockReturnValue(context as unknown as ReturnType<typeof ImageManipulator.manipulate>);
  expect(await prepareImage({ uri: "file:///original.heic", width: 1, height: 1 })).toEqual({ ...saved, contentType: "image/jpeg" });
  expect(ImageManipulator.manipulate).toHaveBeenCalledWith("file:///original.heic", { maxWidth: 2048, maxHeight: 2048 });
  if (resize) expect(context.resize).toHaveBeenCalledWith(resize);
  else expect(context.resize).not.toHaveBeenCalled();
  expect(saveAsync).toHaveBeenCalledWith({ format: "jpeg", compress: 0.85 });
  expect(originalRelease).toHaveBeenCalledTimes(1);
  expect(renderedRelease).toHaveBeenCalledTimes(1);
  expect(context.release).toHaveBeenCalledTimes(1);
});

it.each(["decode", "encode"])("releases acquired native resources after a %s failure", async stage => {
  const error = new Error(`${stage} failed`);
  const originalRelease = jest.fn(), renderedRelease = jest.fn();
  const context = {
    renderAsync: stage === "decode" ? jest.fn().mockRejectedValue(error) : jest.fn()
      .mockResolvedValueOnce({ width: 800, height: 600, release: originalRelease })
      .mockResolvedValueOnce({ release: renderedRelease, saveAsync: jest.fn().mockRejectedValue(error) }),
    resize: jest.fn(), release: jest.fn()
  };
  jest.mocked(ImageManipulator.manipulate).mockReturnValue(context as unknown as ReturnType<typeof ImageManipulator.manipulate>);
  await expect(prepareImage({ uri: "file:///broken.jpg", width: 1, height: 1 })).rejects.toBe(error);
  expect(context.release).toHaveBeenCalledTimes(1);
  expect(originalRelease).toHaveBeenCalledTimes(stage === "encode" ? 1 : 0);
  expect(renderedRelease).toHaveBeenCalledTimes(stage === "encode" ? 1 : 0);
});
