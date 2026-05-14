# /fix — Corrigir bug

Diagnostica e corrige um bug no TaskFlow.

## Uso
```
/fix <descrição do bug ou erro>
```

## Processo

1. **Reproduza** — identifique o arquivo, função e linha do problema
2. **Trace a causa raiz** — não corrija sintoma, corrija causa
3. **Corrija cirurgicamente** — edite apenas o necessário
4. **Valide**:
   - Backend: `cd backend && pytest tests/test_<módulo>.py -v`
   - Frontend: verifique no browser se possível
5. **Verifique regressão** — rode suite completa se a mudança for em código crítico

## Áreas críticas (extra cuidado)

- `authorization_service.py` — RBAC; quebrar isso compromete segurança
- `auth_service.py` — tokens JWT; teste login + refresh após qualquer mudança
- `database.py` / migrations — sempre revise SQL gerado pelo Alembic
- `main.py` lifespan — worker de notificações inicia aqui

## Comandos úteis

```bash
# Backend
cd backend && source .venv/bin/activate
pytest tests/ -v --tb=short
pytest tests/test_<módulo>.py::test_<função> -v

# Logs do servidor
uvicorn app.main:app --reload  # observar traceback

# Frontend
cd frontend && npm run dev
```
