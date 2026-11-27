import { z } from "zod";

export const uploadedImageSchema = z.object({
  id: z.uuid(),
  content_type: z.enum(["image/jpeg", "image/png", "image/heic", "image/webp"]),
  size: z.number().int().positive(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  status: z.enum(["uploaded", "processing", "analyzed", "failed"]),
  created_at: z.iso.datetime()
});
export type UploadedImage = z.infer<typeof uploadedImageSchema>;
export interface LocalImage { uri: string; width: number; height: number }
export interface PreparedImage extends LocalImage { contentType: "image/jpeg" }

export interface ImageUploadOptions {
  signal: AbortSignal;
  onProgress: (fraction: number) => void;
}
export interface ImageApi {
  upload: (image: PreparedImage, uploadId: string, options: ImageUploadOptions) => Promise<UploadedImage>;
}
export interface ImageContent { uri: string; release: () => Promise<void> }
export interface ImageContentApi {
  load: (id: string, signal: AbortSignal) => Promise<ImageContent>;
}
export class ImageApiError extends Error {
  constructor(readonly kind: "network" | "timeout" | "authentication" | "http" | "invalid_response" | "cancelled", readonly status?: number) {
    super(`IMAGE_UPLOAD_${kind.toUpperCase()}`);
    this.name = "ImageApiError";
  }
}
