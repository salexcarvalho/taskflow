# Architecture

Resumo operacional da arquitetura para onboarding rapido.

## Canonicos tecnicos

- `ARCHITECTURE.md`
- `.ai/architecture.md`
- `AGENTS.md`

## Resumo

- monolito modular FastAPI + React
- multi-tenant por workspace
- RBAC centralizado no backend
- MCP exposto por HTTP/SSE e stdio wrapper
- deploy com Docker Compose em VPS
