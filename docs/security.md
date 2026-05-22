# Security

## Riscos atuais observados

- credenciais e segredos previsiveis em exemplos de desenvolvimento e compose
- `STRIPE_ALLOW_INSECURE_WEBHOOKS` habilitado por default no backend
- multiplas superficies sensiveis expostas a auth/RBAC, MCP e billing
- permissao ampla em configuracoes locais de ferramentas

## Checklist minimo

- validar auth e refresh token
- confirmar escopo por `workspace_id`
- revisar permissao por recurso/acao
- evitar segredos hardcoded
- revisar webhooks, uploads, SSE e integracoes externas

## Referencias

- `PERMISSIONS.md`
- `MCP.md`
- `.ai/context.md`
