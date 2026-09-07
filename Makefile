# =============================================================================
# TaskFlow / planivus — Makefile
# =============================================================================
# Todos os alvos aceitam ENV=local|dev|staging|prod (default: local).
#
#   make config ENV=staging     valida env + docker compose config
#   make up                     sobe o stack local
#   make backup ENV=prod        dump do banco + tar dos diretorios persistentes
#
# Nos ambientes publicados o deploy normal e o webhook do Dokploy. Estes alvos
# servem para operacao manual na VPS (primeiro deploy, backup, rollback).
# =============================================================================

SHELL := /bin/bash
.DEFAULT_GOAL := help

ENV ?= local

ifeq ($(ENV),local)
  COMPOSE_FILE := docker-compose.yml
  ENV_FILE     ?= .env
  PROJECT      := planivus-local
  DATA_DIR     ?= ./.data/local
else ifeq ($(ENV),dev)
  COMPOSE_FILE := docker-compose.dev.yml
  ENV_FILE     ?= .env.dev
  PROJECT      := planivus-dev
  DATA_DIR     ?= /data/planivus/dev
else ifeq ($(ENV),staging)
  COMPOSE_FILE := docker-compose.staging.yml
  ENV_FILE     ?= .env.staging
  PROJECT      := planivus-staging
  DATA_DIR     ?= /data/planivus/staging
else ifeq ($(ENV),prod)
  COMPOSE_FILE := docker-compose.prod.yml
  ENV_FILE     ?= .env.prod
  PROJECT      := planivus-prod
  DATA_DIR     ?= /data/planivus/prod
else
  $(error ENV invalido: '$(ENV)'. Use local|dev|staging|prod)
endif

DC := docker compose -p $(PROJECT) -f $(COMPOSE_FILE) --env-file $(ENV_FILE)

BACKUP_DIR ?= $(DATA_DIR)/backups
STAMP      := $(shell date -u +%Y%m%dT%H%M%SZ)

# -----------------------------------------------------------------------------

.PHONY: help
help: ## Lista os alvos disponiveis
	@echo "TaskFlow / planivus — ENV=$(ENV)  arquivo=$(COMPOSE_FILE)  env=$(ENV_FILE)"
	@echo
	@grep -hE '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) \
		| awk 'BEGIN{FS=":.*?## "}{printf "  \033[36m%-12s\033[0m %s\n", $$1, $$2}'
	@echo
	@echo "  Ex.: make config ENV=prod   |   make logs SERVICE=backend"

.PHONY: check-env
check-env:
	@test -f "$(ENV_FILE)" || { \
		echo "ERRO: $(ENV_FILE) nao existe."; \
		echo "      Crie a partir do modelo correspondente (.env*.example)."; \
		exit 1; }

.PHONY: config
config: check-env ## Valida o env file e o compose (nao sobe nada)
	@echo "==> Variaveis obrigatorias sem valor em $(ENV_FILE):"
	@missing=0; \
	for v in $$(grep -oE '\$$\{[A-Z_][A-Z0-9_]*:\?' $(COMPOSE_FILE) | sed 's/^\$${//;s/:?$$//' | sort -u); do \
		val=$$(grep -E "^$$v=" $(ENV_FILE) | head -1 | cut -d= -f2-); \
		if [ -z "$$val" ]; then echo "    FALTA: $$v"; missing=1; fi; \
	done; \
	[ $$missing -eq 0 ] && echo "    nenhuma" || exit 1
	@echo "==> docker compose config -q"
	@$(DC) config -q && echo "    OK: $(COMPOSE_FILE) valido"
	@echo "==> Regras do compose publicado"
	@if [ "$(ENV)" != "local" ]; then \
		grep -qE '^\s+ports:' $(COMPOSE_FILE) && { echo "    ERRO: 'ports:' encontrado"; exit 1; } || echo "    OK: sem ports:"; \
		grep -vE '^\s*#' $(COMPOSE_FILE) | grep -q 'traefik\.' && { echo "    ERRO: label traefik.* encontrada"; exit 1; } || echo "    OK: sem labels traefik.*"; \
	else echo "    (ignorado: ambiente local publica portas por design)"; fi

