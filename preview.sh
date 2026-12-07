#!/bin/bash
# Design Steward live-review preview server (template — steward-loop preview-sh
# substitutes 8933). Serves the worktree's final dist/ on 0.0.0.0 so Chris
# can open it on his Moto over LAN or Tailscale. Idempotent, no sudo.
# Stop with: pkill -f 'http.server 8933'
PORT=8933
DIR="$(cd "$(dirname "$0")" && pwd)"
LOG=/tmp/qhl-steward-preview-8933.log
if curl -s -o /dev/null --max-time 2 "http://127.0.0.1:${PORT}/"; then
  echo "already serving on ${PORT}"
else
  setsid nohup python3 -m http.server "${PORT}" --bind 0.0.0.0 --directory "${DIR}" >"${LOG}" 2>&1 &
  sleep 1
  echo "preview started (log: ${LOG})"
fi
echo "Tailnet: http://100.119.78.84:${PORT}/"
echo "LAN:     http://192.168.0.198:${PORT}/"
echo "Local:   http://127.0.0.1:${PORT}/"
