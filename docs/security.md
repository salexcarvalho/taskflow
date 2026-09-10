# Security

## Riscos atuais observados

- credenciais e segredos previsiveis em exemplos de desenvolvimento e compose
- multiplas superficies sensiveis expostas a auth/RBAC, MCP e billing
- refresh tokens ainda persistidos em texto plano
- rate limiting de auth/IA ainda precisa endurecimento adicional

## Checklist minimo

- validar auth e refresh token
- confirmar escopo por `workspace_id`
- revisar permissao por recurso/acao
- evitar segredos hardcoded
- revisar webhooks, uploads, SSE e integracoes externas

## Estado confirmado em 2026-05-22

- `STRIPE_ALLOW_INSECURE_WEBHOOKS` agora tem default seguro (`false`)
- o backend recusa subir em `APP_ENV=production` com `SECRET_KEY` placeholder
- webhooks Stripe possuem verificacao de assinatura e testes dedicados
- o principal gap aberto continua sendo hash de refresh token em repouso

## Referencias

- `docs/development/permissions.md`
- `docs/development/mcp.md`
- `docs/planning/backlog.md`
