# Deployment Review

## Purpose

Validar que o TaskFlow está pronto para deploy em staging ou produção. Verificar builds, migrations, variáveis de ambiente, segurança, rollback e monitoramento.

## When to Use

- Antes de qualquer deploy em staging ou produção
- Em revisão de mudanças em `docker-compose.*.yml`, Dockerfiles, CI/CD workflows
- Ao adicionar ou modificar variáveis de ambiente
- Ao revisar scripts em `scripts/deploy*.sh`
- Quando release-agent coordena um release

## Required Context

- Ambiente destino: staging ou produção
- Lista de mudanças desde o último deploy
- `docker-compose.yml`, `docker-compose.stg.yml` ou `docker-compose.prod.yml`
- Arquivo de exemplo de env: `backend/.env.example`, `frontend/.env.example`
- Status de CI: todos os checks devem ter passado

## Inputs

- Branch e commit alvo
- Resultado de `alembic current` e `alembic history`
- Lista de variáveis de ambiente do ambiente destino
- Status de health checks dos serviços

## Steps

### 1. Build Verification

```bash
# Frontend
cd frontend && npm run build

# Docker
docker-compose -f docker-compose.prod.yml build

# Verificar que imagens foram geradas
docker images | grep taskflow
```

### 2. Environment Variables

- Toda var de `.env.example` está configurada no ambiente destino?
- `SECRET_KEY` tem valor seguro e único por ambiente?
- `DATABASE_URL` aponta para o banco correto?
- `BACKEND_CORS_ORIGINS` contém apenas origens permitidas para o ambiente?
- `AUTO_INIT_DB=false` em produção?
- `ENABLE_DEFAULT_ADMIN_SEED=false` em produção?
- `OPENROUTER_API_KEY` configurado se IA estiver ativa?
- `STRIPE_SECRET_KEY` e `STRIPE_WEBHOOK_SECRET` configurados se billing ativo?

### 3. Migrations

```bash
cd backend && source venv/bin/activate
alembic current      # ver estado atual
alembic history      # ver histórico
alembic upgrade head # aplicar migrations

# Testar rollback
alembic downgrade -1
alembic upgrade head
```

### 4. Storage

- MinIO/S3 configurado e acessível?
- Buckets necessários existem?
- Permissões de upload/download corretas?

### 5. Cache e Filas

- Worker de notificações iniciará corretamente?
- `NOTIFICATION_OUTBOX_WORKER_ENABLED` configurado?

### 6. Security Pre-Deploy

- Nenhum secret no código
- CORS restritivo
- HTTPS via Nginx configurado
- Headers de segurança no Nginx

### 7. CI/CD Checks

- GitHub Actions CI passou sem erros?
- SonarCloud sem issues críticas?
- Smoke tests Docker passaram?

### 8. Rollback Plan

```bash
# Rollback de imagem Docker
bash scripts/rollback.sh

# Rollback de migrations
cd backend && alembic downgrade -1
```

### 9. Post-Deploy Validation

```bash
bash scripts/health-check.sh
curl https://[domain]/health
```

## Validation

Deployment review passa quando:

- Build passou
- Migrations testadas (up e down)
- Env vars completas e corretas
- CI passou completamente
- Rollback plan documentado
- Nenhum secret exposto

## Output Format

```markdown
## Deployment Review: [ambiente] [data]

### Build: OK | FAILED
### Migrations: OK | PENDING | FAILED
### Env Vars: COMPLETE | MISSING: [lista]
### CI Status: PASSED | FAILED | UNKNOWN
### Security: OK | RISKS FOUND
### Rollback: READY | NOT DOCUMENTED

### Issues

| Severity | Check | Issue | Action |
|---|---|---|---|
| BLOCKING | | | |
| HIGH | | | |
| MEDIUM | | | |

### Decision: APPROVED FOR DEPLOY | BLOCKED
Confirmed by: [human reviewer]
```

## Safety Rules

- **Nunca executar deploy sem confirmação humana.**
- Não pule validação de staging antes de produção.
- Não faça deploy se CI está falhando.
- Não faça deploy sem plano de rollback.
- Não altere `.env` de produção sem documentar e confirmar com responsável.

## Examples

**Aprovado:**
Build OK, migrations testadas com downgrade/upgrade, todas as env vars presentes, CI verde, rollback via `scripts/rollback.sh` e `alembic downgrade -1` documentados. Deploy aprovado após confirmação humana.

**Bloqueado:**
`STRIPE_WEBHOOK_SECRET` ausente no ambiente de staging — billing não funcionaria. Deploy bloqueado até configuração da var.
