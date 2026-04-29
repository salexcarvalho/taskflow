# TaskFlow — Proposta de Arquitetura Completa
> Sistema de Gestão de Tarefas e Planejamento — Documento Técnico v1.0

---

## 1. DEFINIÇÃO DO PRODUTO

### Objetivo
Sistema web leve de gestão de tarefas e planejamento inspirado no Jira, com foco em simplicidade operacional, board visual Kanban/Scrum, área de planejamento estratégico e exportação de relatórios em PDF.

### Público-alvo
- Equipes pequenas e médias (2–50 pessoas)
- Times de desenvolvimento, produto ou operações
- Empresas que precisam de controle de tarefas sem a complexidade e custo do Jira

### Proposta de Valor
> Produtividade real sem configuração excessiva. Board visual, planejamento estruturado e relatórios em PDF — tudo em um sistema leve, rápido e fácil de manter.

### Escopo Inicial (MVP)
- Autenticação com e-mail e senha
- CRUD completo de tarefas
- Board Kanban com drag & drop
- Área de planejamento com vínculo a tarefas
- Exportação de relatórios em PDF com filtros

---

## 2. STACK RECOMENDADA

### Backend
**Python + FastAPI**
- FastAPI: alta performance, tipagem nativa, documentação automática (OpenAPI)
- SQLAlchemy ORM + Alembic para migrations
- SQLite (desenvolvimento e produção pequena)
- JWT para autenticação stateless
- WeasyPrint ou ReportLab para geração de PDF server-side
- Pydantic para validação de dados

**Justificativa:** FastAPI entrega uma API REST limpa, rápida de desenvolver e fácil de manter. SQLAlchemy abstrai o banco, facilitando migração futura para PostgreSQL sem reescrever lógica de negócio.

### Frontend
**React + Vite + TailwindCSS**
- React 18 com Context API (sem Redux — desnecessário no escopo)
- React Query (TanStack Query) para gerenciamento de estado servidor
- react-beautiful-dnd ou @dnd-kit/core para drag & drop no board
- React Hook Form + Zod para formulários
- Axios para requisições HTTP
- @react-pdf/renderer OU chamada ao endpoint de PDF do backend

**Justificativa:** Stack consolidada, produtiva e com enorme ecossistema. Vite garante build rápido. TailwindCSS elimina CSS complexo sem sacrificar customização.

### Banco de Dados
**SQLite (padrão)**
- Zero configuração de servidor
- Arquivo único, fácil de fazer backup
- Suporte nativo ao SQLAlchemy
- Suficiente para até ~50 usuários simultâneos com carga moderada

**Migração para PostgreSQL:** Apenas trocar a connection string e ajustar 1-2 tipos de coluna no SQLAlchemy. Sem reescrita de lógica.

---

## 3. ARQUITETURA DO SISTEMA

```
┌─────────────────────────────────────────────┐
│                  FRONTEND                   │
│         React + Vite + TailwindCSS          │
│                                             │
│  ┌──────────┐ ┌──────────┐ ┌────────────┐  │
│  │  Auth    │ │  Board   │ │ Planning   │  │
│  │  Login   │ │  Kanban  │ │  Module    │  │
│  └──────────┘ └──────────┘ └────────────┘  │
│  ┌──────────┐ ┌──────────┐ ┌────────────┐  │
│  │ Tasks    │ │ Reports  │ │ Dashboard  │  │
│  │  CRUD    │ │  PDF     │ │            │  │
│  └──────────┘ └──────────┘ └────────────┘  │
└──────────────────┬──────────────────────────┘
                   │ HTTP/REST (JSON)
┌──────────────────▼──────────────────────────┐
│                  BACKEND                    │
│              FastAPI + Python               │
│                                             │
│  ┌──────────┐ ┌──────────┐ ┌────────────┐  │
│  │  /auth   │ │ /tasks   │ │ /planning  │  │
│  │  /users  │ │ /boards  │ │ /reports   │  │
│  └──────────┘ └──────────┘ └────────────┘  │
│                                             │
│  ┌──────────────────────────────────────┐  │
│  │    SQLAlchemy ORM + Alembic          │  │
│  └──────────────────┬─────────────────┘   │
└─────────────────────┼───────────────────── ┘
                       │
┌─────────────────────▼──────────────────────┐
│              DATABASE                       │
│         SQLite (taskflow.db)                │
└─────────────────────────────────────────────┘
```

