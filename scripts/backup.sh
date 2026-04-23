#!/usr/bin/env bash
# backup.sh — Backup manual do banco de dados para qualquer ambiente
set -euo pipefail

# ── Uso ────────────────────────────────────────────────────────────────────────
# ./scripts/backup.sh [dev|stg|prod]
# Variáveis opcionais:
#   BACKUP_DIR   — destino dos arquivos (padrão: ./backups)
#   KEEP_DAYS    — dias para retenção; 0 = sem limpeza automática (padrão: 30)
# ───────────────────────────────────────────────────────────────────────────────

ENV="${1:-dev}"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="${BACKUP_DIR:-backups}"
KEEP_DAYS="${KEEP_DAYS:-30}"

# ── Seleciona compose e env ────────────────────────────────────────────────────
case "$ENV" in
  dev)
    COMPOSE_FILE="docker-compose.yml"
    ENV_FILE=".env"
    ;;
  stg)
    COMPOSE_FILE="docker-compose.stg.yml"
    ENV_FILE=".env.staging"
    ;;
  prod)
    COMPOSE_FILE="docker-compose.prod.yml"
    ENV_FILE=".env.production"
    ;;
  *)
    echo "✗ Ambiente inválido: '$ENV'. Use: dev | stg | prod"
    exit 1
    ;;
esac

echo "=== Backup TaskFlow [$ENV] — $TIMESTAMP ==="

# ── Pré-requisitos ─────────────────────────────────────────────────────────────
if [[ ! -f "$COMPOSE_FILE" ]]; then
  echo "✗ Arquivo $COMPOSE_FILE não encontrado."
  exit 1
fi

if [[ -f "$ENV_FILE" ]]; then
  set -a
  # shellcheck disable=SC1090
  source "$ENV_FILE"
  set +a
fi

# Lê configuração do banco com fallbacks
DB_USER="${POSTGRES_USER:-taskflow}"
DB_NAME="${POSTGRES_DB:-taskflow}"

# ── Verifica se o container DB está rodando ────────────────────────────────────
DB_CONTAINER=$(docker compose -f "$COMPOSE_FILE" ps --quiet db 2>/dev/null | head -1 || true)

if [[ -z "$DB_CONTAINER" ]]; then
  echo "✗ Container 'db' não está em execução para o ambiente '$ENV'."
  echo "  Inicie primeiro com: docker compose -f $COMPOSE_FILE up -d db"
  exit 1
fi

# ── Cria diretório de backups ──────────────────────────────────────────────────
mkdir -p "$BACKUP_DIR"

BACKUP_FILE="${BACKUP_DIR}/${ENV}_${TIMESTAMP}.sql.gz"
LATEST_LINK="${BACKUP_DIR}/${ENV}_latest.sql.gz"

echo "→ Conectando ao banco (user=${DB_USER}, db=${DB_NAME})..."

# ── Executa o dump ─────────────────────────────────────────────────────────────
if docker compose -f "$COMPOSE_FILE" exec -T db \
    pg_dump -U "$DB_USER" "$DB_NAME" \
    --no-owner --no-acl --verbose 2>/dev/null \
    | gzip -9 > "$BACKUP_FILE"; then
  SIZE=$(du -sh "$BACKUP_FILE" | cut -f1)
  echo "✓ Backup concluído: $BACKUP_FILE ($SIZE)"
else
  echo "✗ Falha no pg_dump."
  rm -f "$BACKUP_FILE"
  exit 1
fi

# ── Symlink para o backup mais recente ────────────────────────────────────────
ln -sf "$(basename "$BACKUP_FILE")" "$LATEST_LINK"
echo "✓ Symlink atualizado: $LATEST_LINK → $(basename "$BACKUP_FILE")"

# ── Verifica integridade mínima ────────────────────────────────────────────────
LINES=$(zcat "$BACKUP_FILE" | wc -l 2>/dev/null || echo 0)
if [[ "$LINES" -lt 10 ]]; then
  echo "⚠ Aviso: arquivo gerado parece vazio ou muito pequeno ($LINES linhas)."
fi

# ── Limpeza de backups antigos ─────────────────────────────────────────────────
if [[ "$KEEP_DAYS" -gt 0 ]]; then
  REMOVED=$(find "$BACKUP_DIR" -name "${ENV}_*.sql.gz" -type f \
    -mtime +"$KEEP_DAYS" -not -name "${ENV}_latest.sql.gz" | wc -l)
  find "$BACKUP_DIR" -name "${ENV}_*.sql.gz" -type f \
    -mtime +"$KEEP_DAYS" -not -name "${ENV}_latest.sql.gz" -delete 2>/dev/null || true
  if [[ "$REMOVED" -gt 0 ]]; then
    echo "🗑  Removidos $REMOVED backup(s) com mais de $KEEP_DAYS dias."
  fi
fi

# ── Lista os backups existentes ────────────────────────────────────────────────
echo ""
echo "── Backups disponíveis ($ENV) ──────────────────────────────────────────"
find "$BACKUP_DIR" -name "${ENV}_*.sql.gz" -type f -not -name "${ENV}_latest.sql.gz" \
  | sort -r | head -10 \
  | while read -r f; do
      echo "  $(basename "$f")  ($(du -sh "$f" | cut -f1))"
    done
echo ""
echo "✓ Backup finalizado com sucesso."
