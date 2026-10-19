export class AuthApiError extends Error {
  constructor(readonly status: number | undefined, message: string, readonly fieldErrors: Record<string, string[]> = {}) {
    super(message);
    this.name = "AuthApiError";
  }
}
