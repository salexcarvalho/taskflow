# BACKLOG — TaskFlow / Planivus

Origem: auditoria sênior de **2026-05-22** (`AUDIT-REPORT.md`). Esta é a lista priorizada das pendências de produto e infraestrutura. Use junto com `ROADMAP.md` para sequenciar entregas.

Esforço: **S** (≤ 4h) · **M** (1–3 dias) · **L** (4+ dias).

---

## P0 — Segurança crítica

| # | Item | Esforço | Status | Arquivos / Ação |
|---|---|---|---|---|
| P0.1 | Guarda de `SECRET_KEY` placeholder em `APP_ENV=production` | S | ✅ feito 2026-05-22 | `backend/app/config.py` |
| P0.2 | `STRIPE_ALLOW_INSECURE_WEBHOOKS` default `False` + guarda em prod | S | ✅ feito 2026-05-22 | `backend/app/config.py`, `backend/.env.example` |
| P0.3 | Reforço defensivo de `.gitignore` (`.env.pdr`, `.env.local`, `.env.production`) | S | ✅ feito 2026-05-22 | `.gitignore` |
| P0.4 | Scrub de `.env.example` (placeholders explícitos + comentário de rotação) | S | ✅ feito 2026-05-22 | `.env.example`, `backend/.env.example` |
| P0.5 | **Rotacionar segredos reais antes de staging/prod**: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `OPENROUTER_API_KEY`, `MINIO_SECRET_KEY` | S | ⏳ manual (usuário) | dashboards externos + atualizar `backend/.env` local |

---

## P1 — Risco operacional / pré-produção

| # | Item | Esforço | Arquivos / Ação |
|---|---|---|---|
| P1.1 | Hash SHA-256 do `RefreshToken.token` antes de persistir + migration | M | `backend/app/services/auth_service.py:111-130, 138-165`, nova migration |
| P1.2 | ✅ feito 2026-05-22 — Gate de criação por `WorkspacePlan.status` / `is_blocked` (HTTP 402 em POST de boards/tasks/plans/projects/clients/focus/ai quando bloqueado). `backend/app/services/plan_limit_service.py::require_active_subscription` + 11 testes em `test_subscription_gate.py`. Read/update/delete e `/billing/*` permanecem livres. |
| P1.3 | Corrigir fallback hardcoded `actor_user_id=1` no audit billing | S | `backend/app/routers/billing.py:738, 829` |
| P1.4 | ✅ feito 2026-05-22 — Coverage gate em CI. Baseline medido: backend 73% lines / frontend 17.2% statements. Thresholds fixados 5pp abaixo (backend 65%, frontend 15/15/8/10) para evitar regressão. Subir conforme P2.10. `backend/pytest.ini`, `frontend/vite.config.js`, `.github/workflows/ci.yml`. |
| P1.5 | Garantir CI roda os 233 testes (workdir + PYTHONPATH) | S | `.github/workflows/ci.yml` job `backend-tests` |
| P1.6 | Redaction de PII/secrets em payload antes de enviar à OpenRouter | M | novo `backend/app/services/ai_redactor.py` chamado por `ai_service.py` |
| P1.7 | Suite E2E Playwright para fluxo Stripe (mock) + isolamento cross-tenant | L | `frontend/e2e/billing-flow.spec.js`, `frontend/e2e/cross-tenant-isolation.spec.js` |
| P1.8 | Substituir `localStorage` por HttpOnly cookie para refresh_token (mitigar XSS) | L | `backend/app/routers/auth.py` (response cookies), `frontend/src/context/AuthContext.jsx`, `frontend/src/api/client.js` |

---

## P2 — Qualidade / saúde do código

| # | Item | Esforço | Arquivos / Ação |
|---|---|---|---|
| P2.1 | Auto-fix dos 25 ruff issues (`F401`, `E712`, `E741`, `F811`) | S | `cd backend && ruff check --fix app tests` |
| P2.2 | Consolidar duplicação interna do `ROADMAP.md` (linhas 6-50 ≈ 101-189) | S | `ROADMAP.md` |
| P2.3 | Remover `cd.yml` (legado, não usado) ou ativar fluxo GHCR + remover deploy via SSH | S | `.github/workflows/cd.yml`, `CICD_STAGING.md` |
| P2.4 | Smoke test pós-deploy no workflow (curl health + login + workspace list) | M | `deploy-staging.yml`, `deploy-prod.yml` |
| P2.5 | Índice composto `(workspace_id, status, created_at)` em `tasks` e `projects` | S | nova Alembic revision |
| P2.6 | Rate-limit IA por workspace (além do hard budget) | M | middleware FastAPI + bucket em DB ou Redis |
| P2.7 | Observabilidade: traces/APM em rotas críticas (auth, billing, ai) | L | OpenTelemetry SDK + endpoint exporter |
| P2.8 | Webhook Stripe: job CI condicional que dispara `stripe trigger` e valida `BillingEvent` | M | `.github/workflows/ci.yml` job opcional gated por secret |
| P2.9 | `mypy --strict` em `backend/app/services/` | M | `mypy.ini` ou `pyproject.toml` + correções de tipo |
| P2.10 | Frontend: testes Vitest para `BillingPage`, `OnboardingPlansPage`, `FocusPage`, `PermissionsPage` | M | `frontend/src/__tests__/` |

---

## P3 — Polimento / longo prazo

| # | Item | Esforço | Arquivos / Ação |
|---|---|---|---|
| P3.1 | Atualizar `CLAUDE.md` root: papéis corretos (`admin/manager/member/guest` + `owner` alias + `super_admin`) | S | `CLAUDE.md` (raiz repo) |
| P3.2 | Auditoria de acessibilidade (axe-core, Lighthouse) e correção de findings críticos | M | frontend pages |
| P3.3 | Suite Playwright com viewports mobile/tablet | M | `frontend/e2e/` |
| P3.4 | Consolidar `DEFAULT_PLAN_CATALOG` em uma fonte (DB → frontend via API; remover fallback em `planCatalog.js`) | M | `backend/app/routers/billing.py:48-161`, `frontend/src/lib/planCatalog.js` |
| P3.5 | Extrair `_now_utc_naive` para util único | S | `backend/app/lib/datetime_util.py` |
| P3.6 | Geração de PDF de relatórios operacionais | L | `reportlab` ou `weasyprint`, nova rota `reports/export` |
| P3.7 | Testes dedicados para `/api/v1/mcp/call` cobrindo RBAC e workspace | M | `backend/tests/test_mcp_*.py` |
| P3.8 | Documentar processo de chave rotation (Stripe, OpenRouter, MinIO) | S | `docs/security.md` |

---

## Notas

- Todos os checkboxes do `CICD_STAGING.md` são tarefas manuais de provisionamento (GitHub secrets + arquivos `.env` na VPS). Workflows e compose já estão prontos.
- A auditoria de 2026-05-22 confirmou que **secrets reais nunca entraram no histórico do git** (verificado via `git ls-files` e `git log -p`). A rotação P0.5 é precaução porque os valores foram lidos por agentes nesta sessão.
- Documentos atualizados em 2026-05-22: `README.md`, `FEATURES.md`, `ROADMAP.md`, `AI_FEATURES.md`, `CICD_STAGING.md`, `.ai/decisions.md`. Novos: `AUDIT-REPORT.md`, `BACKLOG.md`.
