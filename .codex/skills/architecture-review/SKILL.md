# Architecture Review

## Use quando

- houver mudanca estrutural
- um fluxo tocar backend, frontend e infra ao mesmo tempo
- existir risco de acoplamento, duplicacao ou quebra de fronteira

## Checklist

1. Ler `.ai/architecture.md` e `.ai/decisions.md`.
2. Identificar a fronteira que esta sendo esticada.
3. Procurar impacto em tenantizacao, contratos e operacao.
4. Sugerir a menor alteracao estrutural viavel.
