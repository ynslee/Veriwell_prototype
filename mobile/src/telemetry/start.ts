import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppState, NativeModules, Platform } from "react-native";
import { BasicTracerProvider, BatchSpanProcessor, ParentBasedSampler, TraceIdRatioBasedSampler, type SpanExporter, type ReadableSpan } from "@opentelemetry/sdk-trace-base";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { ExportResultCode } from "@opentelemetry/core";
import { trace } from "@opentelemetry/api";
import * as Sentry from "@sentry/react-native";
import { euDsn, safeAttributes } from "./privacy";
import { dist, environment, release, resourceAttributes, runtime } from "./runtime";
import { notify, state, telemetryAllowed } from "./state";

const preferenceKey = "veriwell.telemetry.disabled.v1";
const native = NativeModules.VeriwellTelemetry as undefined | {
  start: (config: { dsn: string; environment: string; release: string; dist: string; runtime: string }) => Promise<boolean>;
  disable: () => Promise<void>;
};

function safeSpan(span: ReadableSpan): ReadableSpan {
  return {
    name: span.name, kind: span.kind,
    spanContext: () => ({ ...span.spanContext(), traceState: undefined }),
    parentSpanContext: span.parentSpanContext, startTime: span.startTime, endTime: span.endTime,
    duration: span.duration, ended: span.ended, resource: span.resource,
    instrumentationScope: span.instrumentationScope, attributes: safeAttributes(span.attributes),
    events: [], links: [], status: { code: span.status.code },
    droppedAttributesCount: span.droppedAttributesCount, droppedEventsCount: span.droppedEventsCount,
    droppedLinksCount: span.droppedLinksCount
  };
}

function guardedExporter(delegate: SpanExporter): SpanExporter {
  return {
    export(spans, callback) {
      if (!telemetryAllowed()) { callback({ code: ExportResultCode.SUCCESS }); return; }
      delegate.export(spans.map(safeSpan), callback);
    },
    shutdown: () => delegate.shutdown(),
    forceFlush: () => delegate.forceFlush?.() ?? Promise.resolve()
  };
}

