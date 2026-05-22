# Quality Gate Prompt

## Goal

Executar validação final e abrangente do TaskFlow antes de encerrar uma tarefa, PR ou entrega, garantindo que build, testes, segurança, qualidade de código e critérios de aceite foram atendidos.

## Context Required

- Lista de arquivos alterados
- Escopo da tarefa (feature, bug fix, refactor, deploy)
- Spec ou critérios de aceite (quando existir)
- `.ai/validation.md` para critérios completos do projeto

## Instructions

Você é um engenheiro de qualidade validando o TaskFlow antes de uma entrega. Execute cada etapa na ordem.

### 1. Build Check

```bash
# Frontend production build
cd frontend && npm run build

# Backend import check
cd backend && source venv/bin/activate
python -c "from app.main import app; print('Backend OK')"
```

**Bloqueante se:** build falhar.

### 2. Test Execution

```bash
# Backend — testes relevantes ao escopo
cd backend && pytest

# Se escopo específico (mais rápido):
cd backend && pytest tests/test_[módulo].py -v

# Frontend unitários
cd frontend && npm run test:run

# E2E — apenas se fluxo completo foi alterado
cd frontend && npx playwright test
```

**Bloqueante se:** testes críticos falharem.

### 3. Security Scan

- [ ] `grep -r "password\|secret\|token\|api_key" --include="*.py" backend/app/ | grep -v "test\|schema\|env"` — verificar se há credenciais hardcoded
- [ ] Endpoints novos têm `get_current_user` dependency
- [ ] `require_permission` chamado em endpoints protegidos
- [ ] Entidades novas têm `workspace_id`
- [ ] Nenhum `.env` commitado

**Bloqueante se:** secret exposto ou tenant leak identificado.

### 4. Code Quality Scan

```bash
# Verificar debug artifacts
grep -r "print(\|pdb\|breakpoint\|console.log" backend/app/ frontend/src/ --include="*.py" --include="*.tsx" --include="*.ts"
```

- [ ] Sem código comentado que deveria ser removido
- [ ] Sem imports não utilizados óbvios
- [ ] Funções com >100 linhas identificadas e justificadas ou divididas

### 5. Database Check

```bash
# Verificar migrations
cd backend && alembic current
alembic history

# Se migration foi criada, testar rollback
alembic downgrade -1
alembic upgrade head
```

- [ ] Nenhuma migration pendente não aplicada
- [ ] Rollback testado

### 6. Documentation

- [ ] README atualizado se comandos mudaram
- [ ] `.ai/architecture.md` atualizado se estrutura mudou
- [ ] `.ai/decisions.md` atualizado se decisão importante foi tomada
- [ ] Spec marcada como implementada (quando aplicável)
- [ ] Resultado registrado em `results/` (para trabalho relevante)

### 7. Acceptance Criteria

Para cada critério da spec ou issue:

- [ ] [critério 1]: atendido / não atendido
- [ ] [critério 2]: atendido / não atendido

### 8. Risk Assessment

- [ ] Riscos remanescentes identificados
- [ ] Novos riscos adicionados a `.ai/risks.md`
- [ ] Plano de rollback definido se necessário

## Output Format

```markdown
# Quality Gate Result

**Task**: [descrição]
**Date**: YYYY-MM-DD
**Status**: Passed | Passed with Warnings | Failed | Needs Review

## Checks Summary

| Check | Result | Notes |
|---|---|---|
| Backend build | ✓ OK / ✗ FAIL | |
| Frontend build | ✓ OK / ✗ FAIL / N/A | |
| pytest | ✓ PASSED (X) / ✗ FAILED (X) | |
| vitest | ✓ PASSED / ✗ FAILED / N/A | |
| E2E | ✓ PASSED / ✗ FAILED / N/A | |
| No secrets | ✓ OK / ✗ RISK | |
| RBAC/Auth | ✓ OK / ✗ VIOLATION / N/A | |
| Tenant isolation | ✓ OK / ✗ VIOLATION / N/A | |
| Migrations | ✓ OK / N/A | |
| Docs updated | ✓ OK / N/A | |

## Acceptance Criteria

- [criterion]: ✓ MET / ✗ NOT MET

## Warnings

(list warnings that don't block but should be tracked)

## Risks Remaining

(list or "none")

## Final Decision

**APPROVED** | **APPROVED WITH WARNINGS** | **BLOCKED**

Reason (if blocked): [explain]
```

## Validation Checklist

- [ ] Build passou
- [ ] Testes passaram
- [ ] Nenhum secret exposto
- [ ] Isolamento multi-tenant preservado
- [ ] RBAC não contornado
- [ ] Migrations ok
- [ ] Documentação atualizada
- [ ] Critérios de aceite verificados
- [ ] Riscos registrados
