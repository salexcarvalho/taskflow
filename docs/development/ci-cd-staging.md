# CI/CD — Staging e Produção

Data de referência: **2026-05-02**.

## Estratégia Atual: Deploy por Git Pull

O deploy é feito via SSH direto na VPS. O GitHub Actions faz `git pull` no servidor e sobe os contêineres com `docker compose up --build`. Não há publicação em GHCR — as imagens são buildadas diretamente na VPS.

## Arquivos de Workflow

| Arquivo | Papel | Status |
|---|---|---|
| `.github/workflows/ci.yml` | lint, testes, build frontend e smoke Docker | gate de PR/push |
| `.github/workflows/deploy-staging.yml` | git-pull + `docker compose up --build` via SSH na VPS staging | ativo |
| `.github/workflows/deploy-prod.yml` | git-pull + `docker compose up --build` via SSH na VPS produção | ativo |
| `.github/workflows/cd.yml` | publicação de imagens GHCR | não usado no fluxo atual |
| `.github/workflows/sonarqube.yml` | cobertura + scan SonarCloud | opcional, depende de `SONAR_TOKEN` |

## Secrets Necessários no GitHub

Configurar em **Settings → Secrets and variables → Actions** (nível de repositório) e no **Environment `staging`**:

| Secret | Uso |
|---|---|
| `VPS_HOST` | IP ou hostname da VPS |
| `VPS_USER` | usuário SSH da VPS |
| `VPS_SSH_KEY` | chave privada SSH (conteúdo do arquivo) |
| `VPS_SSH_PASSPHRASE` | senha da chave SSH (deixe vazio se não houver) |
| `VPS_PORT` | porta SSH (padrão: 22) |
| `VPS_SSH_FINGERPRINT_ECDSA` | fingerprint ECDSA SHA-256 da VPS (obtido com `ssh-keyscan`) |

## O Que Precisa Existir na VPS

1. Docker e Docker Compose plugin instalados.
2. Repositório clonado em `/srv/planivus/staging` (branch `staging`) e `/srv/planivus/production` (branch `main`).
3. Arquivo `backend/.env` e `frontend/.env` em cada diretório.
4. Usuário SSH com permissão para rodar `docker compose`.

### Obter Fingerprint da VPS

```bash
ssh-keyscan -p 22 <VPS_HOST> 2>/dev/null | ssh-keygen -lf - -E sha256
```

Use o valor `SHA256:...` da linha ECDSA como `VPS_SSH_FINGERPRINT_ECDSA`.

## Fluxo de Deploy

### Staging
1. Abra PR de `develop` → `staging`.
2. Após merge, o workflow `Deploy to Staging` dispara automaticamente (ou via `workflow_dispatch`).
3. O workflow faz SSH na VPS, executa `git pull origin staging` e sobe os serviços:
   ```bash
   docker compose -p taskflow-stg -f docker-compose.stg.yml up -d --build --remove-orphans
   ```
4. Valide em `http://<VPS_HOST>:3200` (frontend) e `http://<VPS_HOST>:8090/health` (backend).

### Produção
1. Abra PR de `staging` → `main`.
2. Após merge, o workflow `Deploy to Production` dispara.
3. Mesmo padrão: git pull + `docker compose -p taskflow-prod -f docker-compose.prod.yml up -d --build`.

## Variáveis de Ambiente por Ambiente

### backend/.env (staging)
```env
DATABASE_URL=postgresql+psycopg://taskflow:<SENHA>@postgres:5432/taskflow
SECRET_KEY=<JWT_SECRET>
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=480
REFRESH_TOKEN_EXPIRE_DAYS=7
BACKEND_CORS_ORIGINS=http://<VPS_HOST>:3200
DB_USER=taskflow
DB_PASSWORD=<SENHA>
DB_NAME=taskflow
```

> **Atenção:** O `docker-compose.stg.yml` sobrescreve `DATABASE_URL` com o hostname correto do serviço Docker (`postgres`), independente do valor no `.env`. O `.env` ainda é necessário para as demais variáveis.

### frontend/.env (staging)
```env
VITE_API_URL=http://<VPS_HOST>:8090/api/v1
```

## Checklist Rápido para Staging

> Workflows (`deploy-staging.yml`, `deploy-prod.yml`) e estrutura `docker-compose.stg.yml` / `docker-compose.prod.yml` já estão prontos no repositório (verificado em auditoria 2026-05-22, ver `docs/audits/2026-05-22-senior-audit.md` §5.9). Os checkboxes abaixo dependem de provisionamento manual no GitHub/VPS e não podem ser executados automaticamente.

- [ ] Criar secrets `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY`, `VPS_SSH_PASSPHRASE`, `VPS_PORT`, `VPS_SSH_FINGERPRINT_ECDSA` _(ação manual no GitHub)_.
- [ ] Criar environment `staging` em Settings → Environments _(ação manual no GitHub)_.
- [ ] Clonar repositório na VPS: `git clone -b staging https://github.com/salexcarvalho/taskflow /srv/planivus/staging` _(ação manual na VPS)_.
- [ ] Criar `/srv/planivus/staging/backend/.env` e `frontend/.env` na VPS com `SECRET_KEY` forte (não usar placeholder — backend recusa subir com `dev-secret-key-change-in-production` em `APP_ENV=production`, ver `backend/app/config.py`) e `STRIPE_ALLOW_INSECURE_WEBHOOKS=false` _(ação manual na VPS)_.
- [ ] Disparar deploy via `workflow_dispatch` ou merge em `staging`.
- [ ] Confirmar health: `curl http://<VPS_HOST>:8090/health`.
- [ ] Confirmar frontend: `http://<VPS_HOST>:3200`.

## Próximos Passos (Futuro)

- Publicação de imagens no GHCR para deploys sem rebuild na VPS.
- Integração com Portainer ou Coolify para gestão visual de contêineres.
- Smoke tests automatizados pós-deploy no workflow.
- Notificação de resultado no Discord/Slack.
