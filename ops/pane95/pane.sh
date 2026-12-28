#!/usr/bin/env bash
# capture-apple.sh iphone|ipad|duo|mac OUT
set -uo pipefail
device=$1 out=$2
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
ALL="studio sound sound-board"
BASE="APP_MUTE=1 APP_SKIP_ONBOARD=1 APP_SCRATCH=1 APP_STUDIO_STUB=1 APP_DOOR_SECONDS=900"

if [ "$device" = mac ]; then
  APP=$(ls -d build/frames/Build/Products/Debug/*.app | head -1)
  EXE=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleExecutable' "$APP/Contents/Info.plist")
  swiftc -O tools/mac_window_shot.swift -o /tmp/winshot
  mac() {  # name look seconds
    local name=$1 look=$2 wait=$3
    pkill -x "$EXE"; sleep 2
    # shellcheck disable=SC2046
    env $BASE $(doors "$name") APP_APPEARANCE="$look" APP_DOOR_FILE=/tmp/doors "$APP/Contents/MacOS/$EXE" > "/tmp/$name.log" 2>&1 &
    local pid=$!
    sleep "$wait"
    /tmp/winshot "pid:$pid" "" "$out/$name-$look.png" --min-width 600 || { echo "no $name-$look"; tail -5 "/tmp/$name.log"; }
  }
  mac reader light 90
  for look in light dark; do for name in $ALL; do mac "$name" "$look" 20; done; done
  pkill -x "$EXE"
  ls -la "$out"; exit 0
fi

case $device in
  iphone) TYPE="iPhone 16e" RT="" ;;
  ipad) TYPE="iPad Pro 11-inch" RT="" ;;
  duo) TYPE="iPhone Duo" RT=$(xcrun simctl list runtimes | grep '^iOS 27.3' | tail -1 | awk '{print $NF}') ;;
esac
TYPEID=$(xcrun simctl list devicetypes | grep -F "$TYPE" | tail -1 | sed -E 's/.*\((com[^)]*)\)$/\1/')
ID=$(xcrun simctl create shots "$TYPEID" $RT)
echo "device $TYPEID $RT $ID"
xcrun simctl bootstatus "$ID" -b
xcrun simctl install "$ID" "$(ls -d build/frames/Build/Products/Debug-iphonesimulator/EarDrama.app)"
xcrun simctl io "$ID" enumerate > "$out/screens.txt" 2>&1

shot() {  # name look file seconds DISPLAY-FLAG DOOR...
  local name=$1 look=$2 file=$3 wait=$4 display=$5; shift 5
  local env=() kv
  for kv in $BASE $(doors "$name") "APP_APPEARANCE=$look" "$@"; do env+=("SIMCTL_CHILD_$kv"); done
  env "${env[@]}" xcrun simctl launch --terminate-running-process "$ID" app.eardrama > /dev/null
  sleep "$wait"
  # shellcheck disable=SC2086
  xcrun simctl io "$ID" screenshot $display "$out/$file.png" 2>&1 | grep -v "^Detected\|^Wrote" || true
}

tests() {  # label, xcodebuild arguments: runs them and keeps their pictures under plain names
  local label=$1; shift
  xcodebuild test-without-building -project EarDrama.xcodeproj -scheme EarDramaUITests -destination "id=$ID" \
    -derivedDataPath build/frames "$@" -resultBundlePath "/tmp/$label.xcresult" > "/tmp/$label.log" 2>&1 || echo "$label: not all passed"
  grep -E "^Test Case|skipped|Executed|error:|\[heading\]|\[probe\]" "/tmp/$label.log" | tee "$out/$label.txt"
  xcrun xcresulttool export attachments --path "/tmp/$label.xcresult" --output-path "/tmp/$label" > /dev/null
  python3 - "/tmp/$label" "$out/$label" <<'P'
import json, os, re, shutil, sys
src, dst = sys.argv[1:]
os.makedirs(dst, exist_ok=True)
for test in json.load(open(os.path.join(src, 'manifest.json'))):
    for a in test.get('attachments', []):
        name = re.sub(r'_\d+_[0-9A-F-]{36}', '', a['suggestedHumanReadableName']).replace(':', '-').replace(' ', '-')
        shutil.copy(os.path.join(src, a['exportedFileName']), os.path.join(dst, name))
P
}

if [ "$device" = duo ]; then
  # The tests open the Duo, and it stays open for the pictures.
  tests pane -only-testing:EarDramaUITests/StudioPaneUITests/testTheSoundBoardIsTheSameColumn \
    -only-testing:EarDramaUITests/StudioPaneUITests/testThePanesHeadingCanBeRead
  for look in light dark; do for name in $ALL; do shot "$name" "$look" "open-$name-$look" 14 "--display=3"; done; done
  # The same check with the first chip where it was, 12 in: it has to fail.
  python3 - <<'P'
p = 'apple/Shared/SoundStudioViews.swift'
s = open(p).read()
for old, new in (('let edge = full ? 0 : Spacing.s3', 'let edge = Spacing.s3'), ('full ? PanelRows.inset : 0, for: .scrollContent', '0, for: .scrollContent')):
    assert s.count(old) == 1, old
    s = s.replace(old, new)
open(p, 'w').write(s)
P
  xcodebuild build-for-testing -project EarDrama.xcodeproj -scheme EarDramaUITests -destination 'generic/platform=iOS Simulator' \
    -derivedDataPath build/frames CODE_SIGNING_ALLOWED=NO -quiet
  tests control -only-testing:EarDramaUITests/StudioPaneUITests/testTheSoundBoardIsTheSameColumn
else
  shot reader light warm 60 ""
  rm -f "$out/warm.png"
  for look in light dark; do for name in $ALL; do shot "$name" "$look" "sideways-$name-$look" 14 "" APP_LANDSCAPE=1; done; done
fi
ls -la "$out"
