#!/usr/bin/env bash
# Builds the no-installer, single-directory Linux package.
#
#   scripts/package-portable.sh 1.0.0
#
# Prerequisite: `cargo build --release` produced src-tauri/target/release/abicus-desktop.
# Output: dist/artifacts/abicus-desktop_<version>_linux-x64_portable.tar.gz
#
# The tarball carries the binary and the licence files only: WebKitGTK is a
# system library and cannot be bundled the way the AppImage does it.
set -euo pipefail

VERSION=${1:?usage: scripts/package-portable.sh <version>}
ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
BIN=${BIN:-$ROOT/src-tauri/target/release/abicus-desktop}
OUT_DIR=${OUT_DIR:-$ROOT/dist/artifacts}

[ -x "$BIN" ] || { echo "release binary not found at $BIN (run 'npx tauri build' or cargo build --release)" >&2; exit 1; }

NAME="abicus-desktop_${VERSION}_linux-x64_portable"
STAGE=$(mktemp -d)
trap 'rm -rf "$STAGE"' EXIT
mkdir -p "$OUT_DIR" "$STAGE/$NAME"

cp "$BIN" "$STAGE/$NAME/abicus-desktop"
for extra in LICENSE NOTICE.md; do
  [ -f "$ROOT/$extra" ] && cp "$ROOT/$extra" "$STAGE/$NAME/$extra"
done

cat >"$STAGE/$NAME/README.txt" <<EOF
Abicus Desktop $VERSION — Linux x64 (portable)

1. Run ./abicus-desktop. The binary needs the GTK 3 and WebKitGTK 4.1 runtime
   libraries that Tauri uses:
     Debian/Ubuntu: sudo apt install libwebkit2gtk-4.1-0 libgtk-3-0
     Fedora:        sudo dnf install webkit2gtk4.1 gtk3
     Arch:          sudo pacman -S webkit2gtk-4.1 gtk3
   The tray icon additionally needs libayatana-appindicator3 (or libappindicator3).
2. Nothing is installed; delete the folder to remove the app.

Settings and window state live in ~/.config/fi.abicus.desktop.

The .deb/.rpm packages and the AppImage on the release page install and bundle
the runtime for you; this tarball is for people who manage their own libraries.
EOF

ARCHIVE="$OUT_DIR/$NAME.tar.gz"
tar -C "$STAGE" -czf "$ARCHIVE" "$NAME"

echo "portable package: $ARCHIVE"
du -h "$ARCHIVE" | awk '{print "size: " $1}'
