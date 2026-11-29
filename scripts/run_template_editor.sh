#!/usr/bin/env bash
# Copyright (c) 2024-present Udayraj Deshmukh and other contributors
# SPDX-License-Identifier: MIT
# Start the production HTTP API (:8000) and Vite template editor (:5173).
# Usage: ./scripts/run_template_editor.sh [--background]
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

BACKGROUND=0
if [[ "${1:-}" == "--background" ]]; then
  BACKGROUND=1
elif [[ -n "${1:-}" ]]; then
  echo "Usage: $0 [--background]" >&2
  exit 2
fi

LOG_DIR="${OMR_DEMO_LOG_DIR:-/tmp/omrchecker-demo}"
mkdir -p "$LOG_DIR"

port_listening() {
  local port="$1"
  if command -v ss >/dev/null 2>&1; then
    ss -ltn "sport = :${port}" 2>/dev/null | grep -q ":${port}"
  else
    (echo >/dev/tcp/127.0.0.1/"${port}") >/dev/null 2>&1
  fi
}

wait_for_url() {
  local url="$1"
  local seconds="${2:-45}"
  local i
  for ((i = 1; i <= seconds; i++)); do
    if curl -sf "$url" >/dev/null 2>&1; then
      return 0
    fi
    sleep 1
  done
  return 1
}

start_background() {
  local log_file="$1"
  local pid_file="$2"
  shift 2

  if command -v setsid >/dev/null 2>&1; then
    nohup setsid "$@" >"$log_file" 2>&1 </dev/null &
  else
    nohup "$@" >"$log_file" 2>&1 </dev/null &
  fi
  echo $! >"$pid_file"
}

if [[ ! -x src/frontend/node_modules/.bin/vite ]]; then
  (cd src/frontend && npm ci)
fi

if port_listening 8000; then
  echo "API already listening on :8000"
else
  if [[ "$BACKGROUND" -eq 1 ]]; then
    start_background "$LOG_DIR/api.log" "$LOG_DIR/api.pid" \
      uv run uvicorn src.server.app:app --host 0.0.0.0 --port 8000
  else
    uv run uvicorn src.server.app:app --host 0.0.0.0 --port 8000 &
    API_PID=$!
    trap 'kill "$API_PID" 2>/dev/null || true' EXIT
  fi
fi

if ! wait_for_url "http://127.0.0.1:8000/health" 45; then
  echo "API did not become healthy on :8000 (see $LOG_DIR/api.log)" >&2
  exit 1
fi
echo "API ready: http://127.0.0.1:8000/health"

if port_listening 5173; then
  echo "Editor already listening on :5173"
elif [[ "$BACKGROUND" -eq 1 ]]; then
  start_background "$LOG_DIR/editor.log" "$LOG_DIR/editor.pid" \
    npm --prefix src/frontend run dev -- --host 0.0.0.0 --port 5173
  if ! wait_for_url "http://127.0.0.1:5173/" 60; then
    echo "Editor did not start on :5173 (see $LOG_DIR/editor.log)" >&2
    exit 1
  fi
  echo "Editor ready: http://127.0.0.1:5173/ (Load demo uses the bundled sample)"
  echo "Logs: $LOG_DIR/api.log  $LOG_DIR/editor.log"
else
  cd src/frontend
  npm run dev -- --host 0.0.0.0 --port 5173
fi
