process.env.EXPO_PUBLIC_API_BASE_URL = "https://api.veriwell.test";
process.env.EXPO_PUBLIC_USE_MOCKS = "false";
process.env.EXPO_PUBLIC_TELEMETRY_ENABLED = "false";

// The native preset replaces fetch. MSW's Node interceptor needs Node's HTTP primitives.
const { runInThisContext } = require("node:vm");
const webApis = runInThisContext(`Object.fromEntries([
  "fetch", "Headers", "Request", "Response", "FormData", "Blob", "File",
  "TextEncoder", "TextDecoder", "ReadableStream", "TransformStream", "WritableStream",
  "BroadcastChannel", "structuredClone"
].map(name => [name, globalThis[name]]))`);
for (const [name, value] of Object.entries(webApis)) {
  Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
}
