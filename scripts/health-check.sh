#!/usr/bin/env bash
# health-check.sh — Verifica saúde de todos os serviços TaskFlow
set -euo pipefail

ENV="${1:-dev}"
BACKEND_PORT=8090
FRONTEND_PORT=3200

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

ok()   { echo -e "${GREEN}✓${NC} $*"; }
fail() { echo -e "${RED}✗${NC} $*"; }
warn() { echo -e "${YELLOW}⚠${NC} $*"; }

check_http() {
  local name="$1" url="$2"
  if curl -sf --max-time 5 "$url" > /dev/null 2>&1; then
    ok "$name: $url"
  else
    fail "$name: $url"
    ERRORS=$((ERRORS + 1))
  fi
}

ERRORS=0

echo "=== TaskFlow Health Check [env: $ENV] ==="
echo

echo "--- Docker containers ---"
COMPOSE_FILE="docker-compose.yml"
[[ "$ENV" == "stg" ]] && COMPOSE_FILE="docker-compose.stg.yml"
[[ "$ENV" == "prod" ]] && COMPOSE_FILE="docker-compose.prod.yml"
ENV_FILE=""
[[ "$ENV" == "stg" && -f ".env.staging" ]] && ENV_FILE="--env-file .env.staging"
[[ "$ENV" == "prod" && -f ".env.production" ]] && ENV_FILE="--env-file .env.production"
if [[ -n "$ENV_FILE" ]]; then
  set -a
  # shellcheck disable=SC1090
  source "${ENV_FILE#--env-file }"
  set +a
fi
COMPOSE=(docker compose)
if [[ -n "$ENV_FILE" ]]; then
  COMPOSE=(docker compose $ENV_FILE)
fi

if "${COMPOSE[@]}" -f "$COMPOSE_FILE" ps --status running | grep -q "taskflow"; then
  ok "Containers rodando"
  "${COMPOSE[@]}" -f "$COMPOSE_FILE" ps --format "table {{.Name}}\t{{.Status}}"
else
  warn "Nenhum container TaskFlow encontrado"
fi

echo
echo "--- Endpoints ---"
check_http "Backend health"  "http://localhost:${BACKEND_PORT}/health"
check_http "Backend docs"    "http://localhost:${BACKEND_PORT}/docs"
check_http "Frontend"        "http://localhost:${FRONTEND_PORT}"

echo
echo "--- Banco de dados ---"
DB_USER="${DB_USER:-taskflow}"
DB_NAME="${DB_NAME:-taskflow}"
if "${COMPOSE[@]}" -f "$COMPOSE_FILE" exec -T postgres pg_isready -U "$DB_USER" -d "$DB_NAME" > /dev/null 2>&1; then
  ok "PostgreSQL pronto"
else
  fail "PostgreSQL não responde"
  ERRORS=$((ERRORS + 1))
fi

echo
echo "--- Redis ---"
if "${COMPOSE[@]}" -f "$COMPOSE_FILE" exec -T redis redis-cli ping > /dev/null 2>&1; then
  ok "Redis pronto"
else
  warn "Redis não encontrado (opcional)"
fi

echo
if [[ $ERRORS -eq 0 ]]; then
  echo -e "${GREEN}Todos os checks passaram!${NC}"
else
  echo -e "${RED}${ERRORS} check(s) falharam.${NC}"
  exit 1
fi
