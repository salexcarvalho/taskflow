# Deployment

## Referencias canonicas

- `docs/development/ci-cd-staging.md`
- `docs/development/docker-deployment.md`
- `.github/workflows/`

## Ambientes

- desenvolvimento: `docker-compose.yml`
- staging: `docker-compose.stg.yml`
- producao: `docker-compose.prod.yml`

## Regra operacional

Nenhum deploy, rollback ou migration deve ser executado automaticamente sem confirmacao humana.

## Observacoes

- o fluxo atual principal e deploy por SSH com `git pull` + `docker compose up --build`
- `.github/workflows/cd.yml` publica imagens no GHCR, mas nao e o caminho primario usado hoje
