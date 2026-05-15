# Policies

## Politicas locais

- Preservar auth, RBAC e tenantizacao como invariantes do produto.
- Nao alterar codigo de aplicacao so para satisfazer scaffolding de agentes.
- Nao introduzir segredos, credenciais ou dados sensiveis em arquivos versionados.
- Nao executar deploy, migration, reset de base ou seed destrutivo sem confirmacao.
- Validar a menor superficie possivel antes de alegar conclusao.

## Politicas de documentacao

- `.ai/` e `docs/` sao a camada padronizada nova.
- Docs legadas da raiz continuam sendo referencia tecnica valida ate consolidacao completa.
