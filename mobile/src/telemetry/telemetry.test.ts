import { BasicTracerProvider, InMemorySpanExporter, SimpleSpanProcessor } from "@opentelemetry/sdk-trace-base";
import { ROOT_CONTEXT, trace } from "@opentelemetry/api";
import { routeTemplate, safeAttributes, euDsn } from "./privacy";
import { instrumentedFetch, tracedFetch, withSpan, track, log } from "./index";
import { state } from "./state";

jest.mock("../../constants/appConfig", () => ({ appConfig: { apiBaseUrl: "https://api.test" } }));
let provider: BasicTracerProvider, exporter: InMemorySpanExporter;
beforeEach(() => {
  exporter = new InMemorySpanExporter();
  provider = new BasicTracerProvider({ spanProcessors: [new SimpleSpanProcessor(exporter)] });
  state.tracer = provider.getTracer("test"); state.disabled = false; state.ready = true;
});
afterEach(async () => { state.disabled = true; state.tracer = undefined; await provider.shutdown(); });

it("links two concurrent actions and their API spans without mixing async contexts", async () => {
  const network = jest.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => ({ status: 200 }) as Response);
  await Promise.all([0, 1].map(() => withSpan("operation", async parent => {
    await Promise.resolve();
    return tracedFetch(network, "https://api.test/api/v1/meals/123?email=fake@example.test", {
      headers: { Authorization: "Bearer secret-token" }, body: '{"password":"secret-password"}', method: "PATCH"
    }, parent);
  })));
  const spans = exporter.getFinishedSpans();
  const actions = spans.filter(span => span.name === "operation");
  const clients = spans.filter(span => span.name.startsWith("PATCH"));
  expect(actions).toHaveLength(2); expect(clients).toHaveLength(2);
  for (const client of clients) {
    const action = actions.find(span => span.spanContext().traceId === client.spanContext().traceId)!;
    expect(client.parentSpanContext?.spanId).toBe(action.spanContext().spanId);
  }
  expect(new Set(actions.map(span => span.spanContext().traceId)).size).toBe(2);
  for (const [, init] of network.mock.calls) expect(init?.headers).toEqual(expect.objectContaining({ Authorization: "Bearer secret-token", traceparent: expect.stringMatching(/^00-[a-f0-9]{32}-[a-f0-9]{16}-01$/) }));
  expect(JSON.stringify(spans.map(span => ({ name: span.name, attributes: span.attributes, events: span.events })))).not.toMatch(/fake@example|secret-token|secret-password|\?email/);
});

it("stops spans, diagnostic events and logs on opt-out and suppresses backend telemetry", async () => {
  state.disabled = true;
  const network = jest.fn(async () => ({ status: 200 }) as Response);
  await instrumentedFetch(network)("https://api.test/api/v1/me/", { headers: { traceparent: "untrusted", Authorization: "Bearer token" } });
  track("action.completed"); log("error", "operation.failed");
  expect(exporter.getFinishedSpans()).toHaveLength(0);
  expect(network.mock.calls[0]).toEqual(["https://api.test/api/v1/me/", { headers: { Authorization: "Bearer token", "X-Telemetry-Opt-Out": "1" } }]);
});

it("does not propagate to third-party hosts", async () => {
  const network = jest.fn(async () => ({ status: 200 }) as Response);
  await withSpan("operation", parent => tracedFetch(network, "https://outside.test/", undefined, parent));
  expect(network.mock.calls[0]).toEqual(["https://outside.test/", undefined]);
  expect(exporter.getFinishedSpans()).toHaveLength(1);
});

it("uses templates, drops unknown fields and refuses US Sentry DSNs", () => {
  expect(routeTemplate("https://api.test/api/v1/meals/opaque-id?name=Fake")).toBe("/api/v1/meals/{id}");
  expect(routeTemplate("https://api.test/private/fake@example.test")).toBe("unmatched");
  expect(safeAttributes({ password: "secret", user_id: "123", email: "fake@example.test", "db.query.text": "SELECT secret", "veriwell.outcome": "success" })).toEqual({ "veriwell.outcome": "success" });
  expect(euDsn("https://public@o1.ingest.sentry.io/1")).toBeUndefined();
  expect(euDsn("https://public@o1.ingest.de.sentry.io/1")).toBeDefined();
});

it("keeps a supplied parent trace even when sampled locally", async () => {
  const parent = provider.getTracer("test").startSpan("parent");
  await withSpan("operation", async () => undefined, trace.setSpan(ROOT_CONTEXT, parent));
  parent.end();
  const [child, root] = exporter.getFinishedSpans();
  expect(child.parentSpanContext?.spanId).toBe(root.spanContext().spanId);
});
