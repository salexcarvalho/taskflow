# Auditoria de Divergências e Melhorias — TaskFlow (2026-07-06)

> Auditoria completa comparando o fluxo planejado (`.ai/`, `docs/`, `specs/`, `AGENTS.md`) contra o
> comportamento real do backend (FastAPI) e do frontend (React). Todas as divergências abaixo foram
> verificadas diretamente no código-fonte (arquivo:linha). Nenhum código de produção foi alterado —
> este documento é somente leitura/diagnóstico.

## Sumário executivo

| Prioridade | Qtde | Natureza predominante |
|---|---|---|
| P0 — Crítica | 4 | Monetização, forjabilidade de auth/webhook, telas quebradas |
| P1 — Alta | 8 | Vazamento de escopo de tenant, auditoria incompleta, RBAC fora da matriz |
| P2 — Média | 8 | UX/consistência de front, efeitos colaterais indevidos, testes ausentes |
| P3 — Baixa | 4 | Documentação desatualizada, dívida técnica, dados sem constraint |

**Estado geral:** a fundação (multi-tenancy, RBAC central, Kanban, tasks/plans, dashboard, AI com
fallback, auditoria de governança) está sólida e coerente com o que os documentos descrevem. As
divergências mais graves estão concentradas em **billing** (upgrade sem pagamento, guardas de
produção frágeis, endpoints fantasma no frontend) e em **superfícies não cobertas pela matriz RBAC**
(foco, AI, catálogo de planos). Nenhuma divergência encontrada quebra o modelo central de
multi-tenancy nos módulos principais (boards/tasks/plans/clients/audit/notifications), que
consistentemente filtram por `workspace_id`.

---

## Divergências

### DIV-01 — `/billing/upgrade` concede plano pago sem cobrança real

- **Descrição:** o endpoint de upgrade de plano altera `plan_code`, preço e período de cobrança
  diretamente no banco, sem qualquer interação com o Stripe (sem `PaymentIntent`, sem checkout).
- **Local:** Backend — `backend/app/routers/billing.py:947-1010` (`POST /billing/upgrade`).
- **Comportamento esperado:** conforme os fluxos documentados (`Design.md` §15, `feature-status.md`),
  mudança de plano paga deve passar pelo Stripe Checkout (`/billing/checkout/session`) e só é
  confirmada via webhook assinado (`checkout.session.completed`). O único troca "direta" esperada
  seria downgrade para `free` ou trocas sem cobrança.
- **Comportamento atual:** qualquer usuário com `billing:manage` (owner/admin do workspace) chama
  `POST /billing/upgrade` e recebe imediatamente `pro` ou `business` (qualquer plano não marcado
  `contact_sales`) por 30 dias, sem nenhum valor cobrado.
- **Impacto:** bypass total de monetização — qualquer workspace pode operar permanentemente no plano
  pago mais alto sem pagar, bastando chamar o endpoint a cada 30 dias.
- **Prioridade:** P0.
- **Orientação técnica:** remover o endpoint público de upgrade direto para planos pagos, ou
  restringi-lo a: (a) apenas planos `free`/downgrade, ou (b) exigir que a chamada seja disparada
  internamente somente pelo handler de webhook (`checkout.session.completed`) após confirmação real
  de pagamento. Se o endpoint existe para "trial"/dev, isolar atrás de uma flag explícita
  (`ALLOW_MANUAL_PLAN_UPGRADE`, default `False`, bloqueada em produção como já é feito para
  `STRIPE_ALLOW_INSECURE_WEBHOOKS`).
- **Critério de aceite:** chamar `POST /billing/upgrade` com `plan_code="business"` sem checkout
  Stripe prévio deve retornar erro (403/400) fora de um modo de desenvolvimento explícito; a única
  forma de obter um plano pago passa a ser via webhook Stripe confirmado. Teste automatizado cobrindo
  essa negativa.

---

### DIV-02 — Guardas de segurança de produção dependem de `APP_ENV` exato, com default inseguro

- **Descrição:** o `SECRET_KEY` de desenvolvimento (`dev-secret-key-change-in-production`, HS256) e a
  possibilidade de aceitar webhooks Stripe sem assinatura só são bloqueados quando
  `APP_ENV` ∈ {`production`, `prod`}. Qualquer outro valor (`staging`, vazio, erro de digitação) roda
  com os defaults inseguros.
- **Local:** Backend — `backend/app/config.py:61-75` (`_is_production`), combinado com
  `backend/app/services/stripe_service.py:86-106` (`construct_webhook_event` aceita JSON não
  assinado quando `STRIPE_ALLOW_INSECURE_WEBHOOKS=True` e sem `STRIPE_WEBHOOK_SECRET`).
- **Comportamento esperado:** ambientes voltados à internet (qualquer coisa que não seja
  `development` local) devem recusar subir com `SECRET_KEY` placeholder ou webhook sem assinatura.
- **Comportamento atual:** um deploy de staging/homologação com `APP_ENV=staging` (valor plausível e
  comum) sobe normalmente com a chave JWT pública conhecida e aceitando webhooks forjados —
  permitindo forjar tokens de acesso e, combinado com o `metadata.workspace_id` do webhook
  (`billing.py:435-464`), promover qualquer tenant a `business` de graça.
- **Impacto:** comprometimento total de autenticação (forja de JWT) e de billing em qualquer ambiente
  que não seja literalmente "production"/"prod".
- **Prioridade:** P0.
- **Orientação técnica:** inverter a lógica para allowlist do ambiente seguro: só permitir os
  defaults inseguros quando `APP_ENV == "development"` explicitamente; todo o restante (staging,
  homolog, vazio, valores desconhecidos) cai nas mesmas validações de produção.
- **Critério de aceite:** subir a aplicação com `APP_ENV=staging` e `SECRET_KEY` placeholder deve
  falhar no boot com `RuntimeError`, igual ao comportamento atual de `production`. Mesmo teste para
  `STRIPE_ALLOW_INSECURE_WEBHOOKS=True`.

---

### DIV-03 — Telas de Billing (Assinantes, Disputas, Faturas) sempre falham — endpoints inexistentes

- **Descrição:** o frontend chama três endpoints de billing que não existem no backend.
- **Local:** Frontend — `frontend/src/api/billing.js:35-50` (`getSubscribers` → `GET
  /billing/subscribers`; `getDisputes` → `GET /billing/disputes`; `getInvoices` → `GET
  /billing/invoices`), consumidos pelas abas `SubscribersTab`/`ChargebacksTab`/`OverviewTab`/faturas
  em `BillingPage.jsx`. Confirmado por busca no backend (`backend/app/routers/billing.py`): nenhuma
  dessas rotas existe.
