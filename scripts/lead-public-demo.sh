#!/usr/bin/env bash
# Public copy of the demo for the presentation's QR code (D-021). OWNER: lead.
#   PUBLIC_URL=https://… scripts/lead-public-demo.sh start   # 2nd production server on :3010, own data, real AI with a budget
#   scripts/lead-public-demo.sh reset                        # restore its data from the starting state
#   scripts/lead-public-demo.sh stop
# It serves the live demo's current build with its OWN data dir (a copy of the golden starting state), so visitors on
# their phones can never change what is shown on stage. AI is real (founder's decision) but budgeted per hour
# (src/server/ai/budget.ts) so visitors cannot spend all of the ChatGPT quota the live demo needs. The server listens
# on 127.0.0.1 only and trusts the tunnel's X-Forwarded-For, so per-visitor limits work. Tunnel (founder's account):
#   ngrok http 3010
set -euo pipefail
MAIN="$(cd "$(dirname "$0")/.." && pwd)"
LIVE="${MAIN}-live"
PORT="${PUBLIC_PORT:-3010}"
DATA="$LIVE/storage-public"
GOLDEN="$LIVE/storage.golden"
PIDFILE="$LIVE/.public-demo.pid"
LOG="$MAIN/.sessions/logs/public-demo.log"
mkdir -p "$MAIN/.sessions/logs"

stop() {
  if [ -f "$PIDFILE" ] && kill -0 "$(cat "$PIDFILE")" 2>/dev/null; then
    kill "$(cat "$PIDFILE")" && echo "public-demo: stopped pid $(cat "$PIDFILE")"
  fi
  rm -f "$PIDFILE"
}

restore() {
  [ -d "$GOLDEN/db" ] || { echo "public-demo: no starting state — run: scripts/lead-live-demo.sh snapshot"; exit 1; }
  rm -rf "$DATA"
  mkdir -p "$DATA/db"
  cp "$GOLDEN/db/atelier.sqlite" "$DATA/db/atelier.sqlite"
  rsync -a "$GOLDEN/blobs/" "$DATA/blobs/"
}

start() {
  : "${PUBLIC_URL:?set PUBLIC_URL=https://… (the tunnel address; allowed origin for writes)}"
  SERVING="$(cat "$LIVE/.live-demo.distdir" 2>/dev/null || true)"
  [ -n "$SERVING" ] && [ -d "$LIVE/$SERVING" ] || { echo "public-demo: no live build — run: scripts/lead-live-demo.sh update"; exit 1; }
  [ -f "$DATA/db/atelier.sqlite" ] || restore
  stop
  cd "$LIVE"
  echo "=== $(date '+%F %T') public-demo start $PUBLIC_URL ($SERVING)" >> "$LOG"
  ATELIER_DATA_DIR="$DATA" ATELIER_DEMO_LOGIN=1 ATELIER_TRUST_PROXY=1 \
    ATELIER_AI_RUNS_PER_HOUR="${PUBLIC_AI_PER_HOUR:-20}" ATELIER_AI_RUNS_PER_CLIENT_HOUR="${PUBLIC_AI_PER_CLIENT:-4}" \
    ATELIER_AI_EFFORT_CREATIVE_REVIEW=low \
    ATELIER_ALLOWED_ORIGINS="$PUBLIC_URL" SITE_URL="$PUBLIC_URL" PRESENTATION_URL="$PUBLIC_URL" \
    NEXT_DIST_DIR="$SERVING" nohup npx next start -H 127.0.0.1 -p "$PORT" >> "$LOG" 2>&1 &
  echo $! > "$PIDFILE"
  echo "$PUBLIC_URL" > "$LIVE/.public-demo.url"
  echo "public-demo: serving $SERVING on 127.0.0.1:$PORT for $PUBLIC_URL (pid $(cat "$PIDFILE")); AI on, ${PUBLIC_AI_PER_HOUR:-20}/h total, ${PUBLIC_AI_PER_CLIENT:-4}/h per visitor; data $DATA"
}

case "${1:-start}" in
  start) start ;;
  stop) stop ;;
  reset)
    stop
    restore
    echo "public-demo: data restored from $(cat "$GOLDEN/.taken" 2>/dev/null || echo 'the starting state')"
    [ -n "${PUBLIC_URL:-}" ] && start || echo "public-demo: start it again with PUBLIC_URL=… $0 start"
    ;;
  *) echo "usage: $0 start | stop | reset" >&2; exit 2 ;;
esac
