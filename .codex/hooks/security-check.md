# Security Check Hook

## Objective

Verificar aspectos de segurança antes de finalizar qualquer tarefa que envolva código de autenticação, autorização, endpoints, inputs de usuário, uploads, configurações ou alterações de infraestrutura.

## Checklist

### Secrets e Credenciais

- [ ] Nenhum token, chave ou senha hardcoded no código-fonte
- [ ] Nenhum valor de `.env` copiado para documentação, specs ou resultados
- [ ] Arquivos `.env`, `.env.*`, `*secret*` e `*token*` não adicionados ao git
- [ ] Seeds com credenciais padrão (`Taskflow123!`) não chegarão a produção

### Autenticação

- [ ] Endpoints novos exigem token JWT válido quando aplicável
- [ ] Refresh tokens não expostos em logs ou respostas
- [ ] Fluxo de autenticação não alterado sem revisão completa

### Autorização (RBAC)

- [ ] Todo endpoint protegido chama `authorization_service.require_permission`
- [ ] Nenhum bypass de `super_admin` introduzido sem revisão
- [ ] Roles corretas verificadas (owner/admin/member/viewer)

### Multi-Tenancy

- [ ] Toda query filtra por `workspace_id`
- [ ] Nenhuma entidade nova criada sem `workspace_id`
- [ ] Nenhum dado de tenant A acessível pelo tenant B

### Input Validation

- [ ] Inputs de usuário validados com Pydantic (backend) ou Zod (frontend)
- [ ] Nenhuma query SQL raw sem parâmetros sanitizados
- [ ] Uploads: tipo MIME verificado, tamanho limitado, nome sanitizado

### Exposição de Dados

- [ ] Responses não incluem campos sensíveis desnecessários
- [ ] Logs não registram tokens, senhas ou dados pessoais
- [ ] Erros retornados ao cliente não expõem stack traces em produção

### Headers e CORS

- [ ] `BACKEND_CORS_ORIGINS` restritivo em produção
- [ ] Headers de segurança configurados (via Nginx ou middleware)

### Dependências

- [ ] Nenhuma dependência com CVE crítica adicionada
- [ ] Lockfile (`requirements.txt`, `package-lock.json`) atualizado

## Blocking Conditions

Tarefa deve ser bloqueada se:

- Secret ou credencial real exposta em código ou documentação
- Endpoint crítico sem autenticação
- Tenant leak identificado
- SQL injection possível via query raw
- Upload sem validação de tipo

## Required Output

Ao executar este check, informe:

```
Security Check:
- Secrets: OK | RISK FOUND
- Auth: OK | NOT VERIFIED | RISK FOUND
- RBAC: OK | NOT VERIFIED | RISK FOUND
- Multi-tenancy: OK | NOT VERIFIED | RISK FOUND
- Input validation: OK | PARTIAL | RISK FOUND
- Data exposure: OK | RISK FOUND

Risks found: (list or "none")
Blocking: YES | NO
```
