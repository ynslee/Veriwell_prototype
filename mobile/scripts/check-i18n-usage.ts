import { extractProject } from "./i18n/extract.ts";

const result = extractProject(process.cwd());
result.errors.forEach((error) => console.error(error));
// Historical keys may still be needed by a supported release. Only release
// support tracking can authorize their removal; current-code non-use cannot.
result.unused.forEach((key) => console.warn(`Retained English key not used by current code: ${key}`));
if (result.errors.length) process.exitCode = 1;
else console.log(`Checked ${result.keys.length} used i18n base keys.`);
