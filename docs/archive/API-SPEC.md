# TaskFlow — Especificação da API

> Documentação técnica da API REST v1.0

---

## Base URL

```
Development: http://localhost:8000/api/v1
Production:  https://api.taskflow.com/api/v1
```

---

## Autenticação

Todos os endpoints (exceto `/auth/login`) requerem:

```
Authorization: Bearer <access_token>
```

### Errors

| Código | Significado |
|--------|-------------|
| 401 | Token inválido ou expirado |
| 403 | Token válido mas sem permissão |

---

## Endpoints

---

### Autenticação

#### POST /auth/login

Login com e-mail e senha.

**Request**
```json
{
  "email": "joao@exemplo.com",
  "password": "minhasenha123"
}
```

**Response (200)**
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

**Errors**
- 401: Credenciais inválidas

---

#### POST /auth/refresh

Renovar access token.

**Request**
```json
{
  "refresh_token": "eyJhbGc..."
}
```

**Response (200)**
```json
{
  "access_token": "eyJhbGc...",
  "token_type": "bearer",
  "expires_in": 28800
}
```

---

#### POST /auth/logout

Efetuar logout.

**Headers**: Authorization obrigatório

**Response (204)**

---

### Usuários

#### GET /users

Listar usuários.

**Requires**: Role admin

**Query Parameters**
| Parâmetro | Tipo | Padrão |
|-----------|------|-------|
| page | int | 1 |
| limit | int | 20 |

**Response (200)**
```json
{
  "items": [
    {
      "id": 1,
      "name": "João Silva",
      "email": "joao@exemplo.com",
      "role": "member",
      "is_active": true,
      "created_at": "2026-04-01T10:00:00Z"
    }
  ],
  "total": 5,
  "page": 1,
  "limit": 20
}
```

---

#### POST /users

Criar usuário.

**Requires**: Role admin

**Request**
```json
{
  "name": "Maria Santos",
  "email": "maria@exemplo.com",
  "password": "senha123",
  "role": "member"
}
```

**Response (201)**
```json
{
  "id": 2,
  "name": "Maria Santos",
  "email": "maria@exemplo.com",
  "role": "member",
  "is_active": true,
  "created_at": "2026-04-18T10:00:00Z"
}
```

---

#### GET /users/{id}

Detalhar usuário.

**Response (200)**
```json
{
  "id": 1,
  "name": "João Silva",
  "email": "joao@exemplo.com",
  "role": "member",
  "is_active": true,
  "created_at": "2026-04-01T10:00:00Z",
  "updated_at": "2026-04-01T10:00:00Z"
}
```

---

#### PATCH /users/{id}

Editar usuário.

**Request**
```json
{
  "name": "João Atualizado"
}
```

**Response (200)**

---

#### DELETE /users/{id}

Desativar usuário (soft delete).

**Requires**: Role admin

**Response (204)**

---

### Boards

#### GET /boards

Listar boards.

**Response (200)**
```json
{
  "items": [
    {
      "id": 1,
      "name": "Sprint Q2",
      "description": "Desenvolvimento Q2",
      "owner_id": 1,
      "created_at": "2026-04-01T10:00:00Z"
    }
  ]
}
```

---

#### POST /boards

Criar board.

**Requires**: Role admin

**Request**
```json
{
  "name": "Sprint Q2",
  "description": "Desenvolvimento Q2"
}
```

**Response (201)**

---

#### GET /boards/{id}

Detalhar board com colunas e tarefas.

**Response (200)**
```json
{
  "id": 1,
  "name": "Sprint Q2",
  "description": "Desenvolvimento Q2",
  "owner_id": 1,
  "created_at": "2026-04-01T10:00:00Z",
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
          "description": "Criar tela",
          "priority": "high",
          "assignee_id": 1,
          "position": 0,
          "due_date": "2026-04-25",
          "tags": ["backend"]
        }
      ]
    }
  ]
}
```

---

#### PATCH /boards/{id}

Editar board.

