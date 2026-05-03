from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import Any, Optional

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.ai import AIRequest, AIResponse, PlanAIEntitlement
from app.services.plan_limit_service import get_plan_code


DEFAULT_AI_ENTITLEMENTS: dict[str, dict[str, dict[str, Optional[int] | bool]]] = {
    "free": {
        "next_action": {"enabled": True, "daily_quota": 10, "monthly_quota": 300},
        "task_breakdown": {"enabled": True, "daily_quota": 10, "monthly_quota": 300},
    },
    "pro": {
        "next_action": {"enabled": True, "daily_quota": 100, "monthly_quota": 3000},
        "task_breakdown": {"enabled": True, "daily_quota": 100, "monthly_quota": 3000},
    },
    "business": {
        "next_action": {"enabled": True, "daily_quota": 1000, "monthly_quota": 30000},
        "task_breakdown": {"enabled": True, "daily_quota": 1000, "monthly_quota": 30000},
    },
    "enterprise": {
        "next_action": {"enabled": True, "daily_quota": None, "monthly_quota": None},
        "task_breakdown": {"enabled": True, "daily_quota": None, "monthly_quota": None},
    },
}

QUOTA_COUNTED_STATUSES = ("pending", "success", "error", "blocked_budget")


def _now_utc_naive() -> datetime:
    return datetime.now(UTC).replace(tzinfo=None)


def _month_start(value: datetime) -> datetime:
    return value.replace(day=1, hour=0, minute=0, second=0, microsecond=0)


def ensure_default_entitlements(db: Session) -> None:
    changed = False
    for plan_code, features in DEFAULT_AI_ENTITLEMENTS.items():
        for feature, defaults in features.items():
            row = (
                db.query(PlanAIEntitlement)
                .filter(
                    PlanAIEntitlement.plan_code == plan_code,
                    PlanAIEntitlement.feature == feature,
                )
                .first()
            )
            if row:
                continue
            db.add(
                PlanAIEntitlement(
                    plan_code=plan_code,
                    feature=feature,
                    enabled=1 if defaults["enabled"] else 0,
                    daily_quota=defaults["daily_quota"],
                    monthly_quota=defaults["monthly_quota"],
                )
            )
            changed = True

    if changed:
        db.flush()


def get_ai_entitlement(db: Session, *, workspace_id: int, feature: str) -> PlanAIEntitlement:
    ensure_default_entitlements(db)
    plan_code = get_plan_code(db, workspace_id)
    row = (
        db.query(PlanAIEntitlement)
        .filter(
            PlanAIEntitlement.plan_code == plan_code,
            PlanAIEntitlement.feature == feature,
        )
        .first()
    )
    if row:
        return row

    return PlanAIEntitlement(
        plan_code=plan_code,
        feature=feature,
        enabled=0,
        daily_quota=0,
        monthly_quota=0,
    )


def get_cached_response(
    db: Session,
    *,
    workspace_id: int,
    feature: str,
    input_hash: str,
) -> Optional[AIResponse]:
    return (
        db.query(AIResponse)
        .filter(
            AIResponse.workspace_id == workspace_id,
            AIResponse.feature == feature,
            AIResponse.input_hash == input_hash,
        )
        .order_by(AIResponse.created_at.desc(), AIResponse.id.desc())
        .first()
    )


def _count_requests_since(
    db: Session,
    *,
    workspace_id: int,
    feature: str,
    since: datetime,
) -> int:
    return (
        db.query(func.count(AIRequest.id))
        .filter(
            AIRequest.workspace_id == workspace_id,
            AIRequest.feature == feature,
            AIRequest.created_at >= since,
            AIRequest.status.in_(QUOTA_COUNTED_STATUSES),
        )
        .scalar()
        or 0
    )


def enforce_ai_entitlement_or_raise(
    db: Session,
    *,
    workspace_id: int,
    feature: str,
) -> PlanAIEntitlement:
    entitlement = get_ai_entitlement(db, workspace_id=workspace_id, feature=feature)
    if not entitlement.enabled:
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail="Feature de IA indisponível no plano atual.",
        )

    now = _now_utc_naive()
    if entitlement.daily_quota is not None:
        daily_count = _count_requests_since(
            db,
            workspace_id=workspace_id,
            feature=feature,
            since=now.replace(hour=0, minute=0, second=0, microsecond=0),
        )
        if daily_count >= entitlement.daily_quota:
            raise HTTPException(
                status_code=status.HTTP_402_PAYMENT_REQUIRED,
                detail="Quota diária da feature de IA atingida. Faça upgrade do plano.",
            )

    if entitlement.monthly_quota is not None:
        monthly_count = _count_requests_since(
            db,
            workspace_id=workspace_id,
            feature=feature,
            since=_month_start(now),
        )
        if monthly_count >= entitlement.monthly_quota:
            raise HTTPException(
                status_code=status.HTTP_402_PAYMENT_REQUIRED,
                detail="Quota mensal da feature de IA atingida. Faça upgrade do plano.",
            )

    return entitlement


def ensure_ai_feature_enabled_or_raise(
    db: Session,
    *,
    workspace_id: int,
    feature: str,
) -> PlanAIEntitlement:
    entitlement = get_ai_entitlement(db, workspace_id=workspace_id, feature=feature)
    if not entitlement.enabled:
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail="Feature de IA indisponível no plano atual.",
        )
    return entitlement


def record_ai_request(
    db: Session,
    *,
    workspace_id: int,
    user_id: Optional[int],
    feature: str,
    input_hash: str,
    status_value: str = "pending",
) -> AIRequest:
    row = AIRequest(
        workspace_id=workspace_id,
        user_id=user_id,
        feature=feature,
        input_hash=input_hash,
        status=status_value,
    )
    db.add(row)
    db.flush()
    return row


def record_cached_hit(
    db: Session,
    *,
    workspace_id: int,
    user_id: Optional[int],
    feature: str,
    input_hash: str,
) -> AIRequest:
    return record_ai_request(
        db,
        workspace_id=workspace_id,
        user_id=user_id,
        feature=feature,
        input_hash=input_hash,
        status_value="cache_hit",
    )


def complete_ai_request(
    db: Session,
    *,
    request: AIRequest,
    status_value: str,
    payload: Optional[dict[str, Any]] = None,
    provider: Optional[str] = None,
    model: Optional[str] = None,
    prompt_tokens: Optional[int] = None,
    completion_tokens: Optional[int] = None,
    estimated_cost_usd: Optional[float] = None,
    latency_ms: Optional[int] = None,
) -> None:
    request.status = status_value
    if status_value == "success" and payload is not None:
        existing = get_cached_response(
            db,
            workspace_id=request.workspace_id,
            feature=request.feature,
            input_hash=request.input_hash,
        )
        if not existing:
            db.add(
                AIResponse(
                    request_id=request.id,
                    workspace_id=request.workspace_id,
                    feature=request.feature,
                    input_hash=request.input_hash,
                    payload_json=payload,
                    provider=provider,
                    model=model,
                    prompt_tokens=prompt_tokens,
                    completion_tokens=completion_tokens,
                    estimated_cost_usd=estimated_cost_usd,
                    latency_ms=latency_ms,
                )
            )
    db.flush()
