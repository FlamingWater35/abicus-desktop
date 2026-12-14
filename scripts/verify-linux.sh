#!/usr/bin/env bash
# Builds Abicus Desktop on Linux and proves the window really renders.
#
#   scripts/verify-linux.sh            # dev build + Vite dev server (fast)
#   scripts/verify-linux.sh --release  # production build, embedded assets
#
# Steps: check the GTK/WebKitGTK toolchain, build the frontend, build the Rust
# binary, run it on a private Xvfb display with software GL, capture the window
# and fail if a mapped window never appears or paints nothing.
#
# Debian/Ubuntu dependencies:
#   sudo apt install libwebkit2gtk-4.1-dev libayatana-appindicator3-dev \
#     librsvg2-dev patchelf libgtk-3-dev xvfb x11-utils imagemagick \
#     xdotool libgl1-mesa-dri mesa-utils
set -euo pipefail

MODE=${1:-dev}
ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
cd "$ROOT"

OUT_DIR="$ROOT/.wsl"
SHOT="$OUT_DIR/screenshot.png"
APP_LOG="$OUT_DIR/app.log"
DISPLAY_NUM=${DISPLAY_NUM:-0}
mkdir -p "$OUT_DIR"

say() { printf '\n== %s ==\n' "$*"; }

# A free display number keeps parallel runs from colliding.
if [ "$DISPLAY_NUM" = "0" ]; then DISPLAY_NUM=$((80 + RANDOM % 50)); fi
DISPLAY=":$DISPLAY_NUM"
export DISPLAY

say "toolchain"
export PATH="$HOME/.cargo/bin:$PATH"
for tool in node npm cargo pkg-config Xvfb xdotool import identify curl; do
  command -v "$tool" >/dev/null 2>&1 || { echo "missing tool: $tool"; exit 1; }
done
node --version
cargo --version
pkg-config --modversion webkit2gtk-4.1
pkg-config --modversion gtk+-3.0
pkg-config --exists ayatana-appindicator3-0.1 || pkg-config --exists appindicator3-0.1 ||
  echo "note: no appindicator -> the tray icon stays invisible (the build still works)"

say "frontend"
[ -d node_modules ] || npm install --no-audit --no-fund
npm run build

if [ "$MODE" = "--release" ]; then
  say "rust (release, embedded assets)"
  npm run bundle -- --no-bundle
  BIN="src-tauri/target/release/abicus-desktop"
else
  say "rust (debug)"
  cargo build --manifest-path src-tauri/Cargo.toml
  BIN="src-tauri/target/debug/abicus-desktop"
fi
[ -x "$BIN" ] || { echo "no binary at $BIN"; exit 1; }

# The debug build loads the dev server; the release build carries the assets.
if [ "$MODE" != "--release" ]; then
  say "vite (127.0.0.1:1420)"
  if ! curl -fsS -o /dev/null http://127.0.0.1:1420/ 2>/dev/null; then
    npx vite --port 1420 --strictPort >"$OUT_DIR/vite.log" 2>&1 &
    VITE_PID=$!
    trap '[ -n "${VITE_PID:-}" ] && kill $VITE_PID 2>/dev/null || true' EXIT
    for _ in $(seq 1 30); do
      sleep 1
      curl -fsS -o /dev/null http://127.0.0.1:1420/ 2>/dev/null && break
    done
    curl -fsS -o /dev/null http://127.0.0.1:1420/ || { echo "vite did not start"; cat "$OUT_DIR/vite.log"; exit 1; }
  fi
fi

say "xvfb :$DISPLAY_NUM"
Xvfb "$DISPLAY" -screen 0 1024x800x24 -nolisten tcp +extension GLX +render >"$OUT_DIR/xvfb.log" 2>&1 &
XVFB_PID=$!
trap '[ -n "${APP_PID:-}" ] && kill $APP_PID 2>/dev/null || true; kill $XVFB_PID 2>/dev/null || true; [ -n "${VITE_PID:-}" ] && kill $VITE_PID 2>/dev/null || true' EXIT
sleep 2

# Software GL: Xvfb has no GPU, and WebKitGTK refuses to paint without a working
# renderer. plain X11 keeps the image capturable with ImageMagick.
export WEBKIT_DISABLE_DMABUF_RENDERER=1
export WEBKIT_DISABLE_COMPOSITING_MODE=1
export GDK_BACKEND=x11
export LIBGL_ALWAYS_SOFTWARE=1
export NO_AT_BRIDGE=1
export XDG_RUNTIME_DIR="${XDG_RUNTIME_DIR:-$(mktemp -d)}"

say "launch"
"$BIN" >"$APP_LOG" 2>&1 &
APP_PID=$!

WINDOW=""
for attempt in $(seq 1 40); do
  sleep 1
  if ! kill -0 "$APP_PID" 2>/dev/null; then
    echo "the app exited after ${attempt}s:"
    tail -25 "$APP_LOG"
    exit 1
  fi
  WINDOW=$(xdotool search --name "^Abicus$" 2>/dev/null | head -1 || true)
  if [ -n "$WINDOW" ]; then
    echo "window mapped after ${attempt}s ($WINDOW)"
    break
  fi
done
[ -n "$WINDOW" ] || { echo "no window appeared within 40s"; tail -25 "$APP_LOG"; exit 1; }

sleep 3
import -window "$WINDOW" "$SHOT" 2>/dev/null || { echo "screenshot capture failed"; exit 1; }

say "assert"
GEOMETRY=$(xdotool getwindowgeometry --shell "$WINDOW")
echo "$GEOMETRY" | tr '\n' ' '
echo
COLORS=$(identify -format "%k" "$SHOT")
echo "screenshot: $(identify -format '%wx%h' "$SHOT") px, $COLORS unique colours"

WIDTH=$(echo "$GEOMETRY" | sed -n 's/^WIDTH=//p')
HEIGHT=$(echo "$GEOMETRY" | sed -n 's/^HEIGHT=//p')
FAILED=0
[ "${WIDTH:-0}" -ge 400 ] || { echo "FAIL: window too narrow ($WIDTH)"; FAILED=1; }
[ "${HEIGHT:-0}" -ge 600 ] || { echo "FAIL: window too short ($HEIGHT)"; FAILED=1; }
[ "${COLORS:-0}" -gt 8 ] || { echo "FAIL: window painted nothing ($COLORS colours)"; FAILED=1; }
if grep -qiE "panicked at|segmentation fault" "$APP_LOG"; then
  echo "FAIL: crash in the app log"; grep -iE "panicked at|segmentation fault" -A3 "$APP_LOG"; FAILED=1
fi

say "app log (GTK warnings about appindicator/scale factor are expected in Xvfb)"
tail -5 "$APP_LOG"

[ "$FAILED" -eq 0 ] || exit 1
echo
echo "OK: Linux build renders — $SHOT"
