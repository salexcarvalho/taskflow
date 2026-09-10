# Roadmap

## Estado atual consolidado

- Auth, workspaces, tasks, boards, plans, dashboard e foco operacionais.
- IA com OpenRouter e trilhas de budget/insights disponiveis.
- Audit logs operacionais.
- Modulo de cenarios de teste: import de `specs/tests`, eixo de resultado separado
  do Kanban, board dedicado e relatorio PDF de cobertura.
- Billing e notificacoes ainda incompletos.

## Prioridades de curto prazo

1. Fechar billing com gateway real e webhooks seguros.
2. Completar notificacoes ponta a ponta.
3. Aumentar cobertura E2E e integracao multi-tenant.
4. Reduzir defaults inseguros e placeholders em compose/configs de dev.

## Uso por agentes

- Novas features devem nascer em `specs/features/`.
- Auditorias e reviews devem gerar artefatos em `results/`.
- Handoffs de execucao devem usar `sessions/`.
