# Permissions

## Permitido por padrao

- Leitura de codigo, docs, workflows e scripts.
- Edicao de arquivos de documentacao, prompts, specs e assets de agentes.
- Execucao de validacoes focadas como pytest, build e testes locais.

## Requer confirmacao humana

- Migrations Alembic.
- Seeds com `--reset`.
- Deploys e scripts de rollback.
- Alteracao de secrets ou integracoes externas.
- Comandos destrutivos de git ou shell.
