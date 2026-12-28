#!/usr/bin/env bash
# pager.sh OUT: the pager probe on an iPhone, with the page's place from the app's own log.
set -uo pipefail
out=$1
mkdir -p "$out"
TYPEID=$(xcrun simctl list devicetypes | grep -F "iPhone 16e" | tail -1 | sed -E 's/.*\((com[^)]*)\)$/\1/')
ID=$(xcrun simctl create pager "$TYPEID")
xcrun simctl bootstatus "$ID" -b
xcodebuild test-without-building -project EarDrama.xcodeproj -scheme EarDramaUITests -destination "id=$ID" \
  -derivedDataPath build/frames -only-testing:EarDramaUITests/PagerProbeUITests -resultBundlePath /tmp/pager.xcresult > /tmp/pager.log 2>&1
grep -E "^Test Case|error:|\[pager\]" /tmp/pager.log > "$out/pager.txt"
xcrun simctl spawn "$ID" log show --last 20m --style compact --predicate 'eventMessage CONTAINS "[page]"' | grep -oE "^[0-9: .-]{23}|\[page\].*" | paste - - | awk '{k=$4" "$5; print}' > "$out/page.txt"
xcrun xcresulttool export attachments --path /tmp/pager.xcresult --output-path /tmp/pager > /dev/null
python3 - /tmp/pager "$out" <<'P'
import json, os, re, shutil, sys
src, dst = sys.argv[1:]
for test in json.load(open(os.path.join(src, 'manifest.json'))):
    for a in test.get('attachments', []):
        name = re.sub(r'_\d+_[0-9A-F-]{36}', '', a['suggestedHumanReadableName']).replace(':', '-').replace(' ', '-')
        shutil.copy(os.path.join(src, a['exportedFileName']), os.path.join(dst, name))
P
ls -la "$out"
