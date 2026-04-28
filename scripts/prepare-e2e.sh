#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
FRONTEND_DIR="$ROOT_DIR/frontend"

DATABASE_URL="${DATABASE_URL:-sqlite:///./taskflow.db}"
SEED_PASSWORD="${SEED_PASSWORD:-Taskflow123!}"
DEFAULT_ADMIN_EMAIL="${DEFAULT_ADMIN_EMAIL:-salexcarvalho@gmail.com}"
PLAYWRIGHT_BROWSER="${PLAYWRIGHT_BROWSER:-chromium}"

echo "==> Preparando banco local para E2E"

cd "$ROOT_DIR"

if docker compose ps backend --status running >/dev/null 2>&1; then
  echo "Usando backend Docker ativo em Postgres."
  docker compose exec -T backend sh -lc "cd /app && alembic upgrade head"
  docker compose exec -T backend sh -lc "cd /app && PYTHONPATH=. python scripts/seed_test_data.py --reset --password '$SEED_PASSWORD'"
else
  echo "Backend Docker não encontrado. Usando fallback local com SQLite."
  cd "$BACKEND_DIR"

  if [[ ! -f "venv/bin/activate" ]]; then
    echo "venv não encontrado em backend/venv. Crie o ambiente e instale os requisitos antes de rodar este script." >&2
    exit 1
  fi

  source venv/bin/activate

  DATABASE_URL="$DATABASE_URL" alembic upgrade head
  PYTHONPATH=. DATABASE_URL="$DATABASE_URL" python scripts/seed_test_data.py --reset --password "$SEED_PASSWORD"
fi

echo
echo "==> Garantindo dependências do frontend"

cd "$FRONTEND_DIR"

if [[ ! -d node_modules ]]; then
  npm install
fi

npx playwright install "$PLAYWRIGHT_BROWSER"

echo
echo "Ambiente E2E pronto."
echo "Credenciais seedadas principais:"
echo "  owner: owner@acme.com / $SEED_PASSWORD"
echo "  bootstrap admin: $DEFAULT_ADMIN_EMAIL / $SEED_PASSWORD"
echo
echo "Para rodar a suíte completa:"
echo "  cd frontend && npm run test:e2e"