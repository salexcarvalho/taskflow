# Runbook 02 — Deploy (Dokploy + Traefik)

> Substitua os placeholders antes de usar este documento:
> `DOMINIO_BASE` (dev/staging), `DOMINIO_PROD_WEB` e `DOMINIO_PROD_API` (produção), `VPS_HOST` (host SSH da VPS).
>
> ```bash
> sed -i -e 's/DOMINIO_BASE/seudominio.com.br/g' \
>        -e 's/DOMINIO_PROD_WEB/app.seudominio.com.br/g' \
>        -e 's/DOMINIO_PROD_API/api.seudominio.com.br/g' \
>        -e 's/VPS_HOST/vps-planivus/g' \
>        docs/runbooks/02-deploy.md .env.dev.example .env.staging.example .env.prod.example
> ```

---

## 1. Arquitetura de deploy

O Dokploy clona este repositório na VPS e builda as imagens **localmente**, a partir dos `Dockerfile.prod` de cada serviço. Não existe registry: nem GHCR, nem Docker Hub. O Traefik embutido no Dokploy termina o TLS e roteia por hostname; as labels são geradas pela aba **Domains** da UI — nunca escreva `traefik.*` no compose.

| | local | dev | staging | prod |
|---|---|---|---|---|
| Arquivo compose | `docker-compose.yml` | `docker-compose.dev.yml` | `docker-compose.staging.yml` | `docker-compose.prod.yml` |
| Branch | — | `develop` | `staging` | `main` |
| App no Dokploy | — | `planivus-dev` | `planivus-staging` | `planivus-prod` |
| Build | sua máquina | VPS (Dokploy) | VPS (Dokploy) | VPS (Dokploy) |
| Dispara deploy | `make up` | webhook no push | webhook no push | webhook no push |
| Portas publicadas | **sim** (3200, 8090, 5432, 9009/9010) | **não** | **não** | **não** |
| Exposição externa | `localhost` | dokploy-network + Domains | dokploy-network + Domains | dokploy-network + Domains |
| Banco | `planivus_local` | `planivus_dev` | `planivus_staging` | `planivus_prod` |
| `DATA_DIR` | `./.data/local` | `/data/planivus/dev` | `/data/planivus/staging` | `/data/planivus/prod` |
| `APP_ENV` | `development` | `dev` | `staging` | `production` |
| `LOG_LEVEL` | (uvicorn `--reload`) | `debug` | `info` | `warning` |
| Imagens | `Dockerfile` (hot reload) | `Dockerfile.prod` | `Dockerfile.prod` | `Dockerfile.prod` |

### Domínios por serviço

| serviço | porta interna | alias na dokploy-network | domínio dev | domínio staging | domínio prod |
|---|---|---|---|---|---|
| `backend` | 8000 | `api-planivus-<amb>` | `api-planivus-dev.DOMINIO_BASE` | `api-planivus-staging.DOMINIO_BASE` | `DOMINIO_PROD_API` |
| `frontend` | 80 | `web-planivus-<amb>` | `web-planivus-dev.DOMINIO_BASE` | `web-planivus-staging.DOMINIO_BASE` | `DOMINIO_PROD_WEB` |
| `postgres` | 5432 | — (só rede interna) | — | — | — |
| `minio` | 9009 / 9010 | — (só rede interna) | — | — | — |
| `migrate` | — | — (one-shot) | — | — | — |
| `mcp` | — (stdio) | — (só rede interna) | — | — | — |

**Modelo de roteamento: dois domínios, sem proxy.** O nginx do frontend serve apenas os estáticos; o browser fala direto com o domínio da API. Consequências operacionais:

- `BACKEND_CORS_ORIGINS` **precisa** conter o host do frontend, senão toda chamada falha em preflight.
- O CSP `connect-src` é montado em build time a partir de `VITE_API_URL` (`frontend/Dockerfile.prod`). Trocar o domínio da API exige **rebuild**, não só restart.
- `VITE_API_URL` é embutido no bundle. Mesma regra: mudou o domínio, rebuilda.

### Redes

- `internal` (bridge, por projeto) — todos os serviços conversam por aqui.
- `dokploy-network` (externa, overlay) — **só** `backend` e `frontend`. Banco, MinIO e MCP nunca entram nela.

### Persistência

| caminho | conteúdo | vai para o backup? |
|---|---|---|
| `${DATA_DIR}/postgres` | banco inteiro | **sim** |
| `${DATA_DIR}/uploads` | avatares (`STORAGE_PROVIDER=local`) | **sim** |
| `${DATA_DIR}/minio` | bucket MinIO (ocioso hoje) | **sim** |
| `${DATA_DIR}/backups` | saída do `make backup` | é o destino |
| container `frontend` | bundle estático, vem da imagem | não — descartável |
| container `migrate` | one-shot, morre após rodar | não — descartável |
| container `mcp` | stateless | não — descartável |

