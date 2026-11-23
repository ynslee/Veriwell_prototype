// Real Android app + isolated Django/PostgreSQL + Maestro. No network mocks.
import { spawn } from "node:child_process";
import { createWriteStream } from "node:fs";
import { access, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as pollInterval } from "node:timers/promises";
import { parseEnv } from "node:util";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { prepareAndroidBundle } from "./e2e-bundle.mjs";

const mobile = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const root = path.dirname(mobile);
const artifacts = path.join(mobile, "artifacts/e2e");
const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
const adb = sdk ? path.join(sdk, "platform-tools/adb") : "adb";
const maestro = process.env.MAESTRO_BIN || "maestro";
const serial = "emulator-5580";
const metroPort = 8089;
const appId = "com.anonymous.veriwellmobile";
const environmentFile = path.resolve(process.env.E2E_ENV_FILE || path.join(root, ".env.e2e.example"));
const e2eEnv = parseEnv(await readFile(environmentFile, "utf8"));
const apiPort = Number(e2eEnv.API_HOST_PORT || 8018);
const composeArgs = ["compose", "--project-name", "veriwell-e2e", "--env-file", environmentFile,
  "-f", path.join(root, "compose.yaml"), "-f", path.join(root, "compose.e2e.yaml")];
const nativeEnv = {
  ...process.env, EXPO_NO_DOTENV: "1", EXPO_NO_TELEMETRY: "1", CI: "1",
  EXPO_PUBLIC_API_BASE_URL: `http://127.0.0.1:${apiPort}`,
  EXPO_PUBLIC_TRANSLATIONS_BASE_URL: `http://127.0.0.1:${apiPort}`,
  EXPO_PUBLIC_USE_MOCKS: "false", EXPO_PUBLIC_TELEMETRY_ENABLED: "false",
  EXPO_PUBLIC_APP_ENVIRONMENT: "e2e", SENTRY_DISABLE_AUTO_UPLOAD: "true",
  // Supported by the pinned Expo CLI; production Metro configuration is reused.
  EXPO_OVERRIDE_METRO_CONFIG: path.join(mobile, "e2e/metro.config.cjs"),
  SENTRY_UPLOAD_ENABLED: "false", MAESTRO_CLI_NO_ANALYTICS: "1",
  MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED: "true",
  MAESTRO_OPTS: `${process.env.MAESTRO_OPTS || ""} -Xmx512m -XX:MaxMetaspaceSize=256m`.trim(),
};
// A shell's ordinary development configuration must not redirect the test stack.
const composeEnv = { ...nativeEnv };
for (const key of ["POSTGRES_DB", "POSTGRES_USER", "POSTGRES_PASSWORD", "POSTGRES_PORT",
  "DATABASE_USER", "DATABASE_PASSWORD", "DATABASE_TEST_PASSWORD", "API_HOST_PORT",
  "E2E_ACCOUNT_PASSWORD", "DJANGO_SECRET_KEY", "APP_ENVIRONMENT"]) delete composeEnv[key];
Object.assign(composeEnv, e2eEnv);
const children = new Set();
let resourceFailure;
let memoryGuard;
const interrupt = () => {
  resourceFailure = new Error("E2E run interrupted.");
  for (const child of children) child.kill("SIGTERM");
};
process.once("SIGINT", interrupt);
process.once("SIGTERM", interrupt);

async function checkMemory() {
  if (process.platform !== "linux" || resourceFailure) return;
  const memory = await readFile("/proc/meminfo", "utf8");
  const availableKiB = Number(/^MemAvailable:\s+(\d+)/m.exec(memory)?.[1]);
  if (availableKiB && availableKiB < 1536 * 1024) {
    resourceFailure = new Error("E2E stopped: less than 1.5 GiB RAM available. Free memory or use a device/runner with more RAM.");
    console.error(resourceFailure.message);
    for (const child of children) child.kill("SIGTERM");
    throw resourceFailure;
  }
}

