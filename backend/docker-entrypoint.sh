set -e

if [ "${RUN_MIGRATIONS:-true}" = "true" ] && [ "$1" != "alembic" ]; then
  echo "[entrypoint] Checking database migrations..."
  alembic current || true
  alembic heads
  alembic upgrade head
fi

exec "$@"
