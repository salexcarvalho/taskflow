#!/usr/bin/env bash
set -euo pipefail

INPUT=$(cat)
json_get() {
  local expr="$1"
  printf '%s' "$INPUT" | python3 -c "$expr" 2>/dev/null || true
}

TOOL_NAME=$(json_get "import json,sys; print(json.load(sys.stdin).get('tool_name', ''))")
COMMAND=$(json_get "import json,sys; print(json.load(sys.stdin).get('tool_input', {}).get('command', ''))")
LOWER_COMMAND=$(printf '%s' "$COMMAND" | tr '[:upper:]' '[:lower:]')

if [[ "$TOOL_NAME" != "Bash" || -z "$LOWER_COMMAND" ]]; then
  exit 0
fi

block() {
  local reason="$1"
  printf '%s\n' "{\"decision\":\"block\",\"reason\":\"$reason\"}"
}

if [[ "$LOWER_COMMAND" == *"rm -rf"* ]] \
  || [[ "$LOWER_COMMAND" == *"git reset --hard"* ]] \
  || [[ "$LOWER_COMMAND" == *"git checkout --"* ]] \
  || [[ "$LOWER_COMMAND" == *"git clean -fd"* ]] \
  || [[ "$LOWER_COMMAND" == *"mkfs"* ]] \
  || [[ "$LOWER_COMMAND" == *"dd if="* ]]; then
  block "Blocked by repository guardrail: destructive shell command detected."
  exit 0
fi

if [[ "$LOWER_COMMAND" == *"alembic upgrade"* ]] \
  || [[ "$LOWER_COMMAND" == *"alembic downgrade"* ]] \
  || [[ "$LOWER_COMMAND" == *"alembic revision"* ]] \
  || [[ "$LOWER_COMMAND" == *"--reset"* && "$LOWER_COMMAND" == *"seed_"* ]] \
  || [[ "$LOWER_COMMAND" == *"./deploy.sh"* ]] \
  || [[ "$LOWER_COMMAND" == *"scripts/deploy."* ]] \
  || [[ "$LOWER_COMMAND" == *"rollback.sh"* ]]; then
  block "Blocked by repository policy: migrations, reset flows, and deploy scripts require explicit human confirmation outside the automatic hook path."
  exit 0
fi

exit 0