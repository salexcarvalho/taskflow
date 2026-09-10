# Shared AI Context — Codex

Este arquivo é o ponto de entrada para agentes Codex neste projeto. Leia antes de qualquer tarefa.

## Project Summary

**TaskFlow** — SaaS multi-tenant de gestão de tarefas com foco em execução, governança e IA aplicada.

- Backend: Python 3, FastAPI, SQLAlchemy 2, Alembic, Pydantic
- Frontend: React 18, Vite, Tailwind CSS, TanStack Query
- Banco: SQLite (dev) / PostgreSQL (prod)
- Infra: Docker Compose, GitHub Actions, Nginx
- Integrações críticas: JWT, RBAC, MCP, Stripe (parcial), OpenRouter (IA), MinIO/S3

## Important Rules

1. Toda entidade core deve ter `workspace_id` — nunca remova ou ignore esse campo.
2. Permissões sempre verificadas via `authorization_service.require_permission` no backend.
3. Nunca exponha secrets, tokens ou credenciais em código, docs ou saídas.
4. Confirme com humano antes de migrations, resets, seeds destrutivos e deploys.
5. Prefira mudanças pequenas e reversíveis a reescritas grandes.
6. Preserve separação `backend/` e `frontend/` — não misture responsabilidades.
7. Atualize `results/` ao concluir tarefas relevantes.
8. Atualize `sessions/` ao iniciar sessões de trabalho relevantes.

## Known Constraints

- SQLite em desenvolvimento pode mascarar bugs de tipagem que só aparecem com PostgreSQL.
- Worker de notificações incompleto — a infraestrutura de outbox existe mas o dispatch não está finalizado.
- Billing/Stripe possui checkout, portal, webhook com assinatura e idempotencia, mas ainda depende de validacao operacional em ambiente.
- O CI nao executa Playwright hoje; apenas backend, frontend e smoke Docker.

## Known Risks

Ver `.ai/risks.md` para lista completa. Destaques:

- Tenant leak se queries não filtrarem por `workspace_id`
- Bypass RBAC em endpoints sem `require_permission`
- Seeds com credenciais padrao (`Taskflow123!`) nao podem chegar a producao

## Current Architecture

```
backend/app/
  routers/    → HTTP handlers
  services/   → regras de negócio
  models/     → ORM SQLAlchemy
  schemas/    → Pydantic request/response
  mcp/        → MCP server (SSE + HTTP)

frontend/src/
  pages/      → React pages
  components/ → componentes reutilizáveis
  hooks/      → custom React hooks
  api/        → clientes Axios + TanStack Query
```

## Main Commands

```bash
# Backend dev
cd backend && uvicorn app.main:app --reload

# Frontend dev
cd frontend && npm run dev

# Testes backend
cd backend && pytest

# Build frontend
cd frontend && npm run build

# Full stack
docker-compose up --build

# Migrations
cd backend && alembic upgrade head
```

## Testing Commands

```bash
pytest                          # backend — todos
pytest tests/test_rbac.py -v   # backend — arquivo
npm run test:run                # frontend — unitários
npx playwright test             # frontend — E2E
```

## Deployment Notes

- Confirmar com humano antes de deploy em staging ou produção.
- Executar `alembic upgrade head` antes de subir nova versão.
- Validar PostgreSQL com `scripts/validate-postgres.sh`.
- Usar `scripts/health-check.sh` após deploy.

## Do Not Change Without Review

- `backend/app/services/authorization_service.py`
- `backend/app/models/` (schema changes require migration)
- `backend/app/mcp/` (mudanças quebram contratos com agentes externos)
- `.github/workflows/` (mudanças afetam CI/CD)
- `docker-compose.prod.yml` e `docker-compose.stg.yml`

## Last Updated

2026-05-22
