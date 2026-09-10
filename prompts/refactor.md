Refatore a area indicada preservando comportamento. Comece pelo ponto que realmente concentra a complexidade, aplique a menor mudanca reversivel, valide logo apos a primeira edicao e registre qualquer risco residual ou contrato alterado.
# Refactor Prompt

Refatore com foco em clareza, seguranca e reversibilidade, sem alterar comportamento funcional fora do escopo.

## Guardrails

- nao quebre contratos HTTP/MCP sem spec
- preserve RBAC e tenantizacao
- mantenha mudancas pequenas
- adicione ou ajuste testes de regressao quando necessario
