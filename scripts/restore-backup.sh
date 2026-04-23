#!/usr/bin/env bash
# restore-backup.sh — Restore a PostgreSQL backup into a TaskFlow environment
# Usage: ./scripts/restore-backup.sh <env> <backup-file.sql.gz>
#   env  : dev | staging | prod
#   backup-file : path to a .sql.gz file produced by backup.sh

set -euo pipefail

ENV="${1:-}"
BACKUP_FILE="${2:-}"

# ── helpers ──────────────────────────────────────────────────────────────────
RED='\033[0;31m'; YELLOW='\033[1;33m'; GREEN='\033[0;32m'; NC='\033[0m'
info()  { echo -e "${GREEN}[INFO]${NC}  $*"; }
warn()  { echo -e "${YELLOW}[WARN]${NC}  $*"; }
error() { echo -e "${RED}[ERROR]${NC} $*" >&2; }
die()   { error "$*"; exit 1; }

# ── validation ────────────────────────────────────────────────────────────────
[[ -z "$ENV" ]]         && die "Usage: $0 <env> <backup-file.sql.gz>  (env = dev|staging|prod)"
[[ -z "$BACKUP_FILE" ]] && die "Usage: $0 <env> <backup-file.sql.gz>"
[[ ! -f "$BACKUP_FILE" ]] && die "Backup file not found: $BACKUP_FILE"

case "$ENV" in
  dev)     COMPOSE_FILE="docker-compose.yml";     ENV_FILE=".env" ;;
  staging) COMPOSE_FILE="docker-compose.stg.yml"; ENV_FILE=".env.staging" ;;
  prod)    COMPOSE_FILE="docker-compose.prod.yml"; ENV_FILE=".env.production" ;;
  *) die "Unknown environment '$ENV'. Use: dev | staging | prod" ;;
esac

# ── prod confirmation ─────────────────────────────────────────────────────────
if [[ "$ENV" == "prod" ]]; then
  warn "⚠️  You are about to RESTORE a backup into PRODUCTION."
  warn "This will DROP and recreate the taskflow database."
  echo ""
  read -rp "Type 'restore-prod' to confirm: " CONFIRM
  [[ "$CONFIRM" != "restore-prod" ]] && die "Aborted."
fi

# ── resolve paths ─────────────────────────────────────────────────────────────
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

[[ ! -f "$PROJECT_ROOT/$COMPOSE_FILE" ]]  && die "Compose file not found: $PROJECT_ROOT/$COMPOSE_FILE"
[[ ! -f "$PROJECT_ROOT/$ENV_FILE" ]]      && die "Env file not found: $PROJECT_ROOT/$ENV_FILE"

BACKUP_ABS="$(cd "$(dirname "$BACKUP_FILE")" && pwd)/$(basename "$BACKUP_FILE")"
info "Restoring $BACKUP_ABS → [$ENV]"

cd "$PROJECT_ROOT"

# ── load env ──────────────────────────────────────────────────────────────────
set -o allexport
# shellcheck disable=SC1090
source "$ENV_FILE"
set +o allexport

DB_USER="${POSTGRES_USER:-taskflow}"
DB_NAME="${POSTGRES_DB:-taskflow}"

COMPOSE="docker compose -f $COMPOSE_FILE --env-file $ENV_FILE"

# ── stop app containers (keep db running) ────────────────────────────────────
info "Stopping backend and frontend containers..."
$COMPOSE stop backend frontend 2>/dev/null || true

# ── drop & recreate database ──────────────────────────────────────────────────
info "Dropping database '$DB_NAME'..."
$COMPOSE exec -T db psql -U "$DB_USER" -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='$DB_NAME' AND pid <> pg_backend_pid();" postgres || true
$COMPOSE exec -T db psql -U "$DB_USER" -c "DROP DATABASE IF EXISTS $DB_NAME;" postgres
$COMPOSE exec -T db psql -U "$DB_USER" -c "CREATE DATABASE $DB_NAME OWNER $DB_USER;" postgres
info "Database '$DB_NAME' recreated."

# ── restore ───────────────────────────────────────────────────────────────────
info "Restoring backup (this may take a while)..."
gunzip -c "$BACKUP_ABS" | $COMPOSE exec -T db psql -U "$DB_USER" -d "$DB_NAME"
info "Restore complete."

# ── run migrations to ensure schema is current ───────────────────────────────
info "Running Alembic migrations..."
$COMPOSE start backend
sleep 5
$COMPOSE exec -T backend alembic upgrade head
info "Migrations applied."

# ── start frontend ────────────────────────────────────────────────────────────
info "Starting frontend..."
$COMPOSE start frontend

# ── health check ─────────────────────────────────────────────────────────────
HEALTH_SCRIPT="$SCRIPT_DIR/health-check.sh"
if [[ -x "$HEALTH_SCRIPT" ]]; then
  info "Running health check..."
  "$HEALTH_SCRIPT" "$ENV" || warn "Health check reported issues — verify manually."
else
  warn "health-check.sh not found; skipping."
fi

echo ""
info "✅ Restore of [$ENV] complete from: $BACKUP_ABS"
