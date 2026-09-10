# API Review

## Purpose

Revisar endpoints REST do TaskFlow para garantir conformidade com padrões do projeto: autenticação, autorização, status codes corretos, validação de input, isolamento de tenant e contratos preservados.

## When to Use

- Ao criar ou modificar endpoints em `backend/app/routers/`
- Ao alterar schemas em `backend/app/schemas/`
- Ao revisar contratos MCP em `backend/app/mcp/`
- Antes de expor nova API para consumo do frontend ou de agentes externos
- Em code review focado em camada de API

## Required Context

- Arquivo(s) de router a revisar
- `.ai/architecture.md` para entender padrões da camada de API
- `.ai/conventions.md` para nomenclatura e padrões
- `API-SPEC.md` para contratos documentados (se existir spec)
- `backend/app/services/authorization_service.py` para entender RBAC

## Inputs

- Routers FastAPI
- Schemas Pydantic de request/response
- Services chamados pelo router
- Testes de endpoint em `backend/tests/`

## Steps

### 1. Authentication

- Verificar se endpoint usa `get_current_user` dependency
- Rotas públicas (sem auth) devem ser explicitamente justificadas

### 2. Authorization

- `authorization_service.require_permission(resource, action)` chamado?
- Role mínima necessária está correta?
- `super_admin` bypass apenas no `authorization_service`?

### 3. Multi-Tenancy

- Workspace resolvido no router via header ou path param?
- Queries filtram por `workspace_id`?
- Nenhum dado de outro tenant acessível?

### 4. Input Validation

- Schema Pydantic define tipos e validações necessárias?
- Campos opcionais vs obrigatórios corretos?
- Sem query params sem validação?

### 5. Response

- Status codes semânticos (200, 201, 204, 400, 401, 403, 404, 422, 500)?
- Response schema não expõe campos sensíveis?
- Erros retornam `{"detail": "..."}` padronizado?

### 6. Pagination

- Listagens com potencial de crescimento têm `skip`/`limit`?
- Total count retornado quando necessário?

### 7. Contracts

- Campos existentes em schemas de response não foram removidos?
- MCP tool schemas preservados?
- Versão de API não quebrada?

### 8. Tests

- Teste de endpoint existe em `backend/tests/`?
- Cobre caminho feliz + erro de autenticação + erro de autorização?

## Validation

API review passa quando:

- Autenticação verificada
- Autorização via `require_permission` confirmada
- Tenant isolation confirmado
- Input validation adequado
- Status codes corretos
- Contratos preservados
- Pelo menos um teste de endpoint

## Output Format

```markdown
## API Review: [endpoint ou arquivo]

### Authentication: OK | MISSING | PARTIAL
[observações]

### Authorization: OK | MISSING | PARTIAL
[observações]

### Multi-Tenancy: OK | VIOLATION | N/A
[observações]

### Input Validation: OK | PARTIAL | MISSING
[observações]

### Response: OK | ISSUES FOUND
[observações: status codes, campos sensíveis, etc.]

### Pagination: OK | MISSING | N/A
[observações]

### Contracts: PRESERVED | BROKEN
[observações]

### Tests: EXISTS | PARTIAL | MISSING
[observações]

### Issues Found

| Severity | Endpoint | Issue | Recommendation |
|---|---|---|---|
| CRITICAL | | | |
| HIGH | | | |
| MEDIUM | | | |
| LOW | | | |

### Decision: APPROVED | APPROVED WITH WARNINGS | BLOCKED
```

## Safety Rules

- Nunca remova campos obrigatórios de schemas sem criar spec de breaking change
- Nunca altere MCP tool schemas sem versioning
- Nunca contorne `require_permission` para simplificar implementação
- Não declare endpoint como seguro sem verificar o service chamado

## Examples

**Endpoint aprovado:**
`GET /api/v1/workspaces/{workspace_id}/tasks` — auth via `get_current_user`, `require_permission("tasks", "read")` verificado, filtra por `workspace_id`, paginação com `skip`/`limit`, response não expõe campos sensíveis.

**Endpoint bloqueado:**
`POST /api/v1/tasks` — sem `require_permission`, aceita `workspace_id` do body (poderia ser falsificado), sem validação de schema obrigatório.
