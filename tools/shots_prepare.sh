#!/usr/bin/env bash
# Get a fresh checkout ready for the screen capture build (tools/shots.json, app.apple.prepare). Run on GitHub, or in
# the copy of HEAD the capture engine makes on a Mac (SHOTS_COPY), never in a checkout somebody works in:
# it rewrites Accounts.xcconfig so the build holds no address of the real Worker, and bundles the published catalog,
# so the first screen is drawn without waiting on a download.
set -euo pipefail
cd "$(dirname "$0")/.."
[ -n "${GITHUB_ACTIONS:-}${SHOTS_COPY:-}" ] || { echo "shots_prepare.sh runs on GitHub or in a capture copy only: it rewrites Accounts.xcconfig" >&2; exit 1; }
printf '%s\n' 'EARDRAMA_WORKER_URL = https:/$()/shots.invalid' \
  'EARDRAMA_GOOGLE_IOS_CLIENT_ID = shots.apps.googleusercontent.com' > Accounts.xcconfig
db=catalog/out/publish-clean/ear-drama.sqlite
if [ ! -f "$db" ]; then
  mkdir -p "$(dirname "$db")"
  curl -fsSL --retry 3 --max-time 300 -o "$db.zz" https://github.com/bhwilkoff/Ear-Drama/releases/download/catalog-latest/ear-drama.sqlite.zz
  python3 -c 'import sys,zlib;open(sys.argv[2],"wb").write(zlib.decompress(open(sys.argv[1],"rb").read(),-15))' "$db.zz" "$db"
  rm "$db.zz"
fi
command -v xcodegen >/dev/null || brew install xcodegen
xcodegen generate