### Estratégia Monolítica
Um único repositório, um backend, um frontend. Deploy simples com:
- Backend: Uvicorn/Gunicorn em qualquer VPS
- Frontend: Build estático servido pelo próprio FastAPI ou Nginx
- Banco: arquivo `.db` local com backup diário via cron

---

## 4. MODELAGEM DO BANCO DE DADOS

### Tabela: users
```sql
id            INTEGER PRIMARY KEY AUTOINCREMENT
name          TEXT NOT NULL
email         TEXT UNIQUE NOT NULL
password_hash TEXT NOT NULL
role          TEXT DEFAULT 'member'  -- admin | member
is_active     BOOLEAN DEFAULT TRUE
created_at    DATETIME DEFAULT CURRENT_TIMESTAMP
updated_at    DATETIME DEFAULT CURRENT_TIMESTAMP
```

### Tabela: boards
```sql
id          INTEGER PRIMARY KEY AUTOINCREMENT
name        TEXT NOT NULL
description TEXT
owner_id    INTEGER REFERENCES users(id)
created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
```

### Tabela: board_columns
```sql
id         INTEGER PRIMARY KEY AUTOINCREMENT
board_id   INTEGER REFERENCES boards(id) ON DELETE CASCADE
name       TEXT NOT NULL        -- Ex: "To Do", "In Progress", "Done"
position   INTEGER NOT NULL     -- Ordem visual da coluna
color      TEXT DEFAULT '#6B7280'
created_at DATETIME DEFAULT CURRENT_TIMESTAMP
```

### Tabela: tasks
```sql
id            INTEGER PRIMARY KEY AUTOINCREMENT
title         TEXT NOT NULL
description   TEXT
board_id      INTEGER REFERENCES boards(id)
column_id     INTEGER REFERENCES board_columns(id)
assignee_id   INTEGER REFERENCES users(id)
reporter_id   INTEGER REFERENCES users(id)
priority      TEXT DEFAULT 'medium'   -- low | medium | high | critical
status        TEXT DEFAULT 'open'     -- open | in_progress | review | done | cancelled
position      INTEGER DEFAULT 0       -- Ordem dentro da coluna
due_date      DATE
tags          TEXT                    -- JSON array de strings
created_at    DATETIME DEFAULT CURRENT_TIMESTAMP
updated_at    DATETIME DEFAULT CURRENT_TIMESTAMP
```

### Tabela: plans (Planejamentos)
```sql
id          INTEGER PRIMARY KEY AUTOINCREMENT
title       TEXT NOT NULL
description TEXT
owner_id    INTEGER REFERENCES users(id)
status      TEXT DEFAULT 'draft'   -- draft | active | completed | archived
start_date  DATE
end_date    DATE
created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
updated_at  DATETIME DEFAULT CURRENT_TIMESTAMP
```

### Tabela: plan_objectives
```sql
id          INTEGER PRIMARY KEY AUTOINCREMENT
plan_id     INTEGER REFERENCES plans(id) ON DELETE CASCADE
title       TEXT NOT NULL
description TEXT
status      TEXT DEFAULT 'pending'  -- pending | in_progress | done
position    INTEGER DEFAULT 0
```

### Tabela: plan_tasks (Vínculo planejamento ↔ tarefas)
```sql
id         INTEGER PRIMARY KEY AUTOINCREMENT
plan_id    INTEGER REFERENCES plans(id) ON DELETE CASCADE
task_id    INTEGER REFERENCES tasks(id) ON DELETE CASCADE
added_at   DATETIME DEFAULT CURRENT_TIMESTAMP
UNIQUE(plan_id, task_id)
```

