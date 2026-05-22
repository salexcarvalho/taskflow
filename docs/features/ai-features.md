# AI_FEATURES — IA Útil com OpenRouter

Data de referência: **2026-05-22** (auditoria — ver `docs/audits/2026-05-22-senior-audit.md` §5.4).

## 1) Estado Atual (Real, com evidência)

Implementado (em `backend/app/services/ai_service.py` e `backend/app/routers/ai.py`):
- provider padrão: **OpenRouter**
- health check e configuração (`/ai/health`, `/ai/config`)
- priorização local (`/ai/priorities/today`)
- detecção de tarefas travadas (`/ai/tasks/stuck`)
- próxima ação (`/ai/next-action`) com fallback local
- quebra de tarefas (`/ai/task-breakdown`) com fallback local
- orçamento por workspace (`/ai/budget`, `/ai/budget/limits`) — tabelas `workspace_ai_budgets`, `workspace_ai_usage_daily`
- logs de uso/custo/latência (`ai_usage_logs`, `/ai/usage`, observability)
- bloqueio por hard limit de orçamento
- **Cache persistente por `input_hash`** — migration `backend/migrations/versions/20260503_0017_ai_entitlements_requests_responses.py`, coberto por `backend/tests/test_ai_entitlements_cache.py`

Parcial:
- governança avançada por plano (`PlanAIEntitlement` em `backend/app/models/ai.py` + `ai_entitlement_service.py`) — gating em rotas existe; conectar enforcement completo (cobertura E2E) é P2
- redaction avançada de payload sensível antes do envio — pendente (P1.6 em `docs/planning/backlog.md`)

## 2) Princípios Mantidos

- heurística local primeiro (baixo custo)
- LLM entra quando agrega valor operacional real
- fallback em falha de provider
- custo controlado por workspace

## 3) Arquitetura IA Atual

Backend:
- `app/services/ai_service.py`
- `app/routers/ai.py`

Tabelas ativas:
- `ai_usage_logs`
- `ai_insights`
- `workspace_ai_budgets`
- `workspace_ai_usage_daily`

Env vars:
- `OPENROUTER_API_KEY`
- `OPENROUTER_BASE_URL`
- `OPENROUTER_DEFAULT_MODEL`

## 4) Endpoints Ativos

- `GET /ai/health`
- `GET /ai/config`
- `GET /ai/priorities/today`
- `GET /ai/tasks/stuck`
- `POST /ai/next-action`
- `POST /ai/task-breakdown`
- `GET /ai/budget`
- `POST /ai/budget/limits`
- `GET /ai/usage`
- `GET /ai/observability/errors`
- `GET /ai/observability/latency`

## 5) Backlog Recomendado

1. Implementar cache de respostas IA por `input_hash`.
2. Ligar IA a entitlements reais de plano (`free/pro/business`) com quotas.
3. Adicionar redaction e classificação de dados sensíveis antes de enviar ao provider.
4. Auditar mudanças de budget/modelo via `audit_logs`.
