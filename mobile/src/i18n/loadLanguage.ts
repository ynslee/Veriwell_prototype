import { defaultLanguage } from "./languages";
import { registerLanguageResources } from "./index";

// The only resource-loading seam. Phase 3 can replace this implementation
// without changing selection, persistence, or startup orchestration.
export async function loadLanguage(code: string): Promise<void> {
  if (code === defaultLanguage) return;
  if (__DEV__) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- Metro removes this guarded dependency from release bundles.
    const { developmentLanguage, developmentResources } = require("./devLanguageFixture") as typeof import("./devLanguageFixture");
    if (code === developmentLanguage) {
      registerLanguageResources(code, developmentResources);
      return;
    }
  }
  throw new Error(`Language resources are not bundled: ${code}`);
}
