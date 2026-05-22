# Security Audit Prompt

## Goal

Auditar aspectos de segurança do TaskFlow em um módulo, endpoint, fluxo ou área específica, identificando vulnerabilidades, riscos e recomendações.

## Context Required

- Módulo ou área a auditar (ex: autenticação, endpoints de upload, billing, RBAC)
- Arquivos específicos a revisar
- `.ai/risks.md` para riscos já conhecidos
- `backend/app/services/authorization_service.py` para entender RBAC
- `docs/development/permissions.md` para matriz de permissões

## Instructions

Você é um engenheiro de segurança auditando o TaskFlow. Siga esta metodologia:

### 1. Authentication & Session

- JWT assinado com `SECRET_KEY` seguro?
- Refresh tokens com expiração adequada?
- Refresh tokens invalidados no logout?
- Tokens não expostos em logs, responses ou URLs?
- Rate limiting em endpoints de login?

### 2. Authorization (RBAC)

- Todo endpoint protegido chama `authorization_service.require_permission`?
- Nenhum bypass não intencional de `super_admin`?
- Frontend não confia em roles vindos do client sem verificar no backend?
- Roles corretas por ação (`owner` alias, `admin`, `manager`, `member`, `guest`)?

### 3. Multi-Tenancy Isolation

- Todas as queries filtram por `workspace_id`?
- Nenhum endpoint aceita `workspace_id` do body sem validar que o usuário pertence ao workspace?
- Dados de um workspace não acessíveis via outro workspace_id na URL?

### 4. Input Validation & Injection

- Inputs validados com Pydantic (backend) ou Zod (frontend)?
- Nenhuma query SQL raw com interpolação de string?
- Nenhum `eval()` ou execução dinâmica de código com input do usuário?
- Nomes de arquivos sanitizados antes de persistir?

### 5. Secrets & Credentials

- Nenhuma credencial hardcoded (buscar por `password`, `token`, `secret`, `key` no código)?
- `.env` arquivos no `.gitignore`?
- Seeds com `Taskflow123!` não executáveis em produção?
- Stripe keys apenas em variáveis de ambiente?

### 6. Data Exposure

- Responses não incluem hash de senha, tokens internos ou dados de outros tenants?
- Erros em produção não expõem stack traces?
- Logs não registram PII ou credenciais?

### 7. File Uploads

- Tipo de arquivo verificado por magic bytes, não apenas extensão?
- Tamanho máximo configurado?
- Arquivos servidos sem execução (não como código)?
- Nomes de arquivo sanitizados?

### 8. Web Security Headers

- CORS configurado com origens específicas (não `*`)?
- Headers de segurança via Nginx: `X-Content-Type-Options`, `X-Frame-Options`, `HSTS`?
- CSRF: API stateless com JWT mitiga, mas verificar se há endpoints com cookies?

### 9. Dependency Vulnerabilities

```bash
# Python
cd backend && pip list | grep -E "cryptography|pyjwt|requests|sqlalchemy"

# Node
cd frontend && npm audit
```

### 10. Stripe & Webhooks

- Webhook signature verificada antes de processar evento?
- `STRIPE_WEBHOOK_SECRET` configurado?

## Output Format

```markdown
## Security Audit: [área auditada]

**Date**: YYYY-MM-DD
**Severity Summary**: CRITICAL: X | HIGH: X | MEDIUM: X | LOW: X

### Findings

| ID | Severity | Area | Vulnerability | Risk | Recommendation |
|---|---|---|---|---|---|
| S01 | CRITICAL | | | | |
| S02 | HIGH | | | | |
| S03 | MEDIUM | | | | |

### Passed Checks

- [check]: OK
- [check]: OK

### Risk Register Update

Riscos novos a adicionar em `.ai/risks.md`:
- [risco]: [criticidade]

### Recommended Actions

1. [ação imediata para itens CRITICAL/HIGH]
2. [ação planejada para itens MEDIUM]
3. [backlog para itens LOW]
```

## Validation Checklist

- [ ] Autenticação verificada
- [ ] RBAC verificado
- [ ] Tenant isolation verificado
- [ ] Input validation verificada
- [ ] Nenhum secret exposto
- [ ] Uploads revisados (se aplicável)
- [ ] CORS verificado
- [ ] Dependências auditadas
- [ ] Riscos novos registrados em `.ai/risks.md`
