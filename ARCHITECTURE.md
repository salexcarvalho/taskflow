# ARCHITECTURE — Atual e Alvo

Data de referência: **2026-04-19**.

## 1) Arquitetura Atual (Real)

Backend:
- FastAPI monolítico modular (`routers`, `services`, `models`, `schemas`)
- SQLAlchemy + Alembic
- autenticação JWT com refresh token persistido
- autorização central em `authorization_service`:
  - `resolve_workspace_id`
  - `require_permission(resource, action)`
  - `require_board_access`, `require_task_access`, `require_plan_access`

Frontend:
- React + Vite + React Query + Tailwind
- páginas: Login, Dashboard, Tasks, Planning, Board, Focus, Reports, Settings
- `workspace_id` ativo persistido em `localStorage`

## 2) Modelo de Domínio Ativo

Entidades principais:
- `users`
- `workspaces`
- `workspace_members`
- `workspace_invitations`
- `boards` (`workspace_id`)
- `board_columns`
- `tasks` (`workspace_id`)
- `plans` (`workspace_id`)
- `plan_objectives`
- `plan_tasks`
- `focus_sessions`
- `focus_session_events`
- `ai_usage_logs`, `ai_insights`, `workspace_ai_budgets`, `workspace_ai_usage_daily`
- `workspace_plans`, `plan_entitlements`, `billing_events`, `subscription_limits`
- `audit_logs`, `notifications` (modelo pronto)

## 3) Fluxo de Autorização

1. `get_current_user_dep` valida JWT.
2. `resolve_workspace_id` resolve tenant atual (query ou primeiro membership ativo).
3. `require_permission` valida papel por recurso/ação.
4. Guards específicos validam ownership/escopo de entidade (`board/task/plan`).

## 4) Endpoints Estruturantes (Resumo)

- Auth: `/auth/*`
- Workspaces: `/workspaces/*`
  - inclui `POST /workspaces/{id}/ownership/transfer`
- Boards: `/boards/*` (tenant-aware)
- Tasks: `/tasks/*` (tenant-aware)
- Plans: `/plans/*` (tenant-aware)
- Dashboard: `/dashboard` (tenant-aware)
- Focus: `/focus/*`
- AI: `/ai/*`
- Billing: `/billing/*`
- RBAC: `/rbac/me`, `/rbac/matrix`
- Auditoria: `/audit/logs`
- Notificações: `/notifications`, `/notifications/{id}/read`, `/notifications/mark-all-read`

## 5) Decisões Corrigidas Já Aplicadas

1. Tenantização de entidades core por `workspace_id`.
2. RBAC central por recurso/ação no backend.
3. Contrato frontend/backend com parâmetros de workspace injetados pela camada API.
4. Migrations incrementais para evolução de schema.

## 6) Gaps Arquiteturais Ainda Abertos

1. Billing sem integração real com gateway.
2. Cobertura de testes ainda baixa para fluxos cross-tenant e integração completa end-to-end.
3. Geração automática de notificações por domínio ainda parcial (há APIs de leitura/controle já operacionais).

## 7) Seeders Técnicos

- `backend/scripts/seed_test_data.py`: cenário de demo com workspaces, RBAC, board/tasks, foco, IA e billing.
- `backend/scripts/seed_rbac_scenario.py`: laboratório de permissões por papel e isolamento multi-tenant.

## 8) Alvo de Evolução (Sem Reescrita)

- manter monólito modular
- aumentar separação em application/domain/repository conforme crescimento
- consolidar observabilidade e trilha de auditoria
- migrar produção para PostgreSQL como padrão SaaS
