#!/usr/bin/env bash
# rollback.sh — Reverts TaskFlow to the previous Docker image tag
# Usage: ./scripts/rollback.sh [dev|stg|prod] [image_tag]
#   image_tag: optional specific tag (e.g. v1.2.3 or sha-abc1234)
#              defaults to the "previous" image pinned in .rollback_state

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
STATE_FILE="${ROOT_DIR}/.rollback_state"

RED='\033[0;31m'; YELLOW='\033[1;33m'; GREEN='\033[0;32m'
CYAN='\033[0;36m'; BOLD='\033[1m'; RESET='\033[0m'

log()    { echo -e "${CYAN}[$(date '+%H:%M:%S')]${RESET} $*"; }
success(){ echo -e "${GREEN}✔ $*${RESET}"; }
warn()   { echo -e "${YELLOW}⚠ $*${RESET}"; }
error()  { echo -e "${RED}✖ $*${RESET}" >&2; exit 1; }

usage() {
  echo -e "${BOLD}Usage:${RESET}"
  echo "  $0 [dev|stg|prod] [image_tag]"
  echo ""
  echo "  env       Target environment (default: dev)"
  echo "  image_tag Docker image tag to roll back to (default: read from .rollback_state)"
  echo ""
  echo "  Examples:"
  echo "    $0 prod                # rollback prod to tag saved in .rollback_state"
  echo "    $0 prod v1.4.2         # rollback prod to explicit tag"
  echo "    $0 stg sha-abc1234     # rollback staging to specific commit SHA"
  exit 0
}

# ── Args ──────────────────────────────────────────────────────────────────────
ENV="${1:-dev}"
EXPLICIT_TAG="${2:-}"

[[ "${ENV}" =~ ^(dev|stg|prod)$ ]] || { usage; }

case "${ENV}" in
  dev)  COMPOSE_FILE="${ROOT_DIR}/docker-compose.yml" ;;
  stg)  COMPOSE_FILE="${ROOT_DIR}/docker-compose.stg.yml" ;;
  prod) COMPOSE_FILE="${ROOT_DIR}/docker-compose.prod.yml" ;;
esac

[[ -f "${COMPOSE_FILE}" ]] || error "Compose file not found: ${COMPOSE_FILE}"

# ── Determine rollback tag ─────────────────────────────────────────────────────
if [[ -n "${EXPLICIT_TAG}" ]]; then
  ROLLBACK_TAG="${EXPLICIT_TAG}"
  log "Using explicit rollback tag: ${ROLLBACK_TAG}"
elif [[ -f "${STATE_FILE}" ]]; then
  # shellcheck disable=SC1090
  source "${STATE_FILE}"
  ROLLBACK_TAG="${PREVIOUS_TAG:-}"
  [[ -n "${ROLLBACK_TAG}" ]] || error "No previous tag found in ${STATE_FILE}. Pass an explicit tag."
  log "Rollback tag from state file: ${ROLLBACK_TAG}"
else
  error "No .rollback_state file and no explicit tag provided.\nRun with an explicit tag: $0 ${ENV} <tag>"
fi

# ── Current running tag (for state update) ────────────────────────────────────
CURRENT_TAG=$(docker compose -f "${COMPOSE_FILE}" ps --format json 2>/dev/null \
  | python3 -c "
import sys, json
data = sys.stdin.read().strip()
if not data: print('unknown'); exit()
try:
    items = json.loads(data)
    if isinstance(items, dict): items = [items]
    for item in items:
        img = item.get('Image','')
        if ':' in img:
            print(img.split(':')[-1]); exit()
    print('unknown')
except Exception:
    print('unknown')
" 2>/dev/null || echo "unknown")

log "Current tag: ${CURRENT_TAG}"
log "Rolling back to: ${ROLLBACK_TAG}"

# ── Registry prefix ────────────────────────────────────────────────────────────
REGISTRY="${REGISTRY:-ghcr.io/$(git -C "${ROOT_DIR}" remote get-url origin 2>/dev/null \
  | sed 's|.*github.com[:/]||;s|\.git$||' | tr '[:upper:]' '[:lower:]' || echo 'owner/taskflow')}"

BACKEND_IMAGE="${REGISTRY}-backend:${ROLLBACK_TAG}"
FRONTEND_IMAGE="${REGISTRY}-frontend:${ROLLBACK_TAG}"

echo ""
echo -e "${BOLD}╔══════════════════════════════════════════╗${RESET}"
echo -e "${BOLD}║         TaskFlow Rollback                ║${RESET}"
echo -e "${BOLD}╚══════════════════════════════════════════╝${RESET}"
echo ""
echo -e "  Environment : ${BOLD}${ENV}${RESET}"
echo -e "  Compose     : ${COMPOSE_FILE}"
echo -e "  Backend     : ${BACKEND_IMAGE}"
echo -e "  Frontend    : ${FRONTEND_IMAGE}"
echo ""

read -r -p "Proceed with rollback? [y/N] " CONFIRM
[[ "${CONFIRM}" =~ ^[Yy]$ ]] || { warn "Rollback cancelled."; exit 0; }

# ── Pull rollback images ───────────────────────────────────────────────────────
log "Pulling rollback images…"
docker pull "${BACKEND_IMAGE}"  || error "Failed to pull ${BACKEND_IMAGE}"
docker pull "${FRONTEND_IMAGE}" || error "Failed to pull ${FRONTEND_IMAGE}"

# ── Export TAG so compose can use it ──────────────────────────────────────────
export IMAGE_TAG="${ROLLBACK_TAG}"

# ── Rolling restart (prod: scale-up → drain → scale-down old) ─────────────────
log "Stopping services…"
docker compose -f "${COMPOSE_FILE}" stop backend frontend

log "Restarting with rollback images…"
docker compose -f "${COMPOSE_FILE}" up -d --no-deps backend frontend

# ── Health check ──────────────────────────────────────────────────────────────
log "Waiting for health check…"
HEALTH_URL="${HEALTH_URL:-http://localhost:8090/health}"
MAX_RETRIES=20
RETRY=0
until curl -sf "${HEALTH_URL}" > /dev/null 2>&1; do
  RETRY=$((RETRY + 1))
  [[ ${RETRY} -ge ${MAX_RETRIES} ]] && error "Health check failed after rollback to ${ROLLBACK_TAG}"
  sleep 3
done
success "Health check passed."

# ── Update rollback state ──────────────────────────────────────────────────────
log "Updating rollback state…"
cat > "${STATE_FILE}" <<EOF
# Auto-generated by rollback.sh — do not edit manually
PREVIOUS_TAG="${CURRENT_TAG}"
CURRENT_TAG="${ROLLBACK_TAG}"
LAST_ROLLBACK="$(date -u '+%Y-%m-%dT%H:%M:%SZ')"
ENV="${ENV}"
EOF

echo ""
success "Rollback to ${ROLLBACK_TAG} complete on ${ENV}."
log  "Previous tag (${CURRENT_TAG}) saved to ${STATE_FILE} for future rollback."
