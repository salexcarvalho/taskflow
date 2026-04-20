# FOCUS_MODE — Execução de Tarefas com Sessões

Data de referência: **2026-04-19**.

## 1) Estado Atual (Real)

Implementado:
- tela dedicada `/focus` no frontend
- criação/pausa/retomada/finalização/cancelamento de sessão
- persistência no backend (`focus_sessions`, `focus_session_events`)
- bloqueio de múltiplas sessões simultâneas por usuário
- alertas de 30 e 60 minutos no frontend
- sessão vinculada a `task_id` e `workspace_id`

Parcial:
- alertas de 30/60 min ainda não são disparados por worker backend (hoje são client-side)
- telemetria operacional de foco ainda básica

## 2) Regras Funcionais Aplicadas

- Uma sessão ativa (running) por usuário.
- Estados suportados: `running`, `paused`, `completed`, `cancelled`.
- `pause/resume` preserva `total_elapsed_seconds`.
- Sessão é validada por autorização de tarefa/workspace antes de iniciar.

## 3) Modelo de Dados

`focus_sessions`:
- `id`
- `workspace_id`
- `user_id`
- `task_id`
- `status`
- `started_at`
- `paused_at`
- `resumed_at`
- `ended_at`
- `total_elapsed_seconds`
- `last_alert_minute`
- `created_at`
- `updated_at`

`focus_session_events`:
- `id`
- `focus_session_id`
- `event_type`
- `event_at`
- `payload_json`

## 4) Endpoints Ativos

- `POST /focus/sessions`
- `POST /focus/sessions/{id}/pause`
- `POST /focus/sessions/{id}/resume`
- `POST /focus/sessions/{id}/finish`
- `POST /focus/sessions/{id}/cancel`
- `GET /focus/sessions/active`
- `GET /focus/sessions`

## 5) Backlog Recomendado

1. Mover alerta de 30/60 min para backend (job/worker) para reduzir dependência de aba aberta.
2. Expor endpoint agregado de produtividade por tarefa/dia/usuário.
3. Adicionar auditoria para ações críticas de sessão (cancelamento em massa, manipulação administrativa).
