# TaskFlow — Especificações Técnicas

> Especificações detalhadas de funcionalidades e regras de negócio v1.0

---

# Parte I — Autenticação e Autorização

## SPEC-AUTH-001: Login

### Descrição
Autenticação de usuários via e-mail e senha com geração de JWT.

### Requisitos Funcionais
- RF-AUTH-001: Formulário de login com campos e-mail e senha
- RF-AUTH-002: Validação de credenciais contra banco de dados
- RF-AUTH-003: Geração de access token (8h) e refresh token (7 dias)
- RF-AUTH-004: Retorno de dados básicos do usuário logado

### Regras de Negócio
- RN-AUTH-001: E-mail deve ser válido (formato)
- RN-AUTH-002: Senha deve ter no mínimo 8 caracteres
- RN-AUTH-003: Usuário deve estar com is_active = TRUE
- RN-AUTH-004: Senha armazenada com hash bcrypt

### Campos do Formulário
| Campo | Tipo | Obrigatório | Validação |
|-------|------|------------|-----------|
| email | email | Sim | Formato válido, existe no banco |
| password | string | Sim | Mínimo 8 caracteres |

### Resposta de Sucesso (200)
```json
{
  "access_token": "eyJhbGc...",
  "refresh_token": "eyJhbGc...",
  "token_type": "bearer",
  "expires_in": 28800,
  "user": {
    "id": 1,
    "name": "João Silva",
    "email": "joao@exemplo.com",
    "role": "member"
  }
}
```

### Resposta de Erro (401)
```json
{
  "detail": "Credenciais inválidas"
}
```

---

## SPEC-AUTH-002: Refresh Token

### Descrição
Renovação de access token usando refresh token.

### Requisitos Funcionais
- RF-AUTH-005: Endpoint para renovação de token
- RF-AUTH-006: Validação de refresh token no banco
- RF-AUTH-007: Geração de novo access token

### Regras de Negócio
- RN-AUTH-005: Refresh token possui validade de 7 dias
- RN-AUTH-006: Cada uso do refresh token remove o anterior (rotation)
- RN-AUTH-007: Usuário deve estar ativo

---

## SPEC-AUTH-003: Logout

### Descrição
Invalidação de sessão do usuário.

### Requisitos Funcionais
- RF-AUTH-008: Remoção de refresh token do banco
- RF-AUTH-009: Clear de tokens no frontend

### Regras de Negócio
- RN-AUTH-008: Logout pode ser chamado com token válido
- RN-AUTH-009: Refresh token deletado da tabela user_tokens

---

## SPEC-AUTH-004: Gerenciamento de Usuários

### Descrição
CRUD de usuários do sistema.

### Requisitos Funcionais
- RF-AUTH-010: Listar usuários (admin)
- RF-AUTH-011: Criar usuário (admin)
- RF-AUTH-012: Editar usuário (admin/self)
- RF-AUTH-013: Desativar usuário (admin)

### Regras de Negócio
- RN-AUTH-010: Apenas admin pode criar usuários
- RN-AUTH-011: E-mail deve ser único no sistema
- RN-AUTH-012: Usuário pode editar próprio perfil
- RN-AUTH-013: Admin pode desativar qualquer usuário
- RN-AUTH-014: Usuário desativado não pode fazer login

### Permissões por Role

| Ação | admin | member |
|------|-------|-------|
| Criar usuário | ✓ | ✗ |
| Editar qualquer usuário | ✓ | ✗ |
| Editar próprio perfil | ✓ | ✓ |
| Desativar usuário | ✓ | ✗ |
| Listar usuários | ✓ | ✗ |
| Criar board | ✓ | ✗ |

---

# Parte II — Tarefas

## SPEC-TASK-001: Criar Tarefa

### Descrição
Criação de nova tarefa no sistema.

### Requisitos Funcionais
- RF-TASK-001: Formulário de criação de tarefa
- RF-TASK-002: Campos: título, descrição, board, coluna, assignee, prioridade, data de entrega, tags
- RF-TASK-003: Criação de histórico (log de criação)

### Campos
| Campo | Tipo | Obrigatório | Padrão |
|-------|------|------------|--------|
| title | string | Sim | - |
| description | text | Não | null |
| board_id | integer | Sim | - |
| column_id | integer | Sim | Primeira coluna |
| assignee_id | integer | Não | null |
| priority | enum | Não | "medium" |
| due_date | date | Não | null |
| tags | json | Não | [] |

### Valores Válidos
- **priority**: "low", "medium", "high", "critical"
- **status**: "open", "in_progress", "review", "done", "cancelled"

