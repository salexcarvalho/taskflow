---
name: sql-migration
description: Use when designing schema changes, Alembic revisions, backfills, tenant-safe data migrations, or compatibility reviews between SQLite and PostgreSQL.
---

# SQL Migration

## Workflow

1. Confirmar necessidade real de schema change.
2. Mapear impacto em SQLite dev e PostgreSQL deploy.
3. Definir rollout seguro, backfill e reversao.
4. Nao executar migration sem confirmacao humana.
5. Atualizar docs, specs e testes de persistencia.
