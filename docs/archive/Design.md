# TaskFlow — Design do Sistema

Data de referência: **2026-04-27**.

## 1. Visão do Produto

TaskFlow é um SaaS de gestão de tarefas e execução diária para MicroSaaS e equipes operacionais pequenas/médias. O produto combina:

- quadros Kanban e tarefas;
- projetos/planejamento;
- clientes;
- modo foco com sessões cronometradas;
- dashboard e relatórios;
- workspaces multi-tenant;
- RBAC por workspace;
- billing por plano;
- auditoria e notificações;
- assistências de IA para priorização, próximas ações, quebra de tarefas e refinamento de texto.

O design atual favorece um **monólito modular**: simples de operar, com separação clara entre módulos de domínio, mas sem custo operacional de microsserviços.

## 2. Objetivos de Design

1. **Execução diária rápida**: reduzir atrito para encontrar, priorizar, mover e concluir tarefas.
2. **Isolamento multi-tenant**: toda informação operacional pertence a um workspace.
3. **Governança enxuta**: RBAC, auditoria, limites de plano e notificações sem complexidade empresarial excessiva.
4. **Evolução incremental**: manter FastAPI + React + SQLAlchemy, expandindo por módulos.
5. **IA como apoio operacional**: usar IA onde melhora decisão e clareza, com fallback local e controle de custo.

## 3. Arquitetura Geral

```text
Usuário
  |
  v
Frontend React/Vite
  - AuthContext
  - UIContext
  - React Query
  - Axios API client
  |
  v
API REST FastAPI (/api/v1)
  - routers
  - services
  - schemas
  - models
  |
  v
Banco relacional
  - PostgreSQL recomendado
  - SQLite suportado em desenvolvimento
  - Alembic para migrations
```

Componentes externos opcionais:

- **Stripe** para checkout, portal e webhooks de assinatura.
- **OpenRouter** ou **Ollama** para recursos de IA.
- **SMTP** para notificações por e-mail.

## 4. Stack Técnica

### Backend

- FastAPI;
- SQLAlchemy;
- Alembic;
- Pydantic;
- JWT com access token e refresh token;
- bcrypt para hash de senha;
- httpx para chamadas de IA;
- Stripe SDK;
- pytest/httpx para testes.

### Frontend

- React 18;
- Vite;
- React Router;
- React Query;
- Axios;
- Tailwind CSS;
- dnd-kit para interações Kanban;
- Vitest + Testing Library.

### Infraestrutura

- Docker Compose para desenvolvimento;
- PostgreSQL 16 no compose principal;
- Nginx no frontend de produção;
- scripts de deploy, rollback, backup e health check.

## 5. Organização do Código

### Backend

```text
backend/app
  main.py                 # criação do app, CORS, routers e lifespan
  config.py               # settings por variável de ambiente
  database.py             # engine, session e Base SQLAlchemy
  models/                 # tabelas e relações
  schemas/                # contratos Pydantic
  routers/                # endpoints REST por domínio
  services/               # regras de negócio e integrações
```

Responsabilidades principais:

- `routers`: orquestram request/response, dependências e status HTTP.
- `services`: concentram regras reutilizáveis como auth, autorização, IA, billing, auditoria e notificações.
- `models`: definem persistência relacional.
- `schemas`: protegem o contrato público da API.

### Frontend

```text
frontend/src
  App.jsx                 # rotas públicas e protegidas
  main.jsx                # providers globais
  api/                    # cliente Axios e módulos por recurso
  context/                # autenticação, workspace ativo e preferências UI
  pages/                  # telas de produto
  components/             # layout, UI e componentes de domínio
  lib/                    # helpers e catálogos locais
```

Responsabilidades principais:

- `AuthContext`: sessão, usuário, workspaces e workspace ativo.
- `UIContext`: tema, favoritos, branding e preferências locais/remotas.
- `api/client.js`: injeta JWT e `workspace_id` automaticamente em endpoints tenant-aware.
- `Layout`: navegação, troca de workspace, notificações, tema e preferências de foco.

## 6. Modelo de Domínio

### Entidades centrais

