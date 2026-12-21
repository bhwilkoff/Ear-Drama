#!/bin/bash
# Everything that can fail in CI and can be run here without a build, run before a push.
# December 2026: most red runs were checks run after the push (a link guard, a stale fit gate, a
# parity list, a Swift syntax slip). Device tests and the long CI stages stay in the cloud (owner, 2026-11-29);
# the owner allowed local compile and lint checks behind a resource guard on 2026-12-20 (tools/localcheck.sh).
#   tools/prepush.sh              the guards, the web suite, a Swift syntax pass, then tools/localcheck.sh all-changed
#   tools/prepush.sh --quick      the guards only (seconds)
#   tools/prepush.sh --no-local   everything but the local Apple/Android build (the guard said no, or no time)
cd "$(dirname "$0")/.." || exit 2
fail=0
run() { local name="$1"; shift; if out="$("$@" 2>&1)"; then echo "ok    $name"; else echo "FAIL  $name"; echo "$out" | tail -8 | sed 's/^/      /'; fail=1; fi; }
run "version contract"        python3 tools/test_version_contract.py
run "deep links"              node tools/test_deep_links.mjs
run "US English"              python3 tools/test_us_english.py
run "agent files"             python3 tools/test_agent_files.py
run "part states, all stacks" python3 tools/test_part_states_parity.py
run "words guard"             python3 tools/test_make_words.py
run "Fire TV manifest"        python3 tools/test_fire_tv_manifest.py
run "Android shortcuts"       python3 tools/test_android_entry.py
run "Apple design rules"      python3 tools/test_apple_design_rules.py
run "no third-party code"     node tools/test_no_third_party_code.mjs
run "design tokens"           node tools/test_design_tokens.mjs
run "TV layer in Chromium 85"   python3 tools/test_tv_compat.py
run "tvOS PDFKit guard"       python3 tools/test_tvos_no_pdfkit.py
run "Apple TV press guard"    python3 tools/test_atv_press.py
run "Commands have no environment" python3 tools/test_commands_no_environment.py
run "web gate ports"          python3 tools/test_web_fit_ports.py
run "no secrets"              python3 tools/test_no_secrets.py
run "audio rights (catalog)"  python3 catalog/tests/test_audio_rights.py
run "script rights (catalog)" python3 catalog/tests/test_script_rights.py
if [ -f .git/MERGE_HEAD ]; then
  if git diff --name-only --diff-filter=U | grep -q .; then echo "FAIL  unresolved merge conflicts"; fail=1; fi
fi
quick=0; nolocal=0
for a in "$@"; do case "$a" in --quick) quick=1;; --no-local) nolocal=1;; esac; done
if [ $quick = 0 ]; then
  run "web suite"             bash tools/test_web.sh
  base="$(git merge-base HEAD origin/main 2>/dev/null || echo HEAD~1)"
  files="$( { git diff --name-only "$base" -- '*.swift'; git diff --name-only --cached -- '*.swift'; } | sort -u | while read -r f; do [ -f "$f" ] && echo "$f"; done)"
  if [ -n "$files" ] && command -v swiftc >/dev/null; then
    bad=0; for f in $files; do swiftc -parse -enable-bare-slash-regex "$f" >/dev/null 2>"/tmp/prepush-swift.$$" || { echo "FAIL  Swift syntax: $f"; head -4 "/tmp/prepush-swift.$$" | sed 's/^/      /'; bad=1; }; done
    rm -f "/tmp/prepush-swift.$$"; [ $bad = 0 ] && echo "ok    Swift syntax over $(echo "$files" | wc -l | tr -d ' ') changed file(s)" || fail=1
  fi
fi
if [ $quick = 0 ] && [ $nolocal = 0 ]; then
  base="$(git merge-base HEAD origin/main 2>/dev/null || echo HEAD~1)"
  if { git diff --name-only "$base"; git diff --name-only --cached; } | grep -qE '^(apple/.*\.swift|project\.yml|android/.*\.(kt|kts|xml))$'; then
    LC_SKIP_WEB=1 bash tools/localcheck.sh all-changed; lrc=$?
    if [ $lrc = 3 ]; then echo "NOT VERIFIED LOCALLY: the resource guard refused; the cloud build (apple-build.yml / android-build.yml) is the first compile of this push"
    elif [ $lrc != 0 ]; then echo "FAIL  localcheck"; fail=1; else echo "ok    localcheck"; fi
  fi
elif [ $nolocal = 1 ]; then echo "NOT VERIFIED LOCALLY: --no-local"
fi
[ $fail = 0 ] && echo "prepush: clear to push" || echo "prepush: NOT clear: fix before pushing"
exit $fail