async function startMemoryGuard() {
  await checkMemory();
  if (!memoryGuard) {
    memoryGuard = setInterval(() => { void checkMemory().catch(error => { console.error(error.message); }); }, 1000);
    memoryGuard.unref();
  }
}

function execute(command, args, options = {}) {
  if (resourceFailure) return Promise.reject(resourceFailure);
  const { input, capture = false, ...spawnOptions } = options;
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: mobile, env: nativeEnv,
      stdio: capture ? [input === undefined ? "ignore" : "pipe", "pipe", "pipe"] : "inherit", ...spawnOptions });
    children.add(child);
    let output = "";
    child.stdout?.on("data", chunk => { output += chunk; });
    child.stderr?.on("data", chunk => { output += chunk; });
    if (input !== undefined) { child.stdin.on("error", reject); child.stdin.end(input); }
    child.on("error", reject);
    child.on("exit", code => {
      children.delete(child);
      if (resourceFailure) reject(resourceFailure);
      else if (code === 0) resolve(output.trim());
      else reject(new Error(`${command} ${args.join(" ")} failed (${code})${output ? `\n${output}` : ""}`));
    });
  });
}
const compose = (...args) => execute("docker", [...composeArgs, ...args], { cwd: root, env: composeEnv });
const device = (...args) => execute(adb, ["-s", serial, ...args], { capture: true });

async function waitFor(description, predicate, timeoutMs = 120_000) {
  const deadline = Date.now() + timeoutMs;
  let lastError;
  while (Date.now() < deadline) {
    if (resourceFailure) throw resourceFailure;
    try { if (await predicate()) return; } catch (error) { lastError = error; }
    // Poll a named readiness condition; this is not a delay between test actions.
    await pollInterval(500);
  }
  throw new Error(`Timed out waiting for ${description}${lastError ? `: ${lastError.message}` : ""}`);
}

async function httpReady(url, expected) {
  const response = await fetch(url, { signal: AbortSignal.timeout(2000) });
  return response.ok && (expected ? (await response.text()).includes(expected) : true);
}

function background(command, args, logName, options = {}) {
  const log = createWriteStream(path.join(artifacts, logName), { flags: "a" });
  const child = spawn(command, args, { cwd: mobile, env: nativeEnv, stdio: ["ignore", "pipe", "pipe"], ...options });
  child.stdout.pipe(log); child.stderr.pipe(log);
  children.add(child);
  child.on("error", error => { log.write(String(error)); });
  child.on("exit", () => { log.end(); children.delete(child); });
  return child;
}

async function backend() {
  await compose("up", "--build", "-d", "db");
  // Schema owner only for migrations/reset. HTTP requests always use veriwell_app.
  await compose("run", "--build", "--rm", "-e", "DATABASE_USER=veriwell_e2e_bootstrap",
    "-e", `DATABASE_PASSWORD=${e2eEnv.POSTGRES_PASSWORD}`, "web", "python", "manage.py", "migrate", "--noinput");
  await compose("exec", "-T", "db", "psql", "-U", "veriwell_e2e_bootstrap", "-d", "veriwell_e2e",
    "-v", "ON_ERROR_STOP=1", "-f", "/opt/veriwell/postgres/grant-local-app-privileges.sql");
}

async function reset() {
  await compose("stop", "web");
  await compose("run", "--rm", "-e", "DATABASE_USER=veriwell_e2e_bootstrap",
    "-e", `DATABASE_PASSWORD=${e2eEnv.POSTGRES_PASSWORD}`, "web", "python", "manage.py", "e2e_seed",
    "--reset", "--database-name", "veriwell_e2e");
  await compose("up", "-d", "web");
  await waitFor("Django database readiness", () => httpReady(`http://127.0.0.1:${apiPort}/health/ready`));
}