- **Comportamento esperado:** a tela de Billing deveria exibir assinantes, disputas e faturas
  reais (ou esses recursos não deveriam estar na UI).
- **Comportamento atual:** as três chamadas retornam 404 sempre; as abas correspondentes da
  `BillingPage` quebram para todo usuário que as acessa.
- **Impacto:** funcionalidade de administração financeira parcialmente inutilizável; má impressão em
  qualquer demonstração ou uso real da área de billing.
- **Prioridade:** P0 (tela quebrada em produção), mas de baixo risco de segurança.
- **Orientação técnica:** decidir entre (a) implementar os endpoints faltantes no backend
  (`/billing/subscribers`, `/billing/disputes`, `/billing/invoices`, provavelmente derivados de
  `WorkspacePlan`/`BillingEvent`/Stripe Invoices API) ou (b) remover as abas/chamadas do frontend até
  que a funcionalidade exista. Dado que não há menção a "disputas"/"assinantes" nos specs
  documentados, a opção (b) é a mais barata a curto prazo.
- **Critério de aceite:** abrir `/billing` com qualquer papel autorizado não deve gerar nenhuma
  requisição 404; ou as três abas exibem dados reais vindos de endpoints existentes, com teste e2e
  cobrindo a navegação nelas.

---

### DIV-04 — Edição do catálogo de planos usa papel de plataforma paralelo ao modelo RBAC

- **Descrição:** a edição do catálogo global de planos (incluindo IDs de preço do Stripe) é
  protegida por uma checagem própria de `User.role`, fora do fluxo `is_platform_admin` usado no
  resto do sistema.
- **Local:** Backend — `backend/app/routers/billing.py:305-312` (`_require_catalog_editor`, aceita
  `CATALOG_EDITOR_ROLES` incluindo `"admin"` de plataforma, não só `super_admin`).
- **Comportamento esperado:** conforme os docs (`permissions.md`), apenas `super_admin` deveria ter
  acesso a operações de plataforma sensíveis; papéis `admin` de workspace não deveriam poder editar
  catálogo global nem ver `stripe_price_id` (`billing.py:476-528`).
- **Comportamento atual:** um usuário cujo `User.role` de plataforma seja `"admin"` (não
  `super_admin`) edita o catálogo global de planos e vê os price IDs do Stripe.
- **Impacto:** privilégio de plataforma inconsistente; um "admin" comum pode alterar preços/planos
  vistos por todos os tenants.
- **Prioridade:** P1.
- **Orientação técnica:** unificar `_require_catalog_editor` para usar a mesma checagem
  `is_platform_admin`/`PLATFORM_ADMIN_ROLES` usada em `authorization_service.py`, eliminando o papel
  paralelo `CATALOG_EDITOR_ROLES`.
- **Critério de aceite:** usuário com `User.role="admin"` (não super_admin) recebe 403 ao chamar
  `PUT /billing/plans/catalog/{plan_code}`; apenas `super_admin` consegue.

---

### DIV-05 — Sessões de foco não são filtradas por workspace

- **Descrição:** `list_sessions` e `get_active_session` filtram apenas por `user_id`, sem
  `workspace_id` nem checagem de permissão.
- **Local:** Backend — `backend/app/routers/focus.py:328-395` (`GET /focus/sessions/active`, `GET
  /focus/sessions`).
- **Comportamento esperado:** toda leitura de entidade tenantizada deveria ser escopada ao workspace
  ativo, conforme a regra central de multi-tenancy (`.ai/architecture.md`, `permissions.md` §5.1) e
  como o resto do módulo de foco já faz para escrita (`start_session` valida `focus:use` e acesso à
  task/workspace).
- **Comportamento atual:** um usuário com múltiplos workspaces vê sessões de foco de todos eles
  juntas, independente do workspace ativo; e mesmo se suspenso/removido de um workspace, continua
  enxergando sessões associadas a ele, pois não há checagem de membership nessas duas rotas.
- **Impacto:** vazamento de dados entre tenants para o mesmo usuário; inconsistência com o restante
  do sistema.
- **Prioridade:** P1.
- **Orientação técnica:** adicionar filtro `FocusSession.workspace_id == workspace_id` (resolvido via
  `resolve_workspace_id`) e `require_permission(db, workspace_id, current_user, "focus", "use")` em
  ambas as rotas, igual ao padrão usado em `start_session`.
- **Critério de aceite:** usuário pertencente aos workspaces A e B, com sessões de foco em ambos, ao
  chamar `GET /focus/sessions?workspace_id=A` só recebe sessões do workspace A. Teste de integração
  cobrindo o cenário multi-tenant.

---

### DIV-06 — Fluxo de autenticação sem proteções básicas de conta

- **Descrição:** login sem limite de tentativas, sem fluxo de recuperação de senha no backend, sem
  revogação de refresh tokens ao trocar senha, e refresh token armazenado em texto claro.
- **Local:** Backend — `backend/app/routers/auth.py` (login `:151`, `change_password:285-299`,
  `register:388,454`); `backend/app/services/auth_service.py` (`authenticate_user:102-108`);
  `backend/app/models/user.py:53` (`RefreshToken.token` sem hash).
- **Comportamento esperado:** o frontend já expõe uma tela `/forgot-password` — o backend deveria
  oferecer o fluxo correspondente. Trocar a senha deveria invalidar sessões antigas (refresh
  tokens). Não deveria haver limite de tentativas de senha ilimitado. Refresh tokens deveriam ser
  armazenados com hash (já reconhecido como gap no backlog documentado, item P1.1).
- **Comportamento atual:** `/forgot-password` no frontend não tem endpoint correspondente
  funcional completo no backend; login aceita tentativas ilimitadas de senha; `change_password` não
  invalida refresh tokens existentes (um token roubado sobrevive à troca de senha); `register` usa
  valores de expiração hardcoded (`expires_in=30*60`, `timedelta(days=7)`) divergentes de
  `ACCESS_TOKEN_EXPIRE_MINUTES`/`REFRESH_TOKEN_EXPIRE_DAYS` usados no login normal.
- **Impacto:** superfície de força bruta em login; sessões comprometidas não são encerradas por troca
  de senha; UX de expiração de token inconsistente entre registro e login.
- **Prioridade:** P1.
- **Orientação técnica:** (1) implementar endpoint de recuperação de senha (token de reset por
  e-mail, expiração curta) para dar suporte real à tela `/forgot-password`; (2) adicionar contador de
  tentativas falhas com bloqueio temporário ou rate limit por IP/usuário no login; (3) em
  `change_password`, revogar todos os refresh tokens do usuário (exceto, opcionalmente, o da sessão
  atual); (4) fazer `register` usar `settings.ACCESS_TOKEN_EXPIRE_MINUTES`/`REFRESH_TOKEN_EXPIRE_DAYS`
  em vez de valores hardcoded; (5) migrar `RefreshToken.token` para hash SHA-256 (já no backlog
  documentado como P1.1).
