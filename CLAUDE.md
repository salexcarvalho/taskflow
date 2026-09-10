# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Shared AI Project Structure

The repository now includes a standardized agent layer for persistent context and reusable automation assets.

- `AGENTS.md` — cross-agent operating guide for the repository
- `.ai/` — shared persistent context (`project`, `architecture`, `conventions`, `decisions`, `roadmap`, `context`)
- `.claude/` — Claude-specific hooks, commands, settings, and reusable skills
- `.codex/` — Codex-specific config, prompts, hooks, and skills
- `agents/` — specialized domain agents
- `specs/`, `prompts/`, `sessions/`, `results/`, `docs/` — reusable delivery and traceability surfaces

When a task is non-trivial, read `.ai/project.md`, `.ai/architecture.md`, and `.ai/conventions.md` before expanding scope.

## Commands

### Backend

```bash
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt

# Run dev server
rtk uvicorn app.main:app --reload

# Run all tests
rtk pytest

# Run single test file
rtk pytest tests/test_workspace_rbac.py -v

# Run single test
rtk pytest tests/test_workspace_rbac.py::test_resolve_workspace_id_uses_active_membership -v

# Migrations
rtk alembic upgrade head
rtk alembic revision --autogenerate -m "description"
rtk alembic downgrade -1
```

### Frontend

```bash
cd frontend
npm install

rtk npm run dev      # dev server (Vite)
rtk npm run build    # production build
rtk npm run preview  # preview production build
```

### Docker (full stack)

```bash
rtk docker compose up --build
```

### Import de cenários de teste

```bash
cd backend && source venv/bin/activate

PYTHONPATH=. DATABASE_URL=sqlite:///./taskflow.db \
  python scripts/import_test_scenarios.py \
    --dir /caminho/para/ScoutManager/specs/tests \
    --workspace acme-workspace \
    --board "Testes — ScoutManager" \
    --project "ScoutManager"
```

Idempotente — reimportar atualiza título/categoria/Gherkin e nunca sobrescreve o
resultado do teste nem a coluna do Kanban. Formato e contratos em
[`docs/testing/README.md`](docs/testing/README.md).

### Seed data

```bash
cd backend && source venv/bin/activate

# Full demo seed (RBAC + tasks + focus + AI + billing)
PYTHONPATH=. DATABASE_URL=sqlite:///./taskflow.db python scripts/seed_test_data.py --reset

# RBAC/multi-tenant focused seed
PYTHONPATH=. DATABASE_URL=sqlite:///./taskflow.db python scripts/seed_rbac_scenario.py --reset
```

Seed user password: `Taskflow123!`. Example logins: `owner@acme.com`, `admin@acme.com`, `superadmin@taskflow.io`.

## Architecture

### Backend (`backend/app/`)

FastAPI app with all routes under `/api/v1`. Entry point: `main.py`.

**Layer structure:**
- `routers/` — HTTP handlers (auth, users, boards, tasks, plans, projects, dashboard, workspaces, focus, ai, billing, rbac, audit, notifications, test_scenarios)
- `services/` — Business logic; `authorization_service.py` is the central RBAC enforcer
- `models/` — SQLAlchemy ORM models
- `schemas/` — Pydantic request/response schemas
- `database.py` — SQLAlchemy engine + `SessionLocal`
- `config.py` — Pydantic Settings (reads from env)

**Multi-tenancy:** Every core entity (`boards`, `tasks`, `plans`, `projects`, `focus_sessions`) is scoped by `workspace_id`. All router handlers resolve the active workspace and pass it to services.

**RBAC:** `authorization_service.require_permission(resource, action)` is called in every protected endpoint. Roles live in `WorkspaceMember.role` (`owner` alias, `admin`, `manager`, `member`, `guest`). Platform-level `super_admin` bypasses workspace RBAC.

**Auth:** JWT access + refresh tokens. Refresh tokens persisted in DB. `auth_service.get_current_user` is the FastAPI dependency used across routers.

**Notification outbox:** Background asyncio worker started in the FastAPI lifespan (`main.py`). Controlled by `NOTIFICATION_OUTBOX_WORKER_ENABLED` env var.

