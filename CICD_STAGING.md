# CI/CD para Staging

Este é o caminho mínimo para colocar o TaskFlow em staging usando GitHub Actions, GHCR e uma VPS com Docker Compose.

## Estado Atual

| Arquivo | Papel | Status |
|---|---|---|
| `.github/workflows/ci.yml` | lint, testes, build frontend e smoke Docker | manter como gate de PR/push |
| `.github/workflows/sonarqube.yml` | cobertura backend/frontend e scan SonarCloud | depende de `SONAR_TOKEN` e projeto Sonar configurado |
| `.github/workflows/deploy-staging.yml` | build/push das imagens e deploy via SSH | caminho principal para staging |
| `.github/workflows/cd.yml` | publica imagens em `main`/tags | redundante com deploys completos; manter só se quiser publicação sem deploy |
| `.github/workflows/deploy-prod.yml` | release por tag e deploy produção | ainda precisa revisão antes de produção |
| `deploy.sh` | orquestração local/dev antiga | útil para dev, não é o caminho de CI/CD |
| `scripts/deploy.stg.sh` | deploy manual de staging na VPS | alinhado ao Compose de staging |

## O Que Precisa Configurar no GitHub

Secrets obrigatórios para staging:

| Secret | Uso |
|---|---|
| `STAGING_HOST` | host/IP da VPS de staging |
| `STAGING_USER` | usuário SSH da VPS |
| `STAGING_SSH_KEY` | chave privada para acessar a VPS |
| `GHCR_PAT` | token GitHub com `read:packages` para a VPS puxar imagens privadas do GHCR |
| `SONAR_TOKEN` | apenas se o workflow SonarQube ficar ativo |

O workflow nao depende de Slack. O resultado do deploy fica no resumo nativo do GitHub Actions.

Permissões:
- Em `Settings > Actions > General`, permitir `Read and write permissions` para o `GITHUB_TOKEN`.
- Se o pacote GHCR for privado, garantir que `GHCR_PAT` tenha acesso ao pacote.
- Criar environment `staging` em `Settings > Environments`.

## O Que Precisa Existir na VPS

1. Docker e Docker Compose plugin instalados.
2. Repositório clonado em `~/taskflow`.
3. Arquivo `~/taskflow/.env.staging`, baseado em `.env.staging.example`.
4. Usuário do deploy com permissão para rodar Docker.
5. Porta `8090` liberada para health check interno/externo conforme seu proxy.

## Fluxo Recomendado

1. Abra PR para `develop`.
2. Aguarde o workflow `CI`.
3. Merge em `develop`.
4. O workflow `Deploy to Staging` vai:
   - rodar testes backend;
   - publicar `taskflow-backend:staging-<run_number>`;
   - publicar `taskflow-frontend:staging-<run_number>`;
   - acessar a VPS via SSH;
   - puxar as imagens publicadas;
   - rodar migrations;
   - subir backend/frontend;
   - validar `http://localhost:8090/docs`.

## Redundancias Encontradas

- `deploy-staging.yml` e `cd.yml` ambos publicavam imagens. Para staging, o arquivo correto é `deploy-staging.yml`, porque publica e implanta.
- `deploy.sh` cria `.env` local e usa Compose por subpastas; é fluxo de desenvolvimento, não staging.
- `deploy-prod.yml` ainda aponta para `CHANGELOG.md` inexistente e endpoints de smoke que não existem no backend atual (`/api/v1/auth/health`, `/api/v1/health/db`). Não use em produção antes de corrigir isso.

## Checklist Rapido para Staging

- [ ] Criar `STAGING_HOST`, `STAGING_USER`, `STAGING_SSH_KEY`, `GHCR_PAT`.
- [ ] Criar `~/taskflow/.env.staging` na VPS.
- [ ] Rodar `docker login ghcr.io` uma vez na VPS para validar o token.
- [ ] Fazer push/merge em `develop`.
- [ ] Confirmar health em `http://<staging-host>:8090/health`.
- [ ] Confirmar frontend em `http://<staging-host>:3200`.