async function bootDevice() {
  if (!sdk) throw new Error("Set ANDROID_HOME to an Android SDK with emulator and platform-tools.");
  const avdHome = path.join(artifacts, "avd");
  const image = process.env.E2E_ANDROID_IMAGE || "system-images/android-35/google_apis/x86_64";
  const avdName = `veriwell_e2e_${createHash("sha256").update(image).digest("hex").slice(0, 8)}`;
  const avdPath = path.join(avdHome, `${avdName}.avd`);
  await access(path.join(sdk, image, "system.img"));
  await mkdir(avdPath, { recursive: true });
  // Without target metadata, the emulator treats this as a future API image
  // and applies that API's hardware minimums instead of the installed image's.
  const target = image.split("/")[1];
  await writeFile(path.join(avdHome, `${avdName}.ini`), `avd.ini.encoding=UTF-8\npath=${avdPath}\ntarget=${target}\n`);
  await writeFile(path.join(avdPath, "config.ini"), [
    "avd.ini.encoding=UTF-8", `AvdId=${avdName}`, "avd.ini.displayname=VeriWell E2E",
    `image.sysdir.1=${path.join(sdk, image)}/`, "abi.type=x86_64", "hw.cpu.arch=x86_64",
    "hw.cpu.ncore=2", "hw.ramSize=2560", "hw.lcd.width=720", "hw.lcd.height=1280",
    "hw.lcd.density=280", "hw.keyboard=yes", "hw.mainKeys=no", "hw.gpu.enabled=yes",
    "hw.gpu.mode=swiftshader", "disk.dataPartition.size=3G", "showDeviceFrame=no", "hw.audioInput=no",
  ].join("\n") + "\n");
  const devices = await execute(adb, ["devices"], { capture: true });
  if (!devices.includes(serial)) {
    background(path.join(sdk, "emulator/emulator"), ["-avd", avdName, "-port", "5580",
      "-memory", "2560", "-no-window", "-no-audio", "-no-snapshot", "-no-boot-anim", "-timezone", "Etc/UTC"],
    "emulator.log", { env: { ...nativeEnv, ANDROID_AVD_HOME: avdHome } });
  }
  await waitFor("Android boot", async () => (await device("shell", "getprop", "sys.boot_completed")) === "1", 240_000);
  const name = await device("emu", "avd", "name");
  if (name.split("\n")[0].trim() !== avdName) throw new Error(`${serial} is not the dedicated E2E emulator.`);
  const locale = await device("shell", "getprop", "persist.sys.locale");
  if (locale && !locale.startsWith("en")) throw new Error("The E2E emulator must use English. Change its system language, then rerun.");
  await device("shell", "input", "keyevent", "KEYCODE_WAKEUP");
  await device("shell", "wm", "dismiss-keyguard");
  await device("reverse", `tcp:${apiPort}`, `tcp:${apiPort}`);
  await device("reverse", `tcp:${metroPort}`, `tcp:${metroPort}`);
}

async function build() {
  await startMemoryGuard();
  try { await access(path.join(mobile, "android/gradlew")); }
  catch { await execute(path.join(mobile, "node_modules/.bin/expo"), ["prebuild", "--platform", "android", "--no-install"]); }
  await execute("./gradlew", ["assembleDebug", "--build-cache", "--no-daemon", "--max-workers=1",
    "--init-script", path.join(mobile, "e2e/gradle.init.gradle"),
    "-Dorg.gradle.parallel=false", "-Dorg.gradle.jvmargs=-Xmx1536m -XX:MaxMetaspaceSize=512m",
    "-Pkotlin.compiler.execution.strategy=in-process",
    "-PreactNativeArchitectures=x86_64", `-PreactNativeDevServerPort=${metroPort}`], { cwd: path.join(mobile, "android") });
}