Tudo é **bind mount**, não named volume, justamente para o backup do host alcançar.

---

## 2. Desenvolvimento local

Do clone ao sistema no ar:

```bash
git clone <url-do-repo> planivus
cd planivus

cp .env.dev.local.example .env

make up
```

`make up` sobe, nesta ordem: `postgres` → healthy, `minio` → healthy, `migrate` roda `alembic upgrade head` e sai, `backend` sobe, `frontend` sobe.

| serviço | URL local |
|---|---|
| Frontend | http://localhost:3200 |
| Backend / Swagger | http://localhost:8090/docs |
| Health do backend | http://localhost:8090/health |
| MinIO API | http://localhost:9009 |
| MinIO Console | http://localhost:9010 |

Comandos do dia a dia:

```bash
make logs                    # todos os serviços
make logs SERVICE=backend    # só o backend
make ps
make migrate                 # roda o one-shot de novo
make psql                    # abre o psql no banco local
make shell                   # sh no backend
make down                    # para, preservando ./.data/local
make reset                   # DESTRUTIVO — apaga o banco local, pede confirmação
```

Dados de demonstração:

```bash
docker compose -p planivus-local exec backend python scripts/seed_test_data.py --reset
```

Senha dos usuários semeados: `Taskflow123!`.

O servidor MCP usa transporte stdio, então roda sob demanda:

```bash
docker compose -p planivus-local --profile mcp run --rm mcp
```

---

## 3. Provisionamento no Dokploy

Faça o processo abaixo **uma vez por ambiente**, na ordem `dev` → `staging` → `prod`. Onde aparecer `<amb>`, troque por `dev`, `staging` ou `prod`.

### 3.1 Crie a rede externa (uma vez por VPS)

O Traefik do Dokploy já usa essa rede. Confirme antes de criar:

```bash
ssh VPS_HOST
docker network ls | grep dokploy-network
```

Se não existir:

```bash
docker network create --driver overlay --attachable dokploy-network
```

### 3.2 Crie os diretórios de DATA_DIR na VPS

Faça isso **antes** do primeiro deploy — o Docker cria bind mounts faltantes como `root`, e o backend roda com uid 10001.

```bash
ssh VPS_HOST

export AMB=dev            # repita com staging e prod
sudo mkdir -p /data/planivus/$AMB/{postgres,minio,uploads,backups}

# postgres roda como uid 999 na imagem alpine
sudo chown -R 999:999   /data/planivus/$AMB/postgres
sudo chmod 700          /data/planivus/$AMB/postgres

# minio roda como root na imagem oficial
sudo chown -R 0:0       /data/planivus/$AMB/minio

# backend roda como uid 10001 (usuário 'app' do Dockerfile.prod)
sudo chown -R 10001:10001 /data/planivus/$AMB/uploads
sudo chmod 750          /data/planivus/$AMB/uploads

sudo chmod 700          /data/planivus/$AMB/backups

ls -la /data/planivus/$AMB
```

### 3.3 Crie o app no Dokploy

1. **Create Application** → tipo **Docker Compose**.
2. Nome: `planivus-<amb>`.
3. **Provider: Git** — aponte para este repositório.
4. **Branch**: `develop` (dev), `staging` (staging), `main` (prod).
5. **Compose Path**: `docker-compose.<amb>.yml`  — para prod, `docker-compose.prod.yml`.
6. Salve. **Não faça deploy ainda** — as variáveis vêm primeiro.

### 3.4 Preencha as Environment Variables

Aba **Environment**. Cole o bloco do ambiente, substituindo todo valor marcado `[SEGREDO]` por um valor gerado na seção 4. **Cada ambiente tem segredos próprios e distintos.** Nunca cole aqui o valor de um `.env.*.example`.

<details>
<summary><b>dev</b> — app <code>planivus-dev</code></summary>

