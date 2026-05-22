# Final Quality Gate

## Purpose

Executar validação final e abrangente antes de encerrar qualquer tarefa, PR, entrega ou sessão de trabalho relevante. Este gate deve ser o último passo antes de declarar trabalho completo.

## When to Use

- Antes de abrir PR
- Antes de marcar tarefa como concluída
- Antes de deploy em qualquer ambiente
- Ao final de qualquer sessão de desenvolvimento relevante
- Quando outro agente solicitar validação final

## Required Context

- Escopo da tarefa realizada
- Arquivos modificados
- Comandos disponíveis no projeto
- `.ai/validation.md` para critérios específicos do projeto

## Inputs

- Lista de arquivos alterados
- Resultado de testes executados
- Resultado de build
- Resultado de lint
- Spec ou critérios de aceite relacionados (se existirem)

## Steps

### 1. Build Validation

```bash
# Frontend
cd frontend && npm run build

# Backend (verificação de importação)
cd backend && python -c "from app.main import app; print('OK')"
```

### 2. Test Validation

```bash
# Backend
cd backend && pytest

# Frontend unitário
cd frontend && npm run test:run

# E2E (se escopo exigir)
cd frontend && npx playwright test
```

### 3. Code Quality

- Verificar code smells óbvios (funções gigantes, duplicação)
- Verificar logs de debug esquecidos (`console.log`, `print`, `pdb`)
- Verificar comentários TODO/FIXME sem resolução
- Verificar imports não utilizados

### 4. Security Check

- Nenhum secret, token ou senha exposta em código
- Endpoints novos têm autenticação
- Endpoints novos têm autorização via `require_permission`
- Entidades novas têm `workspace_id`
- Inputs de usuário validados com Pydantic ou Zod

### 5. Database Check

- Migrations criadas se schema mudou
- Migrations têm rollback (`alembic downgrade -1` funciona)
- Índices adequados para queries novas
- Sem data migrations destrutivas sem confirmação

### 6. API Contracts

- Contratos existentes não quebrados (sem remoção de campos obrigatórios)
- Novos endpoints documentados
- Status codes corretos
- Paginação implementada em listas grandes

### 7. Frontend Consistency

- Sem estados de loading/erro esquecidos
- Sem chamadas de API sem tratamento de erro
- Sem hardcoded strings que deveriam ser dinâmicas

### 8. Documentation

- README atualizado se comandos mudaram
- `.ai/` atualizado se arquitetura mudou
- Spec marcada como implementada
- Resultado registrado em `results/`

### 9. Acceptance Criteria

- Todos os critérios da spec foram atendidos
- Fluxo principal funciona end-to-end
- Fluxos de erro foram considerados

### 10. Risks Assessment

- Riscos remanescentes identificados
- Riscos registrados em `.ai/risks.md` se novos
- Plano de rollback existe se necessário

## Validation

Gate passa quando:
- Build passa ✓
- Testes passam ✓
- Nenhum secret exposto ✓
- Isolamento multi-tenant preservado ✓
- RBAC não contornado ✓

Gate bloqueia quando:
- Build falha
- Testes críticos falham
- Secret exposto
- Tenant leak identificado
- Contrato público quebrado

## Output Format

```markdown
# Quality Gate Result

**Status**: Passed | Passed with Warnings | Failed | Needs Review

## Build
- [ ] Backend: OK / FAIL
- [ ] Frontend: OK / FAIL

## Tests
- [ ] Backend pytest: OK / FAIL / SKIPPED
- [ ] Frontend unit: OK / FAIL / SKIPPED
- [ ] E2E: OK / FAIL / SKIPPED / N/A

## Security
- [ ] No secrets exposed
- [ ] Auth/authz verified
- [ ] Multi-tenant isolation preserved

## Quality
- [ ] No debug artifacts left
- [ ] No critical code smells
- [ ] Documentation updated

## Risks Remaining
(list any known risks)

## Recommended Next Steps
(list any follow-up actions)
```

## Safety Rules

- Nunca declare "passou" sem executar os comandos de validação
- Não ignore falhas de teste para acelerar entrega
- Se um risco for encontrado, registre mesmo que não bloqueie
- Não contorne hooks de segurança

## Examples

**Gate aprovado:**
Build OK, pytest 47 passed, npm build OK, nenhum secret, isolamento verificado, spec atendida.

**Gate com warnings:**
Build OK, testes passam, mas cobertura de novo serviço está em 45% (abaixo do recomendado). Registrado como risco.

**Gate bloqueado:**
Teste de RBAC falhou após mudança no router de workspaces — bloqueio até correção.