**AI:** OpenRouter provider via `ai_service.py`. Features: task prioritization, stuck detection, next-action suggestion, task breakdown, budget tracking per workspace.

**Database:** SQLite for dev (`taskflow.db`), PostgreSQL for prod. Migrations in `migrations/` managed by Alembic (`alembic.ini`).

### Frontend (`frontend/src/`)

React 18 SPA built with Vite. The frontend has Vitest unit tests and Playwright specs.

**Key patterns:**
- **API layer:** Axios instance with workspace tenant header resolution; TanStack Query (`@tanstack/react-query`) for server state
- **Auth state:** React Context (`AuthContext`) wrapping the app
- **Forms:** React Hook Form + Zod validation
- **Drag-and-drop:** `@dnd-kit` (kanban board columns/tasks)
- **Styling:** Tailwind CSS; dark mode supported via class toggle

**Pages:** Auth flows, Dashboard (executive summary), Kanban boards, Task management, Focus mode, Reports, Billing, RBAC/Permissions, Workspace settings.

### CI/CD

- `ci.yml`: runs `pytest` + `npm run build` + smoke Docker tests on push/PR to `main`/`develop`
- `cd.yml`: builds and pushes Docker images to GHCR on push to `main` or version tags
- `deploy-staging.yml` / `deploy-prod.yml`: full deployment orchestration

## Key Environment Variables

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | SQLAlchemy URL (`sqlite:///./taskflow.db` or `postgresql://...`) |
| `SECRET_KEY` | JWT signing key |
| `BACKEND_CORS_ORIGINS` | Comma-separated allowed origins |
| `AUTO_INIT_DB` | Auto-run `init_db()` on startup |
| `ENABLE_DEFAULT_ADMIN_SEED` | Seed default admin user on startup |
| `DEFAULT_ADMIN_EMAIL` / `DEFAULT_ADMIN_PASSWORD` | Credentials for seeded admin |
| `OPENROUTER_API_KEY` | AI features via OpenRouter |
| `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` | Billing (scaffolded) |
| `NOTIFICATION_OUTBOX_WORKER_ENABLED` | Enable background notification worker |
| `TEST_SCENARIOS_ROOT` | Raiz permitida para `POST /test-runs/import`; vazio desabilita a rota |
| `VITE_API_URL` | Frontend → backend API URL |

See `backend/.env.example` and `frontend/.env.example` for full lists.

## Status of Key Areas

| Area | Status |
|---|---|
| Auth, RBAC, multi-tenancy | Complete |
| Kanban, tasks, plans, projects | Complete |
| Focus mode | Complete (minor gaps) |
| AI (OpenRouter) | Complete (minor gaps) |
| Dashboard, reports | Complete |
| Audit logs | Complete |
| Notifications | Partial — outbox infra ready, dispatch incomplete |
| Billing/Stripe | Partial — checkout, portal and webhook exist; production validation still pending |
| E2E tests | Partial — Playwright exists, but coverage is still narrow |
| Test scenarios (import de `specs/tests`) | Complete — parser, importador idempotente, eixo de resultado, board e PDF |

<!-- rtk-instructions v2 -->
# RTK (Rust Token Killer) - Token-Optimized Commands

## Golden Rule

**Always prefix commands with `rtk`**. If RTK has a dedicated filter, it uses it. If not, it passes through unchanged. This means RTK is always safe to use.

**Important**: Even in command chains with `&&`, use `rtk`:
```bash
# ❌ Wrong
git add . && git commit -m "msg" && git push

# ✅ Correct
rtk git add . && rtk git commit -m "msg" && rtk git push
```

## RTK Commands by Workflow

### Build & Compile (80-90% savings)
```bash
rtk cargo build         # Cargo build output
rtk cargo check         # Cargo check output
rtk cargo clippy        # Clippy warnings grouped by file (80%)
rtk tsc                 # TypeScript errors grouped by file/code (83%)
rtk lint                # ESLint/Biome violations grouped (84%)
rtk prettier --check    # Files needing format only (70%)
rtk next build          # Next.js build with route metrics (87%)
```

