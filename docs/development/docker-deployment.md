# Docker Deployment — TaskFlow

Data de referência: **2026-05-02**.

## Visão Geral

O stack completo (PostgreSQL + Backend FastAPI + Frontend React/Nginx) é gerenciado por um único `docker-compose` por ambiente. As imagens são buildadas diretamente na VPS — sem registro externo de imagens.

| Arquivo | Ambiente | Porta Frontend | Porta Backend |
|---|---|---|---|
| `docker-compose.yml` | Desenvolvimento local | 3200 | 8090 |
| `docker-compose.stg.yml` | Staging (VPS) | 3200 | 8090 |
| `docker-compose.prod.yml` | Produção (VPS) | 80 | interno |

## Desenvolvimento Local

```bash
# Subir todo o stack
docker compose up -d

# Acompanhar logs
docker compose logs -f

# Rebuild após mudanças de código
docker compose up -d --build

# Parar tudo
docker compose down
```

Acesse:
- Frontend: `http://localhost:3200`
- Backend / Swagger: `http://localhost:8090/docs`
- MinIO Console: `http://localhost:9010`

## Staging (VPS)

```bash
# Primeiro deploy: clonar e configurar .env
git clone -b staging https://github.com/salexcarvalho/taskflow /srv/planivus/staging
cd /srv/planivus/staging
# Criar backend/.env e frontend/.env (ver seção Variáveis de Ambiente)

# Subir o stack
docker compose -p taskflow-stg -f docker-compose.stg.yml up -d --build

# Verificar saúde
curl http://localhost:8090/health
docker compose -p taskflow-stg -f docker-compose.stg.yml ps
```

## Produção (VPS)

```bash
git clone -b main https://github.com/salexcarvalho/taskflow /srv/planivus/production
cd /srv/planivus/production
# Criar backend/.env e frontend/.env

docker compose -p taskflow-prod -f docker-compose.prod.yml up -d --build
```

## Variáveis de Ambiente

### backend/.env

```env
DATABASE_URL=postgresql+psycopg://taskflow:<SENHA>@postgres:5432/taskflow
SECRET_KEY=<JWT_SECRET_LONGO>
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=480
REFRESH_TOKEN_EXPIRE_DAYS=7
BACKEND_CORS_ORIGINS=http://<HOST>:3200
DB_USER=taskflow
DB_PASSWORD=<SENHA>
DB_NAME=taskflow
AUTO_INIT_DB=false
```

> O `docker-compose.stg.yml` e `docker-compose.prod.yml` sobrescrevem `DATABASE_URL` automaticamente usando o hostname `postgres` (service name do Docker). O valor no `.env` é ignorado para essa variável.

### frontend/.env

```env
VITE_API_URL=http://<HOST>:8090/api/v1
```

## Health Checks

Todos os serviços têm health check configurado:

| Serviço | Endpoint | Intervalo |
|---|---|---|
| postgres | `pg_isready` | 5s |
| backend | `GET /health` (HTTP 200) | 15s |
| frontend | `GET /` (HTTP 200) | 30s |
| minio (dev) | `GET /minio/health/live` | 15s |

O `backend` depende de `postgres: healthy`. O `frontend` depende de `backend: healthy`.

## Migrações

As migrações Alembic **não rodam automaticamente** no compose. Execute manualmente após o primeiro deploy ou após migrations novas:

```bash
docker compose -p taskflow-stg -f docker-compose.stg.yml exec backend alembic upgrade head
```

## Troubleshooting

### Backend não conecta ao PostgreSQL

Verifique se `DATABASE_URL` no `.env` usa `postgres` como host (não `localhost`). O compose de stg/prod já sobrescreve essa variável, mas confirme se o `.env` não está sendo usado diretamente.

### Nginx: Permission denied em /var/cache/nginx

O `Dockerfile.prod` do frontend já corrige as permissões. Se o erro persistir, rebuild:
```bash
docker compose -p taskflow-stg -f docker-compose.stg.yml build --no-cache frontend
```

### Ver logs de um serviço

```bash
docker compose -p taskflow-stg -f docker-compose.stg.yml logs -f backend
docker compose -p taskflow-stg -f docker-compose.stg.yml logs -f frontend
```

### Conectar ao banco

```bash
docker compose -p taskflow-stg -f docker-compose.stg.yml exec postgres psql -U taskflow -d taskflow
```

## Próximos Passos (Futuro)

- Publicação de imagens no GHCR para deploys sem rebuild na VPS.
- Reverse proxy Nginx/Caddy com SSL/TLS automático (Let's Encrypt).
- Volumes nomeados com backup automatizado.