- **Critério de aceite:** `/forgot-password` completa um ciclo real de reset de senha via API;
  5 tentativas de login incorretas em sequência bloqueiam temporariamente novas tentativas; trocar a
  senha invalida um refresh token emitido anteriormente (testável via tentativa de refresh após
  troca); `register` e `login` retornam o mesmo `expires_in`.

---

### DIV-07 — Módulo de AI fora da matriz central de RBAC

- **Descrição:** as rotas de AI não usam `authorization_service.require_permission`; usam uma
  checagem local que só verifica membership ativo, ignorando papéis.
- **Local:** Backend — `backend/app/routers/ai.py:100-117` (`_require_workspace_member`), aplicado em
  `refine_text_field`/`next_action`/`task_breakdown` (`:146-214`); `get_budget` (`:223`) exige apenas
  membership enquanto `update_budget_limits` (`:238`) exige `is_platform_admin`; `get_config`/
  `update_config` (`:62,77`) gatam só por `is_platform_admin`, sem registro em auditoria.
- **Comportamento esperado:** todo recurso protegido deveria estar na matriz central (`board`, `task`,
  `plan`, `focus`, `billing`, `workspace_members`, `audit`, `notification`, `client`, `rbac` já estão;
  `ai` não está), permitindo que workspaces configurem quem pode usar/gerenciar IA.
- **Comportamento atual:** um `guest` pode usar `refine-text`, `next-action` e `task-breakdown`, e
  qualquer membro pode ler o orçamento de IA do workspace; não há como restringir isso via matriz
  RBAC porque o recurso não existe nela; mudanças de configuração/orçamento de IA não geram entrada
  de auditoria.
- **Impacto:** uso de IA (com custo real associado ao workspace) não é governável por papel;
  possível abuso de orçamento por um convidado; mudança de provedor/API key sem rastro de auditoria.
- **Prioridade:** P1.
- **Orientação técnica:** adicionar recurso `ai` à matriz (`authorization_service.py:32-78`) com ações
  como `use`, `manage_budget`, `manage_config`; substituir `_require_workspace_member` por
  `require_permission(db, workspace_id, current_user, "ai", "use")` nas rotas de uso, e ações
  administrativas correspondentes nas rotas de config/budget; adicionar `log_audit_event` em
  `update_config`/`update_budget_limits`.
- **Critério de aceite:** um `guest` recebe 403 ao chamar `/ai/refine-text`; alterar a configuração de
  IA gera uma linha em `audit_logs` visível via `/audit/logs`.

---

### DIV-08 — Notificações não são geradas automaticamente e linhas presas nunca são reprocessadas

- **Descrição:** o sistema de notificações (outbox pattern) só recebe itens via um endpoint manual;
  nenhum evento de domínio (tarefa atribuída, prazo próximo, convite recebido) enfileira notificação
  automaticamente. Além disso, uma linha que fica marcada `processing` (por exemplo, se o processo
  cair no meio de um lote) nunca mais é selecionada para reprocessamento.
- **Local:** Backend — `backend/app/services/notification_service.py:167-247` (`process_outbox_batch`)
  e `:250-335` (`process_outbash_for_workspace`, código quase duplicado); `enqueue_notification` só é
  chamado por `POST /notifications/enqueue` (`routers/notifications.py:125`); a query de seleção de
  lote considera apenas status `pending`/`failed` (`:172`, `:262`), nunca `processing`.
- **Comportamento esperado:** eventos de domínio (atribuição de tarefa, menção, prazo próximo,
  convite, mudança de papel) deveriam enfileirar notificações automaticamente, conforme descrito no
  padrão outbox documentado (`Design.md` §14).
- **Comportamento atual:** o sistema está funcionalmente inerte fora de uso manual; e uma falha de
  processo no meio de um lote deixa notificações permanentemente presas em `processing`.
- **Impacto:** funcionalidade de notificações não entrega valor real ao usuário hoje; risco de
  acúmulo silencioso de itens nunca entregues.
- **Prioridade:** P1.
- **Orientação técnica:** (1) adicionar chamadas a `enqueue_notification` nos pontos de domínio
  relevantes (atribuição de task, invite criado, prazo próximo, mudança de papel); (2) unificar
  `process_outbox_batch` e `process_outbox_for_workspace` em uma única função parametrizada por
  workspace opcional; (3) adicionar timeout/retomada para linhas `processing` mais antigas que N
  minutos (tratá-las como `failed` e elegíveis a retry).
- **Critério de aceite:** atribuir uma tarefa a um usuário gera uma notificação sem chamada manual ao
  endpoint de enqueue; uma linha artificialmente deixada em `processing` há mais de N minutos é
  reprocessada no próximo ciclo do worker.

---

### DIV-09 — Exclusão de workspace deixa registros órfãos em várias tabelas

- **Descrição:** o relacionamento `Workspace` só declara cascade de exclusão para
  `members/invitations/boards/tasks/plans/clients/favorites`. Faltam `focus_sessions`,
  `notifications`, `audit_logs`, tabelas de IA (`ai_usage_logs`, `workspace_ai_budgets`, etc.) e
  `workspace_plans`/`billing_events`. Adicionalmente, o SQLite (usado em dev/testes) não tem
  `PRAGMA foreign_keys=ON` habilitado.
- **Local:** Backend — `backend/app/models/workspace.py:77-98` (relationships/cascades declarados);
  `backend/app/database.py:13-18` (engine sem pragma de FK).
- **Comportamento esperado:** excluir um workspace deveria remover (ou o modelo deveria proibir a
  exclusão enquanto houver) todos os registros dependentes, sem deixar órfãos nem violar integridade
  referencial em produção (PostgreSQL, que aplica FK por padrão).
- **Comportamento atual:** em dev/testes (SQLite sem FK pragma), excluir um workspace "funciona" mas
  deixa sessões de foco, notificações, logs de auditoria, dados de IA e assinatura órfãos no banco.
  Em produção (PostgreSQL), a mesma operação pode falhar com violação de FK, pois essas tabelas têm
  `workspace_id` `nullable=False` sem cascade correspondente.
- **Impacto:** risco de erro em produção ao excluir workspace (comportamento não testado localmente
  por causa do SQLite permissivo); dados órfãos consumindo espaço e potencialmente vazando em
  relatórios/consultas administrativas.
- **Prioridade:** P1.
- **Orientação técnica:** adicionar os relacionamentos faltantes ao `Workspace` com
  `cascade="all, delete-orphan"` (ou `ondelete="CASCADE"` nas colunas FK correspondentes, migração
  Alembic incluída); habilitar `PRAGMA foreign_keys=ON` no engine SQLite via listener de evento
  `connect` para que os testes catchem violações de integridade antes de produção.
