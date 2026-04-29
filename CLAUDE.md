# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

### Backend

```bash
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt

# Run dev server
uvicorn app.main:app --reload

# Run all tests
pytest

# Run single test file
pytest tests/test_rbac.py -v

# Run single test
pytest tests/test_rbac.py::test_function_name -v

# Migrations
alembic upgrade head
alembic revision --autogenerate -m "description"
alembic downgrade -1
```

### Frontend

```bash
cd frontend
npm install

npm run dev      # dev server (Vite)
npm run build    # production build
npm run preview  # preview production build
```

### Docker (full stack)

```bash
docker-compose up --build
```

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
- `routers/` — HTTP handlers (auth, users, boards, tasks, plans, projects, dashboard, workspaces, focus, ai, billing, rbac, audit, notifications)
- `services/` — Business logic; `authorization_service.py` is the central RBAC enforcer
- `models/` — SQLAlchemy ORM models
- `schemas/` — Pydantic request/response schemas
- `database.py` — SQLAlchemy engine + `SessionLocal`
- `config.py` — Pydantic Settings (reads from env)

**Multi-tenancy:** Every core entity (`boards`, `tasks`, `plans`, `projects`, `focus_sessions`) is scoped by `workspace_id`. All router handlers resolve the active workspace and pass it to services.

**RBAC:** `authorization_service.require_permission(resource, action)` is called in every protected endpoint. Roles live in `WorkspaceMember.role` (owner/admin/member/viewer). Platform-level super_admin bypasses workspace RBAC.

**Auth:** JWT access + refresh tokens. Refresh tokens persisted in DB. `auth_service.get_current_user` is the FastAPI dependency used across routers.

**Notification outbox:** Background asyncio worker started in the FastAPI lifespan (`main.py`). Controlled by `NOTIFICATION_OUTBOX_WORKER_ENABLED` env var.

**AI:** OpenRouter provider via `ai_service.py`. Features: task prioritization, stuck detection, next-action suggestion, task breakdown, budget tracking per workspace.

**Database:** SQLite for dev (`taskflow.db`), PostgreSQL for prod. Migrations in `migrations/` managed by Alembic (`alembic.ini`).

### Frontend (`frontend/src/`)

React 18 SPA built with Vite. No test suite currently.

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
| `VITE_API_BASE_URL` | Frontend → backend API URL |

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
| Billing/Stripe | Partial — structure ready, no real gateway |
| E2E tests | Missing — backend has RBAC/policy unit tests only |
