Implemente a feature a partir da spec indicada. Divida backend, frontend, dados, seguranca e docs no menor slice funcional possivel. Nao pule validacao. Se houver lacunas de escopo, registre-as antes de expandir a implementacao.
# Feature Prompt

Implemente a feature preservando separacao entre `backend/` e `frontend/`, autorizacao no backend e isolamento por `workspace_id`.

## Antes de codar

- leia `AGENTS.md` e `.ai/`
- verifique se ja existe spec em `specs/features/`
- confirme contratos publicos afetados

## Validacao minima

- pytest do dominio afetado
- vitest/build se a UI mudou
- docs atualizadas se o comportamento mudou
