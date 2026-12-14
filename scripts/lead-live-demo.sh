#!/usr/bin/env bash
# Stable live demo on http://localhost:3000. OWNER: lead.
#   scripts/lead-live-demo.sh update     # snapshot the working tree, build it, swap servers only if the build succeeds
#   scripts/lead-live-demo.sh stop
#   scripts/lead-live-demo.sh snapshot   # save the demo data as the presentation's starting state (golden copy)
#   scripts/lead-live-demo.sh reset      # restore that starting state (demo data only) and restart the same build
# Env: RESEED=1 re-runs `db:seed` on the live data dir; LIVE_PORT (default 3000).
# Presentation settings (D-021) live in $LIVE/.presentation.env (KEY=VALUE, not committed), e.g.
#   PRESENTATION_URL=https://…  PRESENTATION_TEAM=…  ATELIER_AI_EFFORT_CREATIVE_REVIEW=low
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

GOLDEN="$LIVE/storage.golden"

start() {
  # $1 = dist dir to serve. Presentation settings are read from $LIVE/.presentation.env when present.
  cd "$LIVE"
  export ATELIER_DATA_DIR="$LIVE/storage" ATELIER_DEMO_LOGIN=1
  if [ -f "$LIVE/.presentation.env" ]; then set -a; . "$LIVE/.presentation.env"; set +a; fi
  NEXT_DIST_DIR="$1" nohup npx next start -p "$PORT" >> "$LOG" 2>&1 &
  echo $! > "$PIDFILE"
  echo "$1" > "$CURFILE"
}

case "${1:-update}" in
  stop) stop; exit 0 ;;
  snapshot)
    # Online-safe copy: SQLite's backup API for the database, then the content-addressed blobs.
    [ -f "$LIVE/storage/db/atelier.sqlite" ] || { echo "live-demo: no live data to snapshot"; exit 1; }
    rm -rf "$GOLDEN.tmp" && mkdir -p "$GOLDEN.tmp/db"
    sqlite3 "$LIVE/storage/db/atelier.sqlite" ".backup '$GOLDEN.tmp/db/atelier.sqlite'"
    rsync -a "$LIVE/storage/blobs/" "$GOLDEN.tmp/blobs/"
    rm -rf "$GOLDEN" && mv "$GOLDEN.tmp" "$GOLDEN"
    date '+%F %T' > "$GOLDEN/.taken"
    echo "live-demo: starting state saved ($(cat "$GOLDEN/.taken")) → $GOLDEN"
    ;;
  reset)
    # Restores ONLY the live demo's own data dir from the golden copy; the build is not touched.
    [ -d "$GOLDEN/db" ] || { echo "live-demo: no starting state yet — run: $0 snapshot"; exit 1; }
    SERVING="$(cat "$CURFILE" 2>/dev/null || true)"
    [ -n "$SERVING" ] && [ -d "$LIVE/$SERVING" ] || { echo "live-demo: no build to restart — run: $0 update"; exit 1; }
    stop
    rm -f "$LIVE/storage/db/atelier.sqlite-wal" "$LIVE/storage/db/atelier.sqlite-shm"
    cp "$GOLDEN/db/atelier.sqlite" "$LIVE/storage/db/atelier.sqlite"
    rsync -a --delete "$GOLDEN/blobs/" "$LIVE/storage/blobs/"
    start "$SERVING"
    echo "live-demo: reset to the starting state of $(cat "$GOLDEN/.taken") → http://localhost:$PORT (pid $(cat "$PIDFILE"))"
    ;;
  update)
    echo "=== $(date '+%F %T') live-demo update" >> "$LOG"
    rsync -a --delete \
      --exclude '/.git' --exclude '/node_modules' --exclude '/.next*' --exclude '/storage' --exclude '/.data' \
      --exclude '/.sessions' --exclude '/assets-lab' --exclude '/test-results' --exclude '/playwright-report' \
      --exclude '/.locks' --exclude '/.live-demo.*' --exclude '/.claude' \
      --exclude '/storage.golden' --exclude '/storage-public' --exclude '/.presentation.env' --exclude '/.public-demo.*' \
      --exclude '/film' --exclude '/deliverables' --exclude '/storage-rehearsal-*' --exclude '/storage-film-*' \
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
    start "$NEW"
    echo "$SNAP" > "$LIVE/.live-demo.snapshot"
    # The public copy (scripts/lead-public-demo.sh) serves the same build: move it over before the old build goes.
    if [ -f "$LIVE/.public-demo.pid" ] && kill -0 "$(cat "$LIVE/.public-demo.pid")" 2>/dev/null && [ -f "$LIVE/.public-demo.url" ]; then
      PUBLIC_URL="$(cat "$LIVE/.public-demo.url")" "$MAIN/scripts/lead-public-demo.sh" start | tail -1
    fi
    for d in .next-live-*; do [ "$d" != "$NEW" ] && [ -d "$d" ] && rm -rf "$d"; done
    echo "live-demo: serving $SNAP → http://localhost:$PORT (pid $(cat "$PIDFILE"))"
    ;;
  *) echo "usage: $0 update | stop | snapshot | reset" >&2; exit 2 ;;
esac
