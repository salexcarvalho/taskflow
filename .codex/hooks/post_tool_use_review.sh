#!/usr/bin/env bash
set -euo pipefail

PROJECT_ROOT=$(git rev-parse --show-toplevel 2>/dev/null || pwd)

mapfile -t TRACKED_FILES < <(git -C "$PROJECT_ROOT" diff --name-only --diff-filter=ACMRTUXB --relative HEAD 2>/dev/null || true)
mapfile -t UNTRACKED_FILES < <(git -C "$PROJECT_ROOT" ls-files --others --exclude-standard 2>/dev/null || true)

declare -A SEEN=()
FILES=()
for file in "${TRACKED_FILES[@]}" "${UNTRACKED_FILES[@]}"; do
  [[ -n "$file" ]] || continue
  [[ -f "$PROJECT_ROOT/$file" ]] || continue
  [[ -n "${SEEN[$file]:-}" ]] && continue
  SEEN[$file]=1
  FILES+=("$file")
done

ERRORS=()
for file in "${FILES[@]}"; do
  full_path="$PROJECT_ROOT/$file"
  case "$file" in
    *.sh|*.bash|*.zsh)
      output=$(bash -n "$full_path" 2>&1 || true)
      [[ -z "$output" ]] || ERRORS+=("$file: ${output%%$'\n'*}")
      ;;
    *.json)
      python3 -m json.tool "$full_path" >/dev/null 2>&1 || ERRORS+=("$file: invalid JSON")
      ;;
    *.py)
      output=$(python3 -m py_compile "$full_path" 2>&1 || true)
      [[ -z "$output" ]] || ERRORS+=("$file: ${output%%$'\n'*}")
      ;;
  esac
done

if (( ${#ERRORS[@]} > 0 )); then
  ERROR_TEXT=$(printf 'Post-tool validation failed:\n'; printf -- '- %s\n' "${ERRORS[@]}")
  python3 - <<'PY' "$ERROR_TEXT"
import json
import sys

print(json.dumps({"decision": "block", "reason": sys.argv[1]}))
PY
fi