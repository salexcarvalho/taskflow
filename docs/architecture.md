# Architecture

Resumo operacional da arquitetura para onboarding rapido.

## Canonicos tecnicos

- `docs/development/architecture-reference.md`
- `.ai/architecture.md`
- `AGENTS.md`
- `docs/development/permissions.md`
- `docs/development/mcp.md`

## Resumo

- monolito modular FastAPI + React
- multi-tenant por workspace
- RBAC centralizado no backend
- MCP exposto por HTTP/SSE e stdio wrapper
- deploy com Docker Compose em VPS

## Ponto de atencao

- papeis ativos de workspace: `owner` (alias operacional), `admin`, `manager`, `member`, `guest`
- `super_admin` e o unico papel de plataforma com bypass centralizado
