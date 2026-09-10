# Architecture Check Hook

## Objective

Verificar se alterações de código respeitam a arquitetura estabelecida do TaskFlow antes de encerrar qualquer tarefa que impacte estrutura, camadas, módulos ou padrões do projeto.

## Checklist

### Layer Separation (Backend)

- [ ] Handlers em `routers/` não contêm regra de negócio
- [ ] Regras de negócio em `services/` não fazem chamadas HTTP diretas
- [ ] `models/` contém apenas definição de schema ORM
- [ ] `schemas/` contém apenas serialização/validação Pydantic
- [ ] Sem importações circulares entre módulos

```bash
# Verificar importação da app
cd backend && python -c "from app.main import app"
```

### Layer Separation (Frontend)

- [ ] Lógica de estado e chamadas API não misturadas diretamente em componentes de UI
- [ ] Chamadas API encapsuladas em hooks ou funções do TanStack Query
- [ ] Validação de formulário via Zod, não em componente diretamente
- [ ] Componentes de UI reutilizáveis em `components/`, páginas em `pages/`

### Multi-Tenancy

- [ ] Toda entidade nova herda padrão de `workspace_id`
- [ ] Nenhuma query sem filtro de tenant quando escopo é workspace
- [ ] Workspace resolution no router, não em serviços ad-hoc

### RBAC

- [ ] `authorization_service.require_permission` chamado no router, não no service
- [ ] Nenhuma lógica de permissão duplicada entre camadas
- [ ] `super_admin` bypass apenas no `authorization_service`, não em routers individuais

### Module Cohesion

- [ ] Novos arquivos criados no diretório correto para seu tipo
- [ ] Nenhum módulo com responsabilidades de dois domínios diferentes
- [ ] Nenhuma dependência direta entre routers de domínios distintos (usar services)

### API Contracts

- [ ] Endpoints existentes preservados (sem remoção de campos obrigatórios)
- [ ] MCP tools com schema preservado
- [ ] Schemas Pydantic de response não tiveram campos removidos

### Patterns

- [ ] Padrão de nomenclatura seguido (ver `.ai/conventions.md`)
- [ ] Sem `print()` ou `console.log()` de debug no código
- [ ] Sem comentários TODO sem issue associada

## Blocking Conditions

Tarefa deve ser bloqueada se:

- Importação circular introduzida
- Regra de negócio em router
- Query sem `workspace_id` em entidade multi-tenant
- Contrato público de API quebrado
- MCP schema alterado sem versioning

## Required Output

```
Architecture Check:
- Layer separation (backend): OK | VIOLATION
- Layer separation (frontend): OK | VIOLATION | N/A
- Multi-tenancy: OK | VIOLATION | N/A
- RBAC placement: OK | VIOLATION | N/A
- API contracts: PRESERVED | BROKEN
- Patterns followed: YES | VIOLATIONS FOUND

Blocking: YES | NO
Violations: (list or "none")
```
