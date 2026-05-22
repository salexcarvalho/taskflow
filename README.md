# TaskFlow

TaskFlow é um task manager para MicroSaaS com foco em execução diária, tenantização por workspace e governança operacional enxuta. A marca user-facing em frontend/deploy é **Planivus**.

Data de revisão técnica: **2026-05-22** (ver `AUDIT-REPORT.md` para auditoria sênior completa e `BACKLOG.md` para priorização P0/P1/P2/P3).

## Como Validar Localmente

```bash
# Backend (FastAPI)
cd backend && source venv/bin/activate
PYTHONPATH=. rtk pytest -q                # esperado: 233 passing
rtk ruff check app tests                  # 25 issues triviais auto-fixáveis

# Frontend (React/Vite)
cd frontend
rtk npm run lint                          # esperado: 0 warnings
rtk npm run test -- --run                 # esperado: 57 passing
rtk npm run build

# Stack completo
docker-compose up --build                 # backend + postgres + frontend + minio
```

Antes de subir staging/prod, gere uma `SECRET_KEY` forte:

```bash
python -c "import secrets; print(secrets.token_urlsafe(64))"
```

O backend recusa subir em `APP_ENV=production` com `SECRET_KEY` placeholder ou `STRIPE_ALLOW_INSECURE_WEBHOOKS=true` (ver `backend/app/config.py`).

## Estado Atual (Real)

| Área | Status | Evidência resumida |
|---|---|---|
| Auth JWT (login/refresh/me/logout) | Implementado | Rotas `auth` + refresh token persistido |
| CRUD usuários (admin) | Implementado | `/users` com controle de admin |
| Workspaces, membros, convites | Implementado | `/workspaces`, `/members`, `/invites` |
| Tenantização core (`boards/tasks/plans`) | Implementado | `workspace_id` no domínio e migration `0003` |
| RBAC central por recurso/ação | Implementado (SaaS hardening) | `require_permission` + `/rbac/me` e `/rbac/matrix` |
| Kanban backend + visualização frontend | Implementado | boards/colunas/tarefas com visual por coluna |
| CRUD tarefas e planejamento | Implementado | `/tasks` e `/plans` funcionais |
| Modo Foco | Implementado (com pendências) | sessões persistidas + tela dedicada |
| IA OpenRouter | Implementado (com pendências) | prioridades, stuck, next action, breakdown, budget |
| Billing por plano | Parcial | estrutura pronta, sem gateway real |
| Audit logs | Implementado (consulta + gravação em ações críticas de workspace) | `/audit/logs` + `audit_service` |
| Notificações | Parcial | models existem; operação completa pendente |
| Migrations Alembic | Implementado (inicial) | revisões 0001, 0002, 0003 |
| Testes automatizados | Parcial | pytest backend + Vitest frontend + smoke E2E com Playwright |

## Fases Executadas Neste Ciclo

1. Multi-tenant + RBAC:
   - `workspace_id` em entidades core
   - autorização central por workspace/recurso/ação
2. Contrato Front/Back + UX:
   - alinhamento de status/prioridade
   - board com tarefas por coluna + hub de boards
   - dashboard executivo (dia/foco/atrasos/IA)
   - settings (branding/favoritos/RBAC/preferências)
   - relatórios operacionais (execução + foco + IA)
   - foco acessível no menu com tela dedicada e atalhos
   - dark mode + sidebar colapsável
3. Qualidade e docs:
   - migration incremental de tenantização
   - ampliação de testes RBAC
   - documentação técnica atualizada

## Documentação

- [ARCHITECTURE.md](./ARCHITECTURE.md)
- [ROADMAP.md](./ROADMAP.md)
- [FEATURES.md](./FEATURES.md)
- [PERMISSIONS.md](./PERMISSIONS.md)
- [FOCUS_MODE.md](./FOCUS_MODE.md)
- [AI_FEATURES.md](./AI_FEATURES.md)
- [DATABASE.md](./DATABASE.md)
- [MCP.md](./MCP.md)
- [MCP_AUDIT.md](./MCP_AUDIT.md)
- [CICD_STAGING.md](./CICD_STAGING.md)
- [ICP.md](./ICP.md)

