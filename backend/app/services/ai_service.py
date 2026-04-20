import hashlib
import json
import os
import time
from datetime import datetime, timedelta
from typing import Optional

import httpx
from sqlalchemy.orm import Session

from app.models.ai import (
    AIInsight,
    AIUsageLog,
    WorkspaceAIBudget,
    WorkspaceAIUsageDaily,
)
from app.models.task import Task

OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY")
OPENROUTER_BASE_URL = os.getenv("OPENROUTER_BASE_URL", "https://openrouter.ai/api/v1")
OPENROUTER_DEFAULT_MODEL = os.getenv(
    "OPENROUTER_DEFAULT_MODEL", "google/gemini-2.0-flash-exp-1219"
)


def _hash_input(data: dict) -> str:
    serialized = json.dumps(data, sort_keys=True)
    return hashlib.sha256(serialized.encode()).hexdigest()[:16]


def _estimate_cost(prompt_tokens: int, completion_tokens: int, model: str) -> float:
    pricing = {
        "google/gemini-2.0-flash-exp-1219": (0.0, 0.0),
    }
    prompt_price, completion_price = pricing.get(model, (0.0, 0.0))
    return (prompt_tokens * prompt_price / 1_000_000) + (
        completion_tokens * completion_price / 1_000_000
    )


def _safe_json_loads(content: str):
    try:
        return json.loads(content)
    except Exception:
        return None


def _normalize_next_actions(payload) -> list[dict]:
    if isinstance(payload, dict):
        candidate = payload.get("next_actions")
        if isinstance(candidate, list):
            return [item for item in candidate if isinstance(item, dict)]
    if isinstance(payload, list):
        return [item for item in payload if isinstance(item, dict)]
    return []


def _normalize_subtasks(payload) -> list[dict]:
    if isinstance(payload, dict):
        candidate = payload.get("subtasks")
        if isinstance(candidate, list):
            return [item for item in candidate if isinstance(item, dict)]
    if isinstance(payload, list):
        return [item for item in payload if isinstance(item, dict)]
    return []


def _register_daily_usage(
    db: Session,
    workspace_id: int,
    prompt_tokens: int,
    completion_tokens: int,
    estimated_cost_usd: float,
):
    today = datetime.utcnow().strftime("%Y-%m-%d")
    usage = (
        db.query(WorkspaceAIUsageDaily)
        .filter(
            WorkspaceAIUsageDaily.workspace_id == workspace_id,
            WorkspaceAIUsageDaily.date == today,
        )
        .first()
    )

    total_tokens = (prompt_tokens or 0) + (completion_tokens or 0)
    if not usage:
        usage = WorkspaceAIUsageDaily(
            workspace_id=workspace_id,
            date=today,
            total_requests=1,
            total_tokens=total_tokens,
            estimated_cost_usd=estimated_cost_usd or 0.0,
        )
        db.add(usage)
        return

    usage.total_requests += 1
    usage.total_tokens += total_tokens
    usage.estimated_cost_usd += estimated_cost_usd or 0.0


def check_ai_health() -> dict:
    if not OPENROUTER_API_KEY:
        return {"status": "not_configured", "provider": "openrouter", "model": None}

    start = time.time()
    try:
        with httpx.Client(timeout=10.0) as client:
            response = client.get(
                f"{OPENROUTER_BASE_URL}/models",
                headers={"Authorization": f"Bearer {OPENROUTER_API_KEY}"},
            )
            latency = int((time.time() - start) * 1000)
            if response.status_code == 200:
                return {
                    "status": "healthy",
                    "provider": "openrouter",
                    "model": OPENROUTER_DEFAULT_MODEL,
                    "latency_ms": latency,
                }
            return {
                "status": "error",
                "provider": "openrouter",
                "model": None,
                "error": response.text,
            }
    except Exception as exc:
        return {
            "status": "error",
            "provider": "openrouter",
            "model": None,
            "error": str(exc),
        }