async function startMetro() {
  // Refuse an unknown Metro on this port: it may bundle mocks or another API URL.
  try {
    const status = await fetch(`http://127.0.0.1:${metroPort}/status`, { signal: AbortSignal.timeout(1000) });
    if (status.ok) throw new Error(`Port ${metroPort} is already in use. Stop that Metro before running E2E.`);
  } catch (error) { if (error.message.includes("already in use")) throw error; }
  const metro = background(path.join(mobile, "node_modules/.bin/expo"),
    ["start", "--localhost", "--port", String(metroPort), "--max-workers", "1", "--clear"], "metro.log",
    { env: { ...nativeEnv, NODE_OPTIONS: `${nativeEnv.NODE_OPTIONS || ""} --max-old-space-size=1024`.trim() } });
  await waitFor("Metro readiness", async () => {
    if (metro.exitCode !== null) throw new Error("Metro exited; see artifacts/e2e/metro.log.");
    return httpReady(`http://127.0.0.1:${metroPort}/status`, "packager-status:running");
  });
  console.log("Preparing the Android JavaScript bundle before emulator boot (up to 10 minutes).");
  const bundle = await prepareAndroidBundle({ port: metroPort, appId });
  await writeFile(path.join(artifacts, "bundle-ready.json"), JSON.stringify(bundle, null, 2) + "\n");
  console.log(`Android JavaScript bundle ready (${bundle.bytes} bytes).`);
}

async function resetApp() {
  assert.equal(await device("shell", "pm", "clear", appId), "Success");
  // Pin the debug packager after every app-data reset so each flow uses the
  // Metro instance started with the test API configuration.
  await device("shell", "run-as", appId, "mkdir", "-p", "shared_prefs");
  const preferences = `<?xml version="1.0" encoding="utf-8"?><map><string name="debug_http_host">127.0.0.1:${metroPort}</string></map>`;
  await execute(adb, ["-s", serial, "shell", "run-as", appId, "tee", `shared_prefs/${appId}_preferences.xml`],
    { capture: true, input: preferences });
}

async function verifyPersistence(flow, password, destination) {
  const email = flow === "signup" ? "signup@example.test" : "e2e@example.test";
  const login = await fetch(`http://127.0.0.1:${apiPort}/api/v1/auth/token/`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }), signal: AbortSignal.timeout(5000),
  });
  assert.equal(login.status, 200, "The account must exist in Django after the UI flow");
  const { access: token } = await login.json();
  async function get(route) {
    const response = await fetch(`http://127.0.0.1:${apiPort}/api/v1/${route}`, {
      headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(5000),
    });
    assert.equal(response.status, 200, route);
    return response.json();
  }
  const profile = await get("me/");
  assert.equal(profile.email, email);
  const glucose = await get("glucose-entries");
  const meals = await get("meals");
  assert.equal(glucose.items.length, flow === "glucose" ? 1 : 0);
  assert.equal(meals.items.length, flow === "meal" ? 1 : 0);
  if (flow === "glucose") {
    const reading = glucose.items[0];
    assert.equal(reading.context, "fasting");
    assert.equal(reading.note, "Maestro morning walk");
    assert.equal(Number(reading.value), 115.2); // API canonical mg/dL = 6.4 mmol/L.
    const tags = await get("tags");
    assert.deepEqual(reading.tag_ids, [tags.items.find(tag => tag.name === "Morning walk").id]);
  }
  if (flow === "meal") {
    const meal = meals.items[0];
    assert.equal(meal.name, "Maestro lunch");
    assert.equal(meal.ingredients.length, 1);
    assert.equal(meal.ingredients[0].name, "E2E oats");
    assert.equal(Number(meal.ingredients[0].portion.grams), 100);
    assert.equal(Number(meal.nutrition.nutrients.find(row => row.component.code === "CHOAVL").value), 30);
  }
  await writeFile(path.join(destination, "persisted-api.json"), JSON.stringify({ profile, glucose, meals }, null, 2) + "\n");
}

