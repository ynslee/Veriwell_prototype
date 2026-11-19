/* global __dirname */
// Use one release/dist for JS runtime, native errors, and artifact uploads.
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { load } = require("@expo/env");
const root = path.resolve(__dirname, "..");
load(root, { silent: true });
const args = process.argv.slice(2);
if (!args.length) throw new Error("Expected an Expo build command");
const env = { ...process.env };
env.EXPO_PUBLIC_APP_RELEASE ||= "veriwell-mobile@" + require("../package.json").version;
env.SENTRY_RELEASE = env.EXPO_PUBLIC_APP_RELEASE;
if (env.SENTRY_UPLOAD_ENABLED === "true") {
  for (const key of ["SENTRY_AUTH_TOKEN", "SENTRY_ORG", "SENTRY_PROJECT", "EXPO_PUBLIC_APP_DIST"]) {
    if (!env[key]) throw new Error(`Set ${key} before uploading release artifacts`);
  }
}
if (env.EXPO_PUBLIC_APP_DIST) env.SENTRY_DIST = env.EXPO_PUBLIC_APP_DIST;
env.SENTRY_DISABLE_AUTO_UPLOAD = env.SENTRY_UPLOAD_ENABLED === "true" ? "false" : "true";
const command = args.shift();
const entry = command === "expo" ? require.resolve("expo/bin/cli") : command;
const result = command === "expo"
  ? spawnSync(process.execPath, [entry, ...args], { env, stdio: "inherit", cwd: root })
  : spawnSync(command, args, { env, stdio: "inherit", cwd: root });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
