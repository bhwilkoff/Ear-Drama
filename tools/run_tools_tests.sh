#!/usr/bin/env bash
# Every test in tools/, found by name. GitHub (tests.yml) and tools/preflight.py both run this file.
#   bash tools/run_tools_tests.sh
set -u
cd "$(dirname "$0")/.." || exit 1
# test_built_info_plist needs a built app; apple-design-rules.yml runs the part that does not.
# test_asc_key uses the Mac's stat.
skip="tools/test_built_info_plist.py"
[ "$(uname)" = Darwin ] || skip="$skip tools/test_asc_key.py"
limit=""; command -v timeout >/dev/null && limit="timeout 300"
failed=(); n=0
for t in tools/test_*.py tools/test_*.mjs; do
  case " $skip " in *" $t "*) echo "SKIP $t"; continue ;; esac
  case "$t" in *.py) run=python3 ;; *) run=node ;; esac
  n=$((n + 1))
  if out=$($limit "$run" "$t" 2>&1 </dev/null); then
    echo "ok   $t"
  else
    echo "FAIL $t"; printf '%s\n' "$out" | tail -15
    failed+=("$t")
  fi
done
if [ ${#failed[@]} -gt 0 ]; then echo "::error::${#failed[@]} failed: ${failed[*]}"; exit 1; fi
[ "$n" -gt 0 ] || { echo "::error::no test was found"; exit 1; }
echo "$n tests passed"
