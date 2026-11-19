import type { Tracer, Context } from "@opentelemetry/api";

type State = {
  init?: Promise<void>;
  disabled: boolean;
  ready: boolean;
  listeners: Set<() => void>;
  tracer?: Tracer;
  flush?: () => Promise<void>;
  nativeStarted: boolean;
  screen?: string;
  errors: WeakMap<object, Context>;
  preferenceQueue: Promise<void>;
  preferenceError: boolean;
};

const globalState = globalThis as typeof globalThis & { __veriwellTelemetry?: State };
// This object survives Fast Refresh; there must never be two SDKs/export timers.
export const state = globalState.__veriwellTelemetry ??= {
  disabled: true, ready: false, listeners: new Set(), nativeStarted: false,
  errors: new WeakMap(), preferenceQueue: Promise.resolve(), preferenceError: false
};

export const telemetryAllowed = () => state.ready && !state.disabled && process.env.EXPO_PUBLIC_TELEMETRY_ENABLED !== "false";
export const notify = () => state.listeners.forEach(listener => listener());
