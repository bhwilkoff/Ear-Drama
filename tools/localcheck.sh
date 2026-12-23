#!/bin/bash
# The compile and lint checks the cloud runs on a push, run here first, behind a resource guard.
# Owner 2026-12-20: "You can keep track of how much resources you are using on my Mac and you can see
# what can be done locally and what needs to stay in the cloud." 37 of 39 recent branch failures were
# a first compile error, a lint warning, or a CI mutant that no longer applies: all catchable here.
#
#   tools/localcheck.sh apple         xcodegen, unsigned builds (iOS/macOS/tvOS as touched), mutant dry run
#   tools/localcheck.sh android       compileDebugKotlin + lintRelease (what android-build.yml treats as errors)
#   tools/localcheck.sh web           tools/test_web.sh (already local)
#   tools/localcheck.sh all-changed   whichever of the three differ from origin/main
#   --platforms ios,macos,tvos        (apple) override which platforms to build
#   --tests                           (apple) also run the macOS host tests the plays check runs
#   --unit                            (android) also run :app:testDebugUnitTest
#
# Exit: 0 passed, 1 a check failed, 2 usage, 3 the resource guard refused (run it in the cloud instead).
# One local build at a time across every agent (a lock in the git common dir). Never kills a process.
# Thresholds are env-overridable for a measurement run: LC_MAX_LOAD, LC_MIN_FREE_PCT, LC_MIN_DISK_GB.
cd "$(dirname "$0")/.." || exit 2
ROOT="$(pwd)"
MAX_LOAD="${LC_MAX_LOAD:-8}"
MIN_FREE_PCT="${LC_MIN_FREE_PCT:-20}"
MIN_DISK_GB="${LC_MIN_DISK_GB:-15}"
WAIT_SECS="${LC_WAIT_SECS:-600}"
COMMON="$(cd "$(git rev-parse --git-common-dir)" && pwd)"
LOCK="$COMMON/localcheck.lock"
SCRATCH="${LC_SCRATCH:-$ROOT/build/localcheck}"
HAVE_LOCK=0
SAMPLER_PID=""

load1()    { sysctl -n vm.loadavg | tr -d '{}' | awk '{print $1}'; }
free_pct() { memory_pressure 2>/dev/null | awk '/free percentage/ {gsub("%","",$NF); print $NF; f=1} END {if(!f) print 0}'; }
disk_gb()  { df -k "$ROOT" | awk 'NR==2 {printf "%.1f", $4/1048576}'; }
count_proc() { ps -axo args= | grep -E "$1" | grep -v -E "grep|localcheck" | wc -l | tr -d ' '; }
stats() {
  echo "  load $(load1) | free mem $(free_pct)% | free disk $(disk_gb) GB | xcodebuild $(count_proc '(^|/)xcodebuild( |$)') swift-frontend $(count_proc 'swift-frontend') gradle-client $(count_proc 'gradle-wrapper\.jar|GradleWrapperMain') gradle-daemon $(count_proc 'GradleDaemon') java $(count_proc '(^|/)java ')"
}
cloud_for() { case "$1" in apple) echo "gh workflow run apple-build.yml (its pull request runs it, plus apple-plays-check.yml)";; android) echo "android-build.yml (a push runs it)";; *) echo "the push";; esac; }

refuse() { echo "localcheck: REFUSED ($1)"; echo "localcheck: run it in the cloud instead: $(cloud_for "$2")"; exit 3; }

guard() { # $1 = subcommand platform, $2 = "owned" when we hold the lock
  local plat="$1" l f d
  l="$(load1)"; f="$(free_pct)"; d="$(disk_gb)"
  awk -v l="$l" -v m="$MAX_LOAD" 'BEGIN{exit !(l>m)}' && refuse "load average $l is over $MAX_LOAD" "$plat"
  awk -v f="$f" -v m="$MIN_FREE_PCT" 'BEGIN{exit !(f<m)}' && refuse "free memory $f% is under $MIN_FREE_PCT%" "$plat"
  awk -v d="$d" -v m="$MIN_DISK_GB" 'BEGIN{exit !(d<m)}' && refuse "free disk $d GB is under $MIN_DISK_GB GB" "$plat"
  if [ "$plat" = apple ]; then
    [ "$(count_proc '(^|/)xcodebuild( |$)')" -gt 0 ] && refuse "another xcodebuild is running" "$plat"
  fi
  if [ "$plat" = android ]; then
    [ "$(count_proc 'gradle-wrapper\.jar|GradleWrapperMain')" -gt 0 ] && refuse "another gradle build is running" "$plat"
  fi
}

