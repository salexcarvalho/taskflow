# Pre-Task Hook

Objetivo: alinhar contexto antes de qualquer tarefa.

## Checklist

1. Ler `.ai/project.md`, `.ai/architecture.md` e `.ai/conventions.md`.
2. Identificar se a tarefa toca backend, frontend, infra, docs ou multiplas camadas.
3. Confirmar se ha risco de migration, seed destrutivo, deploy, reset ou alteracao de segredo.
4. Escolher a menor validacao que pode falsificar a hipotese de trabalho.
5. Registrar qual spec, prompt ou agente especializado sera usado.

## Se a tarefa for nova feature

- Criar ou atualizar um arquivo em `specs/features/` antes de expandir implementacao grande.

## Se a tarefa tocar seguranca

- Revisar auth, RBAC, `workspace_id`, entradas externas, webhooks e logs.
