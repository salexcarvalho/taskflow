# Projeto

## Identificacao

- Nome: TaskFlow
- Tipo: SaaS multi-tenant de gestao de tarefas e operacao
- Estado atual: produto funcional com auth, RBAC, boards, tarefas, planos, dashboard, foco, IA e trilha de auditoria; billing e notificacoes ainda parciais

## Linguagens e frameworks

- Backend: Python 3, FastAPI, SQLAlchemy 2, Alembic, Pydantic Settings
- Frontend: JavaScript, React 18, Vite, Tailwind CSS, TanStack Query, React Hook Form, Zod
- Testes: pytest, pytest-cov, Vitest, Playwright
- Infra: Docker Compose, GitHub Actions, Nginx, PostgreSQL, MinIO

## Estrutura principal

- `backend/`: API FastAPI, modelos ORM, servicos, routers, schemas, migrations e testes
- `frontend/`: SPA React, componentes, paginas, testes E2E e build Vite
- `.github/workflows/`: CI, deploy e Sonar
- `scripts/`: rotinas operacionais, backup, deploy e preparo de ambiente
- `docs/` e `.ai/`: contexto padronizado para humanos e agentes

## Entrypoints importantes

- Backend app: `backend/app/main.py`
- Backend MCP stdio: `backend/mcp_server.py`
- Frontend SPA: `frontend/src/main.*`
- Root compose: `docker-compose.yml`
- Docs tecnicas legadas: `README.md`, `ARCHITECTURE.md`, `PERMISSIONS.md`, `MCP.md`, `DOCKER_DEPLOYMENT.md`, `CICD_STAGING.md`

## Areas criticas

- Autenticacao JWT e refresh token
- RBAC e isolamento por workspace
- API MCP para agentes externos
- Billing Stripe e webhooks
- Notificacoes e worker de outbox
- Deploy com Docker Compose em VPS