### Tabela: task_history (Log de mudanças)
```sql
id         INTEGER PRIMARY KEY AUTOINCREMENT
task_id    INTEGER REFERENCES tasks(id) ON DELETE CASCADE
user_id    INTEGER REFERENCES users(id)
field      TEXT NOT NULL     -- Ex: "status", "assignee_id", "column_id"
old_value  TEXT
new_value  TEXT
changed_at DATETIME DEFAULT CURRENT_TIMESTAMP
```

### Tabela: task_comments
```sql
id         INTEGER PRIMARY KEY AUTOINCREMENT
task_id    INTEGER REFERENCES tasks(id) ON DELETE CASCADE
user_id    INTEGER REFERENCES users(id)
content    TEXT NOT NULL
created_at DATETIME DEFAULT CURRENT_TIMESTAMP
```

### Relacionamentos Resumidos
```
users ──< boards (owner)
boards ──< board_columns
boards ──< tasks
board_columns ──< tasks
users ──< tasks (assignee, reporter)
tasks ──< task_history
tasks ──< task_comments
plans ──< plan_objectives
plans ──< plan_tasks >── tasks
```

---

## 5. MÓDULOS E REGRAS DE NEGÓCIO

### 5.1 Autenticação
- Login via e-mail + senha (bcrypt para hash)
- JWT com expiração de 8h (access token) + refresh token de 7 dias
- Sessão mantida no localStorage do browser
- Logout invalida token no frontend; refresh token pode ser revogado no banco
- Regra: e-mail único por sistema; senha mínima 8 caracteres

### 5.2 Permissões
| Role    | Pode fazer                                              |
|---------|---------------------------------------------------------|
| admin   | Tudo + gerenciar usuários + criar boards                |
| member  | Criar/editar próprias tarefas + tarefas atribuídas      |

- Toda rota protegida valida JWT
- Middleware de autorização por role em rotas sensíveis

### 5.3 Tarefas
- Campos obrigatórios: título, board, coluna
- Campos opcionais: descrição, assignee, priority, due_date, tags
- Status reflete a coluna atual (sincronizados)
- Ao mover no board, status e column_id são atualizados e registrados no histórico
- Exclusão lógica opcional (campo deleted_at) para preservar histórico

### 5.4 Board Kanban
- Cada board tem colunas configuráveis (padrão: "A Fazer / Em Progresso / Revisão / Concluído")
- Drag & drop atualiza `position` e `column_id` da tarefa via PATCH
- Coluna "Concluído" define status como `done` automaticamente
- Limite opcional de WIP por coluna (campo `wip_limit` em board_columns)

### 5.5 Planejamento
- Um plano tem: título, descrição, período (start/end), objetivos e tarefas vinculadas
- Objetivos são sub-entidades ordenáveis dentro do plano
- Tarefas existentes podem ser vinculadas a um plano via plan_tasks
- Uma tarefa pode pertencer a múltiplos planos
- Status do plano: draft → active → completed / archived
- Progress do plano: calculado dinamicamente (% tarefas done / total vinculadas)

### 5.6 Relatórios
- Gerados server-side via endpoint `/reports/pdf`
- Filtros disponíveis: período (start/end), status, assignee_id, plan_id, board_id, priority
- Tipos: resumo (agregado) e detalhado (lista de tarefas)

---

## 6. ESTRUTURA DE PASTAS DO PROJETO

