# Contexto Persistente

## Como retomar trabalho neste repositorio

1. Leia `AGENTS.md`.
2. Leia `.ai/project.md`, `.ai/architecture.md` e `.ai/conventions.md`.
3. Consulte `CLAUDE.md` ou `CODEX.md` conforme o agente.
4. Se a demanda for funcional, procure primeiro em `specs/`.
5. Se houver continuidade operacional, veja `sessions/` e `results/`.

## Superficies de alta sensibilidade

- `backend/app/services/authorization_service.py`
- `backend/app/routers/`
- `backend/app/mcp/`
- `backend/app/services/ai_service.py`
- `backend/app/services/notification_service.py`
- `frontend/src/context/`
- `frontend/src/api/`
- `.github/workflows/`
- `docker-compose*.yml`

## Riscos atuais conhecidos

- Segredos e credenciais de desenvolvimento previsiveis em exemplos e compose.
- Billing e notificacoes ainda nao fecham o ciclo completo.
- A documentacao tecnica ativa foi consolidada em `docs/`; preserve links e rastreabilidade ao reorganizar.
- Refresh tokens ainda sao persistidos sem hash no banco.

## Regra de ouro

Nao trate a documentacao nova como substituicao cega do conhecimento existente. Use esta camada para organizar, indexar e dar entrada uniforme aos agentes.
