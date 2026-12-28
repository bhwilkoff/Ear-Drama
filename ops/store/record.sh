#!/usr/bin/env bash
# record.sh DEVICE OUT: the Record page on one simulator, from ../pr95's build.
set -uo pipefail
device=$1 out=$2 RT=""
mkdir -p "$out"
case $device in
  iphone) TYPE="iPhone 16e" ;;
  ipad) TYPE="iPad Pro 13-inch" ;;
  duo) TYPE="iPhone Duo"; RT=$(xcrun simctl list runtimes | grep '^iOS 27.3' | tail -1 | awk '{print $NF}') ;;
esac
TYPEID=$(xcrun simctl list devicetypes | grep -F "$TYPE" | tail -1 | sed -E 's/.*\((com[^)]*)\)$/\1/')
ID=$(xcrun simctl create "store-$device" "$TYPEID" $RT)
echo "device $TYPEID $RT $ID"
xcrun simctl bootstatus "$ID" -b > /dev/null
( cd ../pr95; xcodebuild test-without-building -project EarDrama.xcodeproj -scheme EarDramaUITests -destination "id=$ID" \
    -derivedDataPath build/frames -only-testing:EarDramaUITests/StoreShotUITests -resultBundlePath "/tmp/store-$device.xcresult" ) \
  > "/tmp/store-$device.log" 2>&1 || echo "$device: not all passed"
grep -E "^Test Case|error:|Executed" "/tmp/store-$device.log" | cut -c1-300 | tee "$out/$device.txt"
xcrun xcresulttool export attachments --path "/tmp/store-$device.xcresult" --output-path "/tmp/store-$device" > /dev/null
python3 - "/tmp/store-$device" "$out/$device" <<'P'
import json, os, shutil, sys
src, dst = sys.argv[1:]
n = 0
for t in json.load(open(os.path.join(src, 'manifest.json'))):
    for a in t.get('attachments', []):
        if a['suggestedHumanReadableName'].startswith('record'):
            n += 1; shutil.copy(os.path.join(src, a['exportedFileName']), f'{dst}-{n}.png')
print(n, 'pictures')
P
xcrun simctl shutdown "$ID"; exit 0
