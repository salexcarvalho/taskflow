# Routing

## Quando usar cada skill

- `architecture-review`: mudancas de estrutura, fronteiras ou risco sistemico.
- `code-review`: review de diff, PR ou regressao.
- `refactor-service`: reorganizacao de services, routers ou API client.
- `test-generation`: criar cobertura para bugfix ou feature.
- `generate-feature`: implementacao orientada por spec.
- `api-review`: contratos REST, schemas, auth e integrações.
- `deployment-review`: Docker, CI/CD, VPS, Sonar e rollout.

## Quando usar agentes especializados

Use `agents/` quando a tarefa tiver fronteira dominante clara: backend, frontend, banco, seguranca, QA, produto, docs ou arquitetura.
