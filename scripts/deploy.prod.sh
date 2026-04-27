#!/usr/bin/env bash
# deploy.prod.sh — Deploy em produção com backup, migrations e rollback automático
set -euo pipefail

COMPOSE_FILE="docker-compose.prod.yml"
ENV_FILE=".env.production"
BACKUP_DIR="backups"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)

echo "=== Deploy Produção [${TIMESTAMP}] ==="

# --- Pré-requisitos ---
if [[ ! -f "$ENV_FILE" ]]; then
  echo "✗ Arquivo $ENV_FILE não encontrado"
  exit 1
fi

export $(grep -v '^#' "$ENV_FILE" | xargs)

mkdir -p "$BACKUP_DIR"

# Salva imagens atuais para rollback
echo "→ Salvando versões atuais para rollback..."
docker compose -f "$COMPOSE_FILE" images --format json > "${BACKUP_DIR}/images_before_${TIMESTAMP}.json" 2>/dev/null || true
PREVIOUS_BACKEND=$(docker compose -f "$COMPOSE_FILE" images backend --format "{{.Tag}}" 2>/dev/null | head -1 || echo "")
PREVIOUS_FRONTEND=$(docker compose -f "$COMPOSE_FILE" images frontend --format "{{.Tag}}" 2>/dev/null | head -1 || echo "")
echo "  Backend anterior:  ${PREVIOUS_BACKEND:-desconhecido}"
echo "  Frontend anterior: ${PREVIOUS_FRONTEND:-desconhecido}"

# --- Backup do banco ---
echo "→ Backup do banco de dados..."
BACKUP_FILE="${BACKUP_DIR}/prod_pre_deploy_${TIMESTAMP}.sql.gz"
if docker compose -f "$COMPOSE_FILE" exec -T db \
    pg_dump -U taskflow taskflow | gzip > "$BACKUP_FILE"; then
  echo "✓ Backup salvo: $BACKUP_FILE ($(du -sh "$BACKUP_FILE" | cut -f1))"
else
  echo "✗ Falha no backup — abortando deploy"
  exit 1
fi

# --- Pull das novas imagens ---
echo "→ Pull das novas imagens..."
docker compose -f "$COMPOSE_FILE" pull

# --- Migrations ---
echo "→ Rodando migrations..."
docker compose -f "$COMPOSE_FILE" run --rm backend alembic upgrade head

# --- Deploy gracioso ---
echo "→ Reiniciando backend (graceful shutdown 60s)..."
docker compose -f "$COMPOSE_FILE" stop --timeout 60 backend
docker compose -f "$COMPOSE_FILE" up -d --no-deps backend

echo "→ Aguardando backend..."
for i in $(seq 1 40); do
  if curl -sf http://localhost:8090/health > /dev/null 2>&1; then
    echo "✓ Backend pronto"
    break
  fi
  [[ $i -eq 40 ]] && {
    echo "✗ Timeout — iniciando rollback automático"
    bash "$(dirname "$0")/rollback.sh" prod
    exit 1
  }
  sleep 3
done

echo "→ Reiniciando frontend..."
docker compose -f "$COMPOSE_FILE" stop --timeout 30 frontend
docker compose -f "$COMPOSE_FILE" up -d --no-deps frontend

# --- Smoke tests ---
echo "→ Smoke tests..."
SMOKE_FAILED=0
smoke() {
  local desc="$1" url="$2" expected="${3:-200}"
  code=$(curl -so /dev/null -w "%{http_code}" --max-time 10 "$url")
  if [[ "$code" == "$expected" ]]; then
    echo "  ✓ $desc ($code)"
  else
    echo "  ✗ $desc — esperado $expected, recebeu $code"
    SMOKE_FAILED=$((SMOKE_FAILED + 1))
  fi
}

smoke "Health endpoint"     "http://localhost:8090/health"
smoke "API docs"            "http://localhost:8090/docs"
smoke "Frontend"            "http://localhost:3200"

if [[ $SMOKE_FAILED -gt 0 ]]; then
  echo "✗ $SMOKE_FAILED smoke test(s) falharam — iniciando rollback"
  bash "$(dirname "$0")/rollback.sh" prod
  exit 1
fi

echo "→ Limpando imagens antigas..."
docker image prune -f

echo
echo "✓ Deploy produção concluído com sucesso [${TIMESTAMP}]"
bash "$(dirname "$0")/health-check.sh" prod
