#!/usr/bin/env bash
# deploy.stg.sh — Deploy em staging
set -euo pipefail

COMPOSE_FILE="docker-compose.stg.yml"
ENV_FILE=".env.staging"
COMPOSE=(docker compose --env-file "$ENV_FILE" -f "$COMPOSE_FILE")

echo "=== Deploy Staging ==="

if [[ ! -f "$ENV_FILE" ]]; then
  echo "✗ Arquivo $ENV_FILE não encontrado"
  exit 1
fi

set -a
source "$ENV_FILE"
set +a

mkdir -p backups

echo "→ Pull das imagens mais recentes..."
"${COMPOSE[@]}" pull

echo "→ Backup do banco antes do deploy..."
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
"${COMPOSE[@]}" exec -T postgres \
  pg_dump -U "${DB_USER:-taskflow}" "${DB_NAME:-taskflow}" | gzip > "backups/stg_pre_deploy_${TIMESTAMP}.sql.gz" || \
  echo "⚠ Backup falhou ou banco não disponível, continuando..."

echo "→ Rodando migrations..."
"${COMPOSE[@]}" run --rm backend alembic upgrade head

echo "→ Reiniciando serviços com zero-downtime..."
"${COMPOSE[@]}" up -d --no-deps --scale backend=2 backend
sleep 10
"${COMPOSE[@]}" up -d --no-deps backend
"${COMPOSE[@]}" up -d --no-deps frontend

echo "→ Aguardando health check..."
for i in $(seq 1 30); do
  if curl -sf http://localhost:8090/health > /dev/null 2>&1; then
    echo "✓ Backend pronto"
    break
  fi
  [[ $i -eq 30 ]] && { echo "✗ Timeout no health check"; exit 1; }
  sleep 3
done

echo "→ Limpando imagens antigas..."
docker image prune -f

echo
echo "✓ Staging deploy concluído"
bash "$(dirname "$0")/health-check.sh" stg
