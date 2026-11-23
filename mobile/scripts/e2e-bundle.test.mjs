import assert from "node:assert/strict";
import test from "node:test";
import { prepareAndroidBundle } from "./e2e-bundle.mjs";

test("waits for the complete Android bundle before declaring the app ready", async () => {
  let releaseBody;
  const bodyGate = new Promise(resolve => { releaseBody = resolve; });
  let startedReading;
  const bodyRead = new Promise(resolve => { startedReading = resolve; });
  const body = new ReadableStream({
    async pull(controller) {
      startedReading();
      await bodyGate;
      controller.enqueue(new TextEncoder().encode("console.log('synthetic bundle');"));
      controller.close();
    },
  }, { highWaterMark: 0 });
  let ready = false;
  const preparation = prepareAndroidBundle({
    port: 8089,
    appId: "com.example.synthetic",
    fetchBundle: async url => {
      assert.equal(url.pathname, "/.expo/.virtual-metro-entry.bundle");
      assert.equal(url.searchParams.get("platform"), "android");
      assert.equal(url.searchParams.get("app"), "com.example.synthetic");
      return new Response(body, { status: 200 });
    },
  }).then(result => { ready = true; return result; });
  await Promise.race([
    bodyRead,
    preparation.then(() => { throw new Error("Declared ready before consuming the bundle"); }),
  ]);
  assert.equal(ready, false);
  releaseBody();
  const result = await preparation;
  assert.ok(result.bytes > 0);
  assert.equal(ready, true);
});

test("reports a Metro compilation failure before starting UI tests", async () => {
  await assert.rejects(prepareAndroidBundle({
    port: 8089,
    appId: "com.example.synthetic",
    fetchBundle: async () => new Response("Synthetic compilation failure", { status: 500 }),
  }), /Android bundle preparation failed \(HTTP 500\): Synthetic compilation failure/);
});
