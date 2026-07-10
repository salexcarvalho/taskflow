#!/usr/bin/env bash
set -euo pipefail

cat <<'EOF'
TaskFlow project reminders:
- Backend: FastAPI + SQLAlchemy + Alembic. Frontend: React 18 + Vite + Tailwind.
- Enforce workspace_id on tenantized entities and keep authorization in the backend.
- High-risk areas: auth, RBAC, MCP, billing, notifications, and Docker deploy flows.
- Prefer rtk-prefixed validation commands and the narrowest executable check available.
- Read AGENTS.md and .ai/* docs before expanding scope on non-trivial tasks.
EOF