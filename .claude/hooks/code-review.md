# Code Review Hook

Objetivo: revisar mudancas com foco em risco real.

## Prioridades

1. Regressao funcional.
2. Violacao de tenantizacao por `workspace_id`.
3. Buraco de permissao/RBAC.
4. Quebra de contratos de API ou schema.
5. Ausencia de testes para fluxo novo ou bug corrigido.
6. Divergencia entre codigo, docs e pipeline.

## Saida esperada

- Findings ordenados por severidade.
- Referencias objetivas a arquivos.
- Sugestao de fix ou validacao faltante.
