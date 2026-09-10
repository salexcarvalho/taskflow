Revise as mudancas com foco em bugs, regressao, seguranca, quebra de contrato e testes ausentes. Priorize findings por severidade, cite os arquivos relevantes, aponte o risco e proponha a menor validacao capaz de confirmar o problema.
# Code Review Prompt

Revise a mudanca com foco em bugs, regressao comportamental, tenantizacao por `workspace_id`, RBAC no backend e lacunas de teste.

## Contexto minimo

- `AGENTS.md`
- `.ai/project.md`
- `.ai/architecture.md`
- `.ai/conventions.md`
- arquivos alterados

## Saida esperada

- findings ordenados por severidade
- arquivos/linhas relevantes
- riscos residuais
- testes faltantes ou quebrados