release() {
  [ -n "$SAMPLER_PID" ] && kill "$SAMPLER_PID" 2>/dev/null
  if [ "$HAVE_LOCK" = 1 ]; then rm -rf "$LOCK"; HAVE_LOCK=0; fi
}
trap release EXIT
trap 'exit 130' INT TERM

take_lock() {
  local waited=0 holder
  while ! mkdir "$LOCK" 2>/dev/null; do
    holder="$(cat "$LOCK/pid" 2>/dev/null)"
    if [ -n "$holder" ] && ! kill -0 "$holder" 2>/dev/null; then echo "localcheck: clearing a stale lock (pid $holder is gone)"; rm -rf "$LOCK"; continue; fi
    [ "$waited" -ge "$WAIT_SECS" ] && refuse "another local build (pid $holder: $(cat "$LOCK/what" 2>/dev/null)) held the lock for $WAIT_SECS s" "$1"
    [ $((waited % 60)) = 0 ] && echo "localcheck: waiting for the one-at-a-time lock held by pid $holder ($(cat "$LOCK/what" 2>/dev/null)), ${waited}s of ${WAIT_SECS}s"
    sleep 10; waited=$((waited + 10))
  done
  HAVE_LOCK=1
  echo $$ > "$LOCK/pid"; echo "$1 in $ROOT" > "$LOCK/what"
}

# Peak load, lowest free memory, and the largest resident total of our own process tree, sampled every 3 s.
start_sampler() {
  SAMPLE="$SCRATCH/sample.$$"; : > "$SAMPLE"; local me=$$
  ( while :; do
      echo "$(load1) $(free_pct) $(ps -axo pid=,ppid=,rss= | awk -v root=$me '{p[$1]=$2; r[$1]=$3} END {for (i in p) {x=i; while (x && x != root) x=p[x]; if (x == root) s+=r[i]} print int(s/1024)}')" >> "$SAMPLE"
      sleep 3
    done ) &
  SAMPLER_PID=$!
}
stop_sampler() {
  [ -n "$SAMPLER_PID" ] && kill "$SAMPLER_PID" 2>/dev/null; SAMPLER_PID=""
  awk 'NR==1 {ml=$1; mf=$2; mr=$3} {if ($1>ml) ml=$1; if ($2<mf) mf=$2; if ($3>mr) mr=$3} END {printf "  peak load %.2f | lowest free mem %d%% | peak resident of this build tree %d MB\n", ml, mf, mr}' "$SAMPLE"
  rm -f "$SAMPLE"
}

base_ref() { git merge-base HEAD origin/main 2>/dev/null || echo HEAD~1; }
changed_files() {
  local b; b="$(base_ref)"
  { git diff --name-only "$b"; git diff --name-only --cached; git ls-files -o --exclude-standard; } 2>/dev/null | sort -u
}

