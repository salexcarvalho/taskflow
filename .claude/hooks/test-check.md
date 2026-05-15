# Test Check Hook

Objetivo: impedir encerramento sem evidencia minima.

## Ordem recomendada

1. Teste focado do backend: `cd backend && rtk pytest <alvo>`
2. Teste focado do frontend: `cd frontend && rtk vitest <alvo>`
3. Build frontend: `cd frontend && rtk npm run build`
4. E2E ou smoke apenas se o escopo exigir

## Regra

Se nao houver teste automatizado adequado, registre explicitamente a lacuna em `results/` ou na resposta final.
