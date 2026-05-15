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

## Decisoes futuras provaveis

- Consolidar documentacao operacional em `docs/` mantendo os arquivos legados como referencia.
- Expandir cobertura E2E para fluxos cross-tenant, billing e notificacoes.
- Endurecer defaults de desenvolvimento que hoje aceitam segredos/placeholders previsiveis.
