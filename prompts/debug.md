Investigue o bug sem assumir a causa. Formule uma hipotese falsificavel, encontre o ponto controlador do comportamento, corrija a causa raiz, valide com o teste mais estreito possivel e registre a lacuna restante se nao houver cobertura automatizada.
# Debug Prompt

Investigue o problema partindo do menor ponto que realmente controla o comportamento observado.

## Passos

1. Reproduza ou confirme o sintoma.
2. Localize a camada decisora (`router`, `service`, componente, script ou config).
3. Levante hipoteses pequenas e falsificaveis.
4. Valide com o menor teste, build ou comando possivel.
5. Registre causa raiz, correcao e risco residual.
