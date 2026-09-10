# BACKLOG — TaskFlow / Planivus

Origem: auditoria sênior de **2026-05-22** (`docs/audits/2026-05-22-senior-audit.md`), revisada em **2026-07-10**. Esta lista mantém apenas pendências ainda acionáveis; itens concluídos recentemente ficam registrados na seção final.

Esforço: **S** (<= 4h) · **M** (1–3 dias) · **L** (4+ dias).

## P0 — Segurança crítica

| # | Item | Esforço | Arquivos / Ação |
|---|---|---|---|
| P0.1 | Rotacionar segredos reais antes de staging/prod (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `OPENROUTER_API_KEY`, `MINIO_SECRET_KEY`) | S | dashboards externos + atualizar ambientes reais |

## P1 — Pré-produção

| # | Item | Esforço | Arquivos / Ação |
|---|---|---|---|
| P1.1 | Redaction de PII/secrets em payload antes de enviar à OpenRouter | M | novo `backend/app/services/ai_redactor.py` + integração em `ai_service.py` |
| P1.2 | Suite E2E Playwright para fluxo Stripe (mock) + isolamento cross-tenant | L | `frontend/e2e/` |
| P1.3 | Substituir `localStorage` por HttpOnly cookie para refresh token | L | `backend/app/routers/auth.py`, `frontend/src/context/AuthContext.jsx`, `frontend/src/api/client.js` |
| P1.4 | Corrigir semântica monetária dos campos `*_usd` usados com valores em BRL | M | migration Alembic + schemas/API de billing |
| P1.5 | Criar enrollment 2FA pré-login para admin alcançado por `require_admin_2fa` | M | token de setup curto no backend + tela dedicada no frontend |

## P2 — Qualidade e operacao

| # | Item | Esforço | Arquivos / Ação |
|---|---|---|---|
| P2.1 | Smoke test pós-deploy no workflow (health + login + workspace list) | M | `deploy-staging.yml`, `deploy-prod.yml` |
| P2.2 | Índice composto `(workspace_id, status, created_at)` em `tasks` e `projects` | S | nova Alembic revision |
| P2.3 | Rate-limit IA por workspace (além do hard budget) | M | middleware FastAPI + bucket em DB ou Redis |
| P2.4 | Observabilidade: traces/APM em rotas críticas (auth, billing, ai) | L | OpenTelemetry SDK + exporter |
| P2.5 | Webhook Stripe: job CI condicional que dispara `stripe trigger` e valida `BillingEvent` | M | `.github/workflows/ci.yml` |
| P2.6 | `mypy --strict` em `backend/app/services/` | M | config de tipo + correções |
| P2.7 | Frontend: testes Vitest para `BillingPage`, `OnboardingPlansPage`, `FocusPage`, `PermissionsPage` | M | `frontend/src/__tests__/` |
| P2.8 | Migrar schemas Pydantic legados de `class Config` para `ConfigDict` | M | `backend/app/schemas/` |

## P3 — Polimento

| # | Item | Esforço | Arquivos / Ação |
|---|---|---|---|
| P3.1 | Auditoria de acessibilidade (axe-core, Lighthouse) e correção de findings críticos | M | frontend pages |
| P3.2 | Suite Playwright com viewports mobile/tablet | M | `frontend/e2e/` |
| P3.3 | Consolidar `DEFAULT_PLAN_CATALOG` em uma fonte unica | M | `backend/app/routers/billing.py`, `frontend/src/lib/planCatalog.js` |
| P3.4 | Extrair `_now_utc_naive` para util unico | S | `backend/app/lib/datetime_util.py` |
| P3.5 | Geração de PDF de relatórios operacionais | L | `reports/export` + renderer PDF |
| P3.6 | Documentar processo de rotation de chaves (Stripe, OpenRouter, MinIO) | S | `docs/security.md` |

## Concluido recentemente

- Guarda de `SECRET_KEY` placeholder em `APP_ENV=production`
- `STRIPE_ALLOW_INSECURE_WEBHOOKS=false` por default e bloqueado em prod
- Gate de criacao por `WorkspacePlan.status` / `is_blocked`
- Coverage gate em CI para backend e frontend
- Consolidacao inicial de `.gitignore` / `.env.example`
- Hash SHA-256 dos refresh tokens persistidos e fluxo real de recuperação de senha
- Validação tenant-aware compartilhada entre API de tarefas e MCP
- Gate obrigatório para aceite de documentos legais publicados
- MCP sem token em query por padrão, com validação de schema, RBAC e limites de plano
- Compose de produção fail-closed para segredos, CORS e URLs obrigatórias
- `ruff` limpo e code splitting das páginas do frontend

## Notas

- Os checkboxes de `docs/development/ci-cd-staging.md` continuam sendo tarefas manuais de provisionamento.
- O workflow `cd.yml` permanece como trilha secundaria para GHCR; o deploy primario segue por SSH.