def call_openrouter(
    system_prompt: str,
    user_prompt: str,
    feature: str,
    workspace_id: int,
    user_id: Optional[int] = None,
) -> dict:
    if not OPENROUTER_API_KEY:
        return {"error": "OpenRouter não configurado", "fallback": True}

    input_hash = _hash_input({"system": system_prompt, "user": user_prompt})

    start = time.time()
    try:
        with httpx.Client(timeout=30.0) as client:
            response = client.post(
                f"{OPENROUTER_BASE_URL}/chat/completions",
                headers={
                    "Authorization": f"Bearer {OPENROUTER_API_KEY}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": OPENROUTER_DEFAULT_MODEL,
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                },
            )
            latency = int((time.time() - start) * 1000)

            if response.status_code != 200:
                return {
                    "error": response.text,
                    "fallback": True,
                    "latency_ms": latency,
                    "input_hash": input_hash,
                }

            data = response.json()
            content = data["choices"][0]["message"]["content"]
            usage = data.get("usage", {})
            prompt_tokens = usage.get("prompt_tokens", 0)
            completion_tokens = usage.get("completion_tokens", 0)
            cost = _estimate_cost(
                prompt_tokens, completion_tokens, OPENROUTER_DEFAULT_MODEL
            )

            return {
                "content": content,
                "prompt_tokens": prompt_tokens,
                "completion_tokens": completion_tokens,
                "estimated_cost_usd": cost,
                "latency_ms": latency,
                "input_hash": input_hash,
            }
    except Exception as exc:
        latency = int((time.time() - start) * 1000)
        return {"error": str(exc), "fallback": True, "latency_ms": latency, "input_hash": input_hash}


def log_ai_usage(
    db: Session,
    workspace_id: int,
    feature: str,
    provider: str,
    model: str,
    prompt_tokens: Optional[int] = None,
    completion_tokens: Optional[int] = None,
    estimated_cost_usd: Optional[float] = None,
    latency_ms: Optional[int] = None,
    status: str = "success",
    error_message: Optional[str] = None,
    user_id: Optional[int] = None,
):
    log = AIUsageLog(
        workspace_id=workspace_id,
        user_id=user_id,
        feature=feature,
        provider=provider,
        model=model,
        prompt_tokens=prompt_tokens,
        completion_tokens=completion_tokens,
        estimated_cost_usd=estimated_cost_usd,
        latency_ms=latency_ms,
        status=status,
        error_message=error_message,
    )
    db.add(log)

    if status == "success":
        _register_daily_usage(
            db,
            workspace_id,
            prompt_tokens or 0,
            completion_tokens or 0,
            estimated_cost_usd or 0.0,
        )

    db.commit()


def _is_hard_limit_reached(db: Session, workspace_id: int) -> bool:
    budget = get_workspace_budget(db, workspace_id)
    return bool(budget.get("hard_limit_reached", False))


def get_priorities_today(
    db: Session,
    workspace_id: int,
    user_id: Optional[int] = None,
) -> list:
    query = db.query(Task).filter(
        Task.workspace_id == workspace_id,
        Task.status.in_(["open", "in_progress"]),
        Task.deleted_at.is_(None),
    )

    if user_id:
        query = query.filter(Task.assignee_id == user_id)
    else:
        query = query.filter(Task.assignee_id.isnot(None))

    tasks = query.order_by(Task.created_at.asc()).limit(10).all()

    results = []
    for task in tasks:
        score = 0.0
        if task.priority == "urgent":
            score = 1.0
        elif task.priority == "critical":
            score = 1.0
        elif task.priority == "high":
            score = 0.75
        elif task.priority == "medium":
            score = 0.5
        elif task.priority == "low":
            score = 0.25

        days_until_due = None
        if task.due_date:
            days_until_due = (task.due_date - datetime.utcnow().date()).days
            if days_until_due < 0:
                score += 0.5
            elif days_until_due <= 2:
                score += 0.25

        insight = AIInsight(
            workspace_id=workspace_id,
            task_id=task.id,
            user_id=task.assignee_id,
            insight_type="priority_score",
            score=score,
            payload_json={
                "priority": task.priority,
                "due_days": days_until_due,
            },
            source="local",
            confidence=0.8,
        )
        db.add(insight)

        results.append(
            {
                "task_id": task.id,
                "title": task.title,
                "priority_score": score,
                "reason": f"Prioridade {task.priority}"
                + (f", vencimento em {task.due_date}" if task.due_date else ""),
                "insight_type": "priority_score",
            }
        )

    db.commit()
    return results


def get_stuck_tasks(
    db: Session,
    workspace_id: int,
    days_without_update: int = 7,
) -> list:
    cutoff = datetime.utcnow() - timedelta(days=days_without_update)

    tasks = (
        db.query(Task)
        .filter(
            Task.workspace_id == workspace_id,
            Task.status.in_(["open", "in_progress"]),
            Task.updated_at < cutoff,
            Task.deleted_at.is_(None),
        )
        .all()
    )

    results = []
    for task in tasks:
        insight = AIInsight(
            workspace_id=workspace_id,
            task_id=task.id,
            insight_type="stuck_detection",
            score=1.0,
            payload_json={"days_without_update": days_without_update},
            source="local",
            confidence=0.9,
        )
        db.add(insight)

        results.append(
            {
                "task_id": task.id,
                "title": task.title,
                "days_without_update": days_without_update,
                "recommendation": "Considere priorizar, quebrar em partes menores ou reatribuir.",
            }
        )

    db.commit()
    return results


