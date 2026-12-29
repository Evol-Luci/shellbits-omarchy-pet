#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
PLUGIN_DIR="$(cd -- "$SCRIPT_DIR/.." && pwd)"

GAME_ID="${1:-}"
if [[ ! "$GAME_ID" =~ ^[a-z0-9_-]{0,32}$ ]]; then
  echo "shellbits launch-arcade: invalid game id" >&2
  exit 2
fi

# Optional pet to invite, used by the Bonds view's Playdate button
GUEST_ID="${2:-}"
if [[ ! "$GUEST_ID" =~ ^[A-Za-z0-9_-]{0,64}$ ]]; then
  echo "shellbits launch-arcade: invalid guest id" >&2
  exit 2
fi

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
  echo "shellbits launch-arcade: node executable not found" >&2
  exit 127
fi

ARCADE_JS=""
APP_DIR=""

if [[ -f "$PLUGIN_DIR/engine/arcade/index.js" ]]; then
  ARCADE_JS="$PLUGIN_DIR/engine/arcade/index.js"
  APP_DIR="$PLUGIN_DIR/engine"
elif [[ -n "${SHELLBITS_PROJECT_DIR:-}" && -f "$SHELLBITS_PROJECT_DIR/dist/arcade/index.js" ]]; then
  ARCADE_JS="$SHELLBITS_PROJECT_DIR/dist/arcade/index.js"
  APP_DIR="$SHELLBITS_PROJECT_DIR"
elif [[ -f "$PLUGIN_DIR/../dist/arcade/index.js" ]]; then
  ARCADE_JS="$(cd -- "$PLUGIN_DIR/.." && pwd)/dist/arcade/index.js"
  APP_DIR="$(cd -- "$PLUGIN_DIR/.." && pwd)"
else
  echo "shellbits launch-arcade: dist/arcade/index.js not found" >&2
  exit 1
fi

export BUDDY_DATA_DIR="${BUDDY_DATA_DIR:-$HOME/.config/buddy-desktop-widget}"
(umask 077; mkdir -p "$BUDDY_DATA_DIR")

CMD=(
  env
  "BUDDY_APP_DIR=${BUDDY_APP_DIR:-$APP_DIR}"
  "BUDDY_DATA_DIR=$BUDDY_DATA_DIR"
  "SHELLBITS_USE_USER_DATA=1"
  "SHELLBITS_PORT=${SHELLBITS_PORT:-40440}"
  "$NODE_BIN"
  "$ARCADE_JS"
)

if [[ -n "$GAME_ID" ]]; then
  CMD+=("--game" "$GAME_ID")
  if [[ -n "$GUEST_ID" ]]; then
    CMD+=("--with" "$GUEST_ID")
  fi
fi

# Size & float the Omarchy TUI window cleanly in the foreground, centered on the focused monitor.
# About 116 cols x 41 rows at the default font; the arcade (ArcadeViewport) stretches every
# screen to fill whatever size this ends up as after clamping to the monitor.
APP_ID="org.omarchy.shellbits-arcade"
WIN_W=980
WIN_H=760
if command -v hyprctl >/dev/null 2>&1 && command -v jq >/dev/null 2>&1; then
  MON_DIMS="$(hyprctl monitors -j 2>/dev/null | jq -r '
    (.[] | select(.focused == true)) // .[0] |
    ((.scale // 1) | if . <= 0 then 1 else . end) as $s |
    (if ((.transform // 0) % 2) == 1 then .height else .width end) as $pw |
    (if ((.transform // 0) % 2) == 1 then .width else .height end) as $ph |
    "\(($pw / $s) | floor) \(($ph / $s) | floor)"
  ' 2>/dev/null || true)"
  if [[ "$MON_DIMS" =~ ^([0-9]+)[[:space:]]+([0-9]+)$ ]]; then
    MON_W="${BASH_REMATCH[1]}"
    MON_H="${BASH_REMATCH[2]}"
    MAX_W=$(( MON_W - 60 ))
    MAX_H=$(( MON_H - 70 ))
    (( MAX_W >= 640 && WIN_W > MAX_W )) && WIN_W=$MAX_W
    (( MAX_H >= 520 && WIN_H > MAX_H )) && WIN_H=$MAX_H
  fi

  hyprctl eval "if shellbits_arcade_rule then shellbits_arcade_rule:set_enabled(false) end; shellbits_arcade_rule = hl.window_rule({ match = { class = \"$APP_ID\" }, float = true, center = true, size = { $WIN_W, $WIN_H } })" >/dev/null 2>&1 || true
fi

if command -v omarchy-launch-tui >/dev/null 2>&1; then
  exec omarchy-launch-tui --app-id="$APP_ID" --title="ShellBits Arcade" "${CMD[@]}"
elif command -v xdg-terminal-exec >/dev/null 2>&1; then
  exec xdg-terminal-exec --app-id="$APP_ID" "${CMD[@]}"
elif command -v foot >/dev/null 2>&1; then
  exec foot --app-id="$APP_ID" -T "ShellBits Arcade" -- "${CMD[@]}"
elif command -v kitty >/dev/null 2>&1; then
  exec kitty --class "$APP_ID" --title "ShellBits Arcade" -- "${CMD[@]}"
elif command -v ghostty >/dev/null 2>&1; then
  exec ghostty --class="$APP_ID" --title="ShellBits Arcade" -e "${CMD[@]}"
elif command -v alacritty >/dev/null 2>&1; then
  exec alacritty --class "$APP_ID" --title "ShellBits Arcade" -e "${CMD[@]}"
else
  echo "shellbits launch-arcade: no supported terminal emulator found" >&2
  exit 1
fi