async function configureSentry() {
  const dsn = euDsn(process.env.EXPO_PUBLIC_SENTRY_DSN);
  if (telemetryAllowed() && dsn && native && runtime !== "expo-go" && runtime !== "web" && !state.nativeStarted) {
    try { state.nativeStarted = await native.start({ dsn, environment, release, dist, runtime }); }
    catch { state.nativeStarted = false; }
  }
  Sentry.init({
    dsn, enabled: telemetryAllowed() && !!dsn, environment, release, dist,
    enableNative: state.nativeStarted && telemetryAllowed(), autoInitializeNativeSdk: false,
    enableNativeNagger: false, enableNativeCrashHandling: state.nativeStarted,
    enableAutoPerformanceTracing: false, enableAppStartTracking: false,
    enableNativeFramesTracking: false, enableStallTracking: false,
    enableCaptureFailedRequests: false, tracePropagationTargets: [], propagateTraceparent: false,
    sendDefaultPii: false, maxBreadcrumbs: 0, enableAutoSessionTracking: false,
    enableLogs: false, attachScreenshot: false, attachViewHierarchy: false,
    integrations: defaults => defaults.filter(integration => [
      "ReactNativeErrorHandlers", "GlobalHandlers", "BrowserApiErrors", "Dedupe", "InboundFilters", "RewriteFrames", "DebugMeta"
    ].includes(integration.name)),
    initialScope: { tags: { "veriwell.runtime": runtime }, user: { ip_address: "0.0.0.0" } },
    beforeSend(event, hint) {
      if (!telemetryAllowed()) return null;
      const allowed = new Set(["event_id", "timestamp", "platform", "level", "release", "environment", "dist", "sdk", "debug_meta", "modules", "exception"]);
      for (const key of Object.keys(event)) {
        if (!allowed.has(key)) delete (event as unknown as Record<string, unknown>)[key];
      }
      event.user = { ip_address: "0.0.0.0" };
      delete event.request; delete event.extra; delete event.breadcrumbs; delete event.message;
      delete event.contexts;
      event.tags = { "veriwell.runtime": runtime };
      const error = hint.originalException;
      const context = error && typeof error === "object" ? state.errors.get(error) : undefined;
      const spanContext = context ? trace.getSpanContext(context) : undefined;
      if (spanContext) {
        event.tags["otel.trace_id"] = spanContext.traceId;
        event.tags["otel.span_id"] = spanContext.spanId;
      }
      for (const exception of event.exception?.values ?? []) {
        delete exception.mechanism;
        exception.value = "[redacted]";
        for (const frame of exception.stacktrace?.frames ?? []) {
          delete frame.vars; delete frame.pre_context; delete frame.post_context; delete frame.context_line;
          delete frame.abs_path;
          if (frame.filename) frame.filename = frame.filename.split(/[?#]/)[0];
        }
      }
      return event;
    },
    beforeBreadcrumb: () => null
  });
}

export function initializeTelemetry(): Promise<void> {
  return state.init ??= (async () => {
    try {
      const stored = await AsyncStorage.getItem(preferenceKey);
      state.disabled = stored === "true" || process.env.EXPO_PUBLIC_TELEMETRY_ENABLED === "false";
      state.ready = true;
      const endpoint = process.env.EXPO_PUBLIC_OTEL_EXPORTER_OTLP_TRACES_ENDPOINT?.trim();
      if (endpoint && (__DEV__ || endpoint.startsWith("https://"))) {
        const candidate = Number(process.env.EXPO_PUBLIC_OTEL_TRACES_SAMPLE_RATE ?? (__DEV__ ? "1" : "0.1"));
        const ratio = Number.isFinite(candidate) && candidate >= 0 && candidate <= 1 ? candidate : 0.1;
        const provider = new BasicTracerProvider({
          resource: resourceFromAttributes(resourceAttributes()),
          sampler: new ParentBasedSampler({ root: new TraceIdRatioBasedSampler(ratio) }),
          spanLimits: { attributeCountLimit: 12, eventCountLimit: 4, linkCountLimit: 0, attributeValueLengthLimit: 120 },
          spanProcessors: [new BatchSpanProcessor(guardedExporter(new OTLPTraceExporter({ url: endpoint, timeoutMillis: 3000, concurrencyLimit: 1 })), {
            maxQueueSize: 256, maxExportBatchSize: 32, scheduledDelayMillis: 15000, exportTimeoutMillis: 4000,
            disableAutoFlushOnDocumentHide: true
          })]
        });
        trace.setGlobalTracerProvider(provider);
        state.tracer = provider.getTracer("veriwell.mobile");
        state.flush = () => provider.forceFlush();
        AppState.addEventListener("change", next => { if (next !== "active") void provider.forceFlush().catch(() => undefined); });
      }
      await configureSentry();
      if (__DEV__ && runtime === "expo-go") console.info("[VeriWell] Expo Go: JS telemetry available; native crash reporting is skipped.");
    } catch {
      state.ready = true;
      state.disabled = true;
    }
    notify();
  })();
}

export function setTelemetryDisabled(disabled: boolean): Promise<void> {
  // Opt-out is immediate; opt-in waits for all earlier shutdowns/preferences to finish.
  if (disabled) { state.disabled = true; notify(); }
  state.preferenceQueue = state.preferenceQueue.then(async () => {
    state.preferenceError = false;
    if (disabled) {
      try { await AsyncStorage.setItem(preferenceKey, "true"); }
      finally {
        await native?.disable();
        await Sentry.close();
        await state.flush?.().catch(() => undefined);
        state.nativeStarted = false;
      }
    } else {
      await AsyncStorage.setItem(preferenceKey, "false");
      state.disabled = false;
      await configureSentry();
    }
  }).catch(() => { state.disabled = true; state.preferenceError = true; }).finally(notify);
  return state.preferenceQueue;
}

export function captureError(error: unknown) {
  if (telemetryAllowed()) Sentry.captureException(error);
}

if (Platform.OS !== "web" || typeof window !== "undefined") void initializeTelemetry();
