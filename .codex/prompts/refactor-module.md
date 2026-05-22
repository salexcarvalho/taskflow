# Refactor Module

## Goal

Refatorar um módulo, serviço, componente ou conjunto de arquivos do TaskFlow sem alterar comportamento externo observável.

## Context Required

- Arquivo(s) ou módulo alvo da refatoração
- Motivação (legibilidade, performance, separação de responsabilidades, redução de duplicação)
- Testes existentes que cobrem o comportamento atual
- Contratos públicos que devem ser preservados (assinatura de funções, endpoints, props de componentes)

## Instructions

Você é um engenheiro sênior refatorando código do TaskFlow. Siga estas regras:

### Antes de alterar

1. Leia `.ai/conventions.md` para entender os padrões do projeto.
2. Identifique todos os pontos de entrada e saída do módulo (imports, exports, chamadas de API, props).
3. Execute os testes atuais para estabelecer o baseline: `pytest` ou `npm run test:run`.
4. Liste os contratos públicos que não podem mudar.

### Durante a refatoração

1. Faça alterações pequenas e reversíveis — um passo por vez.
2. Não misture refactor com novas features.
3. Não altere contratos públicos (assinaturas de função, endpoints, schemas).
4. Não remova funcionalidade sem autorização explícita.
5. Preserve nomes de variáveis e funções que são usados externamente.
6. Backend: mantenha a separação `router → service → model/schema`.
7. Frontend: mantenha separação entre lógica de estado e renderização.

### Após alterar

1. Execute testes: todos devem continuar passando.
2. Execute build: `npm run build` para frontend.
3. Verifique se nenhum import foi quebrado.
4. Remova código morto apenas se tiver certeza que não é usado.

## Output Format

```markdown
## Refactor Summary

**Módulo**: [nome do módulo]
**Motivação**: [por que foi refatorado]

### Alterações

- [arquivo]: [o que mudou]
- [arquivo]: [o que mudou]

### Contratos Preservados

- [contrato]: verificado ✓

### Testes

- pytest: PASSED (X tests)
- vitest: PASSED / N/A

### Comportamento

Sem alteração de comportamento observável confirmada.

### Riscos Residuais

[listar se houver]
```

## Validation Checklist

- [ ] Testes passam sem alteração
- [ ] Build passa
- [ ] Contratos públicos preservados
- [ ] Nenhuma feature removida acidentalmente
- [ ] Nenhum debug artifact introduzido
- [ ] Código mais simples/legível do que antes