### Resposta (201)
```json
{
  "id": 1,
  "title": "Implementar login",
  "description": "Criar tela de login com JWT",
  "board_id": 1,
  "column_id": 1,
  "assignee_id": 1,
  "reporter_id": 1,
  "priority": "high",
  "status": "open",
  "position": 0,
  "due_date": "2026-04-25",
  "tags": ["backend", "auth"],
  "created_at": "2026-04-18T10:00:00Z",
  "updated_at": "2026-04-18T10:00:00Z"
}
```

---

## SPEC-TASK-002: Listar Tarefas

### Descrição
Listagem de tarefas com filtros.

### Requisitos Funcionais
- RF-TASK-004: Listar todas as tarefas
- RF-TASK-005: Filtros disponíveis
- RF-TASK-006: Paginação
- RF-TASK-007: Ordenação

### Parâmetros de Query
| Parâmetro | Tipo | Descrição |
|----------|------|----------|
| board_id | integer | Filtrar por board |
| column_id | integer | Filtrar por coluna |
| status | enum | Filtrar por status |
| priority | enum | Filtrar por prioridade |
| assignee_id | integer | Filtrar por responsável |
| reporter_id | integer | Filtrar por criador |
| plan_id | integer | Filtrar por planejamento |
| due_date_start | date | Data entrega ini |
| due_date_end | date | Data entrega fin |
| created_start | date | Data criação ini |
| created_end | date | Data criação fin |
| search | string | Buscar no título |
| page | integer | Página (padrão 1) |
| limit | integer | Itens por página (padrão 20) |
| order_by | string | Ordenar por (-created_at) |
| order_dir | string | ASC ou DESC |

### Resposta (200)
```json
{
  "items": [...],
  "total": 45,
  "page": 1,
  "limit": 20,
  "pages": 3
}
```

---

## SPEC-TASK-003: Editar Tarefa

### Descrição
Edição de campos de uma tarefa existente.

### Requisitos Funcionais
- RF-TASK-008: Campos editáveis
- RF-TASK-009: Registro no histórico
- RF-TASK-010: Notificação de mudança (future)

### Campos Editáveis
| Campo | Atualiza Histórico |
|-------|----------------|
| title | ✓ |
| description | ✓ |
| column_id | ✓ |
| assignee_id | ✓ |
| priority | ✓ |
| status | ✓ |
| due_date | ✓ |
| tags | ✓ |

### Regras de Negócio
- RN-TASK-001: Ao mudar column_id, position recalculada para fim da coluna
- RN-TASK-002: Usuário deve ser assignee, reporter ou admin
- RN-TASK-003: Apenas assignee pode mudar assignee_id

---

## SPEC-TASK-004: Mover Tarefa (Drag & Drop)

### Descrição
Movimentação de tarefa no board via drag & drop.

### Requisitos Funcionais
- RF-TASK-011: Endpoint específico para move
- RF-TASK-012: Atualização de column_id e position
- RF-TASK-013: Reordenação de posições

### Payload
```json
{
  "column_id": 2,
  "position": 0
}
```

### Regras de Negócio
- RN-TASK-004: Position 0 = primeira posição na coluna
- RN-TASK-005: Tarefas existentes Shift +1
- RN-TASK-006: Se moved to "Done" column, status = Done
- RN-TASK-007: Registro no histórico (column_id, position, status)

---

## SPEC-TASK-005: Excluir Tarefa

### Descrição
Remoção de tarefa do sistema.

### Requisitos Funcionais
- RF-TASK-014: Soft delete (recommended)
- RF-TASK-015: Hard delete (admin only)

### Regras de Negócio
- RN-TASK-008: Por padrão, usa soft delete (deleted_at)
- RN-TASK-009: Admin pode forçar hard delete
- RN-TASK-010: Tarefas vinculadas a planos preservam vínculo

---

## SPEC-TASK-006: Histórico de Tarefa

### Descrição
Log de todas as alterações em uma tarefa.

### Requisitos Funcionais
- RF-TASK-016: Listar histórico
- RF-TASK-017: Campos alterados com old/new values

### Resposta
```json
[
  {
    "id": 1,
    "task_id": 1,
    "user_id": 1,
    "field": "status",
    "old_value": "open",
    "new_value": "in_progress",
    "changed_at": "2026-04-18T10:30:00Z"
  }
]
```

---

# Parte III — Board Kanban

## SPEC-BOARD-001: Visualizar Board

### Descrição
Exibição do board Kanban com colunas e tarefas.

### Requisitos Funcionais
- RF-BOARD-001: Listar boards do usuário
- RF-BOARD-002: Ver board com colunas e tarefas
- RF-BOARD-003: Tarefas ordenadas por position

