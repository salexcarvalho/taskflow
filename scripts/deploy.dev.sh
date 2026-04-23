#!/usr/bin/env bash
# deploy.dev.sh — Sobe ambiente de desenvolvimento local
set -euo pipefail

COMPOSE_FILE="docker-compose.yml"

echo "=== Deploy Dev (local) ==="

# Carrega .env se existir
[[ -f .env ]] && export $(grep -v '^#' .env | xargs)

echo "→ Build das imagens..."
docker compose -f "$COMPOSE_FILE" build --parallel

echo "→ Rodando migrations..."
docker compose -f "$COMPOSE_FILE" run --rm backend alembic upgrade head

echo "→ Subindo serviços..."
docker compose -f "$COMPOSE_FILE" up -d

echo "→ Aguardando backend ficar pronto..."
for i in $(seq 1 30); do
  if curl -sf http://localhost:8090/health > /dev/null 2>&1; then
    echo "✓ Backend pronto"
    break
  fi
  [[ $i -eq 30 ]] && { echo "✗ Timeout aguardando backend"; exit 1; }
  sleep 2
done

echo
echo "✓ Ambiente dev rodando:"
echo "  Backend:  http://localhost:8090"
echo "  Docs:     http://localhost:8090/docs"
echo "  Frontend: http://localhost:3200"
