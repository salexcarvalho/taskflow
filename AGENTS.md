# AGENTS.md

Guia canônico para agentes, automações e revisores neste repositório.

## Objetivo

Padronizar o uso do projeto com Claude Code, Codex, Cursor, Windsurf, Grok e outros agentes que precisem de contexto persistente, regras de operação e superfícies reutilizáveis.

## Ordem de leitura recomendada

1. `.ai/project.md`
2. `.ai/architecture.md`
3. `.ai/conventions.md`
4. `.ai/decisions.md`
5. `CLAUDE.md` ou `CODEX.md`
6. `specs/` e `prompts/` quando a tarefa exigir
7. `sessions/` e `results/` para continuidade operacional

## Superfícies padronizadas

- `.ai/`: contexto persistente e compartilhado entre ferramentas.
- `.claude/`: configurações, hooks e skills orientadas ao Claude Code.
- `.codex/`: configurações, hooks, skills e prompts orientados ao Codex.
- `agents/`: agentes especializados por domínio.
- `specs/`: contratos funcionais e templates por feature.
- `prompts/`: prompts reutilizáveis e agnósticos de editor.
- `sessions/`: registro de sessão e handoff entre ciclos.
- `results/`: armazenamento de saídas, auditorias e artefatos finais.
- `docs/`: documentação operacional consolidada.

## Resumo do projeto

- Produto: TaskFlow.
- Domínio: task manager SaaS multi-tenant com foco em execucao, governanca e IA aplicada.
- Backend: FastAPI + SQLAlchemy + Alembic.
- Frontend: React 18 + Vite + Tailwind + TanStack Query.
- Banco: SQLite no desenvolvimento e PostgreSQL em deploys.
- Integrações sensiveis: JWT, RBAC, MCP, Stripe, notificacoes e storage S3/MinIO.

## Regras operacionais

- Preserve a separacao entre `backend/` e `frontend/`.
- Nao altere codigo da aplicacao sem escopo claro ou validacao correspondente.
- Toda mudanca que toque auth, RBAC ou tenantizacao exige revisao de isolamento por `workspace_id`.
- Nao rode migrations, resets destrutivos ou deploys sem confirmacao humana.
- Prefira validacoes focadas: pytest do backend, build/test do frontend, e smoke checks por area.

## Validacao rapida

- Backend: `cd backend && rtk pytest`
- Frontend build: `cd frontend && rtk npm run build`
- Frontend unitario: `cd frontend && rtk vitest run`
- E2E: `cd frontend && rtk playwright test`

## Areas criticas

- Autenticacao e refresh tokens.
- RBAC por workspace e bypass de `super_admin`.
- Entidades tenantizadas por `workspace_id`.
- Billing e webhooks Stripe.
- MCP server e exposicao de ferramentas para agentes.
- Worker de notificacoes e integrações externas.
