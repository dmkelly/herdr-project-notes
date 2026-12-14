#!/bin/sh
# Copy the mod into Herdr. A symlink won't do: Herdr doesn't see edits through one.
set -eu
src="$(cd "$(dirname "$0")/.." && pwd)/mods/project-notes"
dest="${HERDR_APP_HOME:-$HOME/.config/herdr-app}/mods/project-notes"
if [ -L "$dest" ]; then rm "$dest"; fi
mkdir -p "$dest"
cp "$src"/*.js "$src"/*.json "$src"/*.svg "$dest"/
herdr-app check "$dest"
