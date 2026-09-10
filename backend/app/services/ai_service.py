import hashlib
import json
import os
import time
from datetime import datetime, timedelta
from typing import Optional

import httpx
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.ai import (
    AIProvider,
    AIInsight,
    AIUsageLog,
    WorkspaceAIBudget,
    WorkspaceAIUsageDaily,
)
from app.models.task import Task
from app.services.ai_entitlement_service import (
    complete_ai_request,
    enforce_ai_entitlement_or_raise,
    ensure_ai_feature_enabled_or_raise,
    get_cached_response,
    record_ai_request,
    record_cached_hit,
)

OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY")
OPENROUTER_BASE_URL = os.getenv("OPENROUTER_BASE_URL", "https://openrouter.ai/api/v1")
OPENROUTER_DEFAULT_MODEL = os.getenv(
    "OPENROUTER_DEFAULT_MODEL", "google/gemini-2.0-flash-exp-1219"
)
OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
OLLAMA_DEFAULT_MODEL = os.getenv("OLLAMA_DEFAULT_MODEL", "llama3.2")

DEFAULT_AI_PROVIDER = "openrouter"


def _hash_input(payload: dict) -> str:
    serialized = json.dumps(payload, sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(serialized.encode("utf-8")).hexdigest()


def _estimate_cost(
    prompt_tokens: Optional[int],
    completion_tokens: Optional[int],
    model: Optional[str],
) -> float:
    normalized_model = str(model or "").lower()
    if ":free" in normalized_model:
        return 0.0

    prompt_rate = 0.000002
    completion_rate = 0.000004

    total = (prompt_tokens or 0) * prompt_rate + (completion_tokens or 0) * completion_rate
    return round(total, 6)


def _safe_json_loads(value: Optional[str]) -> dict:
    if not value:
        return {}

    raw = str(value).strip()
    if raw.startswith("```"):
        raw = raw.strip("`")
        if raw.startswith("json"):
            raw = raw[4:].strip()

    try:
        payload = json.loads(raw)
        return payload if isinstance(payload, dict) else {}
    except json.JSONDecodeError:
        start = raw.find("{")
        end = raw.rfind("}")
        if start == -1 or end == -1 or end <= start:
            return {}
        try:
            payload = json.loads(raw[start : end + 1])
            return payload if isinstance(payload, dict) else {}
        except json.JSONDecodeError:
            return {}


def _normalize_next_actions(payload: Optional[dict]) -> list[dict]:
    items = payload.get("next_actions") if isinstance(payload, dict) else None
    if not isinstance(items, list):
        return []

    actions = []
    for item in items:
        if not isinstance(item, dict):
            continue
        description = str(item.get("description") or "").strip()
        if not description:
            continue
        try:
            estimated_minutes = int(item.get("estimated_minutes") or 15)
        except (TypeError, ValueError):
            estimated_minutes = 15
        priority = str(item.get("priority") or "medium").strip().lower()
        if priority not in {"high", "medium", "low"}:
            priority = "medium"
        actions.append(
            {
                "description": description,
                "estimated_minutes": max(5, estimated_minutes),
                "priority": priority,
            }
        )
    return actions


def _normalize_subtasks(payload: Optional[dict]) -> list[dict]:
    items = payload.get("subtasks") if isinstance(payload, dict) else None
    if not isinstance(items, list):
        return []

    subtasks = []
    for item in items:
        if not isinstance(item, dict):
            continue
        title = str(item.get("title") or "").strip()
        if not title:
            continue
        description = str(item.get("description") or "").strip()
        try:
            estimated_minutes = int(item.get("estimated_minutes") or 30)
        except (TypeError, ValueError):
            estimated_minutes = 30
        subtasks.append(
            {
                "title": title,
                "description": description,
                "estimated_minutes": max(5, estimated_minutes),
            }
        )
    return subtasks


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

    if not usage:
        usage = WorkspaceAIUsageDaily(
            workspace_id=workspace_id,
            date=today,
            total_requests=0,
            total_tokens=0,
            estimated_cost_usd=0.0,
        )
        db.add(usage)

    usage.total_requests = int(usage.total_requests or 0) + 1
    usage.total_tokens = int(usage.total_tokens or 0) + int(prompt_tokens or 0) + int(completion_tokens or 0)
    usage.estimated_cost_usd = float(usage.estimated_cost_usd or 0.0) + float(estimated_cost_usd or 0.0)


def _normalize_provider_name(value: Optional[str]) -> str:
    normalized = str(value or DEFAULT_AI_PROVIDER).strip().lower()
    if normalized not in {"openrouter", "ollama"}:
        return DEFAULT_AI_PROVIDER
    return normalized


def _mask_api_key(value: Optional[str]) -> Optional[str]:
    if not value:
        return None
    if len(value) <= 8:
        return "*" * len(value)
    return f"{value[:4]}{'*' * (len(value) - 8)}{value[-4:]}"


def _provider_requires_api_key(provider: str) -> bool:
    return _normalize_provider_name(provider) == "openrouter"


def _build_ollama_url(base_url: Optional[str], path: str) -> str:
    root = str(base_url or OLLAMA_BASE_URL).rstrip("/")
    if root.endswith("/api"):
        return f"{root}{path}"
    return f"{root}/api{path}"


def _default_provider_config(provider: Optional[str] = None) -> dict:
    normalized_provider = _normalize_provider_name(provider)
    if normalized_provider == "ollama":
        return {
            "provider": "ollama",
            "base_url": OLLAMA_BASE_URL,
            "default_model": OLLAMA_DEFAULT_MODEL,
            "enabled": True,
            "api_key": None,
        }

    return {
        "provider": "openrouter",
        "base_url": OPENROUTER_BASE_URL,
        "default_model": OPENROUTER_DEFAULT_MODEL,
        "enabled": True,
        "api_key": OPENROUTER_API_KEY,
    }


def get_ai_provider_config(db: Optional[Session] = None) -> dict:
    row = None
    if db is not None:
        row = (
            db.query(AIProvider)
            .filter(AIProvider.enabled == 1)
            .order_by(AIProvider.id.desc())
            .first()
        )

    if not row:
        config = _default_provider_config()
    else:
        provider = _normalize_provider_name(row.name)
        defaults = _default_provider_config(provider)
        config = {
            "provider": provider,
            "base_url": row.base_url or defaults["base_url"],
            "default_model": row.default_model or defaults["default_model"],
            "enabled": bool(row.enabled),
            "api_key": row.api_key or defaults.get("api_key"),
        }

    config["requires_api_key"] = _provider_requires_api_key(config["provider"])
    config["has_api_key"] = bool(config.get("api_key"))
    config["masked_api_key"] = _mask_api_key(config.get("api_key"))
    config["configured"] = bool(config["enabled"] and (config["has_api_key"] or not config["requires_api_key"]))
    return config


def update_ai_provider_config(
    db: Session,
    provider: str,
    base_url: str,
    default_model: Optional[str],
    *,
    enabled: bool = True,
    api_key: Optional[str] = None,
    api_key_was_provided: bool = False,
) -> dict:
    normalized_provider = _normalize_provider_name(provider)
    defaults = _default_provider_config(normalized_provider)
    clean_base_url = str(base_url or defaults["base_url"]).strip()
    clean_model = str(default_model or defaults["default_model"]).strip()

    provider_row = db.query(AIProvider).filter(AIProvider.name == normalized_provider).first()
    if not provider_row:
        provider_row = AIProvider(name=normalized_provider, base_url=clean_base_url)
        db.add(provider_row)

    provider_row.base_url = clean_base_url
    provider_row.default_model = clean_model or None
    provider_row.enabled = 1 if enabled else 0

    if api_key_was_provided:
        provider_row.api_key = str(api_key or "").strip() or None

    if normalized_provider == "ollama":
        provider_row.api_key = None

    db.query(AIProvider).filter(AIProvider.name != normalized_provider).update({"enabled": 0})
    db.commit()
    return get_ai_provider_config(db)


def check_ai_health(db: Optional[Session] = None) -> dict:
    config = get_ai_provider_config(db)
    provider = config["provider"]
    model = config.get("default_model")

    if not config.get("configured"):
        return {"status": "not_configured", "provider": provider, "model": model}

    start = time.time()
    try:
        with httpx.Client(timeout=10.0) as client:
            if provider == "ollama":
                response = client.post(
                    _build_ollama_url(config.get("base_url"), "/chat"),
                    json={
                        "model": model,
                        "messages": [
                            {"role": "system", "content": "Health check"},
                            {"role": "user", "content": "Responda apenas OK"},
                        ],
                        "stream": False,
                    },
                )
            else:
                response = client.get(
                    f"{str(config.get('base_url') or OPENROUTER_BASE_URL).rstrip('/')}/models",
                    headers={"Authorization": f"Bearer {config.get('api_key')}"},
                )

            latency = int((time.time() - start) * 1000)
            if response.status_code == 200:
                return {
                    "status": "ok",
                    "provider": provider,
                    "model": model,
                    "latency_ms": latency,
                }

            return {
                "status": "error",
                "provider": provider,
                "model": model,
                "latency_ms": latency,
                "error": response.text,
            }
    except Exception as exc:
        return {
            "status": "error",
            "provider": provider,
            "model": model,
            "error": str(exc),
        }


def call_ai(
    db: Session,
    system_prompt: str,
    user_prompt: str,
) -> dict:
    config = get_ai_provider_config(db)
    provider = config["provider"]
    model = config.get("default_model")

    if not config.get("configured"):
        label = "OpenRouter" if provider == "openrouter" else "Ollama"
        return {
            "error": f"{label} não configurado",
            "fallback": True,
            "provider": provider,
            "model": model,
        }

    input_hash = _hash_input({"system": system_prompt, "user": user_prompt})
    start = time.time()
    try:
        with httpx.Client(timeout=30.0) as client:
            if provider == "ollama":
                response = client.post(
                    _build_ollama_url(config.get("base_url"), "/chat"),
                    json={
                        "model": model,
                        "messages": [
                            {"role": "system", "content": system_prompt},
                            {"role": "user", "content": user_prompt},
                        ],
                        "stream": False,
                    },
                )
            else:
                response = client.post(
                    f"{str(config.get('base_url') or OPENROUTER_BASE_URL).rstrip('/')}/chat/completions",
                    headers={
                        "Authorization": f"Bearer {config.get('api_key')}",
                        "Content-Type": "application/json",
                    },
                    json={
                        "model": model,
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
                    "provider": provider,
                    "model": model,
                }

            data = response.json()
            if provider == "ollama":
                content = data.get("message", {}).get("content", "")
                prompt_tokens = 0
                completion_tokens = 0
                cost = 0.0
            else:
                content = data["choices"][0]["message"]["content"]
                usage = data.get("usage", {})
                prompt_tokens = usage.get("prompt_tokens", 0)
                completion_tokens = usage.get("completion_tokens", 0)
                cost = _estimate_cost(
                    prompt_tokens,
                    completion_tokens,
                    model or OPENROUTER_DEFAULT_MODEL,
                )

            return {
                "content": content,
                "prompt_tokens": prompt_tokens,
                "completion_tokens": completion_tokens,
                "estimated_cost_usd": cost,
                "latency_ms": latency,
                "input_hash": input_hash,
                "provider": provider,
                "model": model,
            }
    except Exception as exc:
        latency = int((time.time() - start) * 1000)
        return {
            "error": str(exc),
            "fallback": True,
            "latency_ms": latency,
            "input_hash": input_hash,
            "provider": provider,
            "model": model,
        }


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

        today = datetime.utcnow().date()
        existing_insight = (
            db.query(AIInsight)
            .filter(
                AIInsight.workspace_id == workspace_id,
                AIInsight.task_id == task.id,
                AIInsight.insight_type == "priority_score",
                func.date(AIInsight.created_at) == today,
            )
            .first()
        )
        payload = {"priority": task.priority, "due_days": days_until_due}
        if existing_insight:
            existing_insight.score = score
            existing_insight.payload_json = payload
        else:
            db.add(
                AIInsight(
                    workspace_id=workspace_id,
                    task_id=task.id,
                    user_id=task.assignee_id,
                    insight_type="priority_score",
                    score=score,
                    payload_json=payload,
                    source="local",
                    confidence=0.8,
                )
            )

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
    today = datetime.utcnow().date()
    for task in tasks:
        existing_insight = (
            db.query(AIInsight)
            .filter(
                AIInsight.workspace_id == workspace_id,
                AIInsight.task_id == task.id,
                AIInsight.insight_type == "stuck_detection",
                func.date(AIInsight.created_at) == today,
            )
            .first()
        )
        payload = {"days_without_update": days_without_update}
        if existing_insight:
            existing_insight.payload_json = payload
        else:
            db.add(
                AIInsight(
                    workspace_id=workspace_id,
                    task_id=task.id,
                    insight_type="stuck_detection",
                    score=1.0,
                    payload_json=payload,
                    source="local",
                    confidence=0.9,
                )
            )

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


def _fallback_refined_text(
    target_field: str,
    title: str,
    description: str,
) -> str:
    if target_field == "title":
        return title.strip() or "Título revisado"

    clean_description = description.strip()
    if clean_description:
        return clean_description
    if title.strip():
        return f"Detalhar objetivo, contexto e resultado esperado para {title.strip()}."
    return "Descreva objetivo, contexto e critério de sucesso."


def refine_text_field(
    db: Session,
    workspace_id: int,
    resource_type: str,
    target_field: str,
    title: str,
    description: str,
    user_id: Optional[int] = None,
) -> dict:
    provider_config = get_ai_provider_config(db)
    normalized_resource = str(resource_type or "item").strip().lower()
    normalized_target = "title" if target_field == "title" else "description"
    current_title = str(title or "").strip()
    current_description = str(description or "").strip()

    if _is_hard_limit_reached(db, workspace_id):
        fallback_value = _fallback_refined_text(normalized_target, current_title, current_description)
        log_ai_usage(
            db,
            workspace_id=workspace_id,
            feature=f"refine_{normalized_target}",
            provider=provider_config["provider"],
            model=provider_config.get("default_model") or "unknown",
            status="blocked_budget",
            error_message="Hard limit de orçamento atingido",
            user_id=user_id,
        )
        return {"target_field": normalized_target, "value": fallback_value}

    system_prompt = (
        "Você é um assistente de escrita para um software SaaS de produtividade. "
        "Refine somente o campo solicitado e responda JSON válido no formato exato "
        '{"value":"texto final"}. Sem markdown, sem comentários extras.'
    )
    user_prompt = (
        f"Tipo de item: {normalized_resource}\n"
        f"Campo alvo: {normalized_target}\n"
        f"Título atual: {current_title or 'Sem título'}\n"
        f"Descrição atual: {current_description or 'Sem descrição'}\n"
        "Regras:\n"
        "- Se campo alvo for title, devolva um título claro, curto e orientado à ação.\n"
        "- Se campo alvo for description, devolva uma descrição objetiva, clara e pronta para uso.\n"
        "- Preserve intenção original.\n"
        "- Não invente contexto externo."
    )

    result = call_ai(db, system_prompt, user_prompt)
    if result.get("fallback"):
        fallback_value = _fallback_refined_text(normalized_target, current_title, current_description)
        log_ai_usage(
            db,
            workspace_id=workspace_id,
            feature=f"refine_{normalized_target}",
            provider=result.get("provider") or provider_config["provider"],
            model=result.get("model") or provider_config.get("default_model") or "unknown",
            prompt_tokens=result.get("prompt_tokens"),
            completion_tokens=result.get("completion_tokens"),
            estimated_cost_usd=result.get("estimated_cost_usd"),
            latency_ms=result.get("latency_ms"),
            status="error",
            error_message=result.get("error", "fallback"),
            user_id=user_id,
        )
        return {"target_field": normalized_target, "value": fallback_value}

    payload = _safe_json_loads(result.get("content", ""))
    refined_value = str((payload or {}).get("value") or "").strip()
    if not refined_value:
        refined_value = _fallback_refined_text(normalized_target, current_title, current_description)

    log_ai_usage(
        db,
        workspace_id=workspace_id,
        feature=f"refine_{normalized_target}",
        provider=result.get("provider") or provider_config["provider"],
        model=result.get("model") or provider_config.get("default_model") or "unknown",
        prompt_tokens=result.get("prompt_tokens"),
        completion_tokens=result.get("completion_tokens"),
        estimated_cost_usd=result.get("estimated_cost_usd"),
        latency_ms=result.get("latency_ms"),
        status="success",
        user_id=user_id,
    )

    return {"target_field": normalized_target, "value": refined_value}


def generate_next_action(
    db: Session,
    workspace_id: int,
    task_id: int,
    user_id: Optional[int] = None,
) -> dict:
    provider_config = get_ai_provider_config(db)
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

    input_hash = _hash_input(
        {
            "feature": "next_action",
            "task_id": task.id,
            "title": task.title,
            "description": task.description or "",
            "status": task.status,
            "priority": task.priority,
        }
    )
    ensure_ai_feature_enabled_or_raise(db, workspace_id=workspace_id, feature="next_action")
    cached_response = get_cached_response(
        db,
        workspace_id=workspace_id,
        feature="next_action",
        input_hash=input_hash,
    )
    if cached_response:
        record_cached_hit(
            db,
            workspace_id=workspace_id,
            user_id=user_id,
            feature="next_action",
            input_hash=input_hash,
        )
        db.commit()
        return cached_response.payload_json

    enforce_ai_entitlement_or_raise(db, workspace_id=workspace_id, feature="next_action")
    ai_request = record_ai_request(
        db,
        workspace_id=workspace_id,
        user_id=user_id,
        feature="next_action",
        input_hash=input_hash,
    )

    if _is_hard_limit_reached(db, workspace_id):
        complete_ai_request(db, request=ai_request, status_value="blocked_budget")
        log_ai_usage(
            db,
            workspace_id=workspace_id,
            feature="next_action",
            provider=provider_config["provider"],
            model=provider_config.get("default_model") or "unknown",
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

    result = call_ai(db, system_prompt, user_prompt)

    if result.get("fallback"):
        complete_ai_request(db, request=ai_request, status_value="error")
        log_ai_usage(
            db,
            workspace_id=workspace_id,
            feature="next_action",
            provider=result.get("provider") or provider_config["provider"],
            model=result.get("model") or provider_config.get("default_model") or "unknown",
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

    payload = {"next_actions": actions}
    complete_ai_request(
        db,
        request=ai_request,
        status_value="success",
        payload=payload,
        provider=result.get("provider") or provider_config["provider"],
        model=result.get("model") or provider_config.get("default_model") or "unknown",
        prompt_tokens=result.get("prompt_tokens"),
        completion_tokens=result.get("completion_tokens"),
        estimated_cost_usd=result.get("estimated_cost_usd"),
        latency_ms=result.get("latency_ms"),
    )
    log_ai_usage(
        db,
        workspace_id=workspace_id,
        feature="next_action",
        provider=result.get("provider") or provider_config["provider"],
        model=result.get("model") or provider_config.get("default_model") or "unknown",
        prompt_tokens=result.get("prompt_tokens"),
        completion_tokens=result.get("completion_tokens"),
        estimated_cost_usd=result.get("estimated_cost_usd"),
        latency_ms=result.get("latency_ms"),
        status="success",
        user_id=user_id,
    )

    return payload


def generate_task_breakdown(
    db: Session,
    workspace_id: int,
    title: str,
    objective: str,
    user_id: Optional[int] = None,
) -> dict:
    provider_config = get_ai_provider_config(db)
    input_hash = _hash_input(
        {
            "feature": "task_breakdown",
            "title": str(title or "").strip(),
            "objective": str(objective or "").strip(),
        }
    )
    ensure_ai_feature_enabled_or_raise(db, workspace_id=workspace_id, feature="task_breakdown")
    cached_response = get_cached_response(
        db,
        workspace_id=workspace_id,
        feature="task_breakdown",
        input_hash=input_hash,
    )
    if cached_response:
        record_cached_hit(
            db,
            workspace_id=workspace_id,
            user_id=user_id,
            feature="task_breakdown",
            input_hash=input_hash,
        )
        db.commit()
        return cached_response.payload_json

    enforce_ai_entitlement_or_raise(db, workspace_id=workspace_id, feature="task_breakdown")
    ai_request = record_ai_request(
        db,
        workspace_id=workspace_id,
        user_id=user_id,
        feature="task_breakdown",
        input_hash=input_hash,
    )

    if _is_hard_limit_reached(db, workspace_id):
        complete_ai_request(db, request=ai_request, status_value="blocked_budget")
        log_ai_usage(
            db,
            workspace_id=workspace_id,
            feature="task_breakdown",
            provider=provider_config["provider"],
            model=provider_config.get("default_model") or "unknown",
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

    result = call_ai(db, system_prompt, user_prompt)

    if result.get("fallback"):
        complete_ai_request(db, request=ai_request, status_value="error")
        log_ai_usage(
            db,
            workspace_id=workspace_id,
            feature="task_breakdown",
            provider=result.get("provider") or provider_config["provider"],
            model=result.get("model") or provider_config.get("default_model") or "unknown",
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

    payload = {"subtasks": subtasks}
    complete_ai_request(
        db,
        request=ai_request,
        status_value="success",
        payload=payload,
        provider=result.get("provider") or provider_config["provider"],
        model=result.get("model") or provider_config.get("default_model") or "unknown",
        prompt_tokens=result.get("prompt_tokens"),
        completion_tokens=result.get("completion_tokens"),
        estimated_cost_usd=result.get("estimated_cost_usd"),
        latency_ms=result.get("latency_ms"),
    )
    log_ai_usage(
        db,
        workspace_id=workspace_id,
        feature="task_breakdown",
        provider=result.get("provider") or provider_config["provider"],
        model=result.get("model") or provider_config.get("default_model") or "unknown",
        prompt_tokens=result.get("prompt_tokens"),
        completion_tokens=result.get("completion_tokens"),
        estimated_cost_usd=result.get("estimated_cost_usd"),
        latency_ms=result.get("latency_ms"),
        status="success",
        user_id=user_id,
    )

    return payload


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

    daily_soft_limit = budget.daily_limit_usd * (budget.soft_limit_percent / 100)
    daily_hard_limit = budget.daily_limit_usd * (budget.hard_limit_percent / 100)
    monthly_soft_limit = budget.monthly_limit_usd * (budget.soft_limit_percent / 100)
    monthly_hard_limit = budget.monthly_limit_usd * (budget.hard_limit_percent / 100)

    soft_limit_reached = daily_spent >= daily_soft_limit or monthly_spent >= monthly_soft_limit
    hard_limit_reached = daily_spent >= daily_hard_limit or monthly_spent >= monthly_hard_limit

    return {
        "workspace_id": workspace_id,
        "daily_limit_usd": budget.daily_limit_usd,
        "monthly_limit_usd": budget.monthly_limit_usd,
        "daily_spent_usd": daily_spent,
        "monthly_spent_usd": monthly_spent,
        "daily_remaining_usd": max(0.0, budget.daily_limit_usd - daily_spent),
        "monthly_remaining_usd": max(0.0, budget.monthly_limit_usd - monthly_spent),
        "soft_limit_reached": soft_limit_reached,
        "hard_limit_reached": hard_limit_reached,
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
