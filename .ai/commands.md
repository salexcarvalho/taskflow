# Commands

Comandos reais disponíveis no projeto. Não inventados.

## Install

```bash
# Backend
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt

# Frontend
cd frontend
npm install
```

## Development

```bash
# Backend (hot reload)
cd backend && source venv/bin/activate
rtk uvicorn app.main:app --reload

# Frontend (Vite dev server)
cd frontend
rtk npm run dev

# Full stack via Docker Compose
rtk docker compose up --build
```

## Build

```bash
# Frontend production build
cd frontend
rtk npm run build

# Preview production build
rtk npm run preview

# Docker images
rtk docker compose -f docker-compose.prod.yml build
```

## Test

```bash
# Backend — todos os testes
cd backend && source venv/bin/activate
rtk pytest

# Backend — arquivo específico
rtk pytest tests/test_workspace_rbac.py -v

# Backend — teste específico
rtk pytest tests/test_workspace_rbac.py::test_resolve_workspace_id_uses_active_membership -v

# Backend — com cobertura
rtk pytest --cov=app --cov-report=term-missing

# Frontend — unitários (Vitest)
cd frontend
rtk npm run test:run

# Frontend — watch
rtk npm run test:watch

# Frontend — E2E (Playwright)
rtk npm run test:e2e
```

## Lint

```bash
# Frontend lint (se configurado)
cd frontend
npm run lint

# Com RTK
rtk lint
```

## Format

```bash
# Frontend format (se configurado)
cd frontend
npm run format
```

## Database

```bash
# Aplicar migrations pendentes
cd backend && source venv/bin/activate
alembic upgrade head

# Criar nova migration autogenerate
alembic revision --autogenerate -m "description"

# Reverter última migration
alembic downgrade -1

# Verificar estado das migrations
alembic current
alembic history
```

## Seed

```bash
# Seed completo (RBAC + tasks + focus + AI + billing)
cd backend && source venv/bin/activate
PYTHONPATH=. DATABASE_URL=sqlite:///./taskflow.db \
  python scripts/seed_test_data.py --reset

# Seed focado em RBAC/multi-tenant
PYTHONPATH=. DATABASE_URL=sqlite:///./taskflow.db \
  python scripts/seed_rbac_scenario.py --reset

# Logins de exemplo após seed:
# owner@acme.com / Taskflow123!
# admin@acme.com / Taskflow123!
# superadmin@taskflow.io / Taskflow123!
```

## Docker

```bash
# Subir ambiente de desenvolvimento
rtk docker compose up --build

# Subir em background
rtk docker compose up -d

# Parar
rtk docker compose down

# Parar e remover volumes
rtk docker compose down -v

# Staging
rtk docker compose -f docker-compose.stg.yml up -d

# Produção
rtk docker compose -f docker-compose.prod.yml up -d

# Logs de um serviço
rtk docker compose logs -f backend
rtk docker compose logs -f frontend
```

## Deploy

```bash
# Deploy de desenvolvimento
bash scripts/deploy.dev.sh

# Deploy de staging
bash scripts/deploy.stg.sh

# Deploy de produção (requer confirmação)
bash scripts/deploy.prod.sh

# Rollback
bash scripts/rollback.sh

# Health check
bash scripts/health-check.sh

# Validar PostgreSQL antes do deploy
bash scripts/validate-postgres.sh
```

## Troubleshooting

```bash
# Verificar variáveis de ambiente necessárias
cat backend/.env.example
cat frontend/.env.example

# Ver logs em tempo real
rtk docker compose logs -f

# Verificar status do backend
rtk curl -s http://localhost:8090/health

# Reiniciar serviço específico
rtk docker compose restart backend

# Acessar container
rtk docker compose exec backend bash
rtk docker compose exec frontend sh
```
