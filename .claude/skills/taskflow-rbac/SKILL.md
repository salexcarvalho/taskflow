---
name: taskflow-rbac
description: Use when reviewing or changing workspace roles, permission matrices, ownership transfer, invites, authorization_service, or any RBAC-sensitive flow in TaskFlow.
---

# TaskFlow RBAC

## Ler primeiro

- `PERMISSIONS.md`
- `.ai/architecture.md`
- `.ai/context.md`
- `backend/app/services/authorization_service.py`

## Checklist

1. Confirmar qual recurso e acao estao sendo alterados.
2. Verificar se o backend continua como fonte unica de autorizacao.
3. Revisar bypass de `super_admin`, ownership transfer e membership status.
4. Procurar regressao cross-tenant e lacunas de auditoria.
5. Validar com pytest focado em RBAC/politicas.