def _fallback_next_actions(task_title: str) -> list[dict]:
    return [
        {
            "description": f"Revisar contexto da tarefa '{task_title}'",
            "estimated_minutes": 15,
            "priority": "medium",
        }
    ]


def _fallback_subtasks(title: str, objective: str) -> list[dict]:
    return [
        {
            "title": f"Executar: {title}",
            "description": objective,
            "estimated_minutes": 60,
        }
    ]


def generate_next_action(
    db: Session,
    workspace_id: int,
    task_id: int,
    user_id: Optional[int] = None,
) -> dict:
    task = (
        db.query(Task)
        .filter(
            Task.id == task_id,
            Task.workspace_id == workspace_id,
            Task.deleted_at.is_(None),
        )
        .first()
    )
    if not task:
        return {"error": "Tarefa não encontrada"}

    if _is_hard_limit_reached(db, workspace_id):
        log_ai_usage(
            db,
            workspace_id=workspace_id,
            feature="next_action",
            provider="openrouter",
            model=OPENROUTER_DEFAULT_MODEL,
            status="blocked_budget",
            error_message="Hard limit de orçamento atingido",
            user_id=user_id,
        )
        return {"next_actions": _fallback_next_actions(task.title)}

    system_prompt = (
        "Você é um assistente de produtividade. Sugira próximas ações objetivas em JSON. "
        "Formato obrigatório: {\"next_actions\":[{\"description\":\"...\",\"estimated_minutes\":30,\"priority\":\"high|medium|low\"}]}"
    )
    user_prompt = (
        f"Tarefa: {task.title}\n"
        f"Descrição: {task.description or 'Sem descrição'}\n"
        f"Status: {task.status}\n"
        f"Prioridade: {task.priority}"
    )

    result = call_openrouter(system_prompt, user_prompt, "next_action", workspace_id, user_id)

    if result.get("fallback"):
        log_ai_usage(
            db,
            workspace_id=workspace_id,
            feature="next_action",
            provider="openrouter",
            model=OPENROUTER_DEFAULT_MODEL,
            prompt_tokens=result.get("prompt_tokens"),
            completion_tokens=result.get("completion_tokens"),
            estimated_cost_usd=result.get("estimated_cost_usd"),
            latency_ms=result.get("latency_ms"),
            status="error",
            error_message=result.get("error", "fallback"),
            user_id=user_id,
        )
        return {"next_actions": _fallback_next_actions(task.title)}

    payload = _safe_json_loads(result.get("content", ""))
    actions = _normalize_next_actions(payload)
    if not actions:
        actions = _fallback_next_actions(task.title)

    log_ai_usage(
        db,
        workspace_id=workspace_id,
        feature="next_action",
        provider="openrouter",
        model=OPENROUTER_DEFAULT_MODEL,
        prompt_tokens=result.get("prompt_tokens"),
        completion_tokens=result.get("completion_tokens"),
        estimated_cost_usd=result.get("estimated_cost_usd"),
        latency_ms=result.get("latency_ms"),
        status="success",
        user_id=user_id,
    )

    return {"next_actions": actions}


def generate_task_breakdown(
    db: Session,
    workspace_id: int,
    title: str,
    objective: str,
    user_id: Optional[int] = None,
) -> dict:
    if _is_hard_limit_reached(db, workspace_id):
        log_ai_usage(
            db,
            workspace_id=workspace_id,
            feature="task_breakdown",
            provider="openrouter",
            model=OPENROUTER_DEFAULT_MODEL,
            status="blocked_budget",
            error_message="Hard limit de orçamento atingido",
            user_id=user_id,
        )
        return {"subtasks": _fallback_subtasks(title, objective)}

    system_prompt = (
        "Você é um assistente de produtividade. Quebre uma tarefa grande em subtarefas acionáveis. "
        "Formato obrigatório: {\"subtasks\":[{\"title\":\"...\",\"description\":\"...\",\"estimated_minutes\":30}]}"
    )
    user_prompt = f"Objetivo: {objective}\nTarefa: {title}"

    result = call_openrouter(system_prompt, user_prompt, "task_breakdown", workspace_id, user_id)

    if result.get("fallback"):
        log_ai_usage(
            db,
            workspace_id=workspace_id,
            feature="task_breakdown",
            provider="openrouter",
            model=OPENROUTER_DEFAULT_MODEL,
            prompt_tokens=result.get("prompt_tokens"),
            completion_tokens=result.get("completion_tokens"),
            estimated_cost_usd=result.get("estimated_cost_usd"),
            latency_ms=result.get("latency_ms"),
            status="error",
            error_message=result.get("error", "fallback"),
            user_id=user_id,
        )
        return {"subtasks": _fallback_subtasks(title, objective)}

    payload = _safe_json_loads(result.get("content", ""))
    subtasks = _normalize_subtasks(payload)
    if not subtasks:
        subtasks = _fallback_subtasks(title, objective)

    log_ai_usage(
        db,
        workspace_id=workspace_id,
        feature="task_breakdown",
        provider="openrouter",
        model=OPENROUTER_DEFAULT_MODEL,
        prompt_tokens=result.get("prompt_tokens"),
        completion_tokens=result.get("completion_tokens"),
        estimated_cost_usd=result.get("estimated_cost_usd"),
        latency_ms=result.get("latency_ms"),
        status="success",
        user_id=user_id,
    )

    return {"subtasks": subtasks}