.PHONY: build
build: check-env ## Builda as imagens sem subir
	$(DC) build --pull

.PHONY: up
up: check-env ## Sobe o stack (migrate roda antes da app)
	$(DC) up -d --build --remove-orphans
	@$(DC) ps

.PHONY: down
down: check-env ## Para e remove os containers PRESERVANDO os dados
	$(DC) down --remove-orphans
	@echo "Dados preservados em $(DATA_DIR)"

.PHONY: reset
reset: check-env ## DESTRUTIVO: apaga containers, volumes e TODO o $(DATA_DIR)
	@echo "############################################################"
	@echo "# ATENCAO — OPERACAO DESTRUTIVA E IRREVERSIVEL"
	@echo "#"
	@echo "#   ambiente ...... $(ENV)  (projeto $(PROJECT))"
	@echo "#   apaga ......... containers + volumes do stack"
	@echo "#   apaga ......... $(DATA_DIR)/postgres  (BANCO INTEIRO)"
	@echo "#   apaga ......... $(DATA_DIR)/minio"
	@echo "#   apaga ......... $(DATA_DIR)/uploads   (avatares)"
	@echo "#"
	@echo "# Rode 'make backup ENV=$(ENV)' antes se houver qualquer duvida."
	@echo "############################################################"
	@if [ "$(ENV)" = "prod" ]; then \
		echo "RECUSADO: reset em prod nao e permitido por este Makefile."; exit 1; fi
	@read -p "Digite exatamente 'apagar $(ENV)' para confirmar: " ans; \
	 [ "$$ans" = "apagar $(ENV)" ] || { echo "Abortado."; exit 1; }
	$(DC) down -v --remove-orphans
	rm -rf "$(DATA_DIR)/postgres" "$(DATA_DIR)/minio" "$(DATA_DIR)/uploads"
	@echo "Reset concluido."

.PHONY: logs
logs: check-env ## Segue os logs (SERVICE=backend para filtrar)
	$(DC) logs -f --tail=200 $(SERVICE)

.PHONY: ps
ps: check-env ## Estado dos containers
	$(DC) ps

.PHONY: migrate
migrate: check-env ## Roda alembic upgrade head no servico one-shot
	$(DC) run --rm migrate
	@echo "==> Revision atual:"
	@$(DC) run --rm --entrypoint alembic migrate current

.PHONY: backup
backup: check-env ## Dump do banco + tar de uploads/minio + manifesto
	@mkdir -p "$(BACKUP_DIR)/$(STAMP)"
	@echo "==> pg_dump"
	@$(DC) exec -T postgres pg_dump -U "$$(grep -E '^DB_USER=' $(ENV_FILE) | cut -d= -f2-)" \
		-d "$$(grep -E '^DB_NAME=' $(ENV_FILE) | cut -d= -f2-)" -Fc \
		> "$(BACKUP_DIR)/$(STAMP)/postgres.dump"
	@echo "==> uploads + minio"
	@tar -czf "$(BACKUP_DIR)/$(STAMP)/uploads.tar.gz" -C "$(DATA_DIR)" uploads 2>/dev/null || echo "    (uploads vazio)"
	@tar -czf "$(BACKUP_DIR)/$(STAMP)/minio.tar.gz"   -C "$(DATA_DIR)" minio   2>/dev/null || echo "    (minio vazio)"
	@echo "==> manifesto"
	@{ echo "ambiente: $(ENV)"; \
	   echo "data_utc: $(STAMP)"; \
	   echo "compose:  $(COMPOSE_FILE)"; \
	   echo "data_dir: $(DATA_DIR)"; \
	   echo "git_sha:  $$(git rev-parse HEAD 2>/dev/null || echo desconhecido)"; \
	   echo "alembic:  $$($(DC) run --rm --entrypoint alembic migrate current 2>/dev/null | tail -1)"; \
	   echo "imagens:"; $(DC) images 2>/dev/null | sed 's/^/  /'; \
	 } > "$(BACKUP_DIR)/$(STAMP)/manifest.txt"
	@sha256sum "$(BACKUP_DIR)/$(STAMP)/"* > "$(BACKUP_DIR)/$(STAMP)/SHA256SUMS" 2>/dev/null || true
	@echo "Backup em $(BACKUP_DIR)/$(STAMP)"
	@ls -la "$(BACKUP_DIR)/$(STAMP)"

