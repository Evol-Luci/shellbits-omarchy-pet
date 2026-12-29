#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
PLUGIN_DIR="$(cd -- "$SCRIPT_DIR/.." && pwd)"

resolve_node() {
  if command -v node >/dev/null 2>&1; then
    command -v node
    return 0
  fi

  local candidate=""
  local dir=""
  for dir in "${NVM_DIR:-}" "$HOME/.config/nvm" "$HOME/.nvm"; do
    [[ -n "$dir" && -d "$dir/versions/node" ]] || continue
    candidate="$(find "$dir/versions/node" -maxdepth 3 -type f -path '*/bin/node' -executable 2>/dev/null | sort -V | tail -n 1 || true)"
    if [[ -n "$candidate" && -x "$candidate" ]]; then
      printf '%s\n' "$candidate"
      return 0
    fi
  done

  for candidate in /usr/bin/node /usr/local/bin/node; do
    if [[ -x "$candidate" ]]; then
      printf '%s\n' "$candidate"
      return 0
    fi
  done

  return 1
}

NODE_BIN="$(resolve_node || true)"
if [[ -z "$NODE_BIN" ]]; then
  echo "shellbits run-daemon: node executable not found" >&2
  exit 127
fi

DAEMON_JS=""
APP_DIR=""

if [[ -f "$PLUGIN_DIR/engine/daemon/index.js" ]]; then
  DAEMON_JS="$PLUGIN_DIR/engine/daemon/index.js"
  APP_DIR="$PLUGIN_DIR/engine"
elif [[ -n "${SHELLBITS_PROJECT_DIR:-}" && -f "$SHELLBITS_PROJECT_DIR/dist/daemon/index.js" ]]; then
  DAEMON_JS="$SHELLBITS_PROJECT_DIR/dist/daemon/index.js"
  APP_DIR="$SHELLBITS_PROJECT_DIR"
elif [[ -f "$PLUGIN_DIR/../dist/daemon/index.js" ]]; then
  DAEMON_JS="$(cd -- "$PLUGIN_DIR/.." && pwd)/dist/daemon/index.js"
  APP_DIR="$(cd -- "$PLUGIN_DIR/.." && pwd)"
else
  echo "shellbits run-daemon: dist/daemon/index.js not found" >&2
  exit 1
fi

export BUDDY_DATA_DIR="${BUDDY_DATA_DIR:-$HOME/.config/buddy-desktop-widget}"
(umask 077; mkdir -p "$BUDDY_DATA_DIR")

export SHELLBITS_USE_USER_DATA=1
export BUDDY_APP_DIR="${BUDDY_APP_DIR:-$APP_DIR}"

exec "$NODE_BIN" "$DAEMON_JS"
