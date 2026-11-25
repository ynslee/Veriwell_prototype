import type { PreparedImage } from "../types";

export async function imageBody(image: PreparedImage): Promise<FormData> {
  const body = new FormData();
  // React Native's native FormData accepts URI parts, unlike the DOM type declaration.
  body.append("file", { uri: image.uri, name: "image.jpg", type: image.contentType } as unknown as Blob);
  return body;
}
