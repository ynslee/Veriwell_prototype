import { ROOT_CONTEXT, SpanKind, SpanStatusCode, trace, type Context } from "@opentelemetry/api";
import { W3CTraceContextPropagator } from "@opentelemetry/core";
import { appConfig } from "../../constants/appConfig";
import { routeTemplate, safeAttributes } from "./privacy";
import { state, telemetryAllowed } from "./state";

const propagator = new W3CTraceContextPropagator();
export type TelemetryContext = Context;
export type Fetch = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

export async function withSpan<T>(name: "auth.sign_in" | "api.request" | "operation", run: (context: Context) => Promise<T>, parent = ROOT_CONTEXT): Promise<T> {
  if (!telemetryAllowed() || !state.tracer) return run(parent);
  const span = state.tracer.startSpan(name, { attributes: { "veriwell.route": state.screen ?? "startup" } }, parent);
  const context = trace.setSpan(parent, span);
  try { return await run(context); }
  catch (error) {
    if (error && typeof error === "object") state.errors.set(error, context);
    span.setStatus({ code: SpanStatusCode.ERROR }); span.setAttribute("error.type", "operation_failure"); throw error;
  }
  finally { span.end(); }
}

export function instrumentedFetch(fetchImpl: Fetch = fetch): Fetch {
  return (input, init) => tracedFetch(fetchImpl, input, init);
}

export async function tracedFetch(fetchImpl: Fetch, input: RequestInfo | URL, init?: RequestInit, parent: Context = ROOT_CONTEXT): Promise<Response> {
  const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
  const originalHeaders = init?.headers ?? (typeof input === "object" && "headers" in input ? input.headers : undefined);
  const headers: Record<string, string> = originalHeaders instanceof Headers ? Object.fromEntries(originalHeaders.entries())
    : Array.isArray(originalHeaders) ? Object.fromEntries(originalHeaders) : { ...originalHeaders };
  const firstParty = [appConfig.apiBaseUrl, appConfig.translationsBaseUrl].some(origin => {
    try { return origin && new URL(origin).origin === new URL(url).origin; } catch { return false; }
  });
  if (!firstParty) return fetchImpl(input, init);
  // Never forward arbitrary propagation supplied by a caller or third-party SDK.
  for (const key of Object.keys(headers)) {
    if (["traceparent", "tracestate", "baggage", "sentry-trace", "x-telemetry-opt-out"].includes(key.toLowerCase())) delete headers[key];
  }
  if (!telemetryAllowed()) {
    headers["X-Telemetry-Opt-Out"] = "1";
    return fetchImpl(input, { ...init, headers });
  }
  const candidateMethod = (init?.method ?? "GET").toUpperCase();
  const method = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"].includes(candidateMethod) ? candidateMethod : "_OTHER";
  const route = routeTemplate(url);
  const span = state.tracer?.startSpan(`${method} ${route}`, {
    kind: SpanKind.CLIENT, attributes: { "http.request.method": method, "http.route": route }
  }, parent);
  if (span) propagator.inject(trace.setSpan(parent, span), headers, { set: (carrier, key, value) => { if (key === "traceparent") carrier[key] = value; } });
  try {
    const response = await fetchImpl(input, { ...init, headers });
    span?.setAttribute("http.response.status_code", response.status);
    if (response.status >= 400) span?.setStatus({ code: SpanStatusCode.ERROR });
    return response;
  } catch (error) {
    span?.setStatus({ code: SpanStatusCode.ERROR });
    span?.setAttribute("error.type", init?.signal?.aborted ? "aborted" : "network_failure");
    throw error;
  } finally { span?.end(); }
}

/** Sampled diagnostic events only. Never use for funnels, billing, or usage counts. */
export function track(eventName: "screen.view" | "action.completed", props: { outcome?: "success" | "failure" } = {}) {
  if (!telemetryAllowed() || !state.tracer) return;
  if (!["screen.view", "action.completed"].includes(eventName)) return;
  const span = state.tracer.startSpan("diagnostic.event", { attributes: safeAttributes({
    "veriwell.event": eventName, "veriwell.route": state.screen ?? "startup", "veriwell.outcome": props.outcome
  }) });
  span.end();
}

export function log(level: "info" | "warn" | "error", event: "operation.failed" | "operation.completed", props: { outcome?: "success" | "failure" } = {}) {
  if (!telemetryAllowed()) return;
  if (!["info", "warn", "error"].includes(level) || !["operation.failed", "operation.completed"].includes(event)) return;
  const fields = safeAttributes({ "veriwell.event": event, "veriwell.outcome": props.outcome });
  if (__DEV__) console[level](JSON.stringify({ level, ...fields }));
  if (state.tracer) {
    const span = state.tracer.startSpan("diagnostic.log", { attributes: fields });
    span.end();
  }
}
