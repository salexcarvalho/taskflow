---
name: taskflow-multi-tenancy
description: Use when changing tenant-scoped entities, workspace resolution, headers, filters, queries, dashboards, reports, or any flow that could leak data across workspaces in TaskFlow.
---

# TaskFlow Multi-Tenancy

## Ler primeiro

- `.ai/project.md`
- `.ai/architecture.md`
- `.ai/context.md`
- `README.md`

## Checklist

1. Identificar onde o `workspace_id` entra e onde ele pode ser perdido.
2. Confirmar filtragem por tenant em services, queries e endpoints.
3. Revisar integrações frontend/api que definem workspace ativo.
4. Procurar listas, dashboards e relatórios com risco de mistura de dados.
5. Validar com testes multi-tenant e smoke protegido.