// Match React Native's Android debug bundle request so Metro warms the same graph.
export async function prepareAndroidBundle({ port, appId, fetchBundle = globalThis.fetch, timeoutMs = 600_000 }) {
  const url = new URL(`http://127.0.0.1:${port}/.expo/.virtual-metro-entry.bundle`);
  url.search = new URLSearchParams({
    platform: "android", dev: "true", lazy: "true", minify: "false", app: appId,
    modulesOnly: "false", runModule: "true", excludeSource: "true", sourcePaths: "url-server",
  }).toString();
  const response = await fetchBundle(url, { signal: AbortSignal.timeout(timeoutMs) });
  if (!response.ok) {
    throw new Error(`Android bundle preparation failed (HTTP ${response.status}): ${(await response.text()).slice(0, 1000)}`);
  }
  // Headers arrive before cold compilation/streaming finishes. Read the full body.
  const bundle = await response.arrayBuffer();
  if (!bundle.byteLength) throw new Error("Metro returned an empty Android bundle.");
  return { url: url.toString(), bytes: bundle.byteLength };
}
