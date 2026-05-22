# PERMISSIONS — Modelo RBAC e Gestão de Acesso

Data de referência: **2026-04-19**.

## 1) Papéis

- `super_admin`
- `owner`
- `admin`
- `manager`
- `member`
- `guest`

## 2) Status de Membership

- `invited`
- `active`
- `suspended`
- `removed`

## 3) Enforcement Atual (Implementado)

No backend, a autorização central é feita por:
- `resolve_workspace_id(...)`
- `require_permission(resource, action)`
- guards por entidade (`require_board_access`, `require_task_access`, `require_plan_access`)
- endpoint de introspecção RBAC (`/rbac/me`, `/rbac/matrix`)

Arquivo base: `backend/app/services/authorization_service.py`.

## 4) Matriz RBAC Ativa (Resumo)

| Recurso/Ação | owner | admin | manager | member | guest |
|---|---:|---:|---:|---:|---:|
| board.read | ✓ | ✓ | ✓ | ✓ | ✓ |
| board.create/write/delete | ✓ | ✓ | ✓ | ✗ | ✗ |
| task.read | ✓ | ✓ | ✓ | ✓ | ✓ |
| task.create | ✓ | ✓ | ✓ | ✓ | ✗ |
| task.write_any/delete | ✓ | ✓ | ✓ | ✗ | ✗ |
| task.write (própria) | ✓ | ✓ | ✓ | ✓ | ✓ (restrito) |
| plan.read | ✓ | ✓ | ✓ | ✓ | ✓ |
| plan.create/write/delete | ✓ | ✓ | ✓ | ✗ | ✗ |
| focus.use | ✓ | ✓ | ✓ | ✓ | ✓ |
| billing.manage | ✓ | ✓ | ✗ | ✗ | ✗ |
| workspace_members.read | ✓ | ✓ | ✓ | ✗ | ✗ |
| workspace_members.invite | ✓ | ✓ | ✓ | ✗ | ✗ |
| workspace_members.manage | ✓ | ✓ | ✗ | ✗ | ✗ |
| audit.read | ✓ | ✓ | ✓ | ✗ | ✗ |
| notification.read/write (próprias) | ✓ | ✓ | ✓ | ✓ | ✓ |
| rbac.read | ✓ | ✓ | ✓ | ✓ | ✓ |

## 5) Regras de Segurança Importantes

1. Toda entidade tenantizada deve ser filtrada por `workspace_id`.
2. Frontend não decide permissão; apenas backend.
3. Convites validam e-mail do usuário no aceite.
4. Alterações de papel e ações administrativas alimentam `audit_logs` via `audit_service`.
5. `admin` global não é bypass de tenant; apenas `super_admin` é papel de plataforma.
6. Transferência de ownership exige owner atual ativo e membro alvo ativo no mesmo workspace.
7. O owner anterior é rebaixado para `admin`, `manager` ou `member` no momento da transferência.

## 6) Pendências

1. Expandir cobertura de auditoria/notificações em E2E com cenários cross-tenant.
