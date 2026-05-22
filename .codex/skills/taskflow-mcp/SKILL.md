# TaskFlow MCP

## Use quando

- mudar ferramentas MCP, discovery, SSE, stdio wrapper ou contratos usados por agentes externos

## Checklist

1. Ler `MCP.md` e `backend/app/mcp/`.
2. Confirmar auth e RBAC nas ferramentas expostas.
3. Revisar input/output schema e compatibilidade com clientes.
4. Validar com smoke de `/api/v1/mcp` ou teste focado.