```env
# ---- Infraestrutura ----
DATA_DIR=/data/planivus/dev
LOG_LEVEL=debug

# ---- Banco ----
DB_NAME=planivus_dev
DB_USER=planivus
DB_PASSWORD=            # [SEGREDO]

# ---- Domínios / CORS ----
APP_BASE_URL=https://web-planivus-dev.DOMINIO_BASE
BACKEND_CORS_ORIGINS=https://web-planivus-dev.DOMINIO_BASE

# ---- Auth ----
SECRET_KEY=             # [SEGREDO]
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=480
REFRESH_TOKEN_EXPIRE_DAYS=7

# ---- Storage ----
STORAGE_PROVIDER=local
MINIO_IMAGE=minio/minio:RELEASE.2025-04-22T22-12-26Z
MINIO_ENDPOINT=minio:9009
MINIO_PUBLIC_ENDPOINT=
MINIO_BUCKET=taskflow-avatars
MINIO_SECURE=false
MINIO_ROOT_USER=planivusminio
MINIO_ROOT_PASSWORD=    # [SEGREDO]

# ---- Frontend (build args) ----
VITE_API_URL=https://api-planivus-dev.DOMINIO_BASE/api/v1
VITE_APP_VERSION=dev
VITE_SUPPORT_EMAIL=
VITE_SALES_EMAIL=
VITE_CLARITY_PROJECT_ID=
VITE_GA_MEASUREMENT_ID=

# ---- Billing (chaves de TESTE) ----
STRIPE_SECRET_KEY=      # [SEGREDO]
STRIPE_WEBHOOK_SECRET=  # [SEGREDO]
STRIPE_PUBLISHABLE_KEY=
STRIPE_PRICE_ID=

# ---- Email ----
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASSWORD=          # [SEGREDO]
SMTP_FROM=
SMTP_TLS=true

# ---- Outbox ----
NOTIFICATION_OUTBOX_WORKER_ENABLED=true
NOTIFICATION_OUTBOX_WORKER_INTERVAL_SECONDS=30
NOTIFICATION_OUTBOX_WORKER_BATCH_SIZE=50

# ---- IA ----
OPENROUTER_API_KEY=     # [SEGREDO]
OPENROUTER_BASE_URL=https://openrouter.ai/api/v1
OPENROUTER_DEFAULT_MODEL=google/gemini-2.0-flash-exp-1219

# ---- MCP ----
TASKFLOW_MCP_TOKEN=     # [SEGREDO]
```
</details>

<details>
<summary><b>staging</b> — app <code>planivus-staging</code></summary>

Idêntico ao bloco de dev, com estas linhas trocadas:

```env
DATA_DIR=/data/planivus/staging
LOG_LEVEL=info
DB_NAME=planivus_staging
APP_BASE_URL=https://web-planivus-staging.DOMINIO_BASE
BACKEND_CORS_ORIGINS=https://web-planivus-staging.DOMINIO_BASE
VITE_API_URL=https://api-planivus-staging.DOMINIO_BASE/api/v1
VITE_APP_VERSION=staging
```

Stripe continua em chaves de **teste**. Todos os `[SEGREDO]` são novos, diferentes dos de dev.
</details>

<details>
<summary><b>prod</b> — app <code>planivus-prod</code></summary>

Idêntico ao bloco de dev, com estas linhas trocadas:

```env
DATA_DIR=/data/planivus/prod
LOG_LEVEL=warning
DB_NAME=planivus_prod
APP_BASE_URL=https://DOMINIO_PROD_WEB
BACKEND_CORS_ORIGINS=https://DOMINIO_PROD_WEB
VITE_API_URL=https://DOMINIO_PROD_API/api/v1
VITE_APP_VERSION=prod
```

Aqui o Stripe usa chaves **live**. `APP_ENV=production` está fixado no compose e faz o backend recusar subir com `SECRET_KEY` fraca (menos de 32 caracteres ou placeholder) e com `STRIPE_ALLOW_INSECURE_WEBHOOKS=true`. Todos os `[SEGREDO]` são novos, diferentes de dev e staging.
</details>

### 3.5 Cadastre os domínios

Aba **Domains** → **Add Domain**, uma entrada por serviço exposto. O campo *Service* recebe o **nome do serviço no compose**, não o alias.

| ambiente | Host | Service | Container Port | HTTPS | Cert. Provider |
|---|---|---|---|---|---|
| dev | `api-planivus-dev.DOMINIO_BASE` | `backend` | `8000` | ON | Let's Encrypt |
| dev | `web-planivus-dev.DOMINIO_BASE` | `frontend` | `80` | ON | Let's Encrypt |
| staging | `api-planivus-staging.DOMINIO_BASE` | `backend` | `8000` | ON | Let's Encrypt |
| staging | `web-planivus-staging.DOMINIO_BASE` | `frontend` | `80` | ON | Let's Encrypt |
| prod | `DOMINIO_PROD_API` | `backend` | `8000` | ON | Let's Encrypt |
| prod | `DOMINIO_PROD_WEB` | `frontend` | `80` | ON | Let's Encrypt |

Antes de salvar, confirme que o DNS de cada host já aponta para o IP da VPS — o Let's Encrypt valida por HTTP-01 e falha se o registro não resolver:

```bash
dig +short api-planivus-dev.DOMINIO_BASE
dig +short web-planivus-dev.DOMINIO_BASE
```

### 3.6 Ligue o webhook à branch

1. Aba **Deployments** → copie a **Webhook URL** do app.
2. No GitHub: **Settings → Webhooks → Add webhook**.
   - *Payload URL*: a URL copiada.
   - *Content type*: `application/json`.
   - *Which events*: **Just the push event**.
