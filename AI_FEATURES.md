# AI_FEATURES — IA Útil com OpenRouter

Data de referência: **2026-04-19**.

## 1) Estado Atual (Real)

Implementado:
- provider padrão: **OpenRouter**
- health check e configuração (`/ai/health`, `/ai/config`)
- priorização local (`/ai/priorities/today`)
- detecção de tarefas travadas (`/ai/tasks/stuck`)
- próxima ação (`/ai/next-action`) com fallback local
- quebra de tarefas (`/ai/task-breakdown`) com fallback local
- orçamento por workspace (`/ai/budget`, `/ai/budget/limits`)
- logs de uso/custo/latência (`ai_usage_logs`, `/ai/usage`, observability)
- bloqueio por hard limit de orçamento

Parcial:
- governança avançada por plano (feature entitlement de IA) ainda não conectada ponta a ponta
- redaction avançada de payload sensível ainda não consolidada
- cache persistente por `input_hash` ainda não implementado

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
