# TaskFlow Separated Docker Deployment Guide

## Overview

TaskFlow is now configured for **separated containerized deployment**:
- **Backend**: FastAPI + PostgreSQL (runs in `backend/`)
- **Frontend**: Vite + React (runs in `frontend/`)
- **Shared Network**: `taskflow-network` for inter-service communication

## Prerequisites

- Docker & Docker Compose installed
- Both `backend/` and `frontend/` directories present
- `.env` files configured in both directories (see `.env.example`)

## Deployment Steps

### Step 1: Create Shared Network

The network must exist BEFORE starting services.

```bash
cd /path/to/taskflow
docker-compose -f docker-compose.network.yml up -d
```

This creates the `taskflow-network` bridge that both backend and frontend use.

### Step 2: Start Backend (PostgreSQL + API)

```bash
cd backend/
docker-compose up -d
```

This starts:
- **PostgreSQL** on port `5432` (exposed to host)
- **FastAPI Backend** on port `8090` (exposed to host as `http://localhost:8090`)
- Runs `alembic upgrade head` to initialize database schema

**Health Check:**
```bash
curl http://localhost:8090/health
```

### Step 3: Start Frontend (Vite + React)

```bash
cd frontend/
docker-compose up -d
```

This starts:
- **React Frontend** on port `3200` (exposed to host as `http://localhost:3200`)
- VITE_API_URL defaults to `http://localhost:8090/api/v1`

**Access Frontend:**
Open `http://localhost:3200` in your browser.

## Configuration

### Backend Environment (backend/.env)

```env
DATABASE_URL=postgresql+psycopg://taskflow:taskflow@postgres:5432/taskflow
SECRET_KEY=your-secret-key-here
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=480
REFRESH_TOKEN_EXPIRE_DAYS=7
BACKEND_CORS_ORIGINS=http://localhost:3200,http://127.0.0.1:3200,http://localhost:5173
```

### Frontend Environment (frontend/.env)

```env
VITE_API_URL=http://localhost:8090/api/v1
```

## Networking Details

### Inter-Service Communication

Services communicate via the shared `taskflow-network`:
- Frontend container → Backend container via `http://taskflow-backend:8000/api/v1` (internal)
- Frontend browser → Backend via `http://localhost:8090/api/v1` (external)

### Port Mapping

| Service | Container Port | Host Port | Access |
|---------|----------------|-----------|--------|
| PostgreSQL | 5432 | 5432 | `localhost:5432` |
| Backend (FastAPI) | 8000 | 8090 | `http://localhost:8090` |
| Frontend (Vite) | 3000 | 3200 | `http://localhost:3200` |

## Stopping Services

```bash
# Stop frontend
cd frontend/ && docker-compose down

# Stop backend
cd backend/ && docker-compose down

# Stop network (optional, networks don't consume resources when empty)
docker-compose -f docker-compose.network.yml down
```

## Viewing Logs

```bash
# Backend logs
cd backend/ && docker-compose logs -f backend

# Frontend logs
cd frontend/ && docker-compose logs -f frontend

# PostgreSQL logs
cd backend/ && docker-compose logs -f postgres
```

## Database

PostgreSQL is automatically initialized with:
- Database: `taskflow`
- User: `taskflow`
- Password: `taskflow` (default, configure in `.env`)

Migrations run automatically on backend startup via `alembic upgrade head`.

## Production Deployment

For production:

1. Update `.env` with production values
2. Use production-grade PostgreSQL (managed service recommended)
3. Configure reverse proxy (Nginx/Caddy) for SSL/TLS
4. Use `docker-compose.prod.yml` variant or adjust build args
5. Implement proper secret management (Docker Secrets, Vault, etc.)
6. Configure health checks and auto-restart policies

## Troubleshooting

### Network Issues

If services can't communicate:
```bash
# Verify network exists
docker network ls | grep taskflow-network

# Inspect network
docker network inspect taskflow-network

# Ensure both compose files reference external: true
grep -A2 "taskflow-network:" backend/docker-compose.yml
grep -A2 "taskflow-network:" frontend/docker-compose.yml
```

### Database Connection Issues

```bash
# Check PostgreSQL status
docker exec taskflow-postgres pg_isready -U taskflow

# Connect to database
docker exec -it taskflow-postgres psql -U taskflow -d taskflow
```

### Port Conflicts

If ports are already in use:
```bash
# Change in backend/.env: DB_PORT=5433, BACKEND_PORT=8091
# Change in frontend/.env or docker-compose: FRONTEND_PORT=3201
```

### Container Won't Start

```bash
# Check logs
docker-compose logs

# Verify images built correctly
docker images | grep taskflow

# Rebuild
docker-compose build --no-cache
```

## File Structure

```
taskflow/
├── docker-compose.network.yml      # Shared network definition
├── backend/
│   ├── docker-compose.yml          # Backend + PostgreSQL (external network)
│   ├── .env                        # Backend configuration
│   ├── Dockerfile                  # Backend image
│   └── app/
├── frontend/
│   ├── docker-compose.yml          # Frontend only (external network)
│   ├── .env                        # Frontend configuration
│   ├── Dockerfile                  # Frontend image
│   └── src/
```

## Next Steps

1. ✅ Verify both docker-compose files use `external: true`
2. ✅ Create shared network: `docker-compose -f docker-compose.network.yml up -d`
3. ✅ Start backend: `cd backend && docker-compose up -d`
4. ✅ Start frontend: `cd frontend && docker-compose up -d`
5. ✅ Verify connectivity: `http://localhost:3200`

