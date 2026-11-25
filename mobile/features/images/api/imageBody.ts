import type { PreparedImage } from "../types";

export async function imageBody(image: PreparedImage): Promise<FormData> {
  const response = await fetch(image.uri);
  if (!response.ok) throw new Error("IMAGE_FILE_UNAVAILABLE");
  const body = new FormData();
  body.append("file", await response.blob(), "image.jpg");
  return body;
}
