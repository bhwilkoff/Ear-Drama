#!/usr/bin/env bash
# fold.sh OUT: the fold probe, then each screen on the folded Duo's outer display.
set -uo pipefail
out=$1
mkdir -p "$out"

# name, then the doors: the reader, the reader with a part, the studio at rest, mid-take, and with its takes, and the
# sound studio with and without its board.
PLAY=gut-53388 SOUND=gut-67583
doors() {
  case $1 in
    reader) echo "APP_READER=$PLAY APP_READER_PAGE=6" ;;
    reader-part) echo "APP_READER=$PLAY APP_READER_PART=role:NORA" ;;
    studio) echo "APP_READER=$PLAY APP_READER_PART=role:NORA APP_READER_STUDIO=1" ;;
    studio-take) echo "APP_READER=$PLAY APP_READER_PART=role:NORA APP_READER_STUDIO=1 APP_STUDIO_PHASE=listening" ;;
    studio-takes) echo "APP_READER=$PLAY APP_READER_PART=role:NORA APP_READER_STUDIO=1 APP_STUDIO_PHASE=takes" ;;
    sound) echo "APP_READER=$SOUND APP_READER_PART=sound APP_READER_STUDIO=1 APP_SOUND_DEMO=1" ;;
    sound-board) echo "APP_READER=$SOUND APP_READER_PART=sound APP_READER_STUDIO=1 APP_SOUND_DEMO=1 APP_SOUND_BOARD=1" ;;
  esac
}
ALL="reader reader-part studio studio-take studio-takes sound sound-board"
BASE="APP_MUTE=1 APP_SKIP_ONBOARD=1 APP_SCRATCH=1 APP_STUDIO_STUB=1 APP_DOOR_SECONDS=900"

RT=$(xcrun simctl list runtimes | grep '^iOS 27.3' | tail -1 | awk '{print $NF}')
TYPEID=$(xcrun simctl list devicetypes | grep -F "iPhone Duo" | tail -1 | sed -E 's/.*\((com[^)]*)\)$/\1/')
ID=$(xcrun simctl create fold "$TYPEID" "$RT")
xcrun simctl bootstatus "$ID" -b
xcrun simctl install "$ID" "$(ls -d build/frames/Build/Products/Debug-iphonesimulator/EarDrama.app)"

launch() {  # name look
  local env=() kv
  for kv in $BASE $(doors "$1") "APP_APPEARANCE=$2"; do env+=("SIMCTL_CHILD_$kv"); done
  env "${env[@]}" xcrun simctl launch --terminate-running-process "$ID" app.eardrama > /dev/null
}
# The outer display's number, found by its size: the default display is the inner one, which is dark while folded.
launch reader light; sleep 60
outer=""
for d in 1 2 3 4 5 6; do
  xcrun simctl io "$ID" screenshot "--display=$d" "/tmp/d$d.png" >> "$out/displays.txt" 2>&1
  size=$(sips -g pixelWidth -g pixelHeight "/tmp/d$d.png" 2>/dev/null | awk '/pixel/{printf "%s ", $2}')
  echo "display $d: $size" >> "$out/displays.txt"
  case $size in "1398 2034 "|"2034 1398 ") outer=$d ;; esac
done
xcrun simctl io "$ID" screenshot /tmp/default.png >> "$out/displays.txt" 2>&1
echo "outer: $outer" >> "$out/displays.txt"
if [ -n "$outer" ]; then
  for look in light dark; do for name in $ALL; do
    launch "$name" "$look"; sleep 14
    xcrun simctl io "$ID" screenshot "--display=$outer" "$out/closed-$name-$look.png" > /dev/null 2>&1
  done; done
fi

xcodebuild test-without-building -project EarDrama.xcodeproj -scheme EarDramaUITests -destination "id=$ID" \
  -derivedDataPath build/frames -only-testing:EarDramaUITests/FoldProbeUITests -resultBundlePath /tmp/fold.xcresult > /tmp/fold.log 2>&1
grep -E "^Test Case|error:|\[fold\]" /tmp/fold.log > "$out/fold.txt"
xcrun simctl spawn "$ID" log show --last 12m --style compact --predicate 'eventMessage CONTAINS "[turn]"' > "$out/turn.txt"
xcrun xcresulttool export attachments --path /tmp/fold.xcresult --output-path /tmp/fold > /dev/null
python3 - /tmp/fold "$out/fold" <<'P'
import json, os, re, shutil, sys
src, dst = sys.argv[1:]
os.makedirs(dst, exist_ok=True)
for test in json.load(open(os.path.join(src, 'manifest.json'))):
    for a in test.get('attachments', []):
        name = re.sub(r'_\d+_[0-9A-F-]{36}', '', a['suggestedHumanReadableName']).replace(':', '-').replace(' ', '-')
        shutil.copy(os.path.join(src, a['exportedFileName']), os.path.join(dst, name))
P
ls -la "$out"
