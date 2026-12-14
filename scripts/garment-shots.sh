#!/usr/bin/env bash
# Screenshot the garment harness through the render service.
# Usage: scripts/garment-shots.sh <name> "<query>" [width] [height]
set -euo pipefail
name=$1; query=$2; w=${3:-1440}; h=${4:-900}
url="http://127.0.0.1:3011/internal/garment?$query"
enc=$(node -e 'console.log(encodeURIComponent(process.argv[1]))' "$url")
curl -s --max-time 170 "http://127.0.0.1:3099/shot?url=$enc&out=.sessions/shots/garment/$name.png&width=$w&height=$h&wait=ready&timeout=150000" \
 | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const j=JSON.parse(s);console.log(j.ok?"ok":"FAIL",j.out??"",(j.errors||[]).join(" | ").slice(0,400))})'
