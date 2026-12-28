#!/usr/bin/env bash
# widths.sh OUT: does the Mac's production window hold still with its studio open? By build, width and candidate fix.
set -uo pipefail
out=$1; mkdir -p "$out"
system_profiler SPDisplaysDataType | grep -i resolution
swiftc -O tools/mac_window_shot.swift -o /tmp/winshot
go() {  # build width fix [env...]
  local b=$1 w=$2 fix=$3; shift 3
  local app exe pid n name="$b-$w-${fix:-as-is}${1:+-more}"
  app=$(ls -d "build/$b"/Build/Products/Debug/*.app | head -1)
  exe=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleExecutable' "$app/Contents/Info.plist")
  pkill -x "$exe"; sleep 1
  env APP_MUTE=1 APP_SKIP_ONBOARD=1 APP_SCRATCH=1 APP_DOOR_SECONDS=900 APP_STUDIO_STUB=1 APP_READER_STUDIO=1 APP_APPEARANCE=light \
    APP_READER=gut-53388 APP_READER_PART=role:NORA APP_PROBE_WIDTH="$w" APP_PROBE_FIX="$fix" "$@" "$app/Contents/MacOS/$exe" > "/tmp/$name.log" 2>&1 &
  pid=$!; sleep 16
  /tmp/winshot "pid:$pid" "" "$out/$name.png" --min-width 600 > /dev/null 2>&1
  sleep 6
  n=$(grep -c "relayout" "/tmp/$name.log")
  if kill -0 $pid 2>/dev/null; then echo "[w] $name: alive, $n layouts, cpu $(ps -o %cpu= -p $pid)"; else echo "[w] $name: QUIT, $n layouts"; fi
  grep "relayout" "/tmp/$name.log" | tail -3 | sed -E 's/.*area (\([^)]*\)).*/      \1/'
  sips -g pixelWidth "$out/$name.png" 2>/dev/null | tail -1
}
{
for w in "" 1360 1500; do go main "$w" ""; done
for w in "" 1100 1220 1360 1500; do go frames "$w" ""; done
for f in bare closed; do for w in "" 1360; do go frames "$w" "$f"; done; done
go frames 1360 "" APP_STUDIO_PHASE=listening
} 2>&1 | grep -v Terminated | tee "$out/widths.txt"
