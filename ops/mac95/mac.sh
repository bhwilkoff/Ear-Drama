#!/usr/bin/env bash
# mac.sh OUT: each reader and studio screen in the Mac's own window, once its page has been drawn.
set -uo pipefail
out=$1; mkdir -p "$out"
PLAY=gut-53388 SOUND=gut-67583
doors() {
  case $1 in
    reader) echo "APP_READER=$PLAY APP_READER_PAGE=6" ;;
    reader-part) echo "APP_READER=$PLAY APP_READER_PART=role:NORA" ;;
    studio) echo "APP_READER=$PLAY APP_READER_PART=role:NORA APP_READER_STUDIO=1" ;;
    studio-take) echo "APP_READER=$PLAY APP_READER_PART=role:NORA APP_READER_STUDIO=1 APP_STUDIO_PHASE=listening" ;;
    studio-takes) echo "APP_READER=$PLAY APP_READER_PART=role:NORA APP_READER_STUDIO=1 APP_STUDIO_PHASE=takes" ;;
    store-record) echo "APP_START_TAB=record" ;;
    store-studio) echo "APP_READER=gut-5071 APP_READER_PART=role:CHARTERIS APP_READER_STUDIO=1" ;;
    sound) echo "APP_READER=$SOUND APP_READER_PART=sound APP_READER_STUDIO=1 APP_SOUND_DEMO=1" ;;
    sound-board) echo "APP_READER=$SOUND APP_READER_PART=sound APP_READER_STUDIO=1 APP_SOUND_DEMO=1 APP_SOUND_BOARD=1" ;;
  esac
}
BASE="APP_PROBE_WIDTH=${W:-} APP_PROBE_HEIGHT=${H:-520} APP_MUTE=1 APP_SKIP_ONBOARD=1 APP_SCRATCH=1 APP_STUDIO_STUB=1 APP_DOOR_SECONDS=900"
APP=$(ls -d ../pr95/build/frames/Build/Products/Debug/*.app | head -1)
EXE=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleExecutable' "$APP/Contents/Info.plist")
[ -x /tmp/winshot ] || swiftc -O tools/mac_window_shot.swift -o /tmp/winshot
first=1
for look in ${LOOKS:-light dark}; do for name in ${NAMES:-reader reader-part studio studio-take studio-takes sound sound-board}; do
  pkill -x "$EXE"; sleep 2
  # shellcheck disable=SC2046
  env $BASE $(doors "$name") APP_APPEARANCE="$look" "$APP/Contents/MacOS/$EXE" > "/tmp/$name-$look.log" 2>&1 &
  pid=$!; t=0; limit=$([ $first = 1 ] && echo 120 || echo 30); drawn=""
  # A page of words is a far larger PNG than the loading window.
  while [ $t -lt "$limit" ]; do
    sleep 10; t=$((t + 10))
    /tmp/winshot "pid:$pid" "" "$out/$name-$look.png" --min-width 600 > /dev/null 2>&1
    [ "$(stat -f%z "$out/$name-$look.png" 2>/dev/null || echo 0)" -gt 60000 ] && { drawn=yes; break; }
  done
  sleep 9; kill -0 "$pid" 2>/dev/null && live=alive || live=QUIT; /tmp/winshot "pid:$pid" "" "$out/$name-$look.png" --min-width 600 > /dev/null 2>&1
  echo "$name-$look ${W:-default}: $live, ${drawn:-not drawn} after $t s, $(stat -f%z "$out/$name-$look.png" 2>/dev/null) bytes" | tee -a "$out/mac.txt"
  if [ -z "$drawn" ] && [ ! -f "$out/sample.txt" ]; then
    sample "$pid" 3 -file /tmp/sample.txt > /dev/null 2>&1; head -120 /tmp/sample.txt > "$out/sample.txt"
    { cut -c1-300 "/tmp/$name-$look.log" | tail -40; ps -o pid,stat,%cpu,etime -p "$pid"; } > "$out/log.txt"
    screencapture -x "$out/whole-screen.png"
  fi
  first=0
done; done
pkill -x "$EXE"; ls -la "$out"

# dark by the system setting, one take on the stub engine
# third look
