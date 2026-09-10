# Test Check Hook

## Objective

Verificar o estado dos testes antes de encerrar qualquer tarefa que altere lógica de negócio, endpoints, modelos, serviços ou componentes de UI.

## Checklist

### Backend Tests

- [ ] `pytest` executado sem erros
- [ ] Testes do módulo afetado passam especificamente
- [ ] Novo código tem pelo menos um teste unitário
- [ ] Cenário de erro/falha coberto
- [ ] Teste de RBAC/permissão incluído quando endpoint novo foi criado
- [ ] Teste de isolamento de tenant incluído quando entidade nova foi criada

### Frontend Tests

- [ ] `npm run test:run` (Vitest) passa sem erros
- [ ] Componentes novos têm teste básico de renderização
- [ ] Formulários têm testes de validação

### E2E Tests

- [ ] `npx playwright test` executado quando fluxo completo foi alterado
- [ ] Fluxos críticos cobertos (login, workspace, tarefas)

### Regression Coverage

- [ ] Nenhum teste existente quebrado pela alteração
- [ ] Bug corrigido tem teste de regressão correspondente
- [ ] Migrations revertidas não quebram testes existentes

### Coverage

- [ ] Cobertura de novo código verificada (`pytest --cov`)
- [ ] Meta recomendada: ≥ 70% para código novo crítico

## Blocking Conditions

Tarefa deve ser bloqueada se:

- Testes existentes quebraram e não há justificativa
- Endpoint novo sem nenhum teste
- Tenant leak reproduzível em teste sem correção
- Testes desabilitados para "passar o build"

## Required Output

```
Test Check:
- pytest: PASSED (X tests) | FAILED (X failures) | NOT RUN
- vitest: PASSED | FAILED | NOT RUN | N/A
- playwright: PASSED | FAILED | NOT RUN | N/A
- New code tested: YES | PARTIAL | NO
- Regression: NO REGRESSIONS | X REGRESSIONS FOUND

Blocking: YES | NO
Notes: (any relevant observation)
```
