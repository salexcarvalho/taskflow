# DATABASE — Estratégia de Modelagem e Evolução

Data de referência: **2026-04-19**.

## 1) Estado Atual (Real)

- Banco padrão em SQLite para desenvolvimento.
- Alembic ativo com revisões:
  - `20260419_0001` baseline
  - `20260419_0002` reconciliação de schema/constraints
  - `20260419_0003` tenantização de entidades core
- Entidades core (`boards`, `tasks`, `plans`) já possuem `workspace_id`.
- Índices de tenant aplicados para consultas principais.

## 2) Evolução SQLite -> PostgreSQL/MySQL

### Quando manter SQLite
- desenvolvimento local
- PoC com baixo volume e baixa concorrência de escrita

### Quando migrar para PostgreSQL
- múltiplos workspaces ativos
- concorrência de escrita moderada/alta
- necessidade de observabilidade e operação SaaS estável

### Quando MySQL faz sentido
- exigência corporativa/infra já padronizada em MySQL
- time já opera MySQL com maturidade

### Recomendação padrão para SaaS
- **PostgreSQL**

## 3) Compatibilidade de Arquitetura

Atual:
- SQLAlchemy + Alembic
- `DATABASE_URL` configurável
- camada de autorização/tenant já acopla domínio ao `workspace_id`, não ao dialeto

Impacto de migração:
- baixo retrabalho de regra de negócio
- principal esforço fica em:
  - tuning de índices
  - revisão de tipos e constraints
  - rotina de migração de dados e validação

## 4) Pontos Técnicos Importantes

- `workspace_id` em `boards/tasks/plans` reduz risco de vazamento cross-tenant.
- Índices já adicionados:
  - `boards(workspace_id)`
  - `tasks(workspace_id, status)`
  - `tasks(workspace_id, assignee_id, status)`
  - `tasks(workspace_id, due_date)`
  - `plans(workspace_id)`
- Constraint de unicidade aplicada:
  - `workspace_members(workspace_id, user_id)`
  - `plan_tasks(plan_id, task_id)`

## 5) Estratégia de Migração Sem Reescrita

1. Congelar migrations incrementais no SQLite (já iniciado).
2. Executar `alembic upgrade head` em ambiente PostgreSQL alvo.
3. Rodar rotina de validação de integridade pós-migração:
   - contagem por tabela
   - nulidade indevida em `workspace_id`
   - consistência de foreign keys
4. Ajustar pool/timeout e índices com base em carga real.
5. Promover PostgreSQL como padrão de produção.

## 6) Seed e Validação de Dados

Scripts para popular dados em ambiente local:
- `backend/scripts/seed_test_data.py`
- `backend/scripts/seed_rbac_scenario.py`

Exemplo (SQLite local):
```bash
cd backend
source venv/bin/activate
PYTHONPATH=. DATABASE_URL=sqlite:///./taskflow.db python scripts/seed_test_data.py --reset
```

Exemplo (PostgreSQL local):
```bash
cd backend
source venv/bin/activate
PYTHONPATH=. DATABASE_URL=postgresql+psycopg://taskflow:taskflow@localhost:5432/taskflow python scripts/seed_test_data.py --reset
```

## 7) Próximos Ajustes Recomendados

1. Remover uso de migrations com `create_all` no médio prazo e migrar para DDL explícito por revisão.
2. Introduzir `DateTime(timezone=True)` progressivamente.
3. Criar testes de migração (SQLite -> PostgreSQL) no pipeline.
