# Risks

## Critical

- **Credentials versionadas**: verificar histórico git para secrets em arquivos `.env` ou config — nunca commitar valores reais.
- **Bypass RBAC**: qualquer endpoint que não chame `authorization_service.require_permission` pode expor dados de outros workspaces.
- **Tenant leak**: queries sem filtro por `workspace_id` podem retornar dados de outros tenants.

## High

- **Refresh tokens persistidos sem hash**: se o DB for comprometido, tokens de longa duração ficam expostos em texto plano.
- **MCP server sem autenticação reforçada**: ferramentas expostas para agentes externos precisam de controle de acesso estrito.
- **Worker de notificações incompleto**: a infraestrutura de outbox existe mas o dispatch ainda não está completo — mensagens podem se acumular silenciosamente.

## Medium

- **Sem rate limit documentado nos endpoints de auth**: brute-force de login não está mitigado na camada de aplicação.
- **SQLite em desenvolvimento vs PostgreSQL em produção**: comportamentos sutis de tipagem e transações podem causar bugs que só aparecem em prod.
- **Suite E2E ainda parcial**: existem specs Playwright, mas faltam fluxos de billing real, cross-tenant e auditoria/notificações.
- **Cobertura do frontend ainda baixa**: ha gate minimo no Vitest, mas a cobertura segue bem abaixo do backend.
- **Segredos em variáveis de ambiente de desenvolvimento ainda previsiveis**: exemplos e compose continuam usando placeholders ou credenciais locais conhecidas.

## Low

- **Dependências desatualizadas**: pacotes Python e npm devem ser auditados periodicamente.
- **Logs sem structured logging**: dificulta correlação em ambientes de produção.
- **Sem política de rotação de `SECRET_KEY`**: se vazar, todos os tokens ativos ficam comprometidos sem mecanismo de invalidação imediata.
- **Arquivos de upload sem verificação de tipo MIME real**: validação apenas por extensão pode ser contornada.

## Security Risks

- SQL Injection: mitigado pelo uso de SQLAlchemy ORM, mas queries raw devem ser auditadas.
- XSS: React escapa por padrão, mas `dangerouslySetInnerHTML` e renderização de markdown precisam de revisão.
- CSRF: API stateless com JWT mitiga CSRF, mas verificar headers em endpoints que aceitam form data.
- CORS: `BACKEND_CORS_ORIGINS` deve ser restritivo em produção.
- Uploads: verificar tipo real (magic bytes), tamanho máximo e sanitização de nome.
- Credenciais hardcoded: seed scripts contêm `Taskflow123!` — garantir que não cheguem a produção.

## Architecture Risks

- Acoplamento entre auth, RBAC e workspace resolution — mudanças em um afetam todos os fluxos.
- Notificações e billing ainda parciais criam dívida técnica que pode bloquear features futuras.
- MCP server expõe superfície de API para agentes externos — qualquer mudança de schema quebra clientes.

## Operational Risks

- Deploy manual via SSH sem rollback automatizado documentado.
- Ausência de health check padronizado para todos os serviços do compose.
- Backup não automatizado em produção (apenas script manual `scripts/backup.sh`).

## Data Risks

- Migrations irreversíveis sem plano de rollback documentado.
- Seeds de teste com dados realistas (`owner@acme.com`) — garantir que não sejam executados em produção.
- `AUTO_INIT_DB` e `ENABLE_DEFAULT_ADMIN_SEED` em produção podem criar usuários admin padrão.

## Dependency Risks

- `OpenRouter` como único provider de IA — sem fallback documentado.
- `MinIO/S3` para storage — dependência de credenciais externas sem circuit breaker.
- Stripe com scaffolding e webhook testado — operacao real em ambiente continua pendente.