3. O Dokploy filtra pela branch configurada no app. Um push em `develop` só dispara `planivus-dev`.

Repita para cada ambiente — três webhooks, um por app.

---

## 4. Geração de segredos

Gere **um valor por segredo, por ambiente**. São 3 ambientes × 4 segredos próprios = 12 valores distintos, no mínimo. Reaproveitar o `SECRET_KEY` de staging em produção invalida a separação entre ambientes: um token emitido em staging passaria a ser aceito em produção.

```bash
# SECRET_KEY (assinatura de JWT) — 1 por ambiente
python3 -c "import secrets; print(secrets.token_urlsafe(64))"

# DB_PASSWORD — 1 por ambiente
openssl rand -base64 32 | tr -d '\n/+=' | cut -c1-32; echo

# MINIO_ROOT_PASSWORD — 1 por ambiente
openssl rand -base64 24 | tr -d '\n/+=' | cut -c1-24; echo
```

| segredo | onde obter | por ambiente? |
|---|---|---|
| `SECRET_KEY` | comando acima | **sim** — nunca repita |
| `DB_PASSWORD` | comando acima | **sim** |
| `MINIO_ROOT_PASSWORD` | comando acima | **sim** |
| `STRIPE_SECRET_KEY` | Dashboard Stripe → API keys | **sim** — test em dev/staging, live em prod |
| `STRIPE_WEBHOOK_SECRET` | Stripe → Webhooks → endpoint → *Signing secret* | **sim** — um endpoint por ambiente |
| `SMTP_PASSWORD` | provedor de email | sim, se cada ambiente tiver conta própria |
| `OPENROUTER_API_KEY` | openrouter.ai → Keys | recomendado separar, para isolar o orçamento |
| `TASKFLOW_MCP_TOKEN` | JWT de um usuário **daquele** ambiente | **sim** — o token não é válido cross-ambiente |

Nunca escreva esses valores em arquivo do repositório. Eles vivem apenas nas Environment Variables do app no Dokploy.

---

## 5. Primeiro deploy

Ordem obrigatória: **migrate → app → verificação**. O compose já garante isso via `depends_on`, mas confira que aconteceu.

1. No Dokploy, aba **Deployments** → **Deploy**.
2. Acompanhe o log de build. Espere: build do `backend` (multi-stage), build do `frontend` (npm ci + vite build — é o passo mais demorado), `postgres` healthy, `migrate` executando `alembic upgrade head` e saindo com código 0, `backend` healthy, `frontend` healthy.

Confirme que o `migrate` terminou antes da app:

```bash
ssh VPS_HOST
docker ps -a --filter "name=planivus-dev" --format "table {{.Names}}\t{{.Status}}"
```

O container `migrate` deve aparecer como `Exited (0)`. Qualquer outro código de saída significa que o schema não está aplicado — **não** siga para a verificação, vá para a seção 10.

3. Rode a verificação da seção 7.

O banco sobe vazio: não há seed automático (`ENABLE_DEFAULT_ADMIN_SEED=false` e `AUTO_INIT_DB=false` estão fixados no compose, de propósito). Crie o primeiro usuário pela tela de cadastro do frontend, ou, em dev/staging apenas:

```bash
docker compose -p planivus-dev -f docker-compose.dev.yml exec backend \
  python scripts/seed_test_data.py --reset
```

Nunca rode seed contra produção.

---

## 6. Deploy contínuo

| ambiente | dispara com | resultado |
|---|---|---|
| dev | push/merge em `develop` | webhook → `git pull` → rebuild → recreate |
| staging | push/merge em `staging` | idem |
| prod | push/merge em `main` | idem |

O que o Dokploy faz a cada webhook: `git pull` da branch, `docker compose build` (com cache de camadas — só o que mudou rebuilda), `docker compose up -d`. O `migrate` roda de novo a cada deploy; `alembic upgrade head` é idempotente e sai em 0 quando não há revision pendente.

Como acompanhar:

- **Dokploy → Deployments**: log de build em tempo real, histórico de deploys.
- **Dokploy → Logs**: stdout por serviço.
- Pela VPS:

```bash
ssh VPS_HOST
docker compose -p planivus-staging -f /etc/dokploy/compose/planivus-staging/code/docker-compose.staging.yml \
  logs -f --tail=100 backend
```

Janela típica de indisponibilidade: o `frontend` só volta ao ar depois do build do Vite. Conte de 2 a 5 minutos em prod.

**Trocar `VITE_API_URL` ou o domínio da API exige rebuild, não restart** — os dois estão embutidos no bundle e no CSP.

---

## 7. Verificação pós-deploy