- **Critério de aceite:** teste de integração que cria um workspace com pelo menos uma sessão de
  foco, uma notificação e um log de auditoria, exclui o workspace, e verifica que nenhum registro
  órfão permanece em nenhuma dessas tabelas — rodando tanto em SQLite (com FK pragma ativo) quanto em
  PostgreSQL de CI.

---

### DIV-10 — Frontend não aplica gating de permissão consistente na navegação administrativa

- **Descrição:** a barra lateral mostra o grupo "Administração" (Usuários, Permissões, Financeiro,
  Planos, Conteúdo) para todos os papéis, sem checagem de permissão; apenas 4 páginas no total
  consultam `/rbac/me` antes de decidir o que mostrar.
- **Local:** Frontend — `frontend/src/components/layout/Sidebar.jsx:41-70` (renderiza `navGroups` sem
  nenhum filtro por papel); `frontend/src/context/AuthContext.jsx:176-202` (não expõe
  `role`/`permissions`/`can()`); páginas administrativas sem qualquer gate:
  `AdminPlansPage.jsx`, `AdminContentPage.jsx`, `AdminLegalPage.jsx`.
- **Comportamento esperado:** conforme a regra documentada "frontend nunca decide permissões sozinho,
  mas deveria refletir o que o backend permitirá" (`permissions.md` §5.2) — a experiência esperada é
  que um `member`/`guest` não veja links para telas que sempre vão falhar por 403.
- **Comportamento atual:** todo usuário vê os 5 itens do grupo "Administração" no menu,
  independentemente do papel; ao clicar, as chamadas de dados falham com 403, mas a navegação e o
  layout da página carregam normalmente antes de falhar — gerando uma experiência confusa
  ("por que isso está aqui se eu não posso usar?").
- **Impacto:** UX ruim e potencial confusão/leakage de estrutura administrativa para papéis sem
  acesso; risco de suporte ("cliquei e deu erro") maior que o necessário.
- **Prioridade:** P1.
- **Orientação técnica:** expor `role`, `permissions` (a partir de `/rbac/me`) e um helper `can(resource,
  action)` no `AuthContext`; filtrar `navGroups` na `Sidebar` usando esse helper antes de renderizar
  cada item; aplicar o mesmo gate nas páginas `AdminPlansPage`/`AdminContentPage`/`AdminLegalPage`
  (redirect ou tela de "sem acesso" em vez de tentar carregar dados que vão 403).
- **Critério de aceite:** um usuário com papel `member` não vê os itens do grupo "Administração" na
  sidebar; acessar `/admin/plans` diretamente pela URL como `member` mostra uma tela de acesso
  negado em vez de tentar carregar e falhar silenciosamente.

---

### DIV-11 — Ações de segurança sensíveis não geram trilha de auditoria

- **Descrição:** login, logout, habilitar/desabilitar 2FA, mudança de papel de usuário de
  plataforma, troca de API key de IA, e todo o CRUD de tasks/boards/plans/clients não chamam
  `log_audit_event`.
- **Local:** Backend — `backend/app/services/task_service.py` (zero chamadas a `log_audit_event`);
  `backend/app/routers/boards.py`, `plans.py`, `projects.py`, `clients.py` (idem);
  `backend/app/routers/auth.py` (sem auditoria em login/logout/2FA); `backend/app/routers/ai.py:71`
  (`update_config`, sem auditoria); `backend/app/routers/billing.py:399-402,738` (fallback
  `actor_user_id=1` quando o ator real não é resolvido).
- **Comportamento esperado:** ações de governança e ações de segurança sensíveis deveriam deixar
  rastro auditável, tanto para investigação de incidentes quanto para compliance.
- **Comportamento atual:** apenas ações de workspace/RBAC/billing/notificações são auditadas; CRUD do
  dia a dia (tasks/boards/plans/clients) e eventos de autenticação/segurança não deixam nenhum
  registro; quando o ator de um evento de billing não é resolvido, o sistema grava `actor_user_id=1`
  em vez de nulo ou um marcador explícito de "sistema", distorcendo a trilha de auditoria.
- **Impacto:** investigação de incidentes de segurança (login suspeito, 2FA desabilitado por
  atacante, chave de API trocada) fica sem evidência; auditoria de billing pode apontar
  incorretamente para o usuário de id 1.
- **Prioridade:** P1.
- **Orientação técnica:** adicionar `log_audit_event` nos pontos de login/logout/2FA
  toggle/mudança de papel em `auth.py`/`users.py`; adicionar auditoria em `update_config` de IA;
  substituir o fallback `actor_user_id=1` por `actor_user_id=None` (se o schema permitir) ou por um
  usuário de sistema explícito documentado.
- **Critério de aceite:** login bem-sucedido e falho, desabilitar 2FA e trocar a API key de IA geram
  entradas em `audit_logs`; nenhum evento de billing é gravado com `actor_user_id=1` quando o ator
  real é outro usuário.

---

### DIV-12 — Limites do plano enterprise caem no nível gratuito; orçamento mensal de IA não é aplicado

- **Descrição:** `PLAN_LIMITS` não tem chave `enterprise`; o lookup usa `.get(plan_code,
  PLAN_LIMITS["free"])`, então workspaces enterprise recebem os limites do plano gratuito. O
  orçamento de IA só é verificado por consumo diário; o limite mensal é calculado mas nunca
  bloqueia chamadas.
- **Local:** Backend — `backend/app/services/plan_limit_service.py:16-60` (`PLAN_LIMITS`, fallback
  para `free`); `backend/app/services/ai_service.py:1017-1029` (`hard_limit_reached`/
  `soft_limit_reached` calculados só a partir do gasto diário).
- **Comportamento esperado:** o catálogo de planos anuncia recursos "ilimitados" para enterprise
  (`billing.py:135-160`); o orçamento mensal de IA deveria ser um teto real, não apenas informativo.
- **Comportamento atual:** um workspace no plano enterprise é limitado exatamente como um workspace
  gratuito (membros, workspaces, tasks, sessões de foco/dia, requisições de IA/dia); o orçamento
  mensal de IA nunca interrompe chamadas, mesmo se estourado, desde que o limite diário não tenha
  sido atingido.
- **Impacto:** cliente enterprise pagando o plano mais caro recebe a pior experiência de limites;
  orçamento mensal de IA pode ser furado indefinidamente somando pequenos excedentes diários.
- **Prioridade:** P1.
- **Orientação técnica:** adicionar entrada `enterprise` explícita em `PLAN_LIMITS` (valores
  "ilimitados" reais, ex.: `None`/`math.inf` tratados como sem limite no enforcement); alterar o
  cálculo de orçamento de IA para também considerar o acumulado mensal ao decidir
  `hard_limit_reached`.