# ---------------------------------------------------------------- Apple
apple_platforms() { # from the changed files; shared code builds all three
  local files="$1" ios=0 mac=0 tv=0 f
  while read -r f; do
    case "$f" in
      apple/iOS/*|apple/UITests/*) ios=1;;
      apple/macOS/*|apple/Tests/*) mac=1;;
      apple/tvOS/*|apple/TopShelf/*) tv=1;;
      apple/watchOS/*) ;;
      apple/*|project.yml|AppVersion.xcconfig|design-radios.json|design-tokens.json|art/radios/*|catalog/plays/castable-scripts.json) ios=1; mac=1; tv=1;;
    esac
  done <<< "$files"
  local out=""; [ $ios = 1 ] && out="$out ios"; [ $mac = 1 ] && out="$out macos"; [ $tv = 1 ] && out="$out tvos"; echo $out
}

check_xcode() {
  local dev app ver
  dev="$(xcode-select -p)"; app="${dev%/Contents/Developer}"
  ver="$(xcodebuild -version | tr '\n' ' ')"
  echo "  Xcode: $app ($ver)"
  if echo "$app $ver $(defaults read "$app/Contents/Info" CFBundleShortVersionString 2>/dev/null)" | grep -qi beta; then
    echo "localcheck: FAIL the selected Xcode is a beta; owner rule: public Xcode only (an RC counts as final)"; return 1
  fi
}

mutant_dry_run() {
  python3 - "$ROOT" <<'PY'
import re, shlex, subprocess, sys, os, tempfile, shutil
root = sys.argv[1]
text = open(os.path.join(root, ".github/workflows/apple-plays-check.yml")).read()
bad = 0; n = 0
for line in text.splitlines():
    s = line.strip()
    if not s.startswith("run_mutant ") or "run_mutant()" in s:
        continue
    try:
        _, f, sed, suite = shlex.split(s)[:4]
    except ValueError:
        print(f"  FAIL mutant line did not parse: {s[:100]}"); bad += 1; continue
    n += 1
    src = os.path.join(root, f)
    if not os.path.exists(src):
        print(f"  FAIL {f}: the file is gone (mutant for {suite})"); bad += 1; continue
    d = tempfile.mkdtemp(); dst = os.path.join(d, os.path.basename(f)); shutil.copy(src, dst)
    r = subprocess.run(["sed", "-i", "", sed, dst], capture_output=True, text=True)
    if r.returncode != 0:
        print(f"  FAIL {f}: sed error {r.stderr.strip()[:100]}"); bad += 1
    elif open(src, "rb").read() == open(dst, "rb").read():
        print(f"  FAIL {f}: the sed matches nothing, the mutant is a no-op ({suite}): {sed[:90]}"); bad += 1
    else:
        p = subprocess.run(["swiftc", "-parse", "-enable-bare-slash-regex", dst], capture_output=True, text=True)
        if p.returncode != 0:
            print(f"  FAIL {f}: the mutated file no longer parses ({suite}): {p.stderr.strip().splitlines()[0][:120] if p.stderr.strip() else ''}"); bad += 1
    shutil.rmtree(d, ignore_errors=True)
print(f"  mutants: {n} checked, {bad} bad")
sys.exit(1 if bad else 0)
PY
}

run_apple() {
  local files plats="$1" tests="$2" rc=0 dd="$SCRATCH/derived" p dest
  files="$(changed_files)"
  [ -z "$plats" ] && plats="$(apple_platforms "$files")"
  [ -z "$plats" ] && plats="ios macos tvos"
  echo "== apple: platforms:$(printf ' %s' $plats)"
  check_xcode || return 1
  echo "-- xcodegen"; xcodegen generate 2>&1 | tail -2 || return 1
  echo "-- CI mutants, dry run (the sed still matches and the file still parses)"
  mutant_dry_run || rc=1
  for p in $plats; do
    case "$p" in ios) dest='generic/platform=iOS';; macos) dest='generic/platform=macOS';; tvos) dest='generic/platform=tvOS';; *) echo "unknown platform $p"; return 2;; esac
    echo "-- xcodebuild build $dest (no signing, no simulator)"
    local t0=$SECONDS
    xcodebuild build -project EarDrama.xcodeproj -scheme EarDrama -destination "$dest" -derivedDataPath "$dd" -jobs 4 \
      CODE_SIGNING_ALLOWED=NO > "$SCRATCH/build-$p.log" 2>&1
    local brc=$?
    grep -E "error:|warning:|BUILD (SUCCEEDED|FAILED)" "$SCRATCH/build-$p.log" | sort -u | tail -40
    echo "  $p: exit $brc in $((SECONDS - t0)) s"
    [ $brc != 0 ] && rc=1
  done
  if [ "$tests" = 1 ]; then
    local suites; suites="$(grep -o -- '-only-testing:EarDramaTests/[A-Za-z0-9_]*' .github/workflows/apple-plays-check.yml | sort -u | head -80 | tr '\n' ' ')"
    echo "-- xcodebuild test, macOS host, the suites apple-plays-check.yml runs (no simulator)"
    local t0=$SECONDS
    # shellcheck disable=SC2086
    xcodebuild test -project EarDrama.xcodeproj -scheme EarDrama -destination 'platform=macOS' -derivedDataPath "$dd" $suites \
      -test-timeouts-enabled YES -default-test-execution-time-allowance 120 CODE_SIGNING_ALLOWED=NO > "$SCRATCH/test.log" 2>&1
    local trc=$?
    grep -E "error:|✘|TEST (SUCCEEDED|FAILED)" "$SCRATCH/test.log" | grep -v -E "CoreData|XPC|linkd|Connection" | sort -u | tail -30
    echo "  tests: exit $trc in $((SECONDS - t0)) s"
    [ $trc != 0 ] && rc=1
  fi
  local gb; gb="$(du -sk "$dd" 2>/dev/null | awk '{printf "%.1f", $1/1048576}')"
  echo "  derived data: ${gb:-0} GB"
  if awk -v g="${gb:-0}" 'BEGIN{exit !(g>3)}'; then rm -rf "$dd"; echo "  derived data over 3 GB: cleaned"; fi
  return $rc
}

# ---------------------------------------------------------------- Android
run_android() {
  local unit="$1" rc=0
  echo "== android: compileDebugKotlin + lintRelease (android-build.yml treats lint warnings as errors)"
  [ -z "$ANDROID_HOME" ] && [ -d "$HOME/Library/Android/sdk" ] && export ANDROID_HOME="$HOME/Library/Android/sdk"
  if [ -z "$JAVA_HOME" ] && ! /usr/libexec/java_home >/dev/null 2>&1 && [ -d "/Applications/Android Studio.app/Contents/jbr/Contents/Home" ]; then
    export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
  fi
  # --no-daemon so it never joins (or kills) the owner's Android Studio daemon; the heap sizes are the repo's own
  # (android/gradle.properties): capping them lower ran the Kotlin compiler out of memory (measured 2026-12-20).
  local flags=(--no-daemon --max-workers="${LC_GRADLE_WORKERS:-2}")
  local tasks=(:app:compileDebugKotlin :app:lintRelease); [ "$unit" = 1 ] && tasks+=(:app:testDebugUnitTest)
  local t0=$SECONDS
  ( cd android && ./gradlew "${tasks[@]}" "${flags[@]}" ) > "$SCRATCH/gradle.log" 2>&1
  rc=$?
  grep -E "^e: |^w: |warning:|error:|FAILED|BUILD (SUCCESSFUL|FAILED)|Lint found|lint-results" "$SCRATCH/gradle.log" | sort -u | tail -40
  echo "  android: exit $rc in $((SECONDS - t0)) s"
  return $rc
}

# ---------------------------------------------------------------- driver
usage() { sed -n 2,17p "$0" | sed 's/^# \{0,1\}//'; exit 2; }
cmd="$1"; shift
PLATS=""; TESTS=0; UNIT=0
while [ $# -gt 0 ]; do
  case "$1" in --platforms) PLATS="$(echo "$2" | tr ',' ' ')"; shift;; --tests) TESTS=1;; --unit) UNIT=1;; *) usage;; esac; shift
done
case "$cmd" in apple|android|web|all-changed) ;; *) usage;; esac

if [ "$cmd" = web ]; then exec bash tools/test_web.sh; fi

todo=""
if [ "$cmd" = all-changed ]; then
  files="$(changed_files)"
  echo "$files" | grep -qE '^(apple/|project\.yml$|AppVersion\.xcconfig$)' && todo="$todo apple"
  echo "$files" | grep -qE '^android/' && todo="$todo android"
  if [ -z "$LC_SKIP_WEB" ] && echo "$files" | grep -qE '\.(js|css|html)$'; then todo="$todo web"; fi
  [ -z "$todo" ] && { echo "localcheck: nothing to check (no apple/, android/ or web files differ from origin/main)"; exit 0; }
else
  todo="$cmd"
fi

mkdir -p "$SCRATCH"
heavy="$(echo "$todo" | tr ' ' '\n' | grep -E '^(apple|android)$' | head -1)"
overall=0
if [ -n "$heavy" ]; then
  echo "localcheck: resources before"; stats
  guard "$heavy"
  take_lock "$todo"
  guard "$heavy"
  T_ALL=$SECONDS
  start_sampler
fi
for p in $todo; do
  case "$p" in
    apple)   run_apple "$PLATS" "$TESTS" || overall=1;;
    android) run_android "$UNIT" || overall=1;;
    web)     bash tools/test_web.sh > "$SCRATCH/web.log" 2>&1 && echo "== web: ok" || { echo "== web: FAIL"; tail -15 "$SCRATCH/web.log"; overall=1; };;
  esac
done
if [ -n "$heavy" ]; then
  stop_sampler
  echo "localcheck: resources after ($((SECONDS - T_ALL)) s total)"; stats
fi
[ $overall = 0 ] && echo "localcheck: passed" || echo "localcheck: FAILED (fix before the push)"
exit $overall
