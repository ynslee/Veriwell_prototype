import { Platform } from "react-native";
import { isRunningInExpoGo } from "expo";
import Constants from "expo-constants";
import * as Application from "expo-application";
import * as Device from "expo-device";

export const runtime = Platform.OS === "web" ? "web" : isRunningInExpoGo() ? "expo-go" : __DEV__ ? "dev-build" : "release";
export const environment = process.env.EXPO_PUBLIC_APP_ENVIRONMENT ?? (__DEV__ ? "development" : "production");
export const release = process.env.EXPO_PUBLIC_APP_RELEASE ?? `veriwell-mobile@${Constants.expoConfig?.version ?? "0.1.0"}`;
export const dist = process.env.EXPO_PUBLIC_APP_DIST ?? (runtime === "expo-go" || runtime === "web" ? runtime : Application.nativeBuildVersion ?? "local");

export function resourceAttributes() {
  return {
    "service.name": "veriwell-mobile", "service.version": release,
    "deployment.environment.name": environment, "veriwell.runtime": runtime,
    "app.version": Constants.expoConfig?.version ?? "0.1.0", "app.build_id": dist,
    "os.name": Platform.OS, "os.version": String(Platform.Version),
    "device.type": Device.deviceType === Device.DeviceType.TABLET ? "tablet" : Device.deviceType === Device.DeviceType.PHONE ? "handset" : "unknown"
  };
}
