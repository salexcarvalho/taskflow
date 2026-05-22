# ROADMAP — Execução e Próximos Passos

Data de referência: **2026-05-22** (auditoria sênior — ver `AUDIT-REPORT.md` §4.3 para status real por fase).

> **Observação 2026-05-22:** Este documento contém duplicação interna (mesmas fases listadas duas vezes). Pendência registrada como item P2.2 em `BACKLOG.md`. Status real consolidado:
>
> | Fase | Declarado | Real | Evidência |
> |---|---|---|---|
> | 1 Multi-tenant + RBAC | Concluída | ✅ | migration `0003`, `authorization_service.py` |
> | 2 Contrato Front/Back | Concluída | ✅ | tenant header em axios, BoardPage funcional |
> | 3 Qualidade + docs | Concluída | ✅ | 233 testes pytest + 57 Vitest passam |
> | 4 Operação SaaS | Parcial | 🟡 | audit completo; notificações dispatch incompleto |
> | 4.5 Infra deploy | Concluída | ✅ | compose stg/prod + workflows SSH |
> | 5 IA por plano | Futura | 🟡 **adiantada** | `PlanAIEntitlement` + cache `input_hash` migration `0017` já em produção |
> | 6 Monetização real | Futura | 🟡 **adiantada** | scaffolding Stripe completo (`stripe_service.py`, webhook, idempotência `BillingEvent.external_event_id`) |
> | 7 Qualidade produção | Futura | ⏳ | sem observabilidade, sem reverse proxy SSL |

## Fases Executadas

## Fase 1 — Multi-tenant + RBAC (Concluída)

Entregas:
- `workspace_id` em `boards`, `tasks`, `plans`
- migration `20260419_0003_tenantize_core_entities`
- autorização central por recurso/ação (`require_permission`)
- rotas core tenant-aware (`boards`, `tasks`, `plans`, `dashboard`)

## Fase 2 — Contrato Front/Back + UX funcional (Concluída)

Entregas:
- API client injeta `workspace_id` nas rotas tenantizadas
- bootstrap de workspace ativo no login (`active_workspace_id`)
- enums e labels de status/prioridade alinhados no frontend
- board renderizando tarefas por coluna
- foco visível na navegação principal e título da tarefa ativa na tela de foco

## Fase 3 — Qualidade e documentação (Concluída)

Entregas:
- correções de robustez em rotas e camada de banco
- testes RBAC adicionais
- documentação técnica atualizada para estado real

## Fase 4 — Operação SaaS (Parcial)

Entregas neste ciclo:
- endpoint operacional de auditoria (`/audit/logs`)
- trilha de auditoria em ações críticas de workspace
- hardening RBAC SaaS (super_admin como único papel de plataforma, proteção do último owner)
- transferência de ownership entre membros
- seeders técnicos para ambiente local
- notificações operacionais (list, mark-read, mark-all-read) com inbox no frontend
- auditoria avançada com filtros e paginação

## Fase 4.5 — Infraestrutura de Deploy (Concluída)

Entregas:
- `docker-compose.stg.yml` e `docker-compose.prod.yml` com stack completo (postgres + backend + frontend)
- Healthchecks em todos os serviços (postgres, backend, frontend, minio)
- `DATABASE_URL` sobrescrita pelo compose para garantir hostname correto do Docker
- `Dockerfile.prod` do frontend com permissões corretas para nginx não-root
- Workflows GitHub Actions `deploy-staging.yml` e `deploy-prod.yml` via git-pull SSH (sem GHCR)
- Documentação de deploy atualizada (`DOCKER_DEPLOYMENT.md`, `CICD_STAGING.md`)

## Próximas Fases

## Fase 4.1 — Operação SaaS (Próxima)

Épicos:
1. Endurecer auditoria/notificações com cobertura E2E

Tasks técnicas:
1. Adicionar testes E2E para inbox/notificações e filtros de auditoria.
2. Instrumentar gravação adicional de audit em billing/notificações.

## Fase 5 — IA Governada por Plano

Épicos:
1. Entitlements de IA por plano
2. Quotas por feature (daily/monthly)
3. Cache de resposta por `input_hash`

Tasks técnicas:
1. Criar tabela `plan_ai_entitlements`.
2. Aplicar gating em `/ai/next-action` e `/ai/task-breakdown`.
3. Persistir cache em `ai_requests/ai_responses`.

