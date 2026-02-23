#!/usr/bin/env bash
set -euo pipefail

UUID="ai-ticket-report@vladddanyliuk.github.io"
SRC_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEST_DIR="$HOME/.local/share/gnome-shell/extensions/$UUID"

echo "Installing extension: $UUID"
echo "Source: $SRC_DIR"
echo "Destination: $DEST_DIR"

mkdir -p "$(dirname "$DEST_DIR")"

if [[ -d "$DEST_DIR" ]]; then
  echo "Removing old extension copy..."
  rm -rf "$DEST_DIR"
fi

mkdir -p "$DEST_DIR"

echo "Copying files..."
cp -a "$SRC_DIR"/. "$DEST_DIR"/

echo "Compiling GSettings schema..."
glib-compile-schemas "$DEST_DIR/schemas"

echo "Done."
echo
echo "Next steps:"
echo "1) Log out and log back in (Wayland) to refresh GNOME Shell extension discovery"
echo "2) Enable: gnome-extensions enable $UUID"
echo "3) Preferences: gnome-extensions prefs $UUID"
