# TaskFlow RBAC

## Use quando

- alterar papeis, matriz de permissao, ownership transfer, convites ou `authorization_service`

## Checklist

1. Ler `PERMISSIONS.md` e `backend/app/services/authorization_service.py`.
2. Confirmar recurso, acao e papeis afetados.
3. Verificar bypass de `super_admin` e isolamento por workspace.
4. Exigir validacao focada em RBAC.