**Response (200)**

---

#### DELETE /boards/{id}

Excluir board.

**Response (204)**

---

#### POST /boards/{id}/columns

Adicionar coluna.

**Request**
```json
{
  "name": "Em Revisão",
  "position": 2,
  "color": "#F59E0B"
}
```

**Response (201)**

---

#### PATCH /boards/{id}/columns/{col_id}

Editar coluna.

**Request**
```json
{
  "name": "Novo Nome",
  "wip_limit": 5
}
```

**Response (200)**

---

#### DELETE /boards/{id}/columns/{col_id}

Excluir coluna.

**Response (204)**

---

### Tarefas

#### GET /tasks

Listar tarefas com filtros.

**Query Parameters**
| Parâmetro | Tipo | Descrição |
|-----------|------|------------|
| board_id | int | Filtrar por board |
| column_id | int | Filtrar por coluna |
| status | string | open,in_progress,review,done,cancelled |
| priority | string | low,medium,high,critical |
| assignee_id | int | Filtrar por responsável |
| reporter_id | int | Filtrar por criador |
| plan_id | int | Filtrar por plano |
| due_date_start | date | Data entrega ini |
| due_date_end | date | Data entrega fin |
| search | string | Buscar no título |
| page | int | Página (padrão 1) |
| limit | int | Itens (padrão 20) |
| order_by | string | Ordenar (padrão: -created_at) |

**Response (200)**
```json
{
  "items": [
    {
      "id": 1,
      "title": "Implementar login",
      "description": "Criar tela de login",
      "board_id": 1,
      "column_id": 1,
      "assignee_id": 1,
      "reporter_id": 1,
      "priority": "high",
      "status": "open",
      "position": 0,
      "due_date": "2026-04-25",
      "tags": ["backend"],
      "created_at": "2026-04-18T10:00:00Z",
      "updated_at": "2026-04-18T10:00:00Z"
    }
  ],
  "total": 45,
  "page": 1,
  "limit": 20,
  "pages": 3
}
```

---

#### POST /tasks

Criar tarefa.

**Request**
```json
{
  "title": "Implementar login",
  "description": "Criar tela de login com JWT",
  "board_id": 1,
  "column_id": 1,
  "assignee_id": 1,
  "priority": "high",
  "due_date": "2026-04-25",
  "tags": ["backend", "auth"]
}
```

**Response (201)**

---

#### GET /tasks/{id}

Detalhar tarefa.

**Response (200)**
```json
{
  "id": 1,
  "title": "Implementar login",
  "description": "Criar tela de login",
  "board_id": 1,
  "column_id": 1,
  "assignee_id": 1,
  "reporter_id": 1,
  "priority": "high",
  "status": "open",
  "position": 0,
  "due_date": "2026-04-25",
  "tags": ["backend"],
  "created_at": "2026-04-18T10:00:00Z",
  "updated_at": "2026-04-18T10:00:00Z",
  "history": [...],
  "comments": [...]
}
```

---

#### PATCH /tasks/{id}

Editar tarefa.

**Request**
```json
{
  "title": "Novo título",
  "priority": "critical"
}
```

**Response (200)**

---

#### DELETE /tasks/{id}

Excluir tarefa.

**Response (204)**

---

#### PATCH /tasks/{id}/move

Mover tarefa no board (drag & drop).

**Request**
```json
{
  "column_id": 2,
  "position": 0
}
```

**Response (200)**

---

#### GET /tasks/{id}/history

Histórico de alterações.

**Response (200)**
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

#### POST /tasks/{id}/comments

Adicionar comentário.

**Request**
```json
{
  "content": "Preciso de ajuda com isso"
}
```

**Response (201)**

---

### Planos

#### GET /plans

Listar planos.

**Response (200)**
```json
{
  "items": [
    {
      "id": 1,
      "title": "Sprint Q2",
      "description": "Desenvolvimento Q2",
      "owner_id": 1,
      "status": "active",
      "start_date": "2026-04-01",
      "end_date": "2026-06-30",
      "progress": 67,
      "total_tasks": 18,
      "done_tasks": 12,
      "created_at": "2026-04-01T10:00:00Z"
    }
  ]
}
```

