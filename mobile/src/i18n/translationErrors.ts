export type TranslationLoadReason = "offline" | "timeout" | "http" | "invalid";
export class TranslationLoadError extends Error {
  constructor(public readonly reason: TranslationLoadReason, public readonly status?: number) {
    super(`Translation download failed: ${reason}`);
    this.name = "TranslationLoadError";
  }
}