### Resposta
```json
{
  "id": 1,
  "name": "Sprint Q2 2026",
  "description": "Desenvolvimento do Q2",
  "owner_id": 1,
  "columns": [
    {
      "id": 1,
      "name": "A Fazer",
      "position": 0,
      "color": "#6B7280",
      "wip_limit": null,
      "tasks": [
        {
          "id": 1,
          "title": "Implementar login",
          "priority": "high",
          "assignee_id": 1,
          "position": 0
        }
      ]
    }
  ]
}
```

---

## SPEC-BOARD-002: Criar Board

### Descrição
Criação de novo board.

### Requisitos Funcionais
- RF-BOARD-004: Criar board com nome e descrição
- RF-BOARD-005: Criar colunas padrão

### Colunas Padrão
| Nome | Posição | cor |
|------|---------|-----|
| A Fazer | 0 | #6B7280 |
| Em Progresso | 1 | #3B82F6 |
| Revisão | 2 | #F59E0B |
| Concluído | 3 | #10B981 |

### Regras de Negócio
- RN-BOARD-001: Apenas admin pode criar boards
- RN-BOARD-002: Colunas padrão sempre criadas

---

## SPEC-BOARD-003: Editar Colunas

### Descrição
Gerenciamento de colunas do board.

### Requisitos Funcionais
- RF-BOARD-006: Adicionar coluna
- RF-BOARD-007: Renomear coluna
- RF-BOARD-008: Reordenar colunas
- RF-BOARD-009: Definir limite WIP
- RF-BOARD-010: Excluir coluna

### Regras de Negócio
- RN-BOARD-003: Coluna com tarefas não pode ser excluída
- RN-BOARD-004: WIP limit opcional (null = sem limite)
- RN-BOARD-005: Ao excluir, tarefas movidas para primeira coluna

---

## SPEC-BOARD-004: Drag & Drop

### Descrição
Movimentação de tarefas entre colunas via drag & drop.

### Requisitos Funcionais
- RF-BOARD-011: Arrastar entre colunas
- RF-BOARD-012: Reordenar dentro da coluna
- RF-BOARD-013: Atualização otimista (frontend)

### Regras de Negócio
- RN-BOARD-006: @dnd-kit para implementação
- RN-BOARD-007: Cursor change no hover
- RN-BOARD-008: Animação de drop suave
- RN-BOARD-009: Sync com servidor após drop

---

# Parte IV — Planejamento

## SPEC-PLAN-001: Criar Plano

### Descrição
Criação de planejamento estratégico.

### Requisitos Funcionais
- RF-PLAN-001: Criar plano com período
- RF-PLAN-002: Definir objetivos
- RF-PLAN-003: Vincular tarefas

### Campos
| Campo | Tipo | Obrigatório | Padrão |
|-------|------|------------|--------|
| title | string | Sim | - |
| description | text | Não | null |
| start_date | date | Não | null |
| end_date | date | Não | null |
| status | enum | Não | "draft" |

### Valores Válidos
- **status**: "draft", "active", "completed", "archived"

---

## SPEC-PLAN-002: Objetivos do Plano

### Descrição
Subdivisões dentro de um plano.

### Requisitos Funcionais
- RF-PLAN-004:Adicionar objetivo
- RF-PLAN-005: Ordenar objetivos
- RF-PLAN-006: Marcar como done

### Campos
| Campo | Tipo |
|-------|------|
| title | string |
| description | text |
| status | enum |
| position | integer |

---

## SPEC-PLAN-003: Vincular Tarefas

### Descrição
Associação de tarefas existentes ao plano.

### Requisitos Funcionais
- RF-PLAN-007: Buscar tarefas disponíveis
- RF-PLAN-008: Vincular tarefa
- RF-PLAN-009: Desvincular tarefa
- RF-PLAN-010: Ver tarefas vinculadas

### Regras de Negócio
- RN-PLAN-001: Uma tarefa pode vinculada a múltiplos planos
- RN-PLAN-002: Vinculação não move a tarefa
- RN-PLAN-003: Tarefa vinculada不影响status do plano

---

## SPEC-PLAN-004: Progresso do Plano

### Descrição
Cálculo automático de progresso.

### Fórmula
```
progress = (tarefas_com_status_done / total_tarefas_vinculadas) * 100
```

### Resposta
```json
{
  "id": 1,
  "title": "Sprint Q2",
  "progress": 67,
  "total_tasks": 18,
  "done_tasks": 12,
  "objectives": [
    { "id": 1, "status": "done" },
    { "id": 2, "status": "in_progress" },
    { "id": 3, "status": "pending" }
  ]
}
```