def get_workspace_budget(db: Session, workspace_id: int) -> dict:
    budget = (
        db.query(WorkspaceAIBudget)
        .filter(WorkspaceAIBudget.workspace_id == workspace_id)
        .first()
    )
    if not budget:
        return {
            "workspace_id": workspace_id,
            "daily_limit_usd": 10.0,
            "monthly_limit_usd": 100.0,
            "daily_spent_usd": 0.0,
            "monthly_spent_usd": 0.0,
            "daily_remaining_usd": 10.0,
            "monthly_remaining_usd": 100.0,
            "soft_limit_reached": False,
            "hard_limit_reached": False,
        }

    today = datetime.utcnow().strftime("%Y-%m-%d")
    daily_usage = (
        db.query(WorkspaceAIUsageDaily)
        .filter(
            WorkspaceAIUsageDaily.workspace_id == workspace_id,
            WorkspaceAIUsageDaily.date == today,
        )
        .first()
    )

    month_start = (datetime.utcnow() - timedelta(days=30)).strftime("%Y-%m-%d")
    monthly_usages = (
        db.query(WorkspaceAIUsageDaily)
        .filter(
            WorkspaceAIUsageDaily.workspace_id == workspace_id,
            WorkspaceAIUsageDaily.date >= month_start,
        )
        .all()
    )
    monthly_spent = float(sum(u.estimated_cost_usd or 0.0 for u in monthly_usages))

    daily_spent = float(daily_usage.estimated_cost_usd if daily_usage else 0.0)

    soft_limit = budget.daily_limit_usd * (budget.soft_limit_percent / 100)
    hard_limit = budget.daily_limit_usd * (budget.hard_limit_percent / 100)

    return {
        "workspace_id": workspace_id,
        "daily_limit_usd": budget.daily_limit_usd,
        "monthly_limit_usd": budget.monthly_limit_usd,
        "daily_spent_usd": daily_spent,
        "monthly_spent_usd": monthly_spent,
        "daily_remaining_usd": max(0.0, budget.daily_limit_usd - daily_spent),
        "monthly_remaining_usd": max(0.0, budget.monthly_limit_usd - monthly_spent),
        "soft_limit_reached": daily_spent >= soft_limit,
        "hard_limit_reached": daily_spent >= hard_limit,
    }


def update_budget(
    db: Session,
    workspace_id: int,
    daily_limit_usd: Optional[float] = None,
    monthly_limit_usd: Optional[float] = None,
    soft_limit_percent: Optional[int] = None,
    hard_limit_percent: Optional[int] = None,
) -> dict:
    budget = (
        db.query(WorkspaceAIBudget)
        .filter(WorkspaceAIBudget.workspace_id == workspace_id)
        .first()
    )

    if not budget:
        budget = WorkspaceAIBudget(
            workspace_id=workspace_id,
            daily_limit_usd=daily_limit_usd or 10.0,
            monthly_limit_usd=monthly_limit_usd or 100.0,
            soft_limit_percent=soft_limit_percent or 80,
            hard_limit_percent=hard_limit_percent or 100,
        )
        db.add(budget)
    else:
        if daily_limit_usd is not None:
            budget.daily_limit_usd = daily_limit_usd
        if monthly_limit_usd is not None:
            budget.monthly_limit_usd = monthly_limit_usd
        if soft_limit_percent is not None:
            budget.soft_limit_percent = soft_limit_percent
        if hard_limit_percent is not None:
            budget.hard_limit_percent = hard_limit_percent

    db.commit()
    db.refresh(budget)
    return {"workspace_id": workspace_id, "updated": True}