Rode os cinco na ordem. Cada um tem uma saída esperada explícita.

**1. Todos os containers no estado certo**

```bash
docker ps -a --filter "name=planivus-prod" --format "table {{.Names}}\t{{.Status}}"
```

Esperado — `migrate` saiu com 0, os demais `healthy`:

```
NAMES                       STATUS
planivus-prod-frontend-1    Up 3 minutes (healthy)
planivus-prod-backend-1     Up 3 minutes (healthy)
planivus-prod-minio-1       Up 4 minutes (healthy)
planivus-prod-postgres-1    Up 4 minutes (healthy)
planivus-prod-mcp-1         Up 3 minutes
planivus-prod-migrate-1     Exited (0) 4 minutes ago
```

**2. Health do backend pelo domínio público**

```bash
curl -fsS https://DOMINIO_PROD_API/health
```

Esperado:

```json
{"status":"healthy","database":"reachable"}
```

`"database":"reachable"` é o que prova que a conexão com o Postgres está de pé — não confie só no HTTP 200.

**3. Health do frontend e certificado**

```bash
curl -fsS https://DOMINIO_PROD_WEB/health
curl -sI https://DOMINIO_PROD_WEB | head -3
```

Esperado:

```json
{"status":"healthy"}
```
```
HTTP/2 200
content-type: text/html
strict-transport-security: max-age=31536000; includeSubDomains
```

**4. CORS entre os dois domínios** — se isto falhar, o app abre mas nenhuma tela carrega dados:

```bash
curl -sI -X OPTIONS https://DOMINIO_PROD_API/api/v1/auth/login \
  -H "Origin: https://DOMINIO_PROD_WEB" \
  -H "Access-Control-Request-Method: POST" | grep -i access-control-allow-origin
```

Esperado:

```
access-control-allow-origin: https://DOMINIO_PROD_WEB
```

Resposta vazia significa `BACKEND_CORS_ORIGINS` errado.

**5. Revision do Alembic aplicada**

```bash
docker exec planivus-prod-backend-1 alembic current
```

Esperado — o hash bate com `alembic heads` do commit em produção:

```
<hash> (head)
```

Atalho, quando você estiver na VPS com os `.env` presentes:

```bash
make verify ENV=prod
```

---

## 8. Backup e restauração

### O que entra no backup

| item | origem | por quê |
|---|---|---|
| `postgres.dump` | `pg_dump -Fc` | banco inteiro, formato custom (permite restore seletivo) |
| `uploads.tar.gz` | `${DATA_DIR}/uploads` | avatares — não estão no banco |
| `minio.tar.gz` | `${DATA_DIR}/minio` | bucket; hoje ocioso, mas preserva o histórico |
| `manifest.txt` | gerado | ambiente, timestamp UTC, SHA do git, revision do Alembic, imagens |
| `SHA256SUMS` | gerado | detecta backup corrompido antes do restore |

O `manifest.txt` é o que torna o restore seguro: sem saber a revision do Alembic do dump, você não sabe qual commit consegue lê-lo.

### Frequência

| ambiente | frequência | retenção |
|---|---|---|
| prod | diário 03:00 + antes de todo deploy com migration | 30 dias |
| staging | semanal | 7 dias |
| dev | sob demanda | — |

### Backup manual

```bash
ssh VPS_HOST
cd /etc/dokploy/compose/planivus-prod/code
make backup ENV=prod
```

Saída em `/data/planivus/prod/backups/<timestamp UTC>/`.

### Backup automático (cron na VPS)

```bash
sudo crontab -e
```

```cron
0 3 * * * cd /etc/dokploy/compose/planivus-prod/code && make backup ENV=prod >> /var/log/planivus-backup.log 2>&1
0 4 * * 0 find /data/planivus/prod/backups -maxdepth 1 -type d -mtime +30 -exec rm -rf {} +
```

### Restauração

```bash
ssh VPS_HOST
cd /etc/dokploy/compose/planivus-prod/code

ls /data/planivus/prod/backups/
cat /data/planivus/prod/backups/20260906T030000Z/manifest.txt

# confira a integridade ANTES de sobrescrever qualquer coisa
cd /data/planivus/prod/backups/20260906T030000Z && sha256sum -c SHA256SUMS && cd -

make restore ENV=prod FROM=/data/planivus/prod/backups/20260906T030000Z
```

O alvo pede a confirmação literal `restaurar prod`, para o restore de produção não acontecer por engano de histórico de shell.

### Validar que o restore funcionou

Não considere restaurado até os quatro passarem:

