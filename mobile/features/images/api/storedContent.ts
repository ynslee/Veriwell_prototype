import type { ImageContent } from "../types";

export async function storeContent(response: Response): Promise<ImageContent> {
  const uri = URL.createObjectURL(await response.blob());
  return { uri, release: async () => { URL.revokeObjectURL(uri); } };
}
