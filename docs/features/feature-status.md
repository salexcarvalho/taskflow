# FEATURES — Estado Real e Escopo Futuro

Data de referência: **2026-05-22** (auditoria sênior — ver `docs/audits/2026-05-22-senior-audit.md`).

## 1) Implementadas (com evidência)

- Autenticação JWT (`login`, `refresh`, `logout`, `me`) — `backend/app/services/auth_service.py:62-130`, `backend/app/routers/auth.py`
- Gestão de usuários (admin) — `backend/app/routers/users.py`
- Gestão de workspaces, membros e convites — `backend/app/routers/workspaces.py`, `backend/app/models/workspace.py`
- Transferência de ownership entre membros ativos — coberto por `backend/tests/test_workspace_management_policies.py`
- RBAC central por recurso/ação — matriz declarativa em `backend/app/services/authorization_service.py:32-78`; enforcement em `require_permission` (linha 327)
- Boards/colunas/tarefas com tenantização por workspace — migration `backend/migrations/versions/20260419_0003_tenantize_core_entities.py`
- Planejamento (`plans`, `objectives`) tenantizado — `backend/app/models/plan.py` (`workspace_id` FK)
- Dashboard tenant-aware — `backend/app/routers/dashboard.py`
- Dashboard executivo com resumo diário, tempo focado, atrasos e sugestões de IA — frontend `DashboardPage.jsx` + backend `dashboard.py`
- Modo foco com persistência backend (`focus_sessions`) — `backend/app/models/focus.py`, `backend/app/routers/focus.py`
- IA OpenRouter (priorização/stuck/next action/breakdown + budget) — `backend/app/services/ai_service.py`, `backend/app/routers/ai.py`
- **Billing: integração Stripe scaffolded (era "ausente" em revisão anterior)** — `backend/app/services/stripe_service.py:91-95` (verificação de assinatura), `backend/app/routers/billing.py:718-840` (handler para 6 event types), `backend/app/models/billing.py:96` (`BillingEvent.external_event_id` para idempotência); testes em `backend/tests/test_billing_stripe_webhook.py`
- Migrations Alembic incrementais — 20 revisions em `backend/migrations/versions/`
- Navegação SaaS com sidebar colapsável, seção de favoritos e dark mode — `frontend/src/components/`
- Settings com branding, favoritos, usuários/permissões e preferências de foco — `frontend/src/pages/SettingsPage.jsx`
- Reports com visão de execução, foco semanal e custo estimado de IA — `backend/app/routers/reports.py`, `frontend/src/pages/ReportsPage.jsx`
- Audit logs operacionais — `backend/app/services/audit_service.py`, `backend/app/routers/audit.py` com filtros e paginação
- Rotas operacionais de notificações (list/mark-read/mark-all-read) — `backend/app/routers/notifications.py`
- Cache de resposta IA por `input_hash` — migration `backend/migrations/versions/20260503_0017_ai_entitlements_requests_responses.py`, testado em `backend/tests/test_ai_entitlements_cache.py`
- Hardenings de produção (auditoria 2026-05-22) — guarda `SECRET_KEY` placeholder em `APP_ENV=production` e default seguro `STRIPE_ALLOW_INSECURE_WEBHOOKS=False` em `backend/app/config.py`
- Suite automatizada backend/frontend validada localmente neste ciclo de limpeza (pytest + Vitest com coverage gate)

## 2) Parcialmente Implementadas

- Kanban frontend D&D — `@dnd-kit/sortable` instalado, lógica em `BoardPage.jsx`; falta verificação de reorder consistente cross-coluna
- Modo foco — alertas 30/60 min no frontend; sem worker backend dedicado
- **Billing Stripe** — checkout, portal, webhook com assinatura, idempotência e gating por `WorkspacePlan.status` já existem; falta validar operação real, preencher `stripe_price_id` por plano em produção e endurecer a trilha de auditoria
- Notificações ponta a ponta — outbox worker no lifespan (`backend/app/main.py`); dispatch de canais externos incompleto
- Entitlements de IA por plano — model `PlanAIEntitlement` + `ai_entitlement_service.py`; gating real em produção parcialmente conectado
- Suite E2E — multiplas specs Playwright ativas (auth, boards, dashboard, onboarding, settings, notifications, tasks); falta E2E para Stripe live e cobertura cross-tenant mais profunda

## 3) Ausentes

- Relatórios PDF operacionais
- Redaction/classificação de dados sensíveis antes do envio ao provider IA
- Rate limiting por workspace nas rotas IA (além do budget hard limit)
- Refresh tokens armazenados em hash (atualmente texto plano em `RefreshToken.token`)

## 4) Priorização Recomendada (sincronizada com `docs/planning/backlog.md`)

Ver `docs/planning/backlog.md` P0/P1/P2/P3 com esforço estimado e arquivos. Highlights:

1. **P1** — Hash do refresh token em DB
2. **P1** — Corrigir fallback `actor_user_id=1` no audit de billing
3. **P1** — Redaction antes do envio à OpenRouter
4. **P1** — Suite E2E Stripe e cross-tenant
5. **P2** — Smoke test pós-deploy
6. **P2** — Rate limiting por workspace nas rotas IA
