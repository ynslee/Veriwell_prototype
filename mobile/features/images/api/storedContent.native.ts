import { uuid } from "expo";
import { File, Paths } from "expo-file-system";
import type { ImageContent } from "../types";

export async function storeContent(response: Response): Promise<ImageContent> {
  const bytes = new Uint8Array(await response.arrayBuffer());
  const file = new File(Paths.cache, `meal-image-${uuid.v4()}.image`);
  const release = async () => { if (file.exists) file.delete(); };
  try {
    file.create();
    file.write(bytes);
    return { uri: file.uri, release };
  } catch (error) {
    await release();
    throw error;
  }
}
