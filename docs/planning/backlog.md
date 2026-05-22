# BACKLOG — TaskFlow / Planivus

Origem: auditoria sênior de **2026-05-22** (`docs/audits/2026-05-22-senior-audit.md`). Esta lista mantém apenas pendências ainda acionáveis; itens concluídos recentemente ficam registrados na seção final.

Esforço: **S** (<= 4h) · **M** (1–3 dias) · **L** (4+ dias).

## P0 — Segurança crítica

| # | Item | Esforço | Arquivos / Ação |
|---|---|---|---|
| P0.1 | Rotacionar segredos reais antes de staging/prod (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `OPENROUTER_API_KEY`, `MINIO_SECRET_KEY`) | S | dashboards externos + atualizar ambientes reais |

## P1 — Pré-produção

| # | Item | Esforço | Arquivos / Ação |
|---|---|---|---|
| P1.1 | Hash SHA-256 do `RefreshToken.token` antes de persistir + migration | M | `backend/app/services/auth_service.py`, nova migration |
| P1.2 | Corrigir fallback hardcoded `actor_user_id=1` no audit de billing | S | `backend/app/routers/billing.py` |
| P1.3 | Redaction de PII/secrets em payload antes de enviar à OpenRouter | M | novo `backend/app/services/ai_redactor.py` + integração em `ai_service.py` |
| P1.4 | Suite E2E Playwright para fluxo Stripe (mock) + isolamento cross-tenant | L | `frontend/e2e/` |
| P1.5 | Substituir `localStorage` por HttpOnly cookie para refresh token | L | `backend/app/routers/auth.py`, `frontend/src/context/AuthContext.jsx`, `frontend/src/api/client.js` |

## P2 — Qualidade e operacao

| # | Item | Esforço | Arquivos / Ação |
|---|---|---|---|
| P2.1 | Auto-fix dos issues atuais de `ruff` | S | `cd backend && ruff check --fix app tests` |
| P2.2 | Smoke test pós-deploy no workflow (health + login + workspace list) | M | `deploy-staging.yml`, `deploy-prod.yml` |
| P2.3 | Índice composto `(workspace_id, status, created_at)` em `tasks` e `projects` | S | nova Alembic revision |
| P2.4 | Rate-limit IA por workspace (além do hard budget) | M | middleware FastAPI + bucket em DB ou Redis |
| P2.5 | Observabilidade: traces/APM em rotas críticas (auth, billing, ai) | L | OpenTelemetry SDK + exporter |
| P2.6 | Webhook Stripe: job CI condicional que dispara `stripe trigger` e valida `BillingEvent` | M | `.github/workflows/ci.yml` |
| P2.7 | `mypy --strict` em `backend/app/services/` | M | config de tipo + correções |
| P2.8 | Frontend: testes Vitest para `BillingPage`, `OnboardingPlansPage`, `FocusPage`, `PermissionsPage` | M | `frontend/src/__tests__/` |

## P3 — Polimento

| # | Item | Esforço | Arquivos / Ação |
|---|---|---|---|
| P3.1 | Auditoria de acessibilidade (axe-core, Lighthouse) e correção de findings críticos | M | frontend pages |
| P3.2 | Suite Playwright com viewports mobile/tablet | M | `frontend/e2e/` |
| P3.3 | Consolidar `DEFAULT_PLAN_CATALOG` em uma fonte unica | M | `backend/app/routers/billing.py`, `frontend/src/lib/planCatalog.js` |
| P3.4 | Extrair `_now_utc_naive` para util unico | S | `backend/app/lib/datetime_util.py` |
| P3.5 | Geração de PDF de relatórios operacionais | L | `reports/export` + renderer PDF |
| P3.6 | Testes dedicados para `/api/v1/mcp/call` cobrindo RBAC e workspace | M | `backend/tests/test_mcp_*.py` |
| P3.7 | Documentar processo de rotation de chaves (Stripe, OpenRouter, MinIO) | S | `docs/security.md` |

## Concluido recentemente

- Guarda de `SECRET_KEY` placeholder em `APP_ENV=production`
- `STRIPE_ALLOW_INSECURE_WEBHOOKS=false` por default e bloqueado em prod
- Gate de criacao por `WorkspacePlan.status` / `is_blocked`
- Coverage gate em CI para backend e frontend
- Consolidacao inicial de `.gitignore` / `.env.example`

## Notas

- Os checkboxes de `docs/development/ci-cd-staging.md` continuam sendo tarefas manuais de provisionamento.
- O workflow `cd.yml` permanece como trilha secundaria para GHCR; o deploy primario segue por SSH.