## Seeders de Teste

## MinIO Local

O ambiente de desenvolvimento agora pode subir um MinIO dedicado para object storage local.

Portas padrão:
- API S3 compatível: `http://localhost:9009`
- Console administrativo: `http://localhost:9010`

Credenciais padrão em desenvolvimento:
- usuário: `taskflowminio`
- senha: `TaskflowMinio123!`

Para subir junto com o stack principal:

```bash
docker compose up -d minio
```

Para subir no compose isolado do backend:

```bash
cd backend
docker compose up -d minio
```

Scripts disponíveis em [backend/scripts](./backend/scripts):

Se o stack local estiver rodando em Docker, o preparo E2E já atualiza o backend em Postgres. Sem Docker, ele faz fallback para SQLite local com migrations antes do seed. O fluxo mais simples é:

```bash
./scripts/prepare-e2e.sh
```

1. Seed completo de demo (RBAC + tarefas + foco + IA + billing):
```bash
cd backend
source venv/bin/activate
DATABASE_URL=sqlite:///./taskflow.db alembic upgrade head
PYTHONPATH=. DATABASE_URL=sqlite:///./taskflow.db python scripts/seed_test_data.py --reset
```

2. Seed focado em RBAC/multi-tenant:
```bash
cd backend
source venv/bin/activate
DATABASE_URL=sqlite:///./taskflow.db alembic upgrade head
PYTHONPATH=. DATABASE_URL=sqlite:///./taskflow.db python scripts/seed_rbac_scenario.py --reset
```

Senha padrão dos usuários seed: `Taskflow123!` (pode ser alterada com `--password`).
Logins de exemplo:
- `owner@acme.com` (owner do `acme-workspace`)
- `admin@acme.com` (admin)
- `superadmin@taskflow.io` (super_admin de plataforma)

## E2E Local (Playwright)

Após preparar o ambiente com o script acima:

```bash
cd frontend
npm run test:e2e
```

Credenciais padrão usadas pela suíte E2E:
- `owner@acme.com` / `Taskflow123!`
- `salexcarvalho@gmail.com` / `Taskflow123!` para validar o bootstrap onboarding

Overrides úteis:
- `PLAYWRIGHT_E2E_EMAIL`
- `PLAYWRIGHT_E2E_PASSWORD`
- `PLAYWRIGHT_BOOTSTRAP_EMAIL`
- `PLAYWRIGHT_BOOTSTRAP_PASSWORD`
- `PLAYWRIGHT_E2E_WORKSPACE`

## CI/CD (GitHub Actions)

O deploy é feito por **git pull na VPS** — sem publicação de imagens em GHCR.

- `CI` (`.github/workflows/ci.yml`): gate de qualidade em PRs para `main` e `develop` (testes + build frontend).
- `Deploy to Staging` (`.github/workflows/deploy-staging.yml`): dispara no merge de `develop` → `staging`. Faz SSH na VPS, `git pull`, e sobe o stack com `docker compose -f docker-compose.stg.yml up --build`.
- `Deploy to Production` (`.github/workflows/deploy-prod.yml`): mesmo padrão para `staging` → `main`, usando `docker-compose.prod.yml`.

Secrets necessários: `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY`, `VPS_SSH_PASSPHRASE`, `VPS_PORT`, `VPS_SSH_FINGERPRINT_ECDSA`.

Veja o guia completo em [CICD_STAGING.md](./CICD_STAGING.md) e [DOCKER_DEPLOYMENT.md](./DOCKER_DEPLOYMENT.md).

## Próximo Marco

Operação SaaS completa:
1. billing real com gateway de pagamento
2. notificações ponta a ponta
3. testes E2E de integração multi-tenant
