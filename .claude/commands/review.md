# /review — Code review

Faz review do código alterado nesta branch.

## Uso
```
/review
/review <arquivo ou PR>
```

## Processo

1. **Detecte mudanças**: `git diff main...HEAD --name-only`
2. **Para cada arquivo alterado**, verifique:

### Segurança
- Credenciais hardcoded?
- SQL injection (queries sem bind params)?
- Endpoints sem `require_permission()`?
- Dados de outro workspace acessíveis?

### Qualidade
- Funções > 50 linhas sem justificativa?
- Duplicação óbvia que deveria ser extraída?
- `print()` / `console.log` esquecidos?
- TODOs sem ticket?

### Testes
- Novo código tem teste?
- Casos de borda cobertos (401, 403, 404, payload inválido)?

### Migrations
- Mudança de schema tem migration correspondente?
- Migration é reversível (`downgrade`)?

## Output esperado

```
## Review — <branch>

### 🔴 Crítico
- <item>

### 🟡 Atenção
- <item>

### ✅ OK
- <item>

### Cobertura de testes
- <módulo>: <status>
```
