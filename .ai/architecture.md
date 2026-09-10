# Arquitetura

## Panorama

O projeto segue um monolito modular:

- Backend FastAPI com rotas em `backend/app/routers/`
- Regras de negocio em `backend/app/services/`
- Persistencia via SQLAlchemy models em `backend/app/models/`
- Contratos HTTP com schemas Pydantic em `backend/app/schemas/`
- Frontend React consumindo a API REST em `/api/v1`

## Backend

Padrao predominante:

1. Router recebe request e dependencias de auth.
2. Workspace ativo e permissao sao resolvidos no backend.
3. Service aplica regras de negocio.
4. Model/schema faz persistencia e serializacao.

Pontos centrais:

- `authorization_service.py`: enforcement RBAC.
- `main.py`: inicializacao da app, middleware, static files e worker de notificacao.
- `config.py`: configuracao por ambiente.
- `app/mcp/`: endpoints MCP over HTTP/SSE.
- `test_scenario_service.py`: parser de Markdown Gherkin e import idempotente de
  cenarios de teste (um cenario = uma Task; extensao 1:1 em `task_test_metadata`).

## Frontend

Padrao predominante:

- Paginas em `frontend/src/pages/`
- Componentes reutilizaveis em `frontend/src/components/`
- Estado do servidor com TanStack Query
- Estado de auth/workspace via Context
- Formularios com React Hook Form + Zod

## Infra

- Compose raiz para desenvolvimento full-stack
- Compose dedicado em `backend/` e `frontend/`
- Compose por ambiente: `docker-compose.stg.yml` e `docker-compose.prod.yml`
- GitHub Actions para CI, deploy por SSH e SonarCloud

## Areas de acoplamento forte

- Header de workspace e regras de tenantizacao
- Matriz RBAC entre backend e frontend
- Seeds, smoke tests e pipelines CI
- Billing, audit logs, notificacoes e MCP