```bash
# 1. serviços de pé
make verify ENV=prod

# 2. a revision do Alembic bate com o manifesto
docker exec planivus-prod-backend-1 alembic current
grep alembic /data/planivus/prod/backups/20260906T030000Z/manifest.txt

# 3. os dados voltaram (compare com o volume esperado, não com zero)
docker exec planivus-prod-postgres-1 psql -U planivus -d planivus_prod -tAc \
  "select 'users', count(*) from users union all
   select 'workspaces', count(*) from workspaces union all
   select 'tasks', count(*) from tasks;"

# 4. os avatares voltaram
docker exec planivus-prod-backend-1 ls -1 /app/uploads/avatars | wc -l
```

Feche testando um login real pelo frontend. Contagem de linhas não prova que a aplicação sobe.

---

## 9. Rollback

### Rollback sem migration nova (o caso comum)

```
Dokploy → planivus-<amb> → Deployments → escolha o deploy anterior → Rollback
```

O Dokploy faz checkout do commit daquele deploy e rebuilda. Como as imagens são buildadas na VPS e não existe registry, o rollback é sempre um **rebuild**, não um retag — conte o mesmo tempo de um deploy normal.

Alternativa por Git, se preferir manter o histórico linear:

```bash
git revert <sha-ruim>
git push origin main       # o webhook dispara sozinho
```

### Rollback com migration já aplicada

Aqui a ordem importa e é o inverso do deploy: **primeiro o schema volta, depois o código.**

1. **Faça backup antes de qualquer coisa.** O downgrade pode ser destrutivo (um `drop column` não tem volta).

```bash
ssh VPS_HOST
cd /etc/dokploy/compose/planivus-prod/code
make backup ENV=prod
```

2. Descubra para qual revision voltar:

```bash
docker exec planivus-prod-backend-1 alembic current       # onde está
docker exec planivus-prod-backend-1 alembic history | head -20
```

3. Leia o `downgrade()` da revision antes de rodá-lo. Se ele derruba coluna ou tabela com dados, **pare**: restaure o dump (seção 8) em vez de fazer downgrade.

```bash
docker exec planivus-prod-backend-1 cat migrations/versions/<arquivo>.py
```

4. Pare a aplicação, deixando o banco de pé:

```bash
docker compose -p planivus-prod -f docker-compose.prod.yml stop backend frontend mcp
```

5. Aplique o downgrade pelo serviço one-shot — nunca pelo container da app:

```bash
docker compose -p planivus-prod -f docker-compose.prod.yml \
  run --rm --entrypoint alembic migrate downgrade -1
```

6. Só então faça o rollback do código no Dokploy (passo anterior).

7. Verifique (seção 7).

Se o downgrade falhar no meio, você está com o schema em estado inconsistente: vá direto para o restore do dump da etapa 1.

---

## 10. Troubleshooting

### Container em restart loop

**Sintoma** — `docker ps` mostra `Restarting (1) 8 seconds ago` em loop.

```bash
docker ps -a --filter "name=planivus-prod"
docker logs --tail=80 planivus-prod-backend-1
```

Causas por ordem de frequência:

| log | causa | correção |
|---|---|---|
| `RuntimeError: SECRET_KEY ausente, curta ou usando placeholder` | `SECRET_KEY` com menos de 32 caracteres ou placeholder | gere um novo (seção 4) nas Environment Variables e redeploy |
| `RuntimeError: STRIPE_ALLOW_INSECURE_WEBHOOKS=True` | variável ligada fora de dev | o compose já fixa `false`; remova qualquer override no Dokploy |
| `connection to server at "postgres" ... failed` | banco ainda não subiu, ou senha divergente | veja o item de healthcheck abaixo |
| `PermissionError: '/app/uploads'` | dono do bind mount errado | `sudo chown -R 10001:10001 /data/planivus/prod/uploads` |

### Healthcheck falhando

**Sintoma** — `Up 2 minutes (unhealthy)`; o Traefik devolve 502 porque não roteia para container não-saudável.

```bash
docker inspect --format '{{json .State.Health}}' planivus-prod-backend-1 | python3 -m json.tool
docker exec planivus-prod-backend-1 \
  python -c "import urllib.request; print(urllib.request.urlopen('http://127.0.0.1:8000/health',timeout=3).read())"
```

Se o `/health` responde por dentro mas o healthcheck falha, o `start_period` (30s) é curto para o seu hardware — aumente no compose. Se ele falha por dentro também, o problema é o banco:

```bash
docker exec planivus-prod-postgres-1 pg_isready -U planivus -d planivus_prod
docker exec planivus-prod-backend-1 python -c \
  "from app.database import SessionLocal; from sqlalchemy import text; SessionLocal().execute(text('select 1')); print('ok')"
```

### 502 do Traefik

**Sintoma** — o domínio resolve, o TLS negocia, mas o Traefik devolve `502 Bad Gateway`.

Diagnostique nesta ordem — a primeira que falhar é a causa:

```bash
# 1. o container está saudável?
docker ps --filter "name=planivus-prod-backend" --format "{{.Status}}"

# 2. o serviço está na dokploy-network?
docker inspect planivus-prod-backend-1 -f '{{json .NetworkSettings.Networks}}' | python3 -m json.tool | grep -A2 dokploy

# 3. o Traefik enxerga o alias?
docker exec $(docker ps -qf name=traefik) wget -qO- http://api-planivus-prod:8000/health

# 4. a porta cadastrada em Domains bate com a porta interna?
#    backend = 8000, frontend = 80. 3000 é erro comum, veio do Dockerfile de dev.
```

| causa | correção |
|---|---|
| container unhealthy | seção anterior |
| serviço fora da `dokploy-network` | confira o bloco `networks:` do serviço no compose e redeploy |
| porta errada em Domains | edite o domínio: backend `8000`, frontend `80` |
| `dokploy-network` inexistente | `docker network create --driver overlay --attachable dokploy-network` e redeploy |

### Migration travada

**Sintoma** — o container `migrate` não sai, ou sai com código diferente de 0.

```bash
docker logs planivus-prod-migrate-1
```

**Caso A — lock do Alembic preso** (deploy anterior morto no meio):

```bash
docker exec planivus-prod-postgres-1 psql -U planivus -d planivus_prod \
  -c "select pid, state, left(query,60) from pg_stat_activity where datname='planivus_prod' and state <> 'idle';"

# mate só a sessão travada, pelo pid identificado acima
docker exec planivus-prod-postgres-1 psql -U planivus -d planivus_prod \
  -c "select pg_terminate_backend(<pid>);"
```

**Caso B — múltiplos heads** (`Multiple head revisions are present`):

```bash
docker compose -p planivus-prod -f docker-compose.prod.yml run --rm --entrypoint alembic migrate heads
```

Não resolva merge de heads direto em produção. Faça o merge em uma branch, valide em staging, promova.

**Caso C — migration falhou no meio.** Restaure o dump (seção 8). Não tente consertar o schema à mão em produção.

### Certificado não emitido

**Sintoma** — o navegador acusa `ERR_CERT_AUTHORITY_INVALID`, ou o Traefik serve o certificado default.

```bash
# 1. o DNS aponta para a VPS?
dig +short DOMINIO_PROD_WEB
curl -s https://api.ipify.org        # rode na VPS; os dois têm que bater

# 2. o desafio HTTP-01 chega?
curl -I http://DOMINIO_PROD_WEB/.well-known/acme-challenge/teste

# 3. o que o Traefik registrou?
docker logs $(docker ps -qf name=traefik) 2>&1 | grep -iE "acme|certificate|error" | tail -30
```

| causa | correção |
|---|---|
| DNS ainda propagando | espere e redeploy; o Traefik tenta de novo |
| porta 80 fechada no firewall | `sudo ufw allow 80/tcp && sudo ufw allow 443/tcp` — o HTTP-01 exige a 80 aberta |
| rate limit do Let's Encrypt | 5 falhas/hora por host. Espere 1h; não fique redeployando |
| CNAME apontando para outro proxy | o desafio precisa chegar ao Traefik, sem intermediário |

### Disco cheio em DATA_DIR

**Sintoma** — o Postgres para de aceitar escrita: `could not extend file ... No space left on device`.

```bash
df -h /data
du -sh /data/planivus/*/* | sort -h | tail -10
docker system df
```

Correção, na ordem — as duas primeiras são seguras:

```bash
# 1. imagens e cache de build antigos (o build local acumula muito)
docker system prune -a --filter "until=168h"

# 2. backups fora da retenção
find /data/planivus/prod/backups -maxdepth 1 -type d -mtime +30 -exec rm -rf {} +

# 3. logs de container: o limite json-file (10MB × 3) já está no compose;
#    se algum container antigo não tiver o limite, cheque o tamanho
du -sh /var/lib/docker/containers/*/*-json.log | sort -h | tail -5
```

Se o Postgres já parou, libere espaço **antes** de reiniciá-lo — subir com disco cheio pode corromper o WAL.

---

## 11. Referência de variáveis de ambiente

Legenda: **Obr.** = obrigatória (o compose usa `${VAR:?}` e falha antes de subir). **Seg.** = é segredo, valor distinto por ambiente.