- `users`: identidade, login, perfil e papel global.
- `refresh_tokens`: sessões persistidas e rotação de refresh token.
- `workspaces`: tenant principal, branding, configurações e matriz RBAC.
- `workspace_members`: associação usuário-workspace com papel e status.
- `workspace_invitations`: convites por e-mail/token.
- `boards`: quadros Kanban por workspace.
- `board_columns`: colunas do board, posição, status e limite WIP.
- `tasks`: tarefas tenantizadas, com responsável, reporter, status, prioridade, tags, checklist, projeto e soft delete.
- `task_history`: trilha de alterações por campo.
- `task_comments`: comentários em tarefas.
- `plans`: projetos/planejamentos por workspace.
- `plan_objectives`: objetivos ordenados do projeto.
- `plan_tasks`: vínculo N:N entre projetos e tarefas.
- `plan_members`: participantes do projeto.
- `clients`: cadastro de clientes por workspace.
- `focus_sessions`: sessões de foco por usuário/tarefa/workspace.
- `focus_session_events`: eventos de sessão.
- `ai_providers`, `ai_usage_logs`, `ai_insights`, `workspace_ai_budgets`, `workspace_ai_usage_daily`: configuração, uso e governança de IA.
- `billing_catalog_plans`, `workspace_plans`, `plan_entitlements`, `billing_events`, `subscription_limits`: catálogo, assinatura, limites e eventos de billing.
- `audit_logs`: trilha de ações críticas.
- `notifications`, `notification_preferences`, `notification_outbox`: notificações in-app/e-mail.
- `workspace_favorites`: atalhos/favoritos por workspace.

### Relações principais

```text
User 1--N RefreshToken
User N--N Workspace via WorkspaceMember
Workspace 1--N Board
Workspace 1--N Task
Workspace 1--N Plan
Workspace 1--N Client
Board 1--N BoardColumn
Board 1--N Task
Plan 1--N PlanObjective
Plan N--N Task via PlanTask
Task 1--N TaskHistory
Task 1--N TaskComment
Task 1--N FocusSession
Workspace 1--N AuditLog
Workspace 1--N Notification
Workspace 1--1/0 WorkspacePlan
```

## 7. Tenantização

O workspace é o limite de isolamento do produto.

Regras:

1. Toda entidade operacional nova deve ter `workspace_id` quando pertencer a dados do cliente.
2. Listagens devem filtrar por `workspace_id`.
3. Leituras e escritas de entidade devem validar membership ou papel de plataforma.
4. O frontend pode enviar `workspace_id`, mas a autorização final é sempre do backend.
5. `super_admin` é o papel de plataforma; `admin` comum não deve atravessar tenants.

No frontend, o workspace ativo fica em `localStorage` como `active_workspace_id`. O cliente Axios injeta esse valor em endpoints tenant-aware.

No backend, o fluxo padrão é:

```text
JWT -> get_current_user_dep
workspace_id -> resolve_workspace_id
membership -> require_workspace_membership
permissão -> require_permission(resource, action)
entidade -> require_board_access / require_task_access / require_plan_access
```

## 8. Autenticação e Sessão

Fluxo de login:

1. Usuário envia e-mail e senha para `/auth/login`.
2. Backend valida usuário ativo e senha bcrypt.
3. Backend emite access token JWT e refresh token JWT.
4. Refresh token é persistido em `refresh_tokens`.
5. Frontend salva tokens em `localStorage` e carrega workspaces.

Fluxo de renovação:

1. Cliente recebe `401`.
2. Interceptor Axios chama `/auth/refresh`.
3. Backend valida refresh token persistido.
4. Token antigo é removido.
5. Novo access token e novo refresh token são emitidos.

Logout remove o refresh token no backend e limpa sessão local no frontend.

## 9. RBAC e Permissões

O RBAC é centralizado em `authorization_service.py`.

Papéis padrão:

- `owner`;
- `admin`;
- `manager`;
- `member`;
- `guest`;
- `super_admin` como papel global de plataforma.

Recursos protegidos:

- `board`;
- `task`;
- `plan`;
- `focus`;
- `billing`;
- `workspace_members`;
- `audit`;
- `notification`;
- `client`;
- `rbac`.

A matriz padrão pode ser customizada por workspace via `workspace.rbac_matrix`. O backend normaliza a matriz antes de aplicar permissões, evitando papéis inválidos ou payloads malformados.

Permissões efetivas são expostas por:

- `GET /rbac/me`;
- `GET /rbac/matrix`;
- `PATCH /rbac/matrix`;
- endpoints de papéis customizados em `/rbac/roles`.

## 10. Design da API

A API é REST, versionada pelo prefixo `/api/v1`.

Grupos principais:

- `/auth`: login, refresh, logout, perfil, registro e troca de senha.
- `/users`: administração de usuários.
- `/workspaces`: workspaces, settings, favoritos, membros, convites e transferência de ownership.
- `/boards`: quadros e colunas.
- `/tasks`: tarefas, movimentação, histórico e comentários.
- `/plans`: planejamento/projetos no contrato legado.
- `/projects`: projetos no contrato de produto atual.
- `/clients`: cadastro de clientes.
- `/dashboard`: métricas agregadas do workspace.
- `/focus`: sessões de foco.
- `/ai`: configuração, health, priorização, ações, breakdown, orçamento e observabilidade.
- `/billing`: planos, assinatura, checkout, portal, webhooks, uso e limites.
- `/rbac`: matriz e permissões efetivas.
- `/audit`: logs e metadados.
- `/notifications`: preferências, outbox e notificações.

Padrões:

- endpoints tenant-aware recebem `workspace_id`;
- respostas usam schemas Pydantic;
- listagens maiores usam paginação ou filtros;
- erros de auth seguem `401` para token inválido/ausente e `403` para permissão insuficiente;
- limites de plano usam `402 Payment Required` quando aplicável.

## 11. Frontend e UX

O frontend é uma aplicação operacional, não uma landing page como experiência principal após login.

Rotas públicas:

- `/`: preços públicos;
- `/login`;
- `/register`;
- `/forgot-password`.

Rotas protegidas:

- `/dashboard`;
- `/boards`;
- `/board/:id`;
- `/tasks`;
- `/projects`;
- `/clients`;
- `/focus`;
- `/reports`;
- `/settings`;
- `/account`;
- `/users`;
- `/permissions`;
- `/billing`;
- `/admin/plans`;
- `/onboarding/plans`.

Princípios de UX:

1. Navegação lateral estável para áreas principais.
2. Workspace ativo sempre considerado no contexto.
3. Dashboard como visão de execução.
4. Board para fluxo visual de tarefas.
5. Tasks para listagem e filtros operacionais.
6. Focus para execução concentrada.
7. Reports/Audit para gestão e acompanhamento.
8. Settings/Permissions/Billing para governança.

O tema visual usa tokens CSS globais com suporte a light/dark mode, branding por workspace e preferências salvas.

## 12. Fluxos Críticos

### Criar e executar tarefa

```text
Usuário autenticado
  -> seleciona workspace
  -> cria tarefa em /tasks ou board
  -> backend valida task.create
  -> tarefa recebe workspace_id, board_id, column_id, reporter_id
  -> usuário move no Kanban
  -> backend atualiza column_id/status/position
  -> histórico registra alterações relevantes
```

### Modo foco

```text
Usuário escolhe tarefa
  -> POST /focus/sessions
  -> backend valida acesso à tarefa e limite do plano
  -> bloqueia sessão ativa duplicada por usuário
  -> usuário pausa/retoma/finaliza/cancela
  -> eventos são persistidos
  -> relatórios consomem histórico de foco
```

### Convite de membro

```text
Owner/admin/manager convida e-mail
  -> backend valida workspace_members.invite
  -> cria WorkspaceInvitation com token e expiração
  -> usuário aceita convite
  -> backend valida e-mail, status e expiração
  -> cria/ativa WorkspaceMember
```

### Billing e limites