---

#### POST /plans

Criar plano.

**Request**
```json
{
  "title": "Sprint Q2",
  "description": "Desenvolvimento Q2",
  "start_date": "2026-04-01",
  "end_date": "2026-06-30"
}
```

**Response (201)**

---

#### GET /plans/{id}

Detalhar plano com objetivos e tarefas.

**Response (200)**
```json
{
  "id": 1,
  "title": "Sprint Q2",
  "description": "Desenvolvimento Q2",
  "owner_id": 1,
  "status": "active",
  "start_date": "2026-04-01",
  "end_date": "2026-06-30",
  "progress": 67,
  "total_tasks": 18,
  "done_tasks": 12,
  "objectives": [
    {
      "id": 1,
      "title": "Autenticação",
      "description": "Implementar login",
      "status": "done",
      "position": 0
    }
  ],
  "tasks": [
    {
      "id": 1,
      "title": "Implementar login",
      "status": "done"
    }
  ],
  "created_at": "2026-04-01T10:00:00Z"
}
```

---

#### PATCH /plans/{id}

Editar plano.

**Response (200)**

---

#### DELETE /plans/{id}

Excluir plano.

**Response (204)**

---

#### POST /plans/{id}/objectives

Adicionar objetivo.

**Request**
```json
{
  "title": "Autenticação",
  "description": "Implementar login",
  "position": 0
}
```

**Response (201)**

---

#### PATCH /plans/{id}/objectives/{obj_id}

Editar objetivo.

**Request**
```json
{
  "title": "Novo título",
  "status": "done"
}
```

**Response (200)**

---

#### POST /plans/{id}/tasks

Vincular tarefa ao plano.

**Request**
```json
{
  "task_id": 1
}
```

**Response (201)**

---

#### DELETE /plans/{id}/tasks/{task_id}

Desvincular tarefa do plano.

**Response (204)**

---

### Relatórios

#### GET /reports/pdf

Gerar relatório PDF.

**Query Parameters**
| Parâmetro | Tipo | Obrigatório | Descrição |
|-----------|------|------------|----------|
| type | string | Sim | summary ou detailed |
| start_date | date | Sim | Período ini |
| end_date | date | Sim | Período fin |
| status | string | Não | Filtrar status |
| priority | string | Não | Filtrar prioridade |
| board_id | int | Não | Filtrar board |
| assignee_id | int | Não | Filtrar assignee |
| plan_id | int | Não | Filtrar plano |

**Response**: `application/pdf`

**Headers**
```
Content-Disposition: attachment; filename=taskflow_summary_2026-04-18.pdf
```

---

### Dashboard

#### GET /dashboard

Métricas do usuário logado.

**Response (200)**
```json
{
  "metrics": {
    "open": 12,
    "in_progress": 5,
    "overdue": 3,
    "done_this_week": 8
  },
  "recent_tasks": [
    {
      "id": 1,
      "title": "Implementar login",
      "status": "open",
      "priority": "high"
    }
  ],
  "my_plans": [
    {
      "id": 1,
      "title": "Sprint Q2",
      "progress": 67
    }
  ]
}
```

---

## Schemas

### Enums

```python
priority: "low" | "medium" | "high" | "critical"
status: "open" | "in_progress" | "review" | "done" | "cancelled"
role: "admin" | "member"
plan_status: "draft" | "active" | "completed" | "archived"
order_dir: "asc" | "desc"
```

---

## Rate Limits

| Endpoint | Limite |
|----------|-------|
| /auth/login | 5/minuto |
| /api/* | 100/minuto |

---

## Versionamento

Versão atual: v1

URL base: `/api/v1/`

Documentação interativa: `/api/v1/docs`

---

> API Specification version 1.0
> Data: Abril 2026