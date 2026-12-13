#!/usr/bin/env bash
set -euo pipefail

TARGET="${1:-codex}"
PROJECT_DIR="${2:-}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SRC_SKILLS="$SCRIPT_DIR/skills"

case "$TARGET" in
  codex)
    DST_ROOT="${CODEX_HOME:-$HOME/.codex}/skills"
    ;;
  claude)
    DST_ROOT="$HOME/.claude/skills"
    ;;
  antigravity)
    DST_ROOT="$HOME/.gemini/antigravity/skills"
    ;;
  project)
    if [[ -z "$PROJECT_DIR" ]]; then
      echo "Usage: ./install-macos.sh project /path/to/workspace" >&2
      exit 1
    fi
    DST_ROOT="$PROJECT_DIR/.agents/skills"
    ;;
  *)
    echo "Unknown target: $TARGET (use codex | claude | antigravity | project)" >&2
    exit 1
    ;;
esac

mkdir -p "$DST_ROOT"
for dir in "$SRC_SKILLS"/*/; do
  name="$(basename "$dir")"
  rm -rf "$DST_ROOT/$name"
  cp -R "$dir" "$DST_ROOT/$name"
  echo "Installed: $name -> $DST_ROOT/$name"
done

echo ""
echo "Done! Start a new chat in your AI client to load the installed skills."