```
taskflow/
├── backend/
│   ├── app/
│   │   ├── main.py                  # Entrypoint FastAPI
│   │   ├── config.py                # Settings (env vars)
│   │   ├── database.py              # Engine SQLAlchemy + session
│   │   ├── models/
│   │   │   ├── user.py
│   │   │   ├── board.py
│   │   │   ├── task.py
│   │   │   ├── plan.py
│   │   │   └── history.py
│   │   ├── schemas/                 # Pydantic schemas (request/response)
│   │   │   ├── auth.py
│   │   │   ├── task.py
│   │   │   ├── plan.py
│   │   │   └── report.py
│   │   ├── routers/
│   │   │   ├── auth.py
│   │   │   ├── users.py
│   │   │   ├── boards.py
│   │   │   ├── tasks.py
│   │   │   ├── plans.py
│   │   │   └── reports.py
│   │   ├── services/
│   │   │   ├── auth_service.py      # Hash, JWT logic
│   │   │   ├── task_service.py
│   │   │   ├── plan_service.py
│   │   │   └── report_service.py   # Lógica de geração de PDF
│   │   ├── templates/
│   │   │   └── reports/
│   │   │       ├── summary.html    # Template HTML para PDF resumo
│   │   │       └── detailed.html   # Template HTML para PDF detalhado
│   │   └── middleware/
│   │       └── auth_middleware.py
│   ├── migrations/                  # Alembic
│   ├── tests/
│   ├── requirements.txt
│   └── .env
│
├── frontend/
│   ├── src/
│   │   ├── main.jsx
│   │   ├── App.jsx
│   │   ├── api/                     # Axios instances + endpoints
│   │   │   ├── client.js
│   │   │   ├── auth.js
│   │   │   ├── tasks.js
│   │   │   ├── boards.js
│   │   │   ├── plans.js
│   │   │   └── reports.js
│   │   ├── components/
│   │   │   ├── ui/                  # Botões, inputs, badges, modais
│   │   │   ├── board/
│   │   │   │   ├── BoardColumn.jsx
│   │   │   │   ├── TaskCard.jsx
│   │   │   │   └── BoardView.jsx
│   │   │   ├── tasks/
│   │   │   │   ├── TaskForm.jsx
│   │   │   │   ├── TaskDetail.jsx
│   │   │   │   └── TaskList.jsx
│   │   │   ├── planning/
│   │   │   │   ├── PlanForm.jsx
│   │   │   │   ├── PlanDetail.jsx
│   │   │   │   └── ObjectiveItem.jsx
│   │   │   └── reports/
│   │   │       └── ReportExportModal.jsx
│   │   ├── pages/
│   │   │   ├── LoginPage.jsx
│   │   │   ├── DashboardPage.jsx
│   │   │   ├── BoardPage.jsx
│   │   │   ├── TasksPage.jsx
│   │   │   ├── PlanningPage.jsx
│   │   │   ├── PlanDetailPage.jsx
│   │   │   └── ReportsPage.jsx
│   │   ├── context/
│   │   │   └── AuthContext.jsx
│   │   ├── hooks/
│   │   │   ├── useAuth.js
│   │   │   ├── useTasks.js
│   │   │   └── usePlans.js
│   │   └── utils/
│   │       ├── formatDate.js
│   │       └── priorityColors.js
│   ├── index.html
│   ├── vite.config.js
│   ├── tailwind.config.js
│   └── package.json
│
├── docker-compose.yml               # Opcional para deploy
└── README.md
```

---

## 7. API REST — ENDPOINTS PRINCIPAIS

### Auth
```
POST   /api/auth/login
POST   /api/auth/refresh
POST   /api/auth/logout
```

### Users
```
GET    /api/users
POST   /api/users
GET    /api/users/{id}
PATCH  /api/users/{id}
DELETE /api/users/{id}
```

### Boards
```
GET    /api/boards
POST   /api/boards
GET    /api/boards/{id}
PATCH  /api/boards/{id}
POST   /api/boards/{id}/columns
PATCH  /api/boards/{id}/columns/{col_id}
```

### Tasks
```
GET    /api/tasks              (com filtros: board_id, status, assignee, etc.)
POST   /api/tasks
GET    /api/tasks/{id}
PATCH  /api/tasks/{id}
DELETE /api/tasks/{id}
PATCH  /api/tasks/{id}/move    (move no board: column_id + position)
GET    /api/tasks/{id}/history
POST   /api/tasks/{id}/comments
```

### Plans
```
GET    /api/plans
POST   /api/plans
GET    /api/plans/{id}
PATCH  /api/plans/{id}
DELETE /api/plans/{id}
POST   /api/plans/{id}/objectives
PATCH  /api/plans/{id}/objectives/{obj_id}
POST   /api/plans/{id}/tasks        (vincula tarefa)
DELETE /api/plans/{id}/tasks/{task_id}
```