- **Critério de aceite:** um workspace com `plan_code="enterprise"` cria mais tasks/membros/sessões do
  que o limite do plano `free` sem ser bloqueado; um workspace que atinja o orçamento mensal de IA
  (mesmo sem estourar o diário) recebe fallback local em vez de chamar o provedor.

---

### DIV-13 — Invalidação de cache incompleta na tela de Tarefas

- **Descrição:** as mutações de criar/editar/excluir tarefa na `TasksPage` invalidam apenas a query
  `['tasks']`, deixando o quadro Kanban e o dashboard desatualizados até um refresh manual.
- **Local:** Frontend — `frontend/src/pages/TasksPage.jsx:84-108` (`createMutation`,
  `updateMutation`, `deleteMutation`); comparar com `quickStatusMutation` (`:110-117`, que invalida
  `tasks`+`board`+`dashboard` corretamente) e com `BoardPage.jsx` (`moveTaskMutation`, que já faz a
  invalidação completa).
- **Comportamento esperado:** qualquer mutação de tarefa deveria manter board e dashboard
  sincronizados, como já ocorre na página de quadro e na mudança rápida de status.
- **Comportamento atual:** criar, editar ou excluir uma tarefa pela tela de Tarefas não atualiza o
  quadro Kanban nem o dashboard até que o usuário navegue/recarregue.
