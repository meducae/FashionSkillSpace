#!/usr/bin/env bash
# Stable live demo on http://localhost:3000. OWNER: lead.
#   scripts/lead-live-demo.sh update     # snapshot the working tree, build it, swap servers only if the build succeeds
#   scripts/lead-live-demo.sh stop
# Env: RESEED=1 re-runs `db:seed` on the live data dir; LIVE_PORT (default 3000).
#
# Why a snapshot (not a git commit): ten sessions edit the tree continuously, so a commit can catch a feature
# half-written (a file that imports a sibling not yet saved). We copy the tree, build it into a FRESH dist dir
# while the current server keeps serving, and replace the server only after a successful build. The demo
# therefore always shows the last build that compiled. `.live-demo.snapshot` records when/what was built.
set -euo pipefail
MAIN="$(cd "$(dirname "$0")/.." && pwd)"
LIVE="${MAIN}-live"
PORT="${LIVE_PORT:-3000}"
PIDFILE="$LIVE/.live-demo.pid"
CURFILE="$LIVE/.live-demo.distdir"
LOG="$MAIN/.sessions/logs/live-demo.log"
mkdir -p "$MAIN/.sessions/logs" "$LIVE"

stop() {
  if [ -f "$PIDFILE" ] && kill -0 "$(cat "$PIDFILE")" 2>/dev/null; then
    kill "$(cat "$PIDFILE")" && echo "live-demo: stopped pid $(cat "$PIDFILE")"
  fi
  # Also stop anything else still bound to the port (e.g. a server from an older version of this script).
  local others
  others="$(lsof -ti "tcp:$PORT" -sTCP:LISTEN 2>/dev/null || true)"
  [ -n "$others" ] && kill $others 2>/dev/null || true
  rm -f "$PIDFILE"
}

case "${1:-update}" in
  stop) stop; exit 0 ;;
  update)
    echo "=== $(date '+%F %T') live-demo update" >> "$LOG"
    rsync -a --delete \
      --exclude '/.git' --exclude '/node_modules' --exclude '/.next*' --exclude '/storage' --exclude '/.data' \
      --exclude '/.sessions' --exclude '/assets-lab' --exclude '/test-results' --exclude '/playwright-report' \
      --exclude '/.locks' --exclude '/.live-demo.*' --exclude '/.claude' \
      "$MAIN/" "$LIVE/"
    SNAP="$(date '+%F %T') · main $(git -C "$MAIN" rev-parse --short HEAD)$(git -C "$MAIN" diff --quiet HEAD -- 2>/dev/null || echo ' + uncommitted work')"
    cd "$LIVE"
    if ! cmp -s package-lock.json node_modules/.package-lock.json 2>/dev/null; then
      echo "live-demo: installing dependencies"; npm ci --no-audit --no-fund >> "$LOG" 2>&1
    fi
    export ATELIER_DATA_DIR="$LIVE/storage" ATELIER_DEMO_LOGIN=1
    # Stale build dirs carry generated route types for routes that no longer exist and fail the type check;
    # keep only the build that is currently being served.
    SERVING="$(cat "$CURFILE" 2>/dev/null || true)"
    for d in .next .next-*; do
      [ -d "$d" ] && [ "$d" != "$SERVING" ] && rm -rf "$d"
    done
    NEW=".next-live-$(date +%s)"
    echo "live-demo: building snapshot ($SNAP) into $NEW"
    if ! NEXT_DIST_DIR="$NEW" npx next build >> "$LOG" 2>&1; then
      echo "live-demo: BUILD FAILED — still serving $(cat "$CURFILE" 2>/dev/null || echo 'the previous build'). See $LOG"
      rm -rf "$NEW"
      exit 1
    fi
    if [ -f scripts/db-migrate.ts ]; then npm run -s db:migrate >> "$LOG" 2>&1 || echo "live-demo: migrate failed (see log)"; fi
    if [ -f scripts/db-seed.ts ] && { [ "${RESEED:-0}" = "1" ] || [ ! -f storage/db/atelier.sqlite ]; }; then
      npm run -s db:seed >> "$LOG" 2>&1 || echo "live-demo: seed failed (see log)"
    fi
    stop
    NEXT_DIST_DIR="$NEW" nohup npx next start -p "$PORT" >> "$LOG" 2>&1 &
    echo $! > "$PIDFILE"
    echo "$NEW" > "$CURFILE"
    echo "$SNAP" > "$LIVE/.live-demo.snapshot"
    for d in .next-live-*; do [ "$d" != "$NEW" ] && [ -d "$d" ] && rm -rf "$d"; done
    echo "live-demo: serving $SNAP → http://localhost:$PORT (pid $(cat "$PIDFILE"))"
    ;;
  *) echo "usage: $0 update | stop" >&2; exit 2 ;;
esac