---

# Parte V — Relatórios

## SPEC-REPORT-001: Tipos de Relatório

### Relatórios Disponíveis
| ID | Nome | Tipo | Descrição |
|----|------|------|----------|
| RPT-01 | Resumo Geral | Resumo | Métricas agregadas |
| RPT-02 | Por Status | Detalhado | Lista por status |
| RPT-03 | Por Responsável | Detalhado | Lista por assignee |
| RPT-04 | Por Planejamento | Detalhado | Lista por plan |
| RPT-05 | Resumo de Execução | Dashboard | Métricas do período |

---

## SPEC-REPORT-002: Filtros

### Parâmetros
| Parâmetro | Tipo | Obrigatório | Descrição |
|----------|------|------------|----------|
| type | string | Sim | summary \| detailed |
| start_date | date | Sim | Período ini |
| end_date | date | Sim | Período fin |
| status | enum | Não | Filtrar status |
| priority | enum | Não | Filtrar prioridade |
| board_id | integer | Não | Filtrar board |
| assignee_id | integer | Não | Filtrar assignee |
| plan_id | integer | Não | Filtrar plan |

### Regras de Negócio
- RN-REPORT-001: start_date e end_date sempre obrigatórios
- RN-REPORT-002: Filtros adicionais opcionais

---

## SPEC-REPORT-003: Geração de PDF

### Descrição
Geração server-side via WeasyPrint.

### Fluxo Técnico
1. Frontend envia parâmetros
2. Backend executa query com filtros
3. Template Jinja2 renderiza HTML
4. WeasyPrint converte para PDF
5. Response com Content-Disposition: attachment

### Template Resumo (summary.html)
- Header com logo e período
- Métricas gerais
- Gráfico por status
- Gráfico por responsável

### Template Detalhado (detailed.html)
- Header com filtros
- Tabela de tarefas
- Colunas: ID, Título, Status, Prioridade, Responsável, Prazo

### Regras de Negócio
- RN-REPORT-003: Timeout de 30 segundos
- RN-REPORT-004: Máximo 1000 registros por PDF
- RN-REPORT-005: Nome do arquivo: taskflow_{type}_{date}.pdf

---

# Parte VI — Dashboard

## SPEC-DASH-001: Métricas

### Descrição
Cards de métricas na dashboard.

### Métricas
| Métrica | Descrição |
|---------|-----------|
| tarefas_abertas | Tasks com status != done |
| andamento | Tasks com status = in_progress |
| atrasadas | Tasks com due_date < hoje e status != done |
| concluidas_semana | Tasks com status = done e done_at >= 7 dias |

### Resposta
```json
{
  "metrics": {
    "open": 12,
    "in_progress": 5,
    "overdue": 3,
    "done_this_week": 8
  },
  "recent_tasks": [...],
  "my_plans": [...]
}
```

---

# Parte VII — API

## SPEC-API-001: Padrões de Requisição

### Headers
```
Content-Type: application/json
Authorization: Bearer <access_token>
```

### Resposta de Sucesso (2xx)
```json
{
  "data": {...}
}
```

### Resposta de Erro (4xx/5xx)
```json
{
  "detail": "Mensagem de erro"
}
```

### Códigos HTTP
| Código | Uso |
|--------|-----|
| 200 | GET, PATCH sucesso |
| 201 | POST criado |
| 204 | DELETE sucesso |
| 400 | Erro de validação |
| 401 | Não autenticado |
| 403 | Não autorizado |
| 404 | Não encontrado |
| 422 | Erro de negócio |
| 500 | Erro interno |

---

## SPEC-API-002: Versionamento

### Versão inicial
v1 — /api/v1/

### Estratégia
- API versionada por URL
- Breaking changes only em novas versões
- Documentação OpenAPI em /docs

---

# Parte VIII — Regras de Negócio Globais

## RN-GLOBAL-001: Permissões

| Recurso | admin | member |
|--------|-------|-------|
| Criar | ✓ | Próprio |
| Ler | ✓ | Próprio + assignado |
| Editar | ✓ | Próprio + assignado |
| Deletar | ✓ | Próprio |

## RN-GLOBAL-002: Dados auditados

- created_at: sempre automático
- updated_at: automático em update
- created_by: usuário logado
- deleted_at: soft delete

## RN-GLOBAL-003: Indexes

Índices criados automaticamente:
- users(email)
- tasks(board_id, column_id)
- tasks(assignee_id, status)
- tasks(due_date)
- plans(owner_id, status)

---

> Especificações aprovadas para implementação.
> Versão: 1.0
> Data: Abril 2026