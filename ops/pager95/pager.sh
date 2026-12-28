#!/usr/bin/env bash
# pager.sh OUT: the pager and turn probes on an iPhone, then the turns on an open Duo.
set -uo pipefail
out=$1
mkdir -p "$out"
run() {  # name device runtime-pattern tests...
  local name=$1 device=$2 rt=$3; shift 3
  local type id only=()
  type=$(xcrun simctl list devicetypes | grep -F "$device" | tail -1 | sed -E 's/.*\((com[^)]*)\)$/\1/')
  rt=$(xcrun simctl list runtimes | grep "$rt" | tail -1 | awk '{print $NF}')
  id=$(xcrun simctl create "$name" "$type" "$rt")
  xcrun simctl bootstatus "$id" -b
  for t in "$@"; do only+=("-only-testing:EarDramaUITests/PagerProbeUITests/$t"); done
  xcodebuild test-without-building -project EarDrama.xcodeproj -scheme EarDramaUITests -destination "id=$id" \
    -derivedDataPath build/frames "${only[@]}" -resultBundlePath "/tmp/$name.xcresult" > "/tmp/$name.log" 2>&1
  grep -E "^Test Case|error:|\[pager\]" "/tmp/$name.log" > "$out/$name.txt"
  xcrun simctl spawn "$id" log show --last 25m --style compact --predicate 'eventMessage CONTAINS "[page]"' | grep -o "\[page\].*" > "$out/$name-page.txt"
  xcrun xcresulttool export attachments --path "/tmp/$name.xcresult" --output-path "/tmp/$name" > /dev/null
  python3 - "/tmp/$name" "$out/$name" <<'P'
import json, os, re, shutil, sys
src, dst = sys.argv[1:]
os.makedirs(dst, exist_ok=True)
for test in json.load(open(os.path.join(src, 'manifest.json'))):
    for a in test.get('attachments', []):
        name = re.sub(r'_\d+_[0-9A-F-]{36}', '', a['suggestedHumanReadableName']).replace(':', '-').replace(' ', '-')
        shutil.copy(os.path.join(src, a['exportedFileName']), os.path.join(dst, name))
P
  xcrun simctl shutdown "$id"
}
run ipad "iPad Pro 11-inch" "^iOS" testSidewaysScreens
run phone "iPhone 16e" "^iOS" testFrontReader testFrontTitle testFrontStudio testSidewaysStudio testNow testPad testAligned
xcrun simctl list runtimes | grep -q 'iOS 27.3' && run duo "iPhone Duo" "^iOS 27.3" testFrontReader testFrontTitle testFrontStudio
ls -la "$out" "$out"/*