- **Impacto:** dados aparentemente desatualizados entre telas; confusão do usuário ("criei a tarefa
  mas não aparece no quadro").
- **Prioridade:** P2.
- **Orientação técnica:** replicar a lista de invalidação de `quickStatusMutation` (`['tasks']`,
  `['board']`, `['dashboard']`) em `createMutation`, `updateMutation` e `deleteMutation`.
- **Critério de aceite:** criar/editar/excluir uma tarefa na tela de Tarefas reflete imediatamente no
  quadro Kanban e no dashboard sem recarregar a página (verificável em teste e2e ou manual).

---

### DIV-14 — Validação com Zod praticamente ausente fora do login

- **Descrição:** apenas `LoginPage` usa `zodResolver`; todos os demais formulários (destacando o
  cadastro, com CPF/CNPJ/CEP/endereço) usam React Hook Form sem schema de validação.
- **Local:** Frontend — `frontend/src/features/auth/registerForm.js:30-38` (apenas normaliza/trima
  strings, sem validação de formato); demais formulários em `ProjectsPage`, `TasksPage`,
  `UsersPage`, `ClientsPage`, `ForgotPasswordPage`, `features/account/*`, `features/settings/*`,
  `features/users/UserModal` sem Zod.
- **Comportamento esperado:** o padrão documentado do projeto é "React Hook Form + Zod" para
  formulários (`CLAUDE.md` do repositório, seção Frontend).
- **Comportamento atual:** CPF/CNPJ/CEP e demais campos sensíveis do cadastro só são validados no
  servidor (se forem); erros de formato só aparecem após submissão e resposta do backend.
- **Impacto:** pior UX (feedback tardio), mais tráfego de requisições inválidas, risco de dados mal
  formatados chegarem ao backend caso a validação servidor também tenha lacunas.
- **Prioridade:** P2.
- **Orientação técnica:** criar schemas Zod para os formulários de maior risco primeiro (cadastro:
  CPF/CNPJ/CEP/e-mail), depois estender aos demais formulários administrativos, seguindo o padrão já
  usado em `LoginPage`.
- **Critério de aceite:** submeter o formulário de cadastro com CPF/CNPJ inválido é bloqueado no
  cliente antes de qualquer requisição ao backend, com mensagem de erro inline.

---

### DIV-15 — Código morto e rota administrativa órfã (fora da navegação)

- **Descrição:** `PlanningPage.jsx` e toda a árvore `features/planning/*` não são importados em
  nenhum lugar (`/planning` redireciona para `/projects`); `/admin/legal` existe como rota mas não
  está listado em `layoutNavigation.js`, sendo acessível apenas digitando a URL.
- **Local:** Frontend — `frontend/src/App.jsx:74` (redirect de `/planning`), `:87` (rota
  `/admin/legal`); `frontend/src/components/layout/layoutNavigation.js:29-38` (grupo
  "Administração" sem entrada para `/admin/legal`); `frontend/src/features/planning/*`,
  `frontend/src/pages/PlanningPage.jsx` (confirmado sem import em `App.jsx`).
- **Comportamento esperado:** todo código de produção deveria estar acessível pela navegação ou ser
  removido; não deveria haver telas administrativas "escondidas" por omissão no menu.
- **Comportamento atual:** `PlanningPage`/`features/planning` são dead code mantido no repositório;
  `AdminLegalPage` (gestão de documentos legais/LGPD) só é alcançável por quem souber a URL exata —
  provavelmente um esquecimento ao adicionar a funcionalidade de consentimento/aceite legal.
- **Impacto:** dívida técnica (código morto aumenta superfície de manutenção); funcionalidade
  administrativa real (gestão de documentos legais) de difícil descoberta para quem deveria
  administrá-la.
- **Prioridade:** P2.
- **Orientação técnica:** remover `PlanningPage.jsx` e `features/planning/*` se não há plano de
  reativar a funcionalidade (ou reativar e remover o redirect, se for retomada); adicionar
  `/admin/legal` ao grupo "Administração" em `layoutNavigation.js`.
- **Critério de aceite:** busca por `features/planning` não retorna mais nenhum arquivo no
  repositório (ou a página está de fato roteada e acessível); `/admin/legal` aparece na sidebar para
  papéis autorizados.

---

### DIV-16 — Modo escuro quebrado no chrome do layout; inconsistência visual no modal de aceite legal

- **Descrição:** `Sidebar.jsx`, `Header.jsx` e `MobileNavigation.jsx` usam classes Tailwind
  `text-slate-*` fixas em vez de tokens de tema (`--color-*`/`data-theme`); o `LegalAcceptanceModal`
  usa um overlay construído à mão em vez do componente `Modal.jsx` compartilhado, e botões
  `bg-blue-600`/`text-blue-600` fora da paleta primária teal do resto do produto.
- **Local:** Frontend — `frontend/src/components/layout/Sidebar.jsx` (linhas 27, 44, 60, 93, 96, 102,
  116 com cores `slate-*` hardcoded); `Header.jsx`, `MobileNavigation.jsx` (mesmo padrão);
  `frontend/src/components/legal/LegalAcceptanceModal.jsx:48-64` (overlay próprio), `:67,115`
  (`bg-blue-600`).
- **Comportamento esperado:** o app segue um sistema de cores por variáveis CSS (`--color-primary*`)
  que se adapta a `data-theme="dark"`; todo texto/borda do chrome deveria seguir o mesmo sistema.
- **Comportamento atual:** em modo escuro, textos e bordas da sidebar/header permanecem com cores
  claras (baixo contraste ou aparência quebrada); o modal de aceite legal usa azul em vez do teal
  primário do restante do produto, e não reaproveita o componente de modal compartilhado.
- **Impacto:** inconsistência visual perceptível, pior legibilidade em dark mode, manutenção
  duplicada de lógica de modal.
- **Prioridade:** P2.
- **Orientação técnica:** substituir `text-slate-*`/`bg-blue-*` hardcoded pelos tokens de tema já
  definidos (`var(--text-*)`, `var(--color-primary*)`); refatorar `LegalAcceptanceModal` para usar
  `components/ui/Modal.jsx`.
- **Critério de aceite:** alternar para dark mode mantém contraste adequado em toda a navegação
  lateral/superior; o modal de aceite legal usa a mesma paleta primária do restante do app.

---

### DIV-17 — Endpoints GET de IA com efeitos colaterais e sem limites aplicados

- **Descrição:** `get_priorities_today`/`get_stuck_tasks` gravam linhas `AIInsight` e fazem
  `db.commit()` dentro de uma requisição GET; essas rotas não passam por
  `require_active_subscription` nem pelos limites diários de IA, e aceitam `user_id` como parâmetro
  de query livre.
- **Local:** Backend — `backend/app/services/ai_service.py:538,551,584,595`; rotas em
  `backend/app/routers/ai.py:120-143`.
- **Comportamento esperado:** GETs deveriam ser idempotentes/sem efeito colateral relevante; todo uso
  de IA com custo deveria respeitar os mesmos limites de plano e assinatura ativa aplicados às
  demais rotas de IA.
- **Comportamento atual:** cada chamada a essas rotas grava novas linhas no banco (crescimento não
  limitado de `AIInsight`) e não é bloqueada por assinatura inativa ou limite diário; qualquer membro
  pode passar `user_id` de outro colega e ler as prioridades/tarefas travadas dele.
- **Impacto:** uso de IA "de graça" fora do controle de limites; possível leitura cross-user dentro
  do mesmo workspace; crescimento não controlado de tabela.
- **Prioridade:** P2.
- **Orientação técnica:** mover a escrita de `AIInsight` para fora do caminho de leitura (ou
  transformar em upsert/cache com TTL); aplicar `require_active_subscription` e o limite diário de IA
  também nessas rotas; validar que `user_id` (se informado) corresponde ao usuário autenticado ou
  exigir permissão adicional para consultar dados de terceiros.
- **Critério de aceite:** chamar `/ai/priorities/today` repetidamente não cresce `AIInsight`
  indefinidamente; workspace com assinatura inativa recebe fallback/erro consistente com as demais
  rotas de IA; um `member` não consegue ler prioridades de outro usuário via parâmetro `user_id`.

---

### DIV-18 — Edição da matriz RBAC sem proteção contra autoexclusão de permissão de gestão

- **Descrição:** diferente da proteção existente para "último owner ativo" em transferência de
  workspace, não há proteção equivalente para a matriz RBAC: um admin pode remover
  `workspace_members:manage` do próprio papel via `PATCH /rbac/matrix`, travando a governança do
  workspace.
- **Local:** Backend — `backend/app/routers/rbac.py` (`update_matrix`/`create_role`/`rename_role`,
  gatam em `workspace_members:manage` sem verificação de "piso mínimo"); comparar com
  `backend/app/routers/workspaces.py:197-215` (proteção de último owner, que existe).
  Confirmado por busca: nenhuma referência a proteção de "última permissão de gestão" em `rbac.py`.
- **Comportamento esperado:** alterações na matriz RBAC não deveriam permitir que nenhum papel
  restante consiga gerenciar membros/permissões do workspace (situação de lockout).
- **Comportamento atual:** é possível, via API, configurar uma matriz em que nenhum papel tenha
  `workspace_members:manage`, travando a administração do workspace sem intervenção externa
  (banco de dados/super_admin).
- **Impacto:** risco operacional de lockout de workspace; sem teste automatizado cobrindo os
  endpoints `/rbac/matrix`/`/rbac/roles` para capturar esse cenário.
- **Prioridade:** P2.
- **Orientação técnica:** antes de persistir uma matriz customizada, validar que ao menos um papel
  mantém `workspace_members:manage` (e possivelmente `rbac:read`/edição), similar à checagem de
  último owner; adicionar testes para `/rbac/matrix` e `/rbac/roles`.
- **Critério de aceite:** tentativa de salvar uma matriz RBAC sem nenhum papel com
  `workspace_members:manage` é rejeitada com erro claro; existe teste cobrindo esse cenário.

---

### DIV-19 — Frontend sem tratamento global de erros e sem single-flight no refresh de token

- **Descrição:** não há biblioteca de toast/notificação de erro no frontend; o interceptor Axios só
  trata 401; chamadas 401 concorrentes disparam múltiplas requisições de `/auth/refresh`
  simultâneas; falha de refresh redireciona com `window.location.href` (hard reload, perde estado da
  SPA).
- **Local:** Frontend — `frontend/src/api/client.js:37-63` (interceptor de resposta); busca confirmou
  zero ocorrências de `toast|sonner|react-toastify|Toaster` no projeto.
- **Comportamento esperado:** erros (403/404/500) deveriam ter tratamento consistente e visível ao
  usuário; renovação de token deveria ser "single-flight" (uma única requisição de refresh mesmo com
  múltiplas chamadas 401 simultâneas).
- **Comportamento atual:** cada página trata erros à sua maneira (blocos `error &&` ad-hoc) ou
  simplesmente engole a falha; múltiplos 401 simultâneos podem dispersar N chamadas de refresh ao
  mesmo tempo; usuário perde o estado da aplicação ao ser redirecionado para login.
- **Impacto:** UX inconsistente em falhas; possível race condition no refresh de token (rotação de
  refresh token pode invalidar um dos requests concorrentes).
- **Prioridade:** P2.
- **Orientação técnica:** adicionar uma biblioteca leve de toast (ou componente próprio) e um
  handler central de erros no interceptor para 403/404/500; implementar single-flight no refresh
  (uma promise compartilhada que todas as chamadas 401 aguardam) e trocar o hard redirect por
  navegação via router quando possível.
- **Critério de aceite:** dois requests 401 simultâneos resultam em apenas uma chamada a
  `/auth/refresh`; erros 403/500 exibem feedback visível e consistente ao usuário.

---

### DIV-20 — Endpoint público de branding vaza dados do workspace de menor ID

- **Descrição:** o endpoint de branding público não é escopado à requisição; retorna o branding do
  primeiro workspace ativo por ID.
- **Local:** Backend — `backend/app/routers/workspaces.py:300-307` (`get_public_branding`).
- **Comportamento esperado:** um endpoint público de branding (provavelmente para a tela de login)
  deveria ser parametrizado por domínio/subdomínio ou identificador explícito do tenant, não
  retornar "o primeiro workspace que existir".
- **Comportamento atual:** qualquer chamada não autenticada a esse endpoint recebe o branding
  (nome, logo) do workspace de menor `id` no banco, independentemente de qual tenant o visitante
  realmente representa.
- **Impacto:** vazamento de informação (nome/logo de um tenant específico exposto publicamente sem
  relação com o contexto do visitante); comportamento provavelmente não é o pretendido.
- **Prioridade:** P2.
- **Orientação técnica:** parametrizar o endpoint por um identificador explícito (subdomínio,
  slug público, ou `workspace_id` de query), retornando 404 se não informado/inválido, em vez de
  usar o primeiro registro do banco.
- **Critério de aceite:** o endpoint de branding público exige um identificador de tenant explícito
  e não retorna dados de um workspace arbitrário quando nenhum identificador é informado.

---

### DIV-21 — Documentação desatualizada em relação ao código (modelo de papéis e LGPD sem spec)

- **Descrição:** `CLAUDE.md` da raiz do repositório descreve os papéis como
  `owner/admin/member/guest`; o código real usa `admin/manager/member/guest` + `owner` como alias
  operacional de `admin` + `super_admin` como papel de plataforma. Documentos em `docs/archive/`
  (SPECS, API-SPEC, PDR, Design) usam modelos de papel ainda mais antigos (`admin/member` ou
  `owner/admin/member/viewer`). Adicionalmente, a funcionalidade de consentimento de cookies e
  aceite de documentos legais (LGPD) implementada recentemente (`ConsentBanner`,
  `LegalAcceptanceModal`, `legal_documents.py`) não tem nenhuma especificação em `.ai/`, `specs/` ou
  `docs/`.
- **Local:** Documentação — `CLAUDE.md` (raiz), `docs/archive/*`; funcionalidade sem doc:
  `backend/app/routers/legal_documents.py`, `frontend/src/components/legal/*`,
  `frontend/src/components/consent/*`.
- **Comportamento esperado:** a documentação principal deveria refletir o modelo de papéis atual; toda
  funcionalidade relevante (especialmente uma tão sensível a compliance quanto LGPD) deveria ter
  spec própria em `docs/features/` ou `.ai/`.
- **Comportamento atual:** um agente ou desenvolvedor que confie em `CLAUDE.md` para entender RBAC
  chegará a um modelo de papéis incorreto; não há nenhuma fonte documentada descrevendo as regras de
  consentimento/aceite legal (quais documentos exigem aceite, para quais papéis, retenção de dados,
  base legal).
- **Impacto:** risco de decisões erradas de implementação por desalinhamento de documentação;
  ausência de spec formal para uma funcionalidade de compliance é um risco de auditoria externa.
- **Prioridade:** P3.
- **Orientação técnica:** atualizar `CLAUDE.md` com o modelo de papéis correto (referenciando
  `authorization_service.py:32-78` como fonte da verdade); criar
  `docs/features/legal-consent.md` descrevendo o fluxo de consentimento/aceite implementado.
- **Critério de aceite:** `CLAUDE.md` lista os papéis corretos; existe um documento descrevendo o
  fluxo de LGPD/consentimento/aceite legal.

---

### DIV-22 — Conjuntos de status/prioridade dispersos e sem constraint de banco

- **Descrição:** `Task.status` é uma `String(20)` livre sem enum/CHECK no banco; os conjuntos válidos
  de status divergem entre o MCP, as colunas padrão de board e o dashboard/relatórios.
- **Local:** Backend — `backend/app/models/task.py:46` (status livre); `backend/app/mcp/server.py:119-133`
  (enum MCP com 8 valores, incluindo valores que as colunas padrão de board nunca geram);
  `backend/app/routers/boards.py:87-90` (colunas padrão geram só 4 valores);
  `backend/app/routers/dashboard.py:69` (conjunto de status "terminais" próprio).
- **Comportamento esperado:** um conjunto único e validado de status/prioridade deveria ser a fonte
  da verdade, consumido por MCP, boards e relatórios.
- **Comportamento atual:** é possível gravar um `status` de task que nunca aparecerá em nenhuma coluna
  de board padrão, ou que o MCP aceita mas o dashboard não reconhece como "terminal"/"aberto"
  corretamente.
- **Impacto:** inconsistência de contagem em relatórios/dashboard; risco de dado "impossível" de
  navegar pela UI normal, exigindo correção manual.
- **Prioridade:** P3.
- **Orientação técnica:** definir um enum único de status de task (Python `Enum` + CHECK constraint
  via migração) e reutilizá-lo em `mcp/server.py`, `boards.py` e `dashboard.py`.
- **Critério de aceite:** existe uma única definição de status de task importada por todos os módulos
  citados; tentar gravar um status fora do enum falha na camada de schema/banco.

---

### DIV-23 — Lacunas relevantes de cobertura de teste

- **Descrição:** não há testes dedicados para `/rbac/matrix`/`/rbac/roles`, `/reports`, o servidor
  MCP, os fluxos de checkout/portal/upgrade/catálogo de billing, nem para as telas
  `BillingPage`/`PermissionsPage`/`UsersPage`/fluxo de foco no frontend.
- **Local:** Backend — `backend/tests/` (busca confirmou ausência de `test_rbac_matrix`,
  testes para `/reports`, testes para `mcp/server.py`/`mcp/auth.py`, e testes para
  checkout/portal/upgrade/catálogo além do webhook); Frontend — ausência de testes Vitest/Playwright
  para `BillingPage`, `PermissionsPage`, `UsersPage` (fluxo completo) e ciclo de vida de foco
  (start/pause/resume/finish).
- **Comportamento esperado:** áreas sensíveis a segurança (RBAC, billing) e de alto valor de negócio
  (relatórios, MCP) deveriam ter cobertura de teste equivalente às demais áreas já cobertas
  (auth, boards, tasks, plans, multi-tenancy).
- **Comportamento atual:** essas áreas dependem de verificação manual; divergências como DIV-01,
  DIV-04, DIV-05 e DIV-18 provavelmente teriam sido capturadas antes se houvesse testes automatizados
  cobrindo essas rotas.
- **Impacto:** risco de regressão silenciosa nessas áreas em mudanças futuras.
- **Prioridade:** P3.
- **Orientação técnica:** priorizar testes para as rotas envolvidas nas divergências P0/P1 deste
  relatório (billing upgrade/checkout, RBAC matrix, foco) antes de expandir para o restante.
- **Critério de aceite:** existe pelo menos um teste automatizado cobrindo cada divergência P0/P1
  deste relatório, prevenindo regressão futura.

---

### DIV-24 — Gate de aceite legal é um overlay visual, não um bloqueio real de rota

- **Descrição:** o `LegalAcceptanceGate` renderiza um modal por cima do app quando há documento
  pendente de aceite, mas é apenas um overlay visual — não impede programaticamente navegação ou
  atalhos de teclado por baixo dele. A checagem de aceite também só ocorre quando o objeto `user`
  muda, então uma sessão já aberta não é reavisada se um novo documento for publicado durante o uso.
- **Local:** Frontend — `frontend/src/components/legal/LegalAcceptanceGate.jsx:16-35` (mounted como
  irmão de `<App/>` em `main.jsx:23-39`, overlay `fixed inset-0 z-50`).
- **Comportamento esperado:** um requisito de aceite legal obrigatório deveria bloquear efetivamente
  o uso do sistema até a ação ser concluída, incluindo o caso de um novo documento ser publicado
  durante uma sessão já ativa.
- **Comportamento atual:** o bloqueio é "suave" (apenas visual); e sessões já carregadas não
  são interrompidas por um documento novo até o próximo carregamento/mudança do objeto `user`.
- **Impacto:** risco de compliance se o requisito de aceite for realmente obrigatório por lei (LGPD)
  — o usuário tecnicamente pode continuar interagindo com a página por trás do modal em certas
  condições (ex.: atalhos de teclado, extensões de acessibilidade) e sessões antigas não veem
  documentos novos a tempo.
- **Prioridade:** P3.
- **Orientação técnica:** se o aceite for de fato obrigatório, considerar um guard de rota real
  (redirecionar para uma tela dedicada de aceite em vez de overlay) e/ou polling periódico de
  `/legal/acceptance-status` durante a sessão para detectar novos documentos publicados.
- **Critério de aceite:** com um documento legal pendente, o usuário não consegue disparar nenhuma
  ação de API que não seja `/legal/accept`; publicar um novo documento durante uma sessão ativa
  resulta em um novo prompt de aceite sem exigir logout/login.

---

## Análise geral e melhorias recomendadas

### Segurança
- Corrigir a lógica de ambiente (DIV-02) para allowlist de "desenvolvimento" em vez de blocklist de
  "produção" — esse é o ajuste de maior alavancagem de segurança do relatório.
- Adicionar rate limiting/lockout em `login` e revogação de refresh tokens em troca de senha
  (DIV-06).
- Migrar `RefreshToken.token` e `ai_providers.api_key` para armazenamento com hash/criptografia.
- Fechar o módulo de IA (DIV-07) e o catálogo de planos (DIV-04) dentro do modelo único de RBAC —
  hoje existem três formas diferentes de checar permissão no backend (`require_permission`,
  `_require_workspace_member`, `_require_catalog_editor`/`require_admin`), o que aumenta o risco de
  novas inconsistências a cada endpoint novo.
- Habilitar `PRAGMA foreign_keys=ON` no SQLite de dev/teste para que problemas de integridade
  referencial (DIV-09) sejam pegos antes de chegar a produção (PostgreSQL).

### Permissões e RBAC
- Adicionar proteção de "piso mínimo" na edição da matriz RBAC (DIV-18), no mesmo espírito da
  proteção de último owner já existente.
- Expor `role`/`permissions`/`can()` no `AuthContext` do frontend (DIV-10) para permitir gating
  consistente em toda a navegação e páginas administrativas — hoje cada página reimplementa (ou
  não implementa) sua própria checagem.
- Padronizar o tratamento "owner é alias de admin" em um único lugar (hoje só `UsersPage.jsx`
  normaliza isso no frontend).

### Regras de negócio / billing
- Fechar o caminho de upgrade sem pagamento (DIV-01) antes de qualquer uso comercial real do
  sistema — é o item de maior risco financeiro direto.
- Adicionar limites reais para o plano enterprise e aplicar o orçamento mensal de IA (DIV-12).
- Decidir o destino das telas de Assinantes/Disputas/Faturas (DIV-03): implementar ou remover, mas
  não deixar quebrado.

### Notificações e automação
- Conectar eventos de domínio à geração de notificações (DIV-08) — hoje a infraestrutura existe mas
  não é alimentada automaticamente, o que provavelmente frustra expectativas de usuários que
  esperam ser avisados de atribuições/prazos.

### UX e padronização visual
- Corrigir o dark mode do chrome de layout e unificar o padrão de modal (DIV-16).
- Padronizar tratamento de erro (toasts) e evitar múltiplas chamadas de refresh concorrentes
  (DIV-19).
- Estender Zod a todos os formulários, priorizando cadastro (DIV-14).
- Corrigir invalidação de cache (DIV-13) — um padrão simples de "invalidar tasks+board+dashboard"
  já existe no próprio código (`quickStatusMutation`, `BoardPage`), só falta replicá-lo.
- Remover código morto (`PlanningPage`) e tornar `/admin/legal` descobrível (DIV-15).

### Qualidade técnica e observabilidade
- Consolidar as duas versões quase idênticas de processamento de outbox de notificação
  (DIV-08) para reduzir divergência de manutenção.
- Adicionar testes para as áreas identificadas em DIV-23, priorizando as ligadas a P0/P1 deste
  relatório.
- Atualizar a documentação de papéis/RBAC no `CLAUDE.md` raiz e documentar a funcionalidade de LGPD
  (DIV-21) — a ausência de spec para uma funcionalidade de compliance é uma lacuna de processo, não
  só de código.
- Introduzir um enum único e validado por banco para status/prioridade de tarefas (DIV-22).

### Performance
- Remover a escrita/commit de `AIInsight` do caminho de leitura das rotas GET de IA (DIV-17),
  transformando em cache com TTL se o objetivo é reaproveitar cálculo.
- O backlog já documentado (`docs/planning/backlog.md`) prevê um índice composto
  `(workspace_id, status, created_at)` em tasks/projects — reforçar essa prioridade, pois as
  consultas mais frequentes (dashboard, board, reports) filtram exatamente por essas colunas.

---

## Observação metodológica

Esta auditoria foi feita por leitura direta do código-fonte atual (backend e frontend) e comparação
com a documentação em `.ai/`, `docs/` e `specs/`. Todos os achados P0/P1 foram confirmados por
leitura manual do trecho de código citado (não apenas por relato de agente de exploração). Onde a
documentação já reconhecia o gap (ex.: refresh token em texto claro, notificações incompletas), isso
foi indicado para evitar duplicar itens já rastreados no backlog — este relatório os mantém porque
ainda representam divergência ativa entre o "planejado" e o "implementado", mas eles já têm dono no
`docs/planning/backlog.md`.