.PHONY: restore
restore: check-env ## Restaura de um backup: make restore FROM=<dir> ENV=<amb>
	@test -n "$(FROM)" || { echo "ERRO: informe FROM=<diretorio do backup>"; exit 1; }
	@test -f "$(FROM)/postgres.dump" || { echo "ERRO: $(FROM)/postgres.dump nao existe"; exit 1; }
	@echo "############################################################"
	@echo "# ATENCAO — o restore SOBRESCREVE o banco de $(ENV)."
	@echo "# origem: $(FROM)"
	@cat "$(FROM)/manifest.txt" 2>/dev/null | sed 's/^/#   /'
	@echo "############################################################"
	@read -p "Digite exatamente 'restaurar $(ENV)' para confirmar: " ans; \
	 [ "$$ans" = "restaurar $(ENV)" ] || { echo "Abortado."; exit 1; }
	@echo "==> parando a app (o banco continua de pe)"
	$(DC) stop backend frontend mcp || true
	@echo "==> pg_restore"
	@$(DC) exec -T postgres pg_restore -U "$$(grep -E '^DB_USER=' $(ENV_FILE) | cut -d= -f2-)" \
		-d "$$(grep -E '^DB_NAME=' $(ENV_FILE) | cut -d= -f2-)" \
		--clean --if-exists --no-owner < "$(FROM)/postgres.dump"
	@test -f "$(FROM)/uploads.tar.gz" && tar -xzf "$(FROM)/uploads.tar.gz" -C "$(DATA_DIR)" || true
	@test -f "$(FROM)/minio.tar.gz"   && tar -xzf "$(FROM)/minio.tar.gz"   -C "$(DATA_DIR)" || true
	$(DC) up -d
	@echo "Restore concluido. Valide com: make verify ENV=$(ENV)"

.PHONY: verify
verify: check-env ## Checagem pos-deploy dentro da rede interna
	@echo "==> containers"
	@$(DC) ps
	@echo "==> health do backend"
	@$(DC) exec -T backend python -c "import urllib.request,sys; print(urllib.request.urlopen('http://127.0.0.1:8000/health',timeout=5).read().decode())"
	@echo "==> health do frontend"
	@$(DC) exec -T frontend wget -qO- http://127.0.0.1:80/health
	@echo
	@echo "==> revision do alembic"
	@$(DC) run --rm --entrypoint alembic migrate current
	@echo "==> contagem de usuarios"
	@$(DC) exec -T postgres psql -U "$$(grep -E '^DB_USER=' $(ENV_FILE) | cut -d= -f2-)" \
		-d "$$(grep -E '^DB_NAME=' $(ENV_FILE) | cut -d= -f2-)" -tAc "select count(*) from users;"

.PHONY: shell
shell: check-env ## Shell no backend (SERVICE=<nome> para outro)
	$(DC) exec $(or $(SERVICE),backend) /bin/sh

.PHONY: psql
psql: check-env ## psql no banco do ambiente
	$(DC) exec postgres psql -U "$$(grep -E '^DB_USER=' $(ENV_FILE) | cut -d= -f2-)" \
		-d "$$(grep -E '^DB_NAME=' $(ENV_FILE) | cut -d= -f2-)"
