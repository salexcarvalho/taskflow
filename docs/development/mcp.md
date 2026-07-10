# MCP Server — TaskFlow

O **TaskFlow MCP Server** implementa o [Model Context Protocol](https://modelcontextprotocol.io/) e expõe as funcionalidades do TaskFlow para agentes LLM como Claude, GPT ou qualquer cliente MCP-compatível.

O servidor MCP é implementado nativamente sobre FastAPI, sem dependência do SDK `mcp` Python, evitando conflitos de dependências com o restante do stack.

---

## Ferramentas disponíveis

| Ferramenta | Descrição |
|---|---|
| `list_workspaces` | Lista todos os workspaces do usuário autenticado |
| `list_boards` | Lista boards de um workspace |
| `list_tasks` | Lista tarefas com filtros opcionais (status, prioridade, assignee, busca) |
| `create_task` | Cria uma nova tarefa em um board |
| `update_task` | Atualiza campos de uma tarefa existente |
| `get_dashboard` | Retorna métricas do dashboard (open, in_progress, overdue, done_this_week) |
| `create_plan` | Cria um plano estratégico (projeto) no workspace |
| `list_notifications` | Lista notificações do usuário |

---

## Autenticação

Todas as chamadas requerem um token JWT válido do TaskFlow, obtido via `POST /api/v1/auth/login`.

O token pode ser passado pelos headers:
- **Header**: `Authorization: Bearer <token>`
- **Header alternativo**: `X-API-Key: <token>`

O query param `?api_key=<token>` fica desabilitado por padrão para evitar vazamento em logs, histórico e proxies. Habilite `MCP_ALLOW_QUERY_TOKEN=true` somente para um cliente legado que não suporte headers e após avaliar o risco.

---

## Transporte HTTP/SSE

O servidor MCP está disponível como endpoints REST no backend FastAPI:

### Discovery
```
GET /api/v1/mcp
Authorization: Bearer <token>
```
Retorna as capacidades do servidor (lista de ferramentas e schemas).

### Chamada de ferramenta
```
POST /api/v1/mcp/call
Authorization: Bearer <token>
Content-Type: application/json

{
  "tool": "list_tasks",
  "input": {
    "status": "in_progress",
    "limit": 10
  }
}
```

### Server-Sent Events (SSE)
```
GET /api/v1/mcp/sse
Authorization: Bearer <token>
```
Conecta ao endpoint SSE. Útil para clientes HTTP que precisam manter conexão persistente.

---

## Transporte stdio (Claude Desktop)

Para usar com o Claude Desktop, adicione ao arquivo `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "taskflow": {
      "command": "python",
      "args": ["/caminho/para/backend/mcp_server.py"],
      "env": {
        "DATABASE_URL": "postgresql+psycopg://taskflow:taskflow@localhost:5432/taskflow",
        "SECRET_KEY": "sua-chave-secreta",
        "TASKFLOW_MCP_TOKEN": "seu-jwt-token"
      }
    }
  }
}
```

**Localização do arquivo de configuração:**
- macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
- Windows: `%APPDATA%\Claude\claude_desktop_config.json`

### Obter o token JWT

```bash
curl -s -X POST http://localhost:8090/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"seu@email.com","password":"suaSenha"}' \
  | python3 -c 'import json,sys; print(json.load(sys.stdin)["access_token"])'
```

---

## Exemplos de uso

### Listar workspaces
```json
{
  "tool": "list_workspaces",
  "input": {}
}
```

### Criar tarefa
```json
{
  "tool": "create_task",
  "input": {
    "title": "Revisar pull request #42",
    "board_id": 1,
    "priority": "high",
    "assignee_id": 3
  }
}
```

### Listar tarefas em andamento
```json
{
  "tool": "list_tasks",
  "input": {
    "status": "in_progress",
    "limit": 20
  }
}
```

### Atualizar status de uma tarefa
```json
{
  "tool": "update_task",
  "input": {
    "task_id": 15,
    "status": "done"
  }
}
```

### Ver dashboard
```json
{
  "tool": "get_dashboard",
  "input": {
    "workspace_id": 1
  }
}
```

### Criar plano estratégico
```json
{
  "tool": "create_plan",
  "input": {
    "title": "Q3 2026 Roadmap",
    "status": "active",
    "priority": "high",
    "start_date": "2026-07-01",
    "end_date": "2026-09-30"
  }
}
```

---

## Docker (opcional)

Para rodar o servidor MCP como serviço Docker, descomente o serviço `mcp` no `docker-compose.yml` e defina a variável de ambiente `TASKFLOW_MCP_TOKEN`.

---

## SonarQube MCP (qualidade de código)

Este repositório também inclui um exemplo em [`.mcp.example.json`](../../.mcp.example.json) para conectar agentes ao MCP oficial do SonarQube via Docker (`mcp/sonarqube`).

Use quando quiser que o agente consulte issues, métricas e quality gate do SonarCloud/SonarQube durante revisão de código.

Variáveis necessárias para SonarCloud:
- `SONARQUBE_TOKEN`
- `SONARQUBE_ORG`
- `SONARQUBE_PROJECT_KEY=taskflow`

Para SonarQube Server self-hosted, use `SONARQUBE_URL` no lugar de `SONARQUBE_ORG`.

Mais detalhes historicos em [docs/archive/MCP_AUDIT.md](../archive/MCP_AUDIT.md).

---

## Segurança

- O servidor MCP reutiliza o sistema de autenticação JWT existente do TaskFlow.
- Todas as operações respeitam o RBAC por workspace — um agente só pode acessar recursos para os quais o usuário autenticado tem permissão.
- Criação e atualização reutilizam as validações tenant-aware da API, inclusive referências de board, coluna, projeto, parent, responsáveis e watchers.
- Operações de escrita respeitam status da assinatura e limites do plano.
- Nunca compartilhe seu token JWT. Tokens expiram de acordo com a configuração `ACCESS_TOKEN_EXPIRE_MINUTES` (padrão: 480 minutos).
