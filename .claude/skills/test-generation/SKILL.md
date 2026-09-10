---
name: test-generation
description: Use when adding regression tests, endpoint tests, service tests, React component tests, or smoke coverage for a changed workflow.
---

# Test Generation

## Workflow

1. Identificar o comportamento observavel.
2. Reproduzir a falha ou contrato esperado em teste.
3. Escolher o nivel correto: unitario, integracao, componente ou E2E.
4. Evitar mockar demais fluxos de auth, RBAC e workspace.
5. Garantir que o teste falha antes da implementacao quando aplicavel.
