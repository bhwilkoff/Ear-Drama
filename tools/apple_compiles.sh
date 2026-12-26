#!/usr/bin/env bash
# The app compiles for iPhone, Mac, and Apple TV with no warning of ours. GitHub (apple-build.yml) and
# tools/preflight.py both run this file. No simulator, no signing.
#   bash tools/apple_compiles.sh [iOS macOS tvOS]
cd "$(dirname "$0")/.." || exit 1
command -v xcodegen >/dev/null || brew install xcodegen
xcodegen generate || exit 1
set -o pipefail
# A fresh build folder: Xcode does not repeat a warning for a file it does not compile again.
work=$(mktemp -d)
log=$work/log
trap 'rm -rf "$work"' EXIT
failed=""
warned=""
[ $# -gt 0 ] || set -- iOS macOS tvOS
for platform in "$@"; do
  echo "== $platform"
  python3 tools/devlease.py build -- xcodebuild build -project EarDrama.xcodeproj -scheme EarDrama -destination "generic/platform=$platform" -derivedDataPath "$work/build" \
    CODE_SIGNING_ALLOWED=NO 2>&1 | tee "$log" | grep -E "error:|warning:|BUILD (SUCCEEDED|FAILED)|NOT RUN|STOPPED" | tail -60 \
    || failed="$failed $platform"
  # A warning in this app's own Swift is a defect: all of them, not only the last lines shown above.
  if grep -E '/apple/[^:]+:[0-9]+:[0-9]+: warning:' "$log" | sort -u; then warned="$warned $platform"; fi
done
[ -z "$failed" ] || { echo "::error::Build failed for:$failed"; exit 1; }
[ -z "$warned" ] || { echo "::error::Compiler warnings in apple/ for:$warned"; exit 1; }