### Test (60-99% savings)
```bash
rtk cargo test          # Cargo test failures only (90%)
rtk go test             # Go test failures only (90%)
rtk jest                # Jest failures only (99.5%)
rtk vitest              # Vitest failures only (99.5%)
rtk playwright test     # Playwright failures only (94%)
rtk pytest              # Python test failures only (90%)
rtk rake test           # Ruby test failures only (90%)
rtk rspec               # RSpec test failures only (60%)
rtk test <cmd>          # Generic test wrapper - failures only
```

### Git (59-80% savings)
```bash
rtk git status          # Compact status
rtk git log             # Compact log (works with all git flags)
rtk git diff            # Compact diff (80%)
rtk git show            # Compact show (80%)
rtk git add             # Ultra-compact confirmations (59%)
rtk git commit          # Ultra-compact confirmations (59%)
rtk git push            # Ultra-compact confirmations
rtk git pull            # Ultra-compact confirmations
rtk git branch          # Compact branch list
rtk git fetch           # Compact fetch
rtk git stash           # Compact stash
rtk git worktree        # Compact worktree
```

Note: Git passthrough works for ALL subcommands, even those not explicitly listed.

### GitHub (26-87% savings)
```bash
rtk gh pr view <num>    # Compact PR view (87%)
rtk gh pr checks        # Compact PR checks (79%)
rtk gh run list         # Compact workflow runs (82%)
rtk gh issue list       # Compact issue list (80%)
rtk gh api              # Compact API responses (26%)
```

### JavaScript/TypeScript Tooling (70-90% savings)
```bash
rtk pnpm list           # Compact dependency tree (70%)
rtk pnpm outdated       # Compact outdated packages (80%)
rtk pnpm install        # Compact install output (90%)
rtk npm run <script>    # Compact npm script output
rtk npx <cmd>           # Compact npx command output
rtk prisma              # Prisma without ASCII art (88%)
rtk uv run <cmd>        # Compact uv project command output
```

### Files & Search (60-75% savings)
```bash
rtk ls <path>           # Tree format, compact (65%)
rtk read <file>         # Code reading with filtering (60%)
rtk grep <pattern>      # Search grouped by file (75%). Format flags (-c, -l, -L, -o, -Z) run raw.
rtk find <pattern>      # Find grouped by directory (70%)
```

### Analysis & Debug (70-90% savings)
```bash
rtk err <cmd>           # Filter errors only from any command
rtk log <file>          # Deduplicated logs with counts
rtk json <file>         # JSON structure without values
rtk deps                # Dependency overview
rtk env                 # Environment variables compact
rtk summary <cmd>       # Smart summary of command output
rtk diff                # Ultra-compact diffs
```

### Infrastructure (85% savings)
```bash
rtk docker ps           # Compact container list
rtk docker images       # Compact image list
rtk docker logs <c>     # Deduplicated logs
rtk kubectl get         # Compact resource list
rtk kubectl logs        # Deduplicated pod logs
```

### Network (65-70% savings)
```bash
rtk curl <url>          # Compact HTTP responses (70%)
rtk wget <url>          # Compact download output (65%)
```

### Meta Commands
```bash
rtk gain                # View token savings statistics
rtk gain --history      # View command history with savings
rtk discover            # Analyze Claude Code sessions for missed RTK usage
rtk proxy <cmd>         # Run command without filtering (for debugging)
rtk init                # Add RTK instructions to CLAUDE.md
rtk init --global       # Add RTK to ~/.claude/CLAUDE.md
```

## Token Savings Overview

| Category | Commands | Typical Savings |
|----------|----------|-----------------|
| Tests | vitest, playwright, cargo test | 90-99% |
| Build | next, tsc, lint, prettier | 70-87% |
| Git | status, log, diff, add, commit | 59-80% |
| GitHub | gh pr, gh run, gh issue | 26-87% |
| Package Managers | pnpm, npm, npx | 70-90% |
| Files | ls, read, grep, find | 60-75% |
| Infrastructure | docker, kubectl | 85% |
| Network | curl, wget | 65-70% |

Overall average: **60-90% token reduction** on common development operations.
<!-- /rtk-instructions -->

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- For codebase questions, first run `graphify query "<question>"` when graphify-out/graph.json exists. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
