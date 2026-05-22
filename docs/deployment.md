# Deployment

## Referencias canonicas

- `CICD_STAGING.md`
- `DOCKER_DEPLOYMENT.md`
- `.github/workflows/`

## Ambientes

- desenvolvimento: `docker-compose.yml`
- staging: `docker-compose.stg.yml`
- producao: `docker-compose.prod.yml`

## Regra operacional

Nenhum deploy, rollback ou migration deve ser executado automaticamente sem confirmacao humana.
