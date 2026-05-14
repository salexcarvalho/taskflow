# /feature — Implementar nova feature

Implementa uma nova feature no TaskFlow seguindo a arquitetura existente.

## Uso
```
/feature <descrição da feature>
```

## O que fazer

1. **Entenda o escopo** — identifique se é backend, frontend ou full-stack
2. **Backend** (se aplicável):
   - Adicione model em `backend/app/models/`
   - Adicione schema em `backend/app/schemas/`
   - Implemente serviço em `backend/app/services/`
   - Adicione router em `backend/app/routers/` e registre em `main.py`
   - Gere migration: `alembic revision --autogenerate -m "<descrição>"`
   - Escreva testes em `backend/tests/`
3. **Frontend** (se aplicável):
   - Adicione página em `frontend/src/pages/`
   - Componentes em `frontend/src/components/`
   - Conecte via TanStack Query + axios
   - Registre rota em `App.jsx`
4. **RBAC**: toda rota protegida deve chamar `authorization_service.require_permission()`
5. **Multi-tenancy**: filtre sempre por `workspace_id`

## Checklist antes de concluir
- [ ] Testes passando: `cd backend && pytest -v`
- [ ] Build frontend OK: `cd frontend && npm run build`
- [ ] Nenhum `console.log` ou `print()` de debug esquecido
- [ ] Migration gerada se houve mudança de schema
