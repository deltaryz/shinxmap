#!/bin/bash
# commit_live.sh MESSAGE [SITE_FOLDER]: records a published site folder on the branch "live" as shinxmap/site/,
# without touching the working tree or main (a worker may be busy there).
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); site=$(cd "${2:-$here/../sites/shinxmap}" && pwd); export GIT_DIR=$here/.git
export GIT_INDEX_FILE=$GIT_DIR/live-index; trap 'rm -f "$GIT_INDEX_FILE"' EXIT; rm -f "$GIT_INDEX_FILE"
git --work-tree="$site" -C "$site" add -A -f .; tree=$(git write-tree); rm -f "$GIT_INDEX_FILE"
parent=(); if old=$(git rev-parse -q --verify refs/heads/live); then parent=(-p "$old"); git read-tree live; git --work-tree="$here" rm -rqf --cached --ignore-unmatch -- shinxmap/site; fi
git read-tree --prefix=shinxmap/site/ "$tree"; new=$(git write-tree)
[ ${#parent[@]} -gt 0 ] && [ "$new" = "$(git rev-parse live^{tree})" ] && { echo 'nothing changed'; exit 0; }
git update-ref refs/heads/live "$(printf '%s\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>\n' "$1" | git commit-tree "$new" "${parent[@]}")"
git log --oneline -1 live
