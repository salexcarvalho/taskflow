#!/usr/bin/env bash
set -euo pipefail

cat <<'EOF'
TaskFlow project reminders:
- Backend is FastAPI with SQLAlchemy/Alembic; frontend is React 18 with Vite.
- Multi-tenancy is enforced by workspace_id on core entities.
- Authorization decisions belong in the backend, centered on authorization_service.
- Critical surfaces: auth, RBAC, MCP, billing, notifications, and deploy scripts.
- Use the smallest validation that can falsify the current hypothesis.
EOF