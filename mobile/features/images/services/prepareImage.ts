import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { discardPreparedImage } from "../api/preparedFiles";
import type { LocalImage, PreparedImage } from "../types";

const maxImageEdge = 2048;

export async function prepareImage(image: LocalImage): Promise<PreparedImage> {
  const context = ImageManipulator.manipulate(image.uri, { maxWidth: maxImageEdge, maxHeight: maxImageEdge });
  try {
    const original = await context.renderAsync();
    const { width, height } = original;
    original.release();
    if (Math.max(width, height) > maxImageEdge) {
      context.resize(width >= height ? { width: maxImageEdge, height: null } : { height: maxImageEdge, width: null });
    }
    const rendered = await context.renderAsync();
    try {
      const result = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });
      return { uri: result.uri, width: result.width, height: result.height, contentType: "image/jpeg" };
    } finally { rendered.release(); }
  } finally { context.release(); }
}

export { discardPreparedImage };
