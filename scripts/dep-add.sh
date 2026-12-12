#!/usr/bin/env bash
# Serialised dependency install for parallel sessions. OWNER: lead.
# Usage: scripts/dep-add.sh [--dev] <pkg>[@version] ...
# Takes a mkdir-based lock so two sessions never run npm install at the same time.
set -euo pipefail
cd "$(dirname "$0")/.."
LOCK=".locks/npm.lock"
mkdir -p .locks
for i in $(seq 1 180); do
  if mkdir "$LOCK" 2>/dev/null; then break; fi
  [ "$i" -eq 180 ] && { echo "dep-add: lock busy for 6 min ($LOCK). Ask the lead." >&2; exit 1; }
  sleep 2
done
trap 'rmdir "$LOCK"' EXIT
FLAGS=(--save-exact --no-audit --no-fund)
if [ "${1:-}" = "--dev" ]; then FLAGS+=(--save-dev); shift; fi
[ "$#" -gt 0 ] || { echo "usage: scripts/dep-add.sh [--dev] <pkg>..." >&2; exit 2; }
echo "dep-add: installing $* (by ${ATELIER_SESSION:-unknown})"
npm install "${FLAGS[@]}" "$@"
echo "$(date -u +%FT%TZ) ${ATELIER_SESSION:-unknown} $*" >> .locks/dep-add.log
