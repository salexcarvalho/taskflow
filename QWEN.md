# TaskFlow — Project Context

## Project Overview

**TaskFlow** is a multi-tenant task management MicroSaaS application focused on daily execution, workspace tenant isolation, and lean operational governance. It provides Kanban boards, task tracking, strategic planning, focus sessions, AI-powered insights, and operational reporting.

### Architecture

- **Backend**: FastAPI monolithic modular app (`routers`, `services`, `models`, `schemas`) with SQLAlchemy ORM, Alembic migrations, JWT authentication (access + refresh tokens), and centralized RBAC authorization via `authorization_service`.
- **Frontend**: React + Vite + React Query + Tailwind CSS with pages for Dashboard, Tasks, Boards, Planning, Focus Mode, Reports, and Settings.
- **Database**: SQLite for development; PostgreSQL recommended for production. Alembic manages migrations incrementally.

### Key Features (Implemented)

| Area | Status |
|------|--------|
| JWT Auth (login/refresh/me/logout) | ✅ Implemented |
| User CRUD (admin) | ✅ Implemented |
| Workspaces, members, invitations | ✅ Implemented |
| Multi-tenant core (boards/tasks/plans) | ✅ Implemented |
| RBAC per resource/action | ✅ Implemented (SaaS hardening) |
| Kanban backend + frontend | ✅ Implemented (D&D partial) |
| Task CRUD & planning | ✅ Implemented |
| Focus Mode | ✅ Implemented (pending: worker alerts) |
| AI OpenRouter integration | ✅ Implemented (priorities, stuck, next action, breakdown, budget) |
| Billing by plan | ⚠️ Partial (no real gateway) |
| Audit logs | ✅ Implemented (query + critical actions) |
| Notifications | ⚠️ Partial (models exist; full operation pending) |
| Alembic migrations | ✅ Implemented (revisions 0001–0003) |
| Automated tests | ⚠️ Partial (RBAC/policy suite with 11 tests) |

### RBAC Roles

`super_admin` > `owner` > `admin` > `manager` > `member` > `guest`

Authorization is enforced server-side via `resolve_workspace_id`, `require_permission(resource, action)`, and entity-specific guards (`require_board_access`, `require_task_access`, `require_plan_access`).

---

## Tech Stack

### Backend
- **Python** 3.11+
- **FastAPI** 0.109.0
- **SQLAlchemy** 2.0.25
- **Alembic** 1.13.1
- **Pydantic** 2.5.3 (+ pydantic-settings)
- **JWT**: python-jose + bcrypt
- **PDF**: WeasyPrint + Jinja2
- **DB**: SQLite (dev) / PostgreSQL 16 (prod recommended)
- **Testing**: pytest + pytest-asyncio + httpx

### Frontend
- **React** 18.2
- **Vite** 5.1
- **React Query** (@tanstack/react-query) 5.x
- **React Router** 6.22
- **Tailwind CSS** 3.4
- **Form validation**: react-hook-form + Zod
- **Drag & Drop**: @dnd-kit
- **Date handling**: date-fns

### Infrastructure
- **Docker Compose** for development (PostgreSQL + Backend + Frontend)
- **GitHub Actions** for CI/CD (build, test, Docker image push to GHCR)

---

## Project Structure

```
taskflow/
├── backend/
│   ├── app/
│   │   ├── routers/        # API route definitions (auth, tasks, boards, plans, etc.)
│   │   ├── services/       # Business logic (authorization_service, audit_service, etc.)
│   │   ├── models/         # SQLAlchemy models
│   │   ├── schemas/        # Pydantic schemas
│   │   └── main.py         # FastAPI application entry point
│   ├── migrations/         # Alembic migrations
│   ├── scripts/            # Seed scripts (seed_test_data.py, seed_rbac_scenario.py)
│   ├── tests/              # pytest test suite
│   ├── alembic.ini
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── components/     # React components
│   │   ├── pages/          # Page components (Dashboard, Tasks, Board, Focus, etc.)
│   │   ├── api/            # API client & query hooks
│   │   ├── context/        # Auth context
│   │   └── App.jsx         # React Router setup
│   ├── package.json
│   ├── tailwind.config.js
│   ├── vite.config.js
│   └── Dockerfile
├── docker-compose.yml
├── docker-compose.dev.yml
├── README.md
├── ARCHITECTURE.md
├── DATABASE.md
├── PERMISSIONS.md
├── FEATURES.md
├── FOCUS_MODE.md
├── AI_FEATURES.md
├── ROADMAP.md
└── PLANO_EXECUCAO_SAAS.md  # Next phase: user dropdown, projects, BR registration
```

---

## Building and Running

### Docker Compose (Recommended)

