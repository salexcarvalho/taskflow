# Docker Deployment — TaskFlow

Data de referência: **2026-07-10**.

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
# Criar .env na raiz, backend/.env e frontend/.env (ver seção Variáveis de Ambiente)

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
# Criar .env na raiz (ver seção Variáveis de Ambiente)

docker compose -p taskflow-prod -f docker-compose.prod.yml up -d --build
```

## Variáveis de Ambiente

### Staging

O Compose de staging lê `backend/.env` para as configurações da aplicação e usa o `.env` da raiz para interpolar `DB_PASSWORD`, imagens, portas e argumentos de build. O `VITE_API_URL` precisa estar no `.env` da raiz porque é aplicado durante o build do frontend.

```env
# .env na raiz
DB_USER=taskflow
DB_PASSWORD=<SENHA_FORTE>
DB_NAME=taskflow
BACKEND_CORS_ORIGINS=https://staging.exemplo.com
VITE_API_URL=https://staging.exemplo.com/api/v1
```

```env
# backend/.env
SECRET_KEY=<JWT_SECRET_ALEATORIO_COM_32_OU_MAIS_CARACTERES>
APP_BASE_URL=https://staging.exemplo.com
AUTO_INIT_DB=false
ENABLE_DEFAULT_ADMIN_SEED=false
```

### Produção

O Compose de produção não usa `env_file`: todas as variáveis são interpoladas a partir do `.env` da raiz ou do ambiente do processo. `DB_PASSWORD`, `SECRET_KEY`, `APP_BASE_URL` e `BACKEND_CORS_ORIGINS` são obrigatórias e o Compose falha antes de iniciar se estiverem ausentes.

```env
# .env na raiz
DB_USER=taskflow
DB_PASSWORD=<SENHA_FORTE>
DB_NAME=taskflow
SECRET_KEY=<JWT_SECRET_ALEATORIO_COM_32_OU_MAIS_CARACTERES>
APP_BASE_URL=https://app.exemplo.com
BACKEND_CORS_ORIGINS=https://app.exemplo.com
VITE_API_URL=/api/v1
```

> Staging e produção constroem `DATABASE_URL` automaticamente com o hostname interno `postgres`. Não salve credenciais reais no repositório; injete integrações como Stripe, SMTP, OpenRouter e MinIO pelo ambiente seguro do deploy.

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

O entrypoint do backend executa `alembic upgrade head` automaticamente antes de iniciar a aplicação quando `RUN_MIGRATIONS=true` (padrão). Antes de um deploy com migrations, revise a revision e confirme backup/rollback; para separar essa etapa do startup, defina `RUN_MIGRATIONS=false` e execute a migration de forma controlada:

```bash
docker compose -p taskflow-stg -f docker-compose.stg.yml exec backend alembic upgrade head
```

Não suba várias réplicas migrando simultaneamente. Em produção, o worker de notificações roda no lifespan e o Compose mantém um único processo Uvicorn até existir locking distribuído no outbox.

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
