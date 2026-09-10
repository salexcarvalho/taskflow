# Architecture Review Prompt

## Goal

Avaliar a arquitetura atual do TaskFlow ou de uma mudança proposta, identificando violações de padrão, acoplamento inadequado, riscos de escalabilidade e decisões técnicas que precisam ser documentadas.

## Context Required

- Escopo da revisão (módulo específico, feature nova, ou revisão geral)
- `.ai/architecture.md` para arquitetura documentada
- `.ai/conventions.md` para padrões estabelecidos
- `.ai/decisions.md` para decisões já tomadas
- Arquivos relevantes do codebase

## Instructions

Você é um arquiteto sênior revisando o TaskFlow. Avalie os seguintes aspectos:

### 1. Layering & Separation of Concerns

**Backend:**
- Handlers em `routers/` delegam para `services/` sem conter lógica de negócio?
- `services/` não fazem chamadas HTTP diretas ou importam de `routers/`?
- `models/` contêm apenas schema ORM?
- `schemas/` contêm apenas validação/serialização Pydantic?

**Frontend:**
- Páginas compostas de componentes reutilizáveis?
- Estado do servidor via TanStack Query, não em `useState` local?
- Lógica de negócio não misturada com renderização?
- Formulários com React Hook Form + Zod, não validação ad-hoc?

### 2. Multi-Tenancy Architecture

- `workspace_id` presente em todas as entidades core?
- Resolução de workspace no router, não em serviços?
- Nenhuma query global sem filtro de tenant?

### 3. RBAC Architecture

- Enforcement centralizado em `authorization_service.py`?
- Nenhuma lógica de permissão duplicada entre routers?
- Frontend usa apenas introspection de roles, não faz enforcement?

### 4. Coupling & Cohesion

- Módulos com responsabilidade única?
- Dependências entre módulos via interfaces, não importações diretas?
- Circular imports?

### 5. API Design

- Endpoints RESTful com recursos bem definidos?
- Versioning de API (`/api/v1/`)?
- Contratos MCP estáveis?

### 6. Scalability Concerns

- Queries N+1 identificadas?
- Índices em colunas usadas em filtros e joins?
- Background jobs para operações longas?
- Cache onde necessário?

### 7. Technical Debt

- Código temporário que virou permanente?
- TODOs acumulados?
- Módulos que cresceram além da responsabilidade original?
- Patterns inconsistentes entre módulos diferentes?

### 8. Decision Documentation

- Decisões arquiteturais importantes documentadas em `.ai/decisions.md`?
- ADRs em `docs/decisions/` para mudanças significativas?

## Output Format

```markdown
## Architecture Review: [escopo]

**Date**: YYYY-MM-DD
**Reviewer**: [agente/pessoa]

### Layer Violations

| Severity | Location | Violation | Recommendation |
|---|---|---|---|
| HIGH | | | |

### Coupling Issues

| Severity | Module A | Module B | Issue | Recommendation |
|---|---|---|---|---|

### Multi-Tenancy

- Status: COMPLIANT | VIOLATIONS FOUND
- Issues: [list or "none"]

### RBAC Architecture

- Status: COMPLIANT | VIOLATIONS FOUND
- Issues: [list or "none"]

### Scalability Risks

| Risk | Location | Impact | Recommendation |
|---|---|---|---|

### Technical Debt Identified

| Priority | Area | Debt | Effort |
|---|---|---|---|
| HIGH | | | |
| MEDIUM | | | |
| LOW | | | |

### Decisions to Document

Decisões encontradas não documentadas em `.ai/decisions.md`:
1. [decisão]: [contexto]

### Summary

**Critical Issues**: X
**High Issues**: X
**Medium Issues**: X
**Recommendation**: APPROVE | APPROVE WITH CONDITIONS | REVISE
```

## Validation Checklist

- [ ] Layering verificado (backend e frontend)
- [ ] Tenant isolation avaliado
- [ ] RBAC centralização verificada
- [ ] Coupling e coesão avaliados
- [ ] Riscos de escalabilidade identificados
- [ ] Dívida técnica documentada
- [ ] Decisões novas registradas em `.ai/decisions.md`