```bash
cd taskflow
docker compose up -d
```

- **Frontend**: http://localhost:3200
- **Backend**: http://localhost:8090
- **API Docs**: http://localhost:8090/docs
- **PostgreSQL**: localhost:5432

### Backend (Local)

```bash
cd taskflow/backend
python -m venv venv
source venv/bin/activate
pip install -r requirements.txt

# Set environment variables (or use .env)
export DATABASE_URL=sqlite:///./taskflow.db
export SECRET_KEY=dev-secret-key

# Run migrations
alembic upgrade head

# Seed test data
PYTHONPATH=. python scripts/seed_test_data.py --reset

# Start server
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### Frontend (Local)

```bash
cd taskflow/frontend
npm install

# Set VITE_API_URL in .env (default: http://localhost:8090/api/v1)
npm run dev
```

### Running Tests

```bash
# Backend
cd taskflow/backend
pytest

# Frontend build check
cd taskflow/frontend
npm run build
```

### Seed Users (Default Password: `Taskflow123!`)

| Email | Role |
|-------|------|
| `owner@acme.com` | owner (acme-workspace) |
| `admin@acme.com` | admin |
| `superadmin@taskflow.io` | super_admin (platform) |

---

## API Endpoints (Key Routes)

| Area | Routes |
|------|--------|
| Auth | `/auth/*` (login, refresh, logout, me) |
| Workspaces | `/workspaces/*` (CRUD, ownership transfer) |
| Boards | `/boards/*` (tenant-aware) |
| Tasks | `/tasks/*` (tenant-aware) |
| Plans | `/plans/*` (tenant-aware) |
| Dashboard | `/dashboard` (tenant-aware) |
| Focus | `/focus/*` (sessions CRUD) |
| AI | `/ai/*` (insights, budget, logs) |
| Billing | `/billing/*` |
| RBAC | `/rbac/me`, `/rbac/matrix` |
| Audit | `/audit/logs` |
| Notifications | `/notifications`, `/notifications/{id}/read`, `/notifications/mark-all-read` |

Base path: `/api/v1`

---

## Development Conventions

### Database
- All core entities are tenant-scoped via `workspace_id`.
- Migrations are incremental via Alembic — do not use `create_all` for schema evolution.
- Use `DateTime(timezone=True)` progressively.
- SQLite for dev, PostgreSQL for production.

### Authorization
- Frontend never decides permission — backend enforces all access.
- Every tenantized entity must be filtered by `workspace_id`.
- Admin actions and role changes are logged to `audit_logs`.
- `super_admin` is the only platform-level role; all others are workspace-scoped.

### Testing
- Backend uses pytest + pytest-asyncio + httpx for async API testing.
- RBAC/policy tests exist; expand coverage for cross-tenant and E2E scenarios.
- CI runs `pytest` on push/PR to `main` and `develop`.

### Code Style
- Backend: FastAPI + Pydantic v2 patterns, SQLAlchemy 2.0 style.
- Frontend: React functional components with hooks, React Query for data fetching, Tailwind for styling, Zod + react-hook-form for validation.

---

## Next Phase: PLANO_EXECUCAO_SAAS.md

The next planned deliverables are:

1. **User dropdown** in header: `Minha conta` → `/account`, `Alterar senha` → security section, `Configuração` → `/settings`, `Sair` → logout.
2. **Projects model** reusing `plans`: every task must belong to exactly 1 project (N:1 cardinality). Create `/projects` API aliases with `/plans` backward compatibility.
3. **BR registration** with strict validation: CPF/CNPJ (with check digits), Brazilian phone format, mandatory address fields for both PF (user) and PJ (workspace).

Implementation phases:
- **A**: Database migrations + BR validation schemas
- **B**: Backend endpoints (register, me update, change-password, projects aliases)
- **C**: Frontend (user dropdown, `/account` page, mandatory project on tasks, rename Planning → Projetos)
- **D**: Legacy compatibility + documentation updates

---

## CI/CD

GitHub Actions workflows:
- **CI** (`.github/workflows/ci.yml`): Runs on push/PR to `main`/`develop`. Backend: `pytest`. Frontend: `npm run build`. Docker smoke test.
- **CD** (`.github/workflows/cd.yml`): Runs on push to `main`, tags `v*`, and `workflow_dispatch`. Builds and pushes Docker images to GHCR.

---

## Key Technical Decisions

1. Maintain modular monolith — do not rewrite to microservices.
2. Gradually increase separation into application/domain/repository layers.
3. Consolidate observability and audit trails.
4. Migrate production to PostgreSQL as the SaaS standard.
5. `plans` becomes the functional concept of `projects` with legacy compatibility.