### Reports
```
GET    /api/reports/pdf?type=summary&start=&end=&status=&assignee_id=&plan_id=
GET    /api/reports/pdf?type=detailed&...
```

---

## 8. RELATÓRIOS EM PDF

### Relatórios do MVP

| # | Nome                      | Tipo      | Filtros principais                     |
|---|---------------------------|-----------|----------------------------------------|
| 1 | Resumo Geral de Tarefas   | Resumo    | Período, board, status                 |
| 2 | Tarefas por Status        | Detalhado | Status, período                        |
| 3 | Tarefas por Responsável   | Detalhado | Assignee, período, status              |
| 4 | Tarefas por Planejamento  | Detalhado | plan_id, status                        |
| 5 | Resumo de Execução        | Dashboard | Período, board — métricas agregadas    |

### Geração de PDF — Estratégia Técnica
**WeasyPrint** (Python): converte HTML+CSS para PDF server-side
- Templates Jinja2 em `backend/app/templates/reports/`
- CSS para impressão (page breaks, tabelas, headers)
- Endpoint retorna `application/pdf` com header `Content-Disposition: attachment`

**Fluxo:**
```
Frontend → GET /api/reports/pdf?type=detailed&start=2025-01-01&end=2025-03-31
         → Backend query SQLAlchemy com filtros
         → Render template Jinja2 com dados
         → WeasyPrint converte HTML → PDF
         → Response streaming do arquivo PDF
```

### Layout PDF — Resumo
```
┌─────────────────────────────────────┐
│  TaskFlow — Relatório de Tarefas    │
│  Período: 01/01/2025 – 31/03/2025   │
├─────────────────────────────────────┤
│  MÉTRICAS GERAIS                    │
│  Total: 48  |  Concluídas: 32 (67%) │
│  Em andamento: 10  |  Atrasadas: 3  │
├─────────────────────────────────────┤
│  POR STATUS           COUNT   %     │
│  To Do                  6    12%    │
│  In Progress           10    21%    │
│  Review                 3     6%    │
│  Done                  32    67%    │
├─────────────────────────────────────┤
│  POR RESPONSÁVEL      COUNT  DONE   │
│  Ana Silva              12    9     │
│  João Costa             15   11     │
└─────────────────────────────────────┘
```

### Layout PDF — Detalhado
```
┌──────────────────────────────────────────────────────────┐
│  #   TÍTULO               STATUS    PRIORIDADE  RESP.    │
├──────────────────────────────────────────────────────────┤
│  01  Implementar login    Done      High        Ana      │
│      Criado: 01/01  Conc: 03/01  Prazo: 05/01           │
│  02  Setup banco SQLite   Done      Medium      João     │
│      Criado: 02/01  Conc: 04/01  Prazo: 06/01           │
└──────────────────────────────────────────────────────────┘
```

---

## 9. UX E ORGANIZAÇÃO DAS TELAS

### Navegação Principal
```
[Logo TaskFlow]  Board | Tarefas | Planejamento | Relatórios    [User ▼]
```

### Telas

**Login:** Formulário centralizado, e-mail + senha, sem distrações.

**Dashboard:** Cards de métricas (tarefas abertas, em andamento, atrasadas, concluídas esta semana). Listagem de tarefas recentes atribuídas ao usuário. Atalho para o board.

**Board (Kanban):** Colunas horizontais com scroll lateral. Cards com título, assignee avatar, prioridade colorida, data. Drag & drop entre colunas. Botão "+ Nova Tarefa" em cada coluna.

**Tarefas (Lista):** Tabela filtável por status, prioridade, assignee, período. Ação rápida de mudar status inline. Click abre modal de detalhe completo.

**Planejamento (Lista):** Cards de planos com % de progresso. Click abre detalhe do plano com objetivos e tarefas vinculadas. Permite vincular tarefas existentes via busca.

**Exportar Relatório:** Modal/painel lateral com seletores de tipo, filtros e botão "Gerar PDF". Preview textual do escopo antes de exportar.

---

## 10. ROADMAP DE IMPLEMENTAÇÃO