```text
Workspace possui plano
  -> plan_limit_service calcula limite por recurso
  -> ações sensíveis chamam enforce_limit_or_raise
  -> se uso >= limite, API retorna 402
  -> Stripe pode sincronizar assinatura via webhook/sync
```

### IA assistiva

```text
Usuário chama recurso de IA
  -> backend verifica workspace, configuração e orçamento
  -> usa heurística local quando suficiente
  -> chama provider quando configurado e necessário
  -> registra tokens, custo estimado, latência e status
  -> retorna fallback local em falha quando possível
```

## 13. IA

O módulo de IA foi desenhado para ser útil sem tornar o produto dependente de LLM.

Recursos:

- priorização local de tarefas do dia;
- identificação de tarefas travadas;
- próxima ação;
- quebra de tarefa em subtarefas;
- refinamento de texto;
- configuração de provider;
- budget por workspace;
- observabilidade de erros e latência.

Providers suportados:

- OpenRouter;
- Ollama.

Princípios:

1. Heurística local primeiro.
2. LLM quando houver ganho claro.
3. Fallback local em indisponibilidade.
4. Registro de custo estimado e tokens.
5. Limite diário/orçamentário por workspace.

## 14. Notificações e Auditoria

### Auditoria

`audit_logs` registra ações críticas, especialmente em governança de workspace, RBAC, membros e billing. A leitura é protegida por `audit.read`.

### Notificações

O design usa outbox para desacoplar geração de evento e entrega:

```text
Domínio gera evento
  -> enqueue_notification
  -> NotificationOutbox pending
  -> worker processa lote
  -> in_app cria Notification
  -> email usa SMTP
  -> falha agenda retry
```

O worker pode ser ativado por `NOTIFICATION_OUTBOX_WORKER_ENABLED`.

## 15. Billing

O billing tem três camadas:

1. **Catálogo**: planos, preço, recursos e entitlements.
2. **Assinatura do workspace**: plano atual, status, período e dados Stripe.
3. **Uso e limites**: cálculo de uso corrente por recurso.

Planos lógicos atuais:

- `free`;
- `pro`;
- `business`.

Recursos controlados por limite:

- membros;
- workspaces;
- tarefas;
- sessões de foco por dia;
- requisições de IA por dia.

Stripe está previsto para checkout, portal, webhooks e sincronização, mas o design preserva fallback interno para estado de assinatura e limites.

## 16. Persistência e Migrations

O projeto usa SQLAlchemy e Alembic. PostgreSQL é o banco recomendado para produção, enquanto SQLite permanece útil para desenvolvimento e testes locais.

Padrões de persistência:

- migrations incrementais em `backend/migrations/versions`;
- índices por `workspace_id` nas entidades de maior consulta;
- soft delete em tarefas via `deleted_at`;
- constraints de unicidade para membership e vínculos N:N;
- JSON para campos flexíveis como tags, checklist, anexos, watchers e preferências.

Direção recomendada:

- produção em PostgreSQL;
- migrations como fonte de verdade;
- reduzir dependência operacional de `create_all`;
- ampliar testes de migração e integridade.

## 17. Segurança

Controles implementados:

- JWT assinado;
- refresh token persistido e rotacionado;
- hash bcrypt;
- CORS configurável;
- RBAC server-side;
- isolamento por workspace;
- validação de entidade por guard específico;
- auditoria para ações críticas;
- limites por plano;
- soft delete em tarefas.

Riscos e melhorias:

- tokens em `localStorage` simplificam o SPA, mas exigem atenção a XSS.
- redaction de dados sensíveis antes de chamadas de IA ainda deve ser fortalecida.
- notificações por e-mail dependem de configuração SMTP segura.
- Stripe webhook deve usar assinatura em ambientes reais; webhooks inseguros só devem ser aceitos em desenvolvimento.

## 18. Observabilidade

Mecanismos atuais:

- `/health` no backend;
- logs de uso de IA;
- endpoints de observabilidade de IA;
- audit logs;
- notification outbox com status, erro e retry;
- scripts de health check.

Evolução recomendada:

- logs estruturados;
- correlation/request IDs;
- métricas por endpoint;
- métricas de fila/outbox;
- tracing para fluxos de billing e IA;
- alertas para falha de webhook, SMTP e provider IA.

