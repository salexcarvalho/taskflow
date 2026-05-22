Gere testes para o fluxo indicado priorizando comportamento observavel, auth, RBAC, tenantizacao e regressao. Escolha o menor nivel de teste que cubra o risco real e evite mocks excessivos.
# Tests Prompt

Desenhe ou atualize testes cobrindo caminho feliz, erro relevante, permissao e isolamento multi-tenant quando aplicavel.

## Prioridade

1. backend: dominio/endpoint afetado
2. frontend: componente ou fluxo alterado
3. E2E: apenas quando o comportamento depende do fluxo completo

Explique claramente o que ficou sem cobertura e por que.
