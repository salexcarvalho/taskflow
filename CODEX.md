# CODEX.md

Guia operacional do projeto para Codex e agentes baseados em modelos OpenAI.

## Leitura inicial obrigatoria

1. `.ai/project.md`
2. `.ai/architecture.md`
3. `.ai/conventions.md`
4. `.ai/context.md`
5. `AGENTS.md`

## Como trabalhar neste repositorio

- Trate o sistema como um monolito modular com fronteiras claras entre backend, frontend, infra e documentacao.
- Comece sempre pela menor superficie que controla o comportamento pedido.
- Ao tocar backend, valide tenantizacao, RBAC e efeitos em auditoria/notificacoes.
- Ao tocar frontend, valide integracao com a camada de API e estados de autenticao/workspace.
- Ao tocar infraestrutura, confirme impacto em `docker-compose*.yml`, GitHub Actions e scripts operacionais.

## Roteamento recomendado

- Arquitetura e design: `agents/architecture-agent.md`
- Backend e APIs: `agents/backend-agent.md`
- Frontend e UX: `agents/frontend-agent.md`
- Banco e migrations: `agents/database-agent.md`
- Deploy, Docker e pipelines: `agents/devops-agent.md`
- Revisao de seguranca: `agents/security-agent.md`
- Qualidade e testes: `agents/qa-agent.md`
- Produto e escopo: `agents/product-agent.md`
- Documentacao: `agents/documentation-agent.md`

## Politicas locais

- Nao remova mudancas do usuario sem aprovacao.
- Nao execute `rm -rf`, `git reset --hard`, deploy, seed destrutivo ou migration sem confirmacao.
- Prefira comandos com `rtk` para reduzir ruido de saida.
- Use `specs/` para novas features e `results/` para registrar auditorias e verificacoes.

## Validacoes padrao

- Backend: `cd backend && rtk pytest`
- Frontend build: `cd frontend && rtk npm run build`
- Frontend unitario: `cd frontend && rtk vitest run`
- E2E: `cd frontend && rtk playwright test`
