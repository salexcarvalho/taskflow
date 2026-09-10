---
name: taskflow-mcp
description: Use when changing the TaskFlow MCP server, tool schemas, SSE endpoints, Claude Desktop integration, agent-facing contracts, or RBAC behavior exposed through MCP.
---

# TaskFlow MCP

## Ler primeiro

- `MCP.md`
- `MCP_AUDIT.md`
- `.ai/context.md`
- `backend/app/mcp/`

## Checklist

1. Mapear qual ferramenta MCP ou endpoint sera alterado.
2. Confirmar auth e RBAC na mesma profundidade da API REST.
3. Revisar schemas de entrada/saida e compatibilidade com clientes agentes.
4. Verificar impacto em SSE, discovery e stdio wrapper.
5. Validar com smoke de endpoint MCP ou teste focado.