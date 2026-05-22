# Validation

Guia de validação para agentes e desenvolvedores. Use antes de encerrar qualquer tarefa, PR ou entrega.

## Required Checks

Obrigatórios para qualquer alteração de código:

- [ ] Build do backend não quebra (`uvicorn app.main:app` sobe sem erro)
- [ ] Testes de backend passam (`pytest`)
- [ ] Build do frontend não quebra (`npm run build`)
- [ ] Nenhum secret exposto em código, docs ou specs
- [ ] Migrations têm plano de rollback (`alembic downgrade -1`)
- [ ] Toda entidade nova tem `workspace_id` (isolamento multi-tenant)
- [ ] Endpoints protegidos chamam `authorization_service.require_permission`

## Optional Checks

Recomendados conforme escopo da tarefa:

- [ ] Testes unitários cobrem o caminho feliz e pelo menos um caminho de erro
- [ ] Testes E2E para fluxos críticos de UI (`npx playwright test`)
- [ ] Lint sem erros (`npm run lint`)
- [ ] Cobertura mínima de 70% em código novo (`pytest --cov`)
- [ ] Documentação de API atualizada se novos endpoints foram adicionados
- [ ] AGENTS.md ou CLAUDE.md atualizados se comandos ou estrutura mudaram

## Manual Checks

Itens que exigem revisão humana:

- [ ] Impacto em outros tenants/workspaces verificado manualmente
- [ ] Comportamento de roles (`owner` alias, `admin`, `manager`, `member`, `guest`) validado
- [ ] Fluxo de refresh token não quebrado
- [ ] Webhooks Stripe funcionando em ambiente de teste
- [ ] Worker de notificações não acumula mensagens não processadas
- [ ] MCP tools respondem corretamente para agentes externos

## Automated Checks

Executados pelo CI (`.github/workflows/ci.yml`):

- pytest (backend)
- npm run build (frontend)
- Smoke tests Docker
- SonarCloud analysis

## Quality Gate

Critérios mínimos para merge em `main`:

| Check | Obrigatório |
|---|---|
| pytest passa | Sim |
| Frontend build passa | Sim |
| Nenhum secret exposto | Sim |
| Isolamento multi-tenant preservado | Sim |
| RBAC não contornado | Sim |
| Migrations com rollback | Sim |
| Lint sem erros críticos | Sim |
| Testes E2E para fluxo crítico | Recomendado |
| Cobertura gate do projeto respeitado | Sim |

## Final Checklist

Antes de encerrar qualquer sessão de trabalho:

- [ ] Código analisado e revisado
- [ ] Impacto em banco avaliado
- [ ] Impacto em API avaliado
- [ ] Impacto em UI avaliado
- [ ] Impacto em deploy avaliado
- [ ] Testes considerados e executados
- [ ] Segurança considerada
- [ ] Documentação atualizada
- [ ] Nenhum secret exposto
- [ ] Nenhum arquivo crítico removido
- [ ] Resultado documentado em `results/`
- [ ] Sessão registrada em `sessions/` se for trabalho relevante
