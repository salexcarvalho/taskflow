# Convencoes

## Nomenclatura

- Backend Python: arquivos em `snake_case`, services por dominio, routers por recurso, schemas por agregado.
- Frontend React: componentes e paginas em `PascalCase`, utilitarios em `camelCase` ou `lowerCamelCase` por modulo.
- Docs tecnicas ativas: preferir `docs/` com nomes em minusculas e kebab-case, por exemplo `docs/development/docker-deployment.md`.
- Estrutura nova de agentes: nomes em minusculas e caminho sem ambiguidade, por exemplo `agents/backend-agent.md` e `prompts/code-review.md`.

## Convencoes de arquitetura

- Toda entidade core deve respeitar `workspace_id`.
- Permissao e autorizacao sempre no backend; frontend apenas consome introspeccao e estados.
- Mantenha a separacao router -> service -> model/schema.
- Nao propague regra de negocio para componentes de UI.

## Convencoes de mudanca

- Prefira mudancas pequenas e reversiveis.
- Antes de editar, identifique o ponto que realmente decide o comportamento.
- Depois da primeira edicao, execute a validacao mais estreita possivel.
- Atualize docs, specs ou prompts quando a decisao de produto/arquitetura mudar.

## Convencoes de validacao

- Backend: pytest focado no arquivo ou dominio afetado.
- Frontend: build, teste unitario e E2E apenas quando o escopo exigir.
- Infra/docs: validar sintaxe e estrutura; nao alegar sucesso sem checagem objetiva.

## Guardrails operacionais

- Confirmacao humana antes de migrations, deploy, resets, seeds destrutivos e alteracoes de secrets.
- Nunca exponha tokens, chaves privadas ou segredos em prompts, specs ou resultados.
