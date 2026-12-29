#!/usr/bin/env bash
set -euo pipefail

if [[ $# -ne 2 ]]; then
  echo "Usage: api-call.sh <GET|POST> <PATH>" >&2
  exit 2
fi

METHOD="$1"
API_PATH="$2"
PORT="${SHELLBITS_PORT:-40440}"

if [[ "$METHOD" != "GET" && "$METHOD" != "POST" ]]; then
  echo "api-call.sh: invalid method '$METHOD'" >&2
  exit 2
fi

if [[ ! "$PORT" =~ ^[0-9]+$ ]] || (( PORT < 1 || PORT > 65535 )); then
  echo "api-call.sh: invalid port '$PORT'" >&2
  exit 2
fi

if [[ ${#API_PATH} -gt 256 ]] || [[ ! "$API_PATH" =~ ^/[A-Za-z0-9/_?\&=%.-]*$ ]]; then
  echo "api-call.sh: invalid path" >&2
  exit 2
fi

URL="http://127.0.0.1:${PORT}${API_PATH}"

if [[ "$METHOD" == "GET" ]]; then
  exec curl -fsS \
    --connect-timeout 2 \
    --max-time 20 \
    --max-filesize 262144 \
    "$URL"
fi

exec curl -fsS \
  --connect-timeout 2 \
  --max-time 20 \
  --max-filesize 262144 \
  -X POST \
  -H "Content-Type: application/json" \
  --data-binary @- \
  "$URL"
