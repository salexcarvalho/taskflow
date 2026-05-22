# Final Quality Gate

## Purpose

Executar validação final e abrangente antes de encerrar qualquer tarefa, PR, entrega ou sessão de trabalho relevante no TaskFlow. Use este gate como o último passo antes de declarar trabalho concluído.

## When to Use

- Antes de abrir PR
- Antes de marcar tarefa como concluída em qualquer tracking system
- Antes de deploy em qualquer ambiente
- Ao final de qualquer sessão de desenvolvimento com múltiplos arquivos alterados
- Quando outro agente solicitar validação final

## Required Context

- Escopo da tarefa realizada
- Arquivos modificados
- `.ai/validation.md` para critérios completos
- Spec ou critérios de aceite (quando existirem)

## Inputs

- Lista de arquivos alterados
- Resultado de testes executados
- Resultado de build
- Resultado de lint (quando disponível)
- Spec ou issue relacionada

## Steps

### 1. Build Validation

```bash
# Frontend
cd frontend && npm run build

# Backend (verificação rápida de importação)
cd backend && source venv/bin/activate && python -c "from app.main import app; print('OK')"
```

### 2. Test Validation

```bash
# Backend — testes relevantes
cd backend && pytest

# Se escopo específico:
cd backend && pytest tests/test_[módulo_afetado].py -v

# Frontend unitários
cd frontend && npm run test:run

# E2E (quando fluxo completo foi alterado)
cd frontend && npx playwright test
```

### 3. Code Quality

- [ ] Sem `print()`, `console.log()`, `pdb.set_trace()` de debug
- [ ] Sem comentários TODO sem issue associada
- [ ] Sem imports não utilizados
- [ ] Sem código comentado desnecessariamente
- [ ] Funções não estão excessivamente longas (>100 linhas = sinal de alerta)

### 4. Security

- [ ] Nenhum secret, token ou senha em código
- [ ] Endpoints novos têm autenticação
- [ ] `require_permission` chamado em endpoints protegidos
- [ ] Entidades novas têm `workspace_id`
- [ ] Inputs validados com Pydantic/Zod

### 5. Database

- [ ] Migration criada se schema mudou
- [ ] `alembic downgrade -1` funciona
- [ ] Índices adequados para queries novas

### 6. API Contracts

- [ ] Contratos existentes preservados
- [ ] Novos endpoints documentados
- [ ] Status codes corretos

### 7. Frontend

- [ ] Estados de loading, erro, vazio e sucesso implementados
- [ ] Sem chamadas de API sem tratamento de erro
- [ ] Mensagens em pt-BR

### 8. Documentation

- [ ] README ou `.ai/` atualizado se necessário
- [ ] Spec marcada como implementada (quando aplicável)
- [ ] Resultado registrado em `results/` (para trabalho relevante)

### 9. Acceptance Criteria

- [ ] Todos os critérios da spec/issue foram atendidos
- [ ] Fluxo principal funciona end-to-end
- [ ] Fluxos de erro foram considerados

### 10. Risk Assessment

- [ ] Riscos novos identificados e registrados em `.ai/risks.md`
- [ ] Plano de rollback existe se necessário

## Validation

Gate **passa** quando:
- Build passa ✓
- Testes passam ✓
- Nenhum secret exposto ✓
- Isolamento multi-tenant preservado ✓
- RBAC não contornado ✓

Gate **bloqueia** quando:
- Build falha
- Testes críticos falham
- Secret exposto
- Tenant leak identificado
- Contrato público quebrado

## Output Format

```markdown
# Quality Gate Result

**Task**: [descrição da tarefa]
**Date**: YYYY-MM-DD
**Status**: Passed | Passed with Warnings | Failed | Needs Review

## Build
- Backend: OK | FAIL
- Frontend: OK | FAIL | N/A

## Tests
- Backend pytest: PASSED (X tests) | FAILED (X failures) | NOT RUN
- Frontend vitest: PASSED | FAILED | NOT RUN | N/A
- E2E: PASSED | FAILED | NOT RUN | N/A

## Security
- No secrets exposed: YES | NO
- Auth/authz verified: YES | NOT APPLICABLE | NOT VERIFIED
- Multi-tenant isolation: PRESERVED | VIOLATED | N/A

## Quality
- No debug artifacts: YES | NO (list)
- No critical code smells: YES | NO (list)
- Documentation updated: YES | N/A

## Acceptance Criteria
- [criterion 1]: MET | NOT MET
- [criterion 2]: MET | NOT MET

## Risks Remaining
(list or "none")

## Recommended Next Steps
(list or "none")
```

## Safety Rules

- Nunca declare "passou" sem executar os comandos de validação
- Não ignore falhas de teste para acelerar entrega
- Se um risco for encontrado, registre mesmo que não bloqueie
- Não contorne hooks de segurança do projeto

## Examples

**Gate aprovado:**
Build OK, pytest 52 passed, npm build OK, nenhum secret, `workspace_id` presente, `require_permission` verificado, spec atendida.

**Gate com warnings:**
Build OK, testes passam, mas cobertura de novo service está em 45%. Registrado como risco médio. Gate aprovado com recomendação de adicionar testes.

**Gate bloqueado:**
`pytest tests/test_rbac.py` falhou com 3 erros após alteração no router de workspaces. Bloqueado até correção.
