# Real API E2E tests (Maestro, Android)

These tests use a native debug APK, Metro, Django, and PostgreSQL. Network mocks
and telemetry are disabled. Jest integration tests remain the place for most
validation, error and edge cases.

The flows cover:

- Signup, session restoration after restarting the app, and sign-out.
- Tagged fasting glucose with notes, then retrieval after restart in history.
- Food search, a measured meal portion, save, and retrieval after restart.
- Rejected login followed by an explicit password correction.

See [known gaps](../../TESTING.md#known-gaps-and-suggested-next-steps) for platform
and external-service limits.

## Prerequisites

- Node 26 and `npm ci` in `mobile/`.
- Docker with Compose, a complete JDK 21 (`java`, `javac`, **and `jlink`**), Android
  SDK platform/build tools required by Expo, emulator, and an x86_64 system image.
- Linux KVM access. Set `ANDROID_HOME` and `JAVA_HOME`, and put their tools and
  Node on `PATH`.
- Maestro **2.12.1**. From `mobile/`, `bash scripts/install-maestro.sh` downloads
  the official release and checks its pinned SHA256. Set `MAESTRO_BIN` to the
  printed executable path, or put that version on `PATH`.

Check `adb devices` and disconnect any USB device listed as `unauthorized` before
running Maestro. Such a device can make Maestro report the requested emulator as
disconnected even when ADB sees it ([upstream issue](https://github.com/mobile-dev-inc/maestro/issues/2526)).

Install the required SDK packages with the Android command-line tools:

```bash
sdkmanager --install "platform-tools" "emulator" \
  "platforms;android-37.0" "build-tools;37.0.0" \
  "ndk;27.1.12297006" "cmake;3.22.1" \
  "system-images;android-35;google_apis;x86_64"
```

The default emulator image is `system-images/android-35/google_apis/x86_64`.
Set `E2E_ANDROID_IMAGE` to another installed x86_64 image if needed. The runner
creates its own English emulator named `veriwell_e2e_<image hash>`, using port 5580, UTC,
and data under `mobile/artifacts/e2e/avd`. It refuses another AVD on that port.
It never clears a connected phone or your ordinary emulator. Different images
use separate device data directories. Rendering is 720×1280 at density 280,
preserving a phone viewport of about 411×731 logical pixels.
The guest uses 2.5 GiB RAM and two virtual CPUs. Its metadata pins the installed
image's API target so the emulator applies the correct hardware requirements.
Allow additional host RAM for Metro, PostgreSQL and the desktop; the runner
checks available memory throughout the run.

## Run

From `mobile/`:

```bash
npm run test:e2e
# Build/backend/device boot are automatic. Default: each flow three times.
npm run test:e2e -- --flow signup --repeat 3

# When the existing APK was built by this runner and native code is unchanged:
npm run test:e2e -- --skip-build --flow signup --repeat 3

# Standalone setup/reset for investigation:
npm run test:e2e:build
npm run test:e2e:backend
npm run test:e2e:reset
npm run test:e2e:stop
```

Use `.env.e2e.example` as supplied, or set `E2E_ENV_FILE` to a dedicated copy
with synthetic passwords. Keep `POSTGRES_DB=veriwell_e2e` and
`POSTGRES_USER=veriwell_e2e_bootstrap`. The Compose project is fixed to
`veriwell-e2e`; its database volume is separate from development and pytest.
The backend binds to loopback port 8018 (configurable via that env file).
Metro uses 8089. The runner refuses an existing Metro on that port and uses
`adb reverse` so the app calls the local backend. The E2E-only Metro configuration
also excludes developer `.env` files: Expo SDK 58's development env module reads
them independently of `EXPO_NO_DOTENV`. A small bootstrap hides developer warning
notifications, which otherwise intercept tab touches. Both reuse the production
entry, transforms, screens and HTTP clients; no network responses are mocked.

Run flows through this runner: it clears app data before every flow, then pins
React Native's debug-server preference to the adb-reversed localhost endpoint.
Maestro grants declared runtime permissions.
Each flow starts with a newly reset backend. Django is
restarted to clear process-local throttle caches. Bounded readiness polling and
Maestro's UI assertions replace fixed sleeps. Runs fail immediately; there are
no automatic reruns hiding failures. `--repeat 3` means three independent runs.
After the UI flow, authenticated HTTP checks verify persisted account/glucose/meal
data and nutrient totals. Report success requires both checks to pass.
Persistence checks use a seven-day history range so a record remains visible
when a run crosses midnight.

Before booting the emulator, the runner requests and fully consumes the native
Android debug bundle from Metro, with a ten-minute compilation deadline. This
keeps cold JavaScript compilation out of the login assertion's timeout and avoids
competing with the emulator for CPU and memory. Compilation errors fail setup
directly. `bundle-ready.json` records the completed bundle request.

Gradle and CMake compilation are serialized for E2E builds; Kotlin runs inside
the Gradle JVM. Maestro has a 512 MiB heap limit. Metro uses one worker with a
1 GiB JavaScript heap limit per process. On Linux, the memory guard aborts
the build/run if available host RAM falls below 1.5 GiB, terminating owned test
processes. Free memory or use a larger runner if that happens; do not count the
interrupted run as a pass. `--keep-open` retains ordinary failed runs for inspection
until Ctrl-C, but resource failures always clean up immediately.

JUnit, Maestro command output/screenshots, backend logs and a persisted API
snapshot go under `mobile/artifacts/e2e/<timestamp>/<flow>-<attempt>/`.
`results.json` records each attempted flow. Metro/emulator diagnostics are
kept in `mobile/artifacts/e2e/`. These ignored artifacts contain synthetic test
data; never point this runner at real accounts.

The runner stops Metro and any emulator it started when it exits. Use
`test:e2e:stop` to stop Django/PostgreSQL; it retains the dedicated volume.

## Before a PR

Run `npm run test:e2e` locally before opening or updating a PR. Confirm all four
flows pass three times each and include the result in the PR's validation notes.
Automatic CI runs backend, mobile and contract checks; it does not run Maestro.
A green CI check therefore does not replace this local device verification.

The glucose flow reveals the save action below the notes card before opening
notes, then scrolls to the required `Glucose notes` input. Android can expose only
a clipped strip of the toggle while Maestro considers it fully visible. Inspect
the screen hierarchy and screenshot for clipping if this step fails; keep the
notes input and persisted-note assertions required.

## Optional manual hosted diagnostics

`.github/workflows/e2e.yml` supports manual dispatch only. It is not called by the
PR/push workflow and does not contribute to the required CI check. It installs JDK 21, the
Android SDK/image and the checksum-pinned Maestro release. Build and flow execution
are separate steps. A successful build saves Gradle dependencies and task outputs
before UI tests, so a later test failure does not discard that cache. Each flow
runs three times. Reports, screenshots, command output and backend
logs are uploaded even on failure; emulator disk images are excluded. There are
no required CI secrets. GitHub's runner needs working KVM acceleration.

The hosted Linux job removes unused preinstalled .NET, Haskell, Boost, CodeQL
and other NDK versions before installing the Android toolchain. It retains the
required NDK and records disk availability before and after SDK installation.
At least 25 GiB must be available before SDK installation; a smaller budget
fails early with a clear error. This cleanup only runs on GitHub-hosted Linux.

## Reset command

`python manage.py e2e_seed --reset --database-name veriwell_e2e` requires
`APP_ENVIRONMENT=e2e`, `VERIWELL_E2E_ENABLED=1`, an exact database-name match,
PostgreSQL, and `E2E_ACCOUNT_PASSWORD`. Only `veriwell_e2e` and pytest databases
named `test_veriwell_*` are accepted. It needs the schema owner's privileges;
the serving application continues to use the restricted `veriwell_app` role.

Reset truncates user data, immutable meal snapshots, JWT state and search
sessions in one transaction, while retaining reference catalogues and migration
history. It preserves user sequences so stale JWTs cannot identify replacement
users. Failed seed validation rolls the reset back. The synthetic baseline is
`e2e@example.test`, the password from the env file, `Morning walk`, `E2E oats`
(30 g carbohydrate / 100 g), and no saved logs. Remote providers are disabled.

Android is the execution target for this layer. iOS, remote provider availability,
and device integrations need separate platform/service checks.
