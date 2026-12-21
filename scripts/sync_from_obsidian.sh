#!/usr/bin/env bash
set -euo pipefail

# One-way allowlist sync from a dedicated PUBLIC folder inside Obsidian -> Quartz content/
# Guarantees personal profile / work / private Obsidian folders are NEVER synced.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
DEFAULT_SRC="/Users/alusi/Library/Mobile Documents/iCloud~md~obsidian/Documents/myobsidian/知识图谱"
SRC_DIR="${1:-$DEFAULT_SRC}"
DEST_DIR="$REPO_DIR/content"

if [ ! -d "$SRC_DIR" ]; then
  echo "Source directory not found: $SRC_DIR" >&2
  echo "Tip: To enable Obsidian linkage, copy $DEST_DIR into your vault as '知识图谱' first:" >&2
  echo "  mkdir -p \"$DEFAULT_SRC\" && rsync -av \"$DEST_DIR/\" \"$DEFAULT_SRC/\"" >&2
  exit 1
fi

# Safety guard: refuse to sync the entire Obsidian vault root
if [ -f "$SRC_DIR/关于我.md" ] || [ -d "$SRC_DIR/.obsidian" ]; then
  echo "ERROR: Refusing to sync vault root ($SRC_DIR). Only point to the dedicated public subfolder!" >&2
  exit 1
fi

echo "Syncing public atlas notes from:"
echo "  SRC : $SRC_DIR"
echo "  DEST: $DEST_DIR"

rsync -av --delete \
  --exclude '.DS_Store' \
  --exclude '.git' \
  --exclude '.obsidian' \
  --exclude '*conflicted copy*' \
  --exclude 'private/' \
  --exclude 'templates/' \
  "$SRC_DIR/" "$DEST_DIR/"

echo "Done. Review changes with: git -C \"$REPO_DIR\" status"