async function run() {
  const repeatIndex = process.argv.indexOf("--repeat");
  const repeat = repeatIndex < 0 ? 3 : Number(process.argv[repeatIndex + 1]);
  if (!Number.isInteger(repeat) || repeat < 1) throw new Error("--repeat must be a positive integer.");
  const flowIndex = process.argv.indexOf("--flow");
  const available = (await readdir(path.join(mobile, "e2e/maestro")))
    .filter(file => file.endsWith(".yaml")).map(file => file.slice(0, -5)).sort();
  const flows = flowIndex < 0 ? available : [process.argv[flowIndex + 1]];
  if (!flows.length) throw new Error("No Maestro flows found.");
  if (flows.some(flow => !available.includes(flow))) throw new Error("Unknown --flow.");
  for (const flow of flows) await access(path.join(mobile, `e2e/maestro/${flow}.yaml`));
  const password = e2eEnv.E2E_ACCOUNT_PASSWORD;
  if (!password) throw new Error("Set E2E_ACCOUNT_PASSWORD in the E2E env file.");
  await startMemoryGuard();
  await execute(maestro, ["--version"]);
  await backend();
  if (!process.argv.includes("--skip-build")) await build();
  await startMetro();
  await bootDevice();
  await device("install", "-r", path.join(mobile, "android/app/build/outputs/apk/debug/app-debug.apk"));
  const outcomes = [];
  const stamp = new Date().toISOString().replaceAll(/[:.]/g, "-");
  for (const flow of flows) for (let attempt = 1; attempt <= repeat; attempt++) {
    await reset();
    await resetApp();
    const destination = path.join(artifacts, stamp, `${flow}-${attempt}`);
    await mkdir(destination, { recursive: true });
    console.log(`Running ${flow} (${attempt}/${repeat}) against real Django/PostgreSQL`);
    try {
      await execute(maestro, ["--device", serial, "test", "--format", "JUNIT", "--output", path.join(destination, "report.xml"),
        "--test-output-dir", destination, "-e", `APP_ID=${appId}`, "-e", "E2E_EMAIL=e2e@example.test",
        "-e", `E2E_PASSWORD=${password}`, path.join(mobile, `e2e/maestro/${flow}.yaml`)]);
      await verifyPersistence(flow, password, destination);
      outcomes.push({ flow, attempt, passed: true });
    } catch (error) {
      outcomes.push({ flow, attempt, passed: false });
      throw error;
    } finally {
      await writeFile(path.join(artifacts, stamp, "results.json"), JSON.stringify(outcomes, null, 2) + "\n");
      const backendLog = await execute("docker", [...composeArgs, "logs", "--no-color", "web"],
        { cwd: root, env: composeEnv, capture: true });
      await writeFile(path.join(destination, "backend.log"), backendLog + "\n");
    }
  }
}

await mkdir(artifacts, { recursive: true });
try {
  if (e2eEnv.POSTGRES_DB !== "veriwell_e2e" || e2eEnv.POSTGRES_USER !== "veriwell_e2e_bootstrap") {
    throw new Error("The E2E env file must use veriwell_e2e and veriwell_e2e_bootstrap.");
  }
  const command = process.argv[2] || "run";
  if (command === "build") await build();
  else if (command === "backend") { await backend(); await reset(); }
  else if (command === "reset") await reset();
  else if (command === "stop") await compose("down"); // Preserve volume; never delete dev data.
  else if (command === "run") await run();
  else throw new Error("Usage: node scripts/e2e.mjs build|backend|reset|run|stop [--flow signup] [--repeat 3] [--skip-build]");
} catch (error) {
  console.error(error.message); process.exitCode = 1;
  if (process.argv.includes("--keep-open") && !resourceFailure) {
    console.log("Failed run kept open for inspection. Ctrl-C stops owned processes.");
    await new Promise(resolve => process.once("SIGINT", resolve));
  }
} finally {
  clearInterval(memoryGuard);
  for (const child of children) child.kill("SIGTERM");
  process.off("SIGINT", interrupt);
  process.off("SIGTERM", interrupt);
}