## 19. Testes

Cobertura existente:

- testes backend com pytest para auth/autorização, RBAC, workspaces, billing/webhook, notificações, IA, dashboard/boards e clientes;
- testes frontend com Vitest/Testing Library para App, AuthContext e LoginPage;
- scripts seed para cenários de demo e RBAC.

Estratégia recomendada:

1. Testes unitários para services críticos.
2. Testes de integração API por fluxo tenant-aware.
3. Testes cross-tenant para garantir isolamento.
4. Testes de frontend para fluxos essenciais: login, troca de workspace, board, criação de tarefa e sessão de foco.
5. Smoke test Docker com seed e endpoints críticos.

## 20. Deploy e Ambientes

Ambiente de desenvolvimento:

- `docker-compose.yml` sobe PostgreSQL, backend e frontend.
- backend exposto em `http://localhost:8090`;
- frontend exposto em `http://localhost:3200`;
- API base do frontend: `http://localhost:8090/api/v1`.

Produção/staging:

- compose dedicado em `docker-compose.prod.yml`, `docker-compose.stg.yml` e `deploy/docker-compose.prod.yml`;
- scripts em `scripts/` para deploy, rollback, backup, restore e health check.

Variáveis críticas:

- `DATABASE_URL`;
- `SECRET_KEY`;
- `BACKEND_CORS_ORIGINS`;
- `STRIPE_SECRET_KEY`;
- `STRIPE_WEBHOOK_SECRET`;
- `OPENROUTER_API_KEY`;
- `SMTP_*`;
- `NOTIFICATION_OUTBOX_WORKER_ENABLED`.

## 21. Decisões de Design

1. **Monólito modular em vez de microsserviços**: reduz custo operacional e facilita evolução inicial.
2. **Workspace como tenant raiz**: simplifica isolamento, cobrança, RBAC e relatórios.
3. **RBAC no backend**: frontend melhora UX, mas não decide autorização.
4. **React Query para dados remotos**: cache controlado e refetch previsível.
5. **Axios interceptor para workspace e token**: reduz repetição e mantém contrato tenant-aware consistente.
6. **Outbox para notificações**: evita acoplar ações de domínio ao envio imediato.
7. **IA com fallback local**: mantém funcionalidade mesmo sem provider externo.
8. **Billing interno + Stripe externo**: domínio não fica totalmente dependente do gateway.

## 22. Gaps Atuais

1. Billing real ainda precisa consolidação ponta a ponta com gateway em produção.
2. Notificações automáticas por domínio ainda podem ser expandidas.
3. Cobertura de testes E2E/cross-tenant precisa crescer.
4. Redaction e governança avançada de payloads de IA ainda estão pendentes.
5. Cache persistente de IA por `input_hash` ainda não está implementado.
6. Observabilidade geral ainda é básica fora dos módulos de IA/auditoria/outbox.

## 23. Critérios de Evolução

Antes de adicionar uma nova funcionalidade:

1. Definir se ela é global ou tenant-aware.
2. Se tenant-aware, incluir `workspace_id` no modelo e filtros.
3. Criar ou reutilizar permissão RBAC.
4. Definir impacto em billing/limites.
5. Registrar evento de auditoria se for ação crítica.
6. Emitir notificação se houver usuário afetado.
7. Adicionar teste de isolamento quando tocar dados de workspace.
8. Atualizar schemas, API client e documentação relacionada.

## 24. Norte de Arquitetura

O caminho recomendado é manter o monólito modular e aprofundar as fronteiras internas:

- `routers` continuam finos;
- `services` concentram regras de aplicação;
- regras de domínio mais complexas podem ganhar módulos próprios;
- repositories podem ser introduzidos quando consultas começarem a duplicar;
- eventos internos podem nascer a partir da outbox de notificações/auditoria;
- PostgreSQL deve ser o padrão operacional para ambientes reais.

Esse desenho mantém o TaskFlow simples o bastante para evoluir rápido e estruturado o bastante para virar um SaaS operável.
