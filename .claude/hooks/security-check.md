# Security Check Hook

Objetivo: aplicar uma triagem de seguranca antes de concluir mudancas sensiveis.

## Itens obrigatorios

- Auth e refresh token continuam coerentes.
- Nenhuma regra de autorizacao foi movida para o frontend.
- Queries e mutacoes continuam restritas ao workspace correto.
- Nao ha segredos hardcoded novos.
- Webhooks, MCP, uploads e integracoes externas validam origem e payload.
- Defaults inseguros continuam claramente marcados como dev-only.

## Focos especiais deste repositorio

- `authorization_service.py`
- Billing Stripe
- `app/mcp/`
- notificacoes/outbox
- `docker-compose*.yml` e secrets de CI/CD
