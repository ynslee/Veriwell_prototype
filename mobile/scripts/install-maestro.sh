#!/usr/bin/env bash
set -euo pipefail

# Pinned official CLI; no shell installer or unversioned latest download.
target="${1:-$(cd "$(dirname "$0")/.." && pwd)/artifacts/tools}"
mkdir -p "$target"
archive="$target/maestro-2.12.1.zip"
curl --fail --location --retry 2 \
  https://github.com/mobile-dev-inc/Maestro/releases/download/cli-2.12.1/maestro.zip \
  --output "$archive"
printf '%s  %s\n' '54dbb0716425626604973cbb374c585ca30272375d9ce15177a1152765ddd9d7' "$archive" | sha256sum --check
unzip -q -o "$archive" -d "$target/maestro-2.12.1"
printf 'Set MAESTRO_BIN=%s/maestro-2.12.1/maestro/bin/maestro\n' "$target"
