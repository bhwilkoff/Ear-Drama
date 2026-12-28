#!/usr/bin/env bash
# crash.sh: opens the studio, and prints what it said and its crash report to the job log.
set -uo pipefail
APP=$(ls -d build/frames/Build/Products/Debug/*.app | head -1)
EXE=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleExecutable' "$APP/Contents/Info.plist")
/usr/libexec/PlistBuddy -c 'Print :NSMicrophoneUsageDescription' "$APP/Contents/Info.plist"
try() {  # label env...
  local label=$1; shift
  touch /tmp/mark; echo "===== $label"
  env APP_MUTE=1 APP_SKIP_ONBOARD=1 APP_SCRATCH=1 APP_DOOR_SECONDS=900 APP_READER=gut-53388 "$@" "$APP/Contents/MacOS/$EXE" > /tmp/out.log 2>&1 &
  local pid=$!; sleep 25
  if kill -0 "$pid" 2>/dev/null; then echo "ALIVE after 25 s"; kill "$pid"; else echo "DEAD"; fi
  grep -v CoreData /tmp/out.log | cut -c1-400 | tail -12
  sleep 6
  find ~/Library/Logs/DiagnosticReports -name '*.ips' -newer /tmp/mark | head -1 | while read -r f; do python3 - "$f" <<'P'
import json, sys
body = open(sys.argv[1]).read().split('\n', 1)[1]
d = json.loads(body); im = d['usedImages']
print('exception', d.get('exception'), d.get('termination'), json.dumps(d.get('asi'))[:900])
t = d['threads'][d.get('faultingThread', 0)]
print('queue', t.get('queue'))
for f in t['frames'][:45]:
    print('  ', im[f['imageIndex']].get('name'), f.get('symbol', hex(f['imageOffset'])), f.get('sourceFile', ''), f.get('sourceLine', ''))
P
  done
}
try "studio, stub" APP_READER_PART=role:NORA APP_READER_STUDIO=1 APP_STUDIO_STUB=1
try "studio, no stub" APP_READER_PART=role:NORA APP_READER_STUDIO=1
try "reader only" APP_READER_PART=role:NORA