### Fase 1 — Autenticação (Semana 1–2)
- [ ] Setup FastAPI + SQLAlchemy + SQLite
- [ ] Model User + hash bcrypt
- [ ] Endpoint login/refresh/logout com JWT
- [ ] Frontend: página de login + AuthContext
- [ ] Proteção de rotas no frontend

### Fase 2 — CRUD de Tarefas (Semana 3–4)
- [ ] Models Board, Column, Task
- [ ] API completa de boards e tasks
- [ ] Tela de listagem de tarefas com filtros
- [ ] Modal de criação/edição de tarefa
- [ ] Histórico de mudanças (task_history)

### Fase 3 — Board Kanban (Semana 5–6)
- [ ] Componente BoardView com colunas
- [ ] TaskCard com dados resumidos
- [ ] Drag & drop com @dnd-kit
- [ ] Endpoint PATCH /tasks/{id}/move
- [ ] Sincronização otimista no frontend

### Fase 4 — Planejamento (Semana 7–8)
- [ ] Models Plan, PlanObjective, PlanTask
- [ ] API de planos e objetivos
- [ ] Tela de listagem de planos
- [ ] Tela de detalhe com objetivos e tarefas
- [ ] Vínculo de tarefas existentes ao plano
- [ ] Cálculo de progresso

### Fase 5 — Relatórios em PDF (Semana 9–10)
- [ ] Instalar WeasyPrint + Jinja2
- [ ] Templates HTML para resumo e detalhado
- [ ] Endpoint /reports/pdf com filtros
- [ ] Modal de exportação no frontend
- [ ] Teste de todos os 5 tipos de relatório

### Fase 6 — Refinamentos (Semana 11–12)
- [ ] Gestão de usuários (admin)
- [ ] Notificações de tarefas atrasadas
- [ ] Comentários em tarefas
- [ ] Responsividade mobile
- [ ] Otimizações de performance + índices SQLite
- [ ] Documentação e deploy

---

## 11. ESCALABILIDADE FUTURA

### SQLite → PostgreSQL
A migração é cirúrgica:
1. Trocar `DATABASE_URL` no `.env`: `sqlite:///./taskflow.db` → `postgresql://user:pass@host/taskflow`
2. Ajustar tipos: `AUTOINCREMENT` → `SERIAL`, `DATETIME` → `TIMESTAMP`
3. Rodar `alembic upgrade head` no novo banco
4. Zero reescrita de lógica de negócio

**Quando migrar:** quando ultrapassar ~100 usuários simultâneos, precisar de replicação, ou quando houver necessidade de consultas analíticas complexas.

### Preparações que facilitam o crescimento
- ORM desde o início (SQLAlchemy) — banco é detalhe de infraestrutura
- Schemas Pydantic separam API de modelo de banco
- Serviços isolados dos routers — lógica testável e substituível
- JWT stateless — pronto para múltiplas instâncias sem session store
- Estrutura de pastas que suporta extração de módulos se necessário

---

## 12. RESUMO EXECUTIVO DA STACK

| Camada       | Tecnologia              | Justificativa                                    |
|--------------|-------------------------|--------------------------------------------------|
| Frontend     | React 18 + Vite         | Produtivo, ecossistema amplo, build rápido       |
| Estilização  | TailwindCSS             | Utility-first, consistência sem CSS complexo     |
| Estado       | React Query             | Cache automático, sync com servidor              |
| Drag & Drop  | @dnd-kit                | Leve, acessível, melhor que react-beautiful-dnd  |
| Backend      | Python + FastAPI        | Tipado, rápido, documentação automática          |
| ORM          | SQLAlchemy + Alembic    | Abstração de banco + migrations controladas      |
| Auth         | JWT + bcrypt            | Padrão seguro, stateless, simples de implementar |
| Banco        | SQLite                  | Zero config, suficiente para o escopo inicial    |
| PDF          | WeasyPrint + Jinja2     | Geração server-side com templates HTML/CSS       |
| Deploy       | Uvicorn + Nginx         | Simples, confiável, qualquer VPS                 |
