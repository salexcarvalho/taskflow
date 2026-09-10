# Decisoes

## Decisoes ativas

1. Monolito modular em vez de microsservicos.
   - Motivo: menor custo operacional e fronteiras ainda controlaveis.

2. Multi-tenancy por `workspace_id` nas entidades core.
   - Motivo: isolamento de dados e autorizacao consistente.

3. RBAC centralizado em servico de autorizacao.
   - Motivo: evitar regras duplicadas em routers e frontend.

4. SQLite local e PostgreSQL em ambientes persistentes.
   - Motivo: simplicidade de desenvolvimento e compatibilidade SaaS em producao.

5. Deploy por `git pull` + `docker compose up --build` na VPS.
   - Motivo: fluxo simples, sem dependencia obrigatoria de registry.

6. MCP nativo sobre FastAPI e stdio wrapper dedicado.
   - Motivo: expor o produto a agentes externos sem introduzir outro servidor separado.

7. Billing e notificacoes seguem como trilhas parciais, nao fechadas.
   - Motivo: o nucleo do produto e a operacao multi-tenant foram priorizados primeiro.
   - Atualizacao 2026-05-22: scaffolding Stripe esta mais completo do que `docs/features/feature-status.md` afirmava
     (webhook com assinatura, idempotencia via `BillingEvent.external_event_id`, 6 event types,
     customer portal, testes). Falta apenas middleware de gating por status. Ver `docs/audits/2026-05-22-senior-audit.md`.

8. Backend recusa subir em `APP_ENV=production` com `SECRET_KEY` placeholder ou com
   `STRIPE_ALLOW_INSECURE_WEBHOOKS=true` (decisao 2026-05-22, reverte intencao do commit
   `cf8413d`). Defaults seguros, opt-out via env quando necessario para casos de teste local.
   - Motivo: impedir regressoes de seguranca em deploy. Ver `backend/app/config.py`.

9. Escritas de tarefas feitas pela API HTTP e pelo MCP usam a mesma validação tenant-aware
   de board, coluna, projeto, parent, responsáveis e watchers (decisão 2026-07-10).
   - Motivo: impedir divergência de autorização entre interfaces e vazamento cross-workspace.

10. Aceites legais publicados são exigidos no backend, com bloqueio `428` fail-closed para
    rotas autenticadas protegidas; o frontend apenas conduz a experiência (decisão 2026-07-10).
    - Motivo: não depender de um gate visual que possa ser contornado por chamadas diretas.

11. Tokens MCP em query string ficam desabilitados por padrão e produção/staging usam
    configuração fail-closed para segredos e integrações sensíveis (decisão 2026-07-10).
    - Motivo: reduzir exposição em logs/proxies e evitar deploy silencioso com placeholders.

## Auditorias

- **2026-05-22** — Auditoria senior completa: 23 dimensoes auditadas, 290 testes passam
  (233 pytest + 57 vitest), Stripe validado estaticamente, P0 de seguranca corrigidos
  (decisao 8 acima), docs atualizadas. Detalhes em `docs/audits/2026-05-22-senior-audit.md`
  e backlog priorizado em `docs/planning/backlog.md`.

## Decisoes futuras provaveis

- Refinar a navegacao da documentacao em `docs/` conforme novas features, auditorias e playbooks surgirem.
- Expandir cobertura E2E para fluxos cross-tenant, billing e notificacoes.
- Endurecer defaults de desenvolvimento que hoje aceitam segredos/placeholders previsiveis
  (parcialmente feito 2026-05-22 — ver decisao 8).
