#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
COMPOSE_FILE="${COMPOSE_FILE:-$ROOT_DIR/docker-compose.yml}"
DB_SERVICE="${DB_SERVICE:-postgres}"
BACKEND_SERVICE="${BACKEND_SERVICE:-backend}"
SEED_PASSWORD="${SEED_PASSWORD:-Taskflow123!}"

cd "$ROOT_DIR"

echo "==> Subindo PostgreSQL e backend para validação"
docker compose -f "$COMPOSE_FILE" up -d "$DB_SERVICE" "$BACKEND_SERVICE"

echo "==> Aplicando migrations no PostgreSQL"
docker compose -f "$COMPOSE_FILE" exec -T "$BACKEND_SERVICE" sh -lc "cd /app && alembic upgrade head"

echo "==> Recriando seed técnico"
docker compose -f "$COMPOSE_FILE" exec -T "$BACKEND_SERVICE" sh -lc "cd /app && PYTHONPATH=. python scripts/seed_test_data.py --reset --password '$SEED_PASSWORD'"

echo "==> Rodando subset crítico contra PostgreSQL"
docker compose -f "$COMPOSE_FILE" exec -T "$BACKEND_SERVICE" sh -lc "cd /app && pytest tests/test_billing_stripe_webhook.py tests/test_ai_entitlements_cache.py tests/test_multi_tenant_integration.py"

echo "Validação PostgreSQL concluída."
