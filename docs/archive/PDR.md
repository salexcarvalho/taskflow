# TaskFlow — Product Design Document (PDR)

> Sistema de Gestão de Tarefas MicroSaaS — Documento de Design de Produto

Data de referência: **2026-05-02**

---

## 1. Visão Geral do Produto

### 1.1 Definição do Problema

Equipes pequenas e médias enfrentam dificuldades na gestão de tarefas diárias. As soluções existentes no mercado (Jira, Asana, Trello) ou são excessivamente complexas para times de 2–50 pessoas, ou não oferecem governança operacional adequada, multi-tenancy real e controle de permissões por recurso.

### 1.2 Solução

TaskFlow é um task manager MicroSaaS multi-tenant com foco em execução diária, isolamento por workspace e governança operacional enxuta. Oferece:

- Board visual Kanban com drag & drop
- Planejamento estratégico vinculado a tarefas
- Modo Foco com timer e registro de sessões
- IA integrada (OpenRouter) para priorização, detecção de bloqueios e sugestão de próximas ações
- RBAC granular por workspace (owner / admin / member / viewer)
- Auditoria de ações críticas e inbox de notificações
- Dashboard executivo com métricas de execução, foco e IA
- Relatórios operacionais exportáveis

### 1.3 Branding

O produto é comercializado sob o nome **Planivus**.

---

## 2. Análise de Mercado

### 2.1 Concorrentes

| Concorrente | Pontos Fortes | Pontos Fracos |
|---|---|---|
| Jira | Funcionalidade completa, ecossistema robusto | Configuração complexa, custo elevado, curva íngreme |
| Asana | Interface intuitiva, boa colaboração | Recursos de planejamento limitados |
| Trello | Simplicidade, Kanban nativo | Sem multi-tenancy, sem planejamento estratégico |
| ClickUp | Multifuncional | Interface sobrecarregada, performance variável |
| Linear | UX excelente, foco em engenharia | Sem modo foco, sem IA integrada, caro |

### 2.2 Diferenciação

- **Multi-tenancy real**: workspaces isolados com RBAC granular por recurso/ação
- **Modo Foco**: timer integrado com registro de sessões e histórico
- **IA governada por plano**: cotas por feature, budget por workspace
- **Deploy simples**: Docker Compose em qualquer VPS, sem dependência de cloud
- **Auditoria nativa**: trilha de auditoria em ações críticas desde o início

### 2.3 Oportunidades

- Agências, consultorias e software houses com múltiplos clientes/workspaces
- Startups B2B que precisam de controle sem overhead enterprise
- Times que querem sair de planilhas e Trello sem adotar suite enterprise
- Founders/solopreneurs que precisam de foco e planejamento integrados

---

## 3. Personas

### 3.1 Ana — Gestora de Operações

- **Perfil**: Coordena entregas em agência ou software house pequena
- **Dor**: "Preciso saber o que está atrasado e prestar contas sem montar relatório manual"
- **Necessidade**: Ver projetos por cliente, distribuir tarefas, acompanhar gargalos, exportar relatório
- **Comportamento**: Alterna entre dashboard, Kanban, clientes e relatórios
- **Meta**: Manter previsibilidade de entrega e visibilidade para cliente/diretoria

### 3.2 João — Tech Lead / Founder Operacional

- **Perfil**: Lidera time de 5 a 15 pessoas em startup ou software house
- **Dor**: "Ferramentas grandes viram trabalho extra antes de ajudar"
- **Necessidade**: Criar tarefas rápido, mover board, acompanhar foco e priorizar o dia
- **Comportamento**: Usa teclado, quer atalhos e telas objetivas
- **Meta**: Entregar mais com menos reunião e menos configuração

### 3.3 Maria — Product / Ops Manager

- **Perfil**: Gerencia prioridades, stakeholders e relatórios em empresa de 20–50 pessoas
- **Dor**: "Preciso provar progresso sem depender de prints e planilhas"
- **Necessidade**: Criar projetos, vincular tarefas, revisar métricas e controlar permissões
- **Meta**: Demonstrar valor entregue e planejar próximos ciclos

---

## 4. Jobs to Be Done

| Job | Contexto | Resultado |
|---|---|---|
| Criar tarefa | Trabalhando em uma feature | Task aparece no board no workspace correto |
| Mover tarefa no Kanban | Tarefa concluída | Status atualizado, coluna refletida |
| Iniciar sessão de foco | Quero executar sem distração | Timer ativo, tarefa registrada |
| Priorizar o dia com IA | Tenho muitas tarefas abertas | IA sugere top 3 com justificativa |
| Ver tarefas bloqueadas | Reunião de sync | Dashboard mostra stuck tasks com dias em atraso |
| Controlar permissões | Novo membro no workspace | Admin atribui papel, RBAC aplicado imediatamente |
| Auditar uma ação | Algo mudou no workspace | Log de auditoria com ator, recurso e timestamp |
| Exportar relatório | Prestação de contas | Relatório de execução filtrado por período |

---

## 5. Proposta de Valor

> TaskFlow entrega produtividade real com governança operacional enxuta. Board visual, planejamento, foco e IA — isolados por workspace, com permissões granulares e auditoria nativa.