| Variável | Consumidor | Obr. | Seg. | Default |
|---|---|:--:|:--:|---|
| `DATA_DIR` | compose (bind mounts) | não | não | `/data/planivus/<amb>` |
| `LOG_LEVEL` | backend (uvicorn) | não | não | `debug`/`info`/`warning` por ambiente |
| `DB_NAME` | postgres, backend, migrate, mcp | não | não | `planivus_<amb>` |
| `DB_USER` | postgres, backend, migrate, mcp | não | não | `planivus` |
| `DB_PASSWORD` | postgres, backend, migrate, mcp | **sim** | **sim** | — |
| `APP_BASE_URL` | backend | **sim** | não | — |
| `BACKEND_CORS_ORIGINS` | backend | **sim** | não | — |
| `SECRET_KEY` | backend, migrate, mcp | **sim** | **sim** | — |
| `ALGORITHM` | backend | não | não | `HS256` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | backend | não | não | `480` |
| `REFRESH_TOKEN_EXPIRE_DAYS` | backend | não | não | `7` |
| `STORAGE_PROVIDER` | backend | não | não | `local` |
| `MINIO_IMAGE` | minio | não | não | `minio/minio:RELEASE.2025-04-22T22-12-26Z` |
| `MINIO_ROOT_USER` | minio, backend | **sim** | **sim** | — |
| `MINIO_ROOT_PASSWORD` | minio, backend | **sim** | **sim** | — |
| `MINIO_ENDPOINT` | backend | não | não | `minio:9009` |
| `MINIO_PUBLIC_ENDPOINT` | backend | não | não | vazio (MinIO não é público) |
| `MINIO_BUCKET` | backend | não | não | `taskflow-avatars` |
| `MINIO_SECURE` | backend | não | não | `false` |
| `VITE_API_URL` | frontend (**build arg**) | **sim** | não | — |
| `VITE_APP_VERSION` | frontend (build arg) | não | não | nome do ambiente |
| `VITE_SUPPORT_EMAIL` | frontend (build arg) | não | não | vazio |
| `VITE_SALES_EMAIL` | frontend (build arg) | não | não | vazio |
| `VITE_CLARITY_PROJECT_ID` | frontend (build arg) | não | não | vazio (desabilitado) |
| `VITE_GA_MEASUREMENT_ID` | frontend (build arg) | não | não | vazio (desabilitado) |
| `STRIPE_SECRET_KEY` | backend | não | **sim** | vazio |
| `STRIPE_WEBHOOK_SECRET` | backend | não | **sim** | vazio |
| `STRIPE_PUBLISHABLE_KEY` | backend | não | não | vazio |
| `STRIPE_PRICE_ID` | backend | não | não | vazio |
| `SMTP_HOST` | backend | não | não | vazio |
| `SMTP_PORT` | backend | não | não | `587` |
| `SMTP_USER` | backend | não | não | vazio |
| `SMTP_PASSWORD` | backend | não | **sim** | vazio |
| `SMTP_FROM` | backend | não | não | vazio |
| `SMTP_TLS` | backend | não | não | `true` |
| `NOTIFICATION_OUTBOX_WORKER_ENABLED` | backend | não | não | `true` |
| `NOTIFICATION_OUTBOX_WORKER_INTERVAL_SECONDS` | backend | não | não | `30` |
| `NOTIFICATION_OUTBOX_WORKER_BATCH_SIZE` | backend | não | não | `50` |
| `OPENROUTER_API_KEY` | backend | não | **sim** | vazio |
| `OPENROUTER_BASE_URL` | backend | não | não | `https://openrouter.ai/api/v1` |
| `OPENROUTER_DEFAULT_MODEL` | backend | não | não | `google/gemini-2.0-flash-exp-1219` |
| `TASKFLOW_MCP_TOKEN` | mcp | não | **sim** | vazio |

Fixadas no compose, **não** configuráveis pelo Dokploy — são guardas de segurança:

| Variável | Valor | Motivo |
|---|---|---|
| `APP_ENV` | `dev` / `staging` / `production` | identidade do ambiente; em `production` ativa a validação da `SECRET_KEY` |
| `AUTO_INIT_DB` | `false` | schema vem só do `migrate` |
| `ENABLE_DEFAULT_ADMIN_SEED` | `false` | nunca criar admin automático em ambiente publicado |
| `ALLOW_ADMIN_GLOBAL_WORKSPACE_ACCESS` | `false` | preserva o isolamento multi-tenant |
| `MCP_ALLOW_QUERY_TOKEN` | `false` | JWT em query string só em dev local |
| `STRIPE_ALLOW_INSECURE_WEBHOOKS` | `false` | exige assinatura em todo webhook |
| `BACKEND_CORS_ALLOW_REGEX` | vazio | evita origem permitida por engano via regex |
| `UPLOADS_DIR` | `/app/uploads` | casa com o bind mount de `DATA_DIR` |
| `RUN_MIGRATIONS` | `false` (local) | a app nunca migra o banco |

Apenas no `docker-compose.yml` local: `DB_PORT`, `BACKEND_PORT`, `FRONTEND_PORT`, `MINIO_API_PORT`, `MINIO_CONSOLE_PORT`. Nenhuma delas existe nos ambientes publicados — lá não há porta publicada.
