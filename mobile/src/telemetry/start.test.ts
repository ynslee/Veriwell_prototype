import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Sentry from "@sentry/react-native";
import { state } from "./state";

it("initializes once, restores opt-out before Sentry, and still shuts down if persistence fails", async () => {
  await AsyncStorage.setItem("veriwell.telemetry.disabled.v1", "true");
  const telemetry = jest.requireActual<typeof import("./start")>("./start");
  const first = telemetry.initializeTelemetry();
  expect(telemetry.initializeTelemetry()).toBe(first);
  await first;
  expect(state.disabled).toBe(true);
  expect(Sentry.init).toHaveBeenCalledTimes(1);
  expect(Sentry.init).toHaveBeenCalledWith(expect.objectContaining({ enabled: false, enableNative: false, autoInitializeNativeSdk: false, sendDefaultPii: false }));
  const flush = jest.fn(async () => undefined); state.flush = flush;
  state.disabled = false;
  const beforeSend = jest.mocked(Sentry.init).mock.calls[0][0].beforeSend!;
  const clean = await beforeSend({
    type: undefined,
    user: { id: "opaque-account-id", email: "fake@example.test" },
    request: { data: { password: "secret-password" } },
    extra: { token: "secret-token" },
    exception: { values: [{ type: "Error", value: "fake@example.test", stacktrace: { frames: [{
      filename: "app:///index.bundle?email=fake@example.test", lineno: 1,
      vars: { token: "secret-token" }, context_line: "secret-password"
    }] } }] }
  }, {});
  expect(JSON.stringify(clean)).not.toMatch(/opaque-account-id|fake@example|secret-password|secret-token/);
  expect(clean?.tags?.["veriwell.runtime"]).toBeDefined();
  const persist = jest.spyOn(AsyncStorage, "setItem").mockRejectedValueOnce(new Error("storage unavailable"));
  const disabling = telemetry.setTelemetryDisabled(true);
  expect(state.disabled).toBe(true);
  await disabling;
  expect(state.preferenceError).toBe(true);
  expect(flush).toHaveBeenCalledTimes(1);
  expect(Sentry.close).toHaveBeenCalledTimes(1);
  persist.mockRestore();
  delete state.flush;
});