| Pilar | Descrição |
|---|---|
| Simplicidade | Deploy em Docker Compose, setup em minutos |
| Multi-tenancy | Isolamento real por workspace desde o modelo de dados |
| Foco | Timer integrado com histórico de sessões |
| IA prática | Priorização, stuck detection e sugestão de próxima ação com budget controlado |
| Governança | RBAC granular + auditoria de ações críticas |

---

## 6. Estado Atual das Features

| Área | Status | Observação |
|---|---|---|
| Auth JWT (login / refresh / logout) | ✅ Implementado | Refresh token persistido em DB |
| CRUD usuários (admin) | ✅ Implementado | `/users` com controle de admin |
| Workspaces, membros, convites | ✅ Implementado | `/workspaces`, `/members`, `/invites` |
| Multi-tenancy core | ✅ Implementado | `workspace_id` em boards, tasks, plans |
| RBAC por recurso/ação | ✅ Implementado | `require_permission` + introspecção `/rbac/me` |
| Transferência de ownership | ✅ Implementado | Protege último owner ativo |
| Kanban board + drag & drop | ✅ Implementado | Colunas configuráveis, tarefas por coluna |
| CRUD tarefas e planejamento | ✅ Implementado | `/tasks` e `/plans` funcionais |
| Modo Foco | ✅ Implementado | Sessões persistidas, tela dedicada, atalhos |
| Dashboard executivo | ✅ Implementado | Métricas de execução, foco, IA, atrasos |
| Relatórios operacionais | ✅ Implementado | Execução, foco, IA |
| IA OpenRouter | ✅ Implementado | Priorização, stuck, next action, breakdown, budget |
| Audit logs | ✅ Implementado | Filtros avançados, paginação, gravação em ações críticas |
| Notificações | ⚠️ Parcial | Inbox no frontend; worker de dispatch incompleto |
| Billing / assinaturas | ⚠️ Parcial | Estrutura e planos prontos; sem gateway real |
| Testes automatizados | ⚠️ Parcial | pytest backend (RBAC/policy); E2E básico com Playwright |

---

## 7. Arquitetura Resumida

**Backend**: FastAPI monolítico modular (routers / services / models / schemas)
- SQLAlchemy + Alembic, JWT access + refresh, RBAC central em `authorization_service`
- PostgreSQL em produção, SQLite em dev
- IA via OpenRouter (`ai_service.py`)
- Worker de notificações assíncrono (asyncio, controlado por env var)

**Frontend**: React 18 + Vite + TanStack Query + Tailwind CSS
- Axios com header de workspace; React Hook Form + Zod; @dnd-kit para drag & drop
- Dark mode; sidebar colapsável

**Infra**: Docker Compose por ambiente (`dev` / `stg` / `prod`)
- Healthchecks em todos os serviços
- Deploy por git pull via SSH (GitHub Actions)

---

## 8. Modelo de Negócio

### 8.1 Planos (estrutura preparada, gateway pendente)

| Plano | Público-alvo | Diferencial |
|---|---|---|
| Free | Individual / teste | Workspace único, features básicas |
| Pro | Times pequenos | Múltiplos workspaces, IA com cota maior |
| Business | Empresas | RBAC avançado, auditoria completa, suporte |

### 8.2 Monetização Futura

- Stripe / Pagar.me como gateway
- Cotas de IA por plano com enforcement em tempo real
- Entitlements por feature controlados em `plan_entitlements`

---

## 9. Métricas de Produto

| Métrica | Target |
|---|---|
| API Response Time (P95) | < 200ms |
| Frontend Load Time | < 3s |
| Uptime | > 99.5% |
| Day 7 Retention | > 40% |
| Tasks criadas / usuário / dia | > 5 |
| Sessões de foco / usuário / semana | > 3 |

---

## 10. Riscos

| Risco | Probabilidade | Impacto | Mitigação |
|---|---|---|---|
| Gateway de pagamento não finalizado | Alta | Alto | Billing scaffolded; priorizar Fase 6 do roadmap |
| Worker de notificações incompleto | Média | Médio | Infraestrutura ready; completar dispatch |
| Ausência de testes E2E multi-tenant | Alta | Alto | Priorizar Fase 7 do roadmap |
| Escalabilidade com SQLite em dev | Baixa | Baixo | PostgreSQL em staging/prod; migração validada |

---

## 11. Roadmap Macro

Veja [docs/planning/roadmap.md](../planning/roadmap.md) para o detalhamento completo.

| Fase | Descrição | Status |
|---|---|---|
| 1–3 | Multi-tenant, RBAC, Kanban, UX, qualidade | ✅ Concluído |
| 4 | Operação SaaS (auditoria, RBAC hardening, notificações) | ⚠️ Parcial |
| 4.5 | Infraestrutura de deploy (Docker, healthchecks, CI/CD) | ✅ Concluído |
| 5 | IA governada por plano (entitlements, quotas, cache) | 🔲 Pendente |
| 6 | Monetização real (gateway, webhooks, enforcement) | 🔲 Pendente |
| 7 | Qualidade de produção (E2E, observabilidade, SSL) | 🔲 Pendente |

---

> Versão: 2.0 — Atualizado para refletir o estado real do produto em produção.
