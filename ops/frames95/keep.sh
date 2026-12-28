#!/usr/bin/env bash
# Commits one folder of pictures to the branch the run is on, over whatever another job pushed meanwhile.
set -euo pipefail
dir=$1
[ -d "$dir" ] && [ -n "$(ls -A "$dir")" ] || { echo "nothing in $dir"; exit 1; }
echo "$GITHUB_SHA" > "$dir/COMMIT"
keep=$(mktemp -d); cp -R "$dir/." "$keep/"
git config user.name 'github-actions[bot]'
git config user.email '41898282+github-actions[bot]@users.noreply.github.com'
for try in 1 2 3 4 5 6; do
  git fetch -q origin "$GITHUB_REF_NAME"
  git checkout -q -f --detach FETCH_HEAD
  rm -rf "$dir"; mkdir -p "$dir"; cp -R "$keep/." "$dir/"
  git add -f "$dir"
  git diff --cached --quiet && { echo "the same pictures"; exit 0; }
  git commit -q -m "Frames: $dir at ${GITHUB_SHA:0:8}"
  git push -q origin "HEAD:refs/heads/$GITHUB_REF_NAME" && exit 0
  sleep $((RANDOM % 10 + try * 3))
done
exit 1