## Fase 6 — Monetização Real

Épicos:
1. Integração de pagamento (Stripe/Pagar.me)
2. Ciclo de assinatura e webhooks
3. Enforcement de limites por plano

Tasks técnicas:
1. Adapter de gateway + webhooks idempotentes.
2. Sincronizar status de assinatura em `workspace_plans`.
3. Atualizar `subscription_limits` via uso real das features.

## Fase 7 — Qualidade de Produção

Épicos:
1. Testes de integração e E2E multi-tenant
2. Observabilidade e alertas operacionais
3. Infraestrutura de produção robusta

Tasks técnicas:
1. Adicionar suite de integração para isolamento cross-tenant.
2. Instrumentar métricas de latência/erro por endpoint.
3. Reverse proxy Nginx/Caddy com SSL/TLS automático.
4. Publicação de imagens no GHCR para deploys sem rebuild na VPS.


## Fases Executadas

## Fase 1 — Multi-tenant + RBAC (Concluída)

Entregas:
- `workspace_id` em `boards`, `tasks`, `plans`
- migration `20260419_0003_tenantize_core_entities`
- autorização central por recurso/ação (`require_permission`)
- rotas core tenant-aware (`boards`, `tasks`, `plans`, `dashboard`)

## Fase 2 — Contrato Front/Back + UX funcional (Concluída)

Entregas:
- API client injeta `workspace_id` nas rotas tenantizadas
- bootstrap de workspace ativo no login (`active_workspace_id`)
- enums e labels de status/prioridade alinhados no frontend
- board renderizando tarefas por coluna
- foco visível na navegação principal e título da tarefa ativa na tela de foco

## Fase 3 — Qualidade e documentação (Concluída)

Entregas:
- correções de robustez em rotas e camada de banco
- testes RBAC adicionais
- documentação técnica atualizada para estado real

## Fase 4 — Operação SaaS (Parcial)

Entregas neste ciclo:
- endpoint operacional de auditoria (`/audit/logs`)
- trilha de auditoria em ações críticas de workspace (create/update/member/invite)
- hardening RBAC SaaS:
  - apenas `super_admin` é papel de plataforma
  - `admin` global não bypassa tenant
  - bloqueio de escalonamento indevido (`admin -> admin/owner`)
  - proteção do último `owner` ativo
  - endpoint de introspecção (`/rbac/me`, `/rbac/matrix`)
- transferência de ownership entre membros ativos do workspace
- seeders técnicos para ambiente local (`seed_test_data`, `seed_rbac_scenario`)
- notificações operacionais (`list`, `mark-read`, `mark-all-read`) com inbox no frontend
- auditoria avançada com filtros (`q`, action/resource, ator, período) e paginação

## Próximas Fases

## Fase 4.1 — Operação SaaS (Próxima)

Épicos:
1. Endurecer auditoria/notificações com cobertura E2E

Tasks técnicas:
1. Adicionar testes E2E para inbox/notificações e filtros de auditoria.
2. Instrumentar gravação adicional de audit em billing/notificações.

## Fase 5 — IA Governada por Plano

Épicos:
1. Entitlements de IA por plano
2. Quotas por feature (daily/monthly)
3. Cache de resposta por `input_hash`

Tasks técnicas:
1. Criar tabela `plan_ai_entitlements`.
2. Aplicar gating em `/ai/next-action` e `/ai/task-breakdown`.
3. Persistir cache em `ai_requests/ai_responses`.

## Fase 6 — Monetização Real

Épicos:
1. Integração de pagamento (Stripe/Pagar.me)
2. Ciclo de assinatura e webhooks
3. Enforcement de limites por plano

Tasks técnicas:
1. Adapter de gateway + webhooks idempotentes.
2. Sincronizar status de assinatura em `workspace_plans`.
3. Atualizar `subscription_limits` via uso real das features.

## Fase 7 — Qualidade de Produção

Épicos:
1. Testes de integração e E2E multi-tenant
2. Observabilidade e alertas operacionais
3. Preparação oficial para PostgreSQL em produção

Tasks técnicas:
1. Adicionar suite de integração para isolamento cross-tenant.
2. Instrumentar métricas de latência/erro por endpoint.
3. Pipeline de validação de migração SQLite -> PostgreSQL.
