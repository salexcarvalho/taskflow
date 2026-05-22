# Auditoria de MCPs

## Estado Atual

O TaskFlow ja possui um MCP proprio no backend:

- HTTP discovery: `GET /api/v1/mcp`
- HTTP call: `POST /api/v1/mcp/call`
- SSE: `GET /api/v1/mcp/sse?api_key=<token>`
- stdio: `backend/mcp_server.py`

Ferramentas expostas hoje:
- `list_workspaces`
- `list_boards`
- `list_tasks`
- `create_task`
- `update_task`
- `get_dashboard`
- `create_plan`
- `list_notifications`

## SonarQube MCP

Nao havia arquivo de configuracao MCP do SonarQube no repositorio. Foi criado `.mcp.example.json` com:

- `taskflow`: MCP local do proprio sistema;
- `sonarqube`: servidor oficial `mcp/sonarqube` via Docker.

Para SonarCloud, configure:
- `SONARQUBE_TOKEN`
- `SONARQUBE_ORG`
- `SONARQUBE_PROJECT_KEY=taskflow`

Para SonarQube Server self-hosted, troque `SONARQUBE_ORG` por `SONARQUBE_URL`.

Referencia oficial:
- https://docs.sonarsource.com/sonarqube-mcp-server/build-and-configure/configure
- https://github.com/SonarSource/sonarqube-mcp-server

## MCPs que Fazem Sentido Agora

| MCP | Prioridade | Por que |
|---|---:|---|
| TaskFlow proprio | Alta | Permite agentes operarem tarefas/projetos com RBAC do produto |
| SonarQube | Alta | Fecha loop de qualidade, issues e quality gate dentro do agente |
| GitHub | Alta | Issues, PRs, Actions e releases ficam conectados ao fluxo de entrega |
| PostgreSQL somente leitura | Media | Diagnostico de dados em staging sem expor escrita direta |
| Stripe | Media | Faz sentido quando billing real sair do parcial para operacao |

## MCPs que Eu Nao Colocaria Agora

- CRM externo: ainda nao e o centro do produto.
- BI pesado: dashboards atuais e relatorios ja cobrem o MVP.
- Slack/Discord antes do basico de notificacoes estar fechado.
- MCP com acesso irrestrito ao banco em producao.

## Proximos Ajustes Recomendados no MCP TaskFlow

1. Adicionar `list_projects` e `get_project`, porque o produto ja migrou de `plans` para projetos.
2. Adicionar `list_clients`, alinhado ao ICP de entregas por cliente.
3. Adicionar modo read-only por token/escopo para agentes de analise.
4. Criar testes especificos para `/api/v1/mcp/call` cobrindo RBAC e workspace.
