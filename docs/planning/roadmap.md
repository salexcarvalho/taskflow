# ROADMAP — Execucao e Proximos Passos

Data de referencia: **2026-05-22**.

## Status consolidado

| Fase | Status real | Evidencia |
|---|---|---|
| 1. Multi-tenant + RBAC | Concluida | migration `0003`, `authorization_service.py` |
| 2. Contrato Front/Back + UX funcional | Concluida | tenant header no client, boards/dashboard/focus operacionais |
| 3. Qualidade + docs | Concluida | pytest, Vitest, gates de cobertura e docs atualizadas |
| 4. Operacao SaaS | Parcial | audit completo; notificacoes externas ainda incompletas |
| 4.5. Infra de deploy | Concluida | compose stg/prod + workflows SSH |
| 5. IA governada por plano | Parcial avancada | `PlanAIEntitlement`, cache `input_hash`, gating parcial |
| 6. Monetizacao real | Parcial avancada | Stripe checkout/portal/webhook/idempotencia |
| 7. Qualidade de producao | Pendente | observabilidade, SSL e E2E ampliado ainda abertos |

## Fases concluidas

### Fase 1 — Multi-tenant + RBAC

- `workspace_id` em entidades core
- autorizacao central por recurso/acao
- rotas tenant-aware para boards, tasks, plans e dashboard

### Fase 2 — Contrato Front/Back + UX funcional

- bootstrap de workspace ativo no login
- frontend alinhado a status/prioridade reais
- board, dashboard, foco, settings e reports em fluxo funcional

### Fase 3 — Qualidade e documentacao

- cobertura automatizada relevante no backend e frontend
- smoke Docker no CI
- documentacao sincronizada com o estado real

### Fase 4.5 — Infraestrutura de deploy

- `docker-compose.stg.yml` e `docker-compose.prod.yml`
- workflows `deploy-staging.yml` e `deploy-prod.yml`
- healthchecks e overrides de `DATABASE_URL` por ambiente

## Fases em andamento

### Fase 4 — Operacao SaaS

Entregue:

- audit logs com filtros e paginacao
- inbox de notificacoes e operacoes de leitura
- transferencia de ownership
- hardening de `super_admin` e protecao do ultimo owner

Aberto:

- dispatch de notificacoes externas
- cobertura E2E para auditoria e notificacoes

### Fase 5 — IA governada por plano

Entregue:

- `PlanAIEntitlement`
- cache persistente por `input_hash`
- budget e observabilidade de IA por workspace

Aberto:

- redaction de payload sensivel
- rate limiting adicional por workspace
- cobertura E2E dos fluxos pagos/governados

### Fase 6 — Monetizacao real

Entregue:

- catalogo de planos
- checkout session
- customer portal
- webhook Stripe com assinatura e idempotencia
- gating de criacao por status da assinatura

Aberto:

- validar operacao real em ambiente
- preencher `stripe_price_id` de producao
- reforcar auditoria e smoke automatizado pos-deploy

## Proximas fases

### Fase 7 — Qualidade de producao

1. Ampliar E2E para billing, cross-tenant, permissions e notificacoes.
2. Instrumentar observabilidade para auth, billing e IA.
3. Adicionar reverse proxy com SSL/TLS automatico.
4. Decidir se `cd.yml` permanece como trilha GHCR ou se deve ser removido.
