#!/usr/bin/env bash
# Stable live demo of the last verified checkpoint. OWNER: lead.
#   scripts/lead-live-demo.sh update [<commit>]   # (re)deploy a commit (default: HEAD) to http://localhost:3000
#   scripts/lead-live-demo.sh stop
# The demo runs from a separate git worktree (detached HEAD) with its own node_modules, build and data,
# so parallel sessions editing the main working tree never break it.
set -euo pipefail
MAIN="$(cd "$(dirname "$0")/.." && pwd)"
LIVE="${MAIN}-live"
PORT="${LIVE_PORT:-3000}"
PIDFILE="$LIVE/.live-demo.pid"
LOG="$MAIN/.sessions/logs/live-demo.log"
mkdir -p "$MAIN/.sessions/logs"

stop() {
  if [ -f "$PIDFILE" ] && kill -0 "$(cat "$PIDFILE")" 2>/dev/null; then
    kill "$(cat "$PIDFILE")" && echo "live-demo: stopped pid $(cat "$PIDFILE")"
  fi
  rm -f "$PIDFILE"
}

case "${1:-update}" in
  stop) stop; exit 0 ;;
  update)
    COMMIT="$(git -C "$MAIN" rev-parse "${2:-HEAD}")"
    if [ ! -d "$LIVE/.git" ] && [ ! -f "$LIVE/.git" ]; then
      git -C "$MAIN" worktree add --detach "$LIVE" "$COMMIT"
    else
      git -C "$LIVE" checkout --detach -q "$COMMIT"
    fi
    cd "$LIVE"
    if ! cmp -s package-lock.json node_modules/.package-lock.json 2>/dev/null; then
      echo "live-demo: installing dependencies"; npm ci --no-audit --no-fund >> "$LOG" 2>&1
    fi
    export ATELIER_DATA_DIR="$LIVE/storage" ATELIER_DEMO_LOGIN=1
    if [ -f scripts/db-migrate.ts ]; then npm run -s db:migrate >> "$LOG" 2>&1 || echo "live-demo: migrate failed (see log)"; fi
    if [ -f scripts/db-seed.ts ] && [ "${RESEED:-0}" = "1" -o ! -f storage/db/atelier.sqlite ]; then
      npm run -s db:seed >> "$LOG" 2>&1 || echo "live-demo: seed failed (see log)"
    fi
    echo "live-demo: building $COMMIT"; npx next build >> "$LOG" 2>&1
    stop
    nohup npx next start -p "$PORT" >> "$LOG" 2>&1 &
    echo $! > "$PIDFILE"
    echo "live-demo: $(git -C "$LIVE" log --oneline -1) → http://localhost:$PORT (pid $(cat "$PIDFILE"))"
    ;;
  *) echo "usage: $0 update [commit] | stop" >&2; exit 2 ;;
esac
