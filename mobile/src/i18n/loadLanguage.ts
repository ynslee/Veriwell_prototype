import { defaultLanguage } from "./languages";

// The only resource-loading seam. Phase 3 can replace this implementation
// without changing selection, persistence, or startup orchestration.
export async function loadLanguage(code: string): Promise<void> {
  if (code === defaultLanguage) return;
  throw new Error(`Language resources are not bundled: ${code}`);
}
