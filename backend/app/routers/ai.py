from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from typing import Optional
from datetime import datetime

from app.database import get_db
from app.schemas.ai import (
    AIConfigResponse,
    AIConfigUpdate,
    AIHealthResponse,
    AITextRefineRequest,
    AITextRefineResponse,
    PriorityTaskResponse,
    StuckTaskResponse,
    NextActionResponse,
    TaskBreakdownResponse,
    AIBudgetResponse,
    AIBudgetUpdate,
    AIUsageLogResponse,
    AIUsageResponse,
)
from app.models.user import User
from app.models.workspace import WorkspaceMember, MemberStatus
from app.services.authorization_service import get_current_user_dep, is_platform_admin
from app.services import ai_service
from app.services.plan_limit_service import enforce_limit_or_raise

router = APIRouter(prefix="/ai", tags=["ai"])


def _get_workspace_member(
    db: Session, workspace_id: int, user_id: int
) -> Optional[WorkspaceMember]:
    return (
        db.query(WorkspaceMember)
        .filter(
            WorkspaceMember.workspace_id == workspace_id,
            WorkspaceMember.user_id == user_id,
            WorkspaceMember.status == MemberStatus.ACTIVE.value,
        )
        .first()
    )


@router.get("/health", response_model=AIHealthResponse)
def health_check(db: Session = Depends(get_db)):
    result = ai_service.check_ai_health(db)
    return AIHealthResponse(
        status=result.get("status", "error"),
        provider=result.get("provider", "openrouter"),
        model=result.get("model"),
        latency_ms=result.get("latency_ms"),
        error=result.get("error"),
    )


@router.get("/config", response_model=AIConfigResponse)
def get_config(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    if not _is_admin(current_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Acesso restrito a administradores",
        )
    config = ai_service.get_ai_provider_config(db)
    return AIConfigResponse(**config)


@router.put("/config", response_model=AIConfigResponse)
def update_config(
    payload: AIConfigUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    if not _is_admin(current_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Acesso restrito a administradores",
        )

    update_payload = payload.model_dump(exclude_unset=True)
    config = ai_service.update_ai_provider_config(
        db,
        provider=payload.provider,
        base_url=payload.base_url,
        default_model=payload.default_model,
        enabled=payload.enabled,
        api_key=update_payload.get("api_key"),
        api_key_was_provided="api_key" in update_payload,
    )
    return AIConfigResponse(**config)


def _is_admin(user: User) -> bool:
    return is_platform_admin(user)


def _require_workspace_member(
    db: Session, workspace_id: int, current_user: User
) -> WorkspaceMember:
    if is_platform_admin(current_user):
        return WorkspaceMember(
            workspace_id=workspace_id,
            user_id=current_user.id,
            role="admin",
            status=MemberStatus.ACTIVE.value,
        )

    member = _get_workspace_member(db, workspace_id, current_user.id)
    if not member:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Você não é membro deste workspace",
        )
    return member


@router.get("/priorities/today", response_model=list[PriorityTaskResponse])
def get_priorities_today(
    workspace_id: int = Query(..., ge=1),
    user_id: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    _require_workspace_member(db, workspace_id, current_user)
    
    results = ai_service.get_priorities_today(db, workspace_id, user_id)
    return [PriorityTaskResponse(**r) for r in results]


@router.get("/tasks/stuck", response_model=list[StuckTaskResponse])
def get_stuck_tasks(
    workspace_id: int = Query(..., ge=1),
    days_without_update: int = Query(7, ge=1, le=60),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    _require_workspace_member(db, workspace_id, current_user)
    
    results = ai_service.get_stuck_tasks(db, workspace_id, days_without_update)
    return [StuckTaskResponse(**r) for r in results]


@router.post("/next-action", response_model=NextActionResponse)
def generate_next_action(
    task_id: int,
    workspace_id: int = Query(..., ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    _require_workspace_member(db, workspace_id, current_user)
    enforce_limit_or_raise(
        db,
        workspace_id=workspace_id,
        resource_type="ai_requests_per_day",
        detail="Limite diário de requisições de IA atingido. Faça upgrade do plano.",
    )

    result = ai_service.generate_next_action(
        db, workspace_id, task_id, current_user.id
    )
    if result.get("error"):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=result["error"],
        )
    return NextActionResponse(**result)


@router.post("/task-breakdown", response_model=TaskBreakdownResponse)
def generate_task_breakdown(
    title: str,
    objective: str,
    workspace_id: int = Query(..., ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    _require_workspace_member(db, workspace_id, current_user)
    enforce_limit_or_raise(
        db,
        workspace_id=workspace_id,
        resource_type="ai_requests_per_day",
        detail="Limite diário de requisições de IA atingido. Faça upgrade do plano.",
    )

    result = ai_service.generate_task_breakdown(
        db, workspace_id, title, objective, current_user.id
    )
    if result.get("error"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=result["error"],
        )
    return TaskBreakdownResponse(**result)


@router.post("/refine-text", response_model=AITextRefineResponse)
def refine_text(
    payload: AITextRefineRequest,
    workspace_id: int = Query(..., ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    _require_workspace_member(db, workspace_id, current_user)
    enforce_limit_or_raise(
        db,
        workspace_id=workspace_id,
        resource_type="ai_requests_per_day",
        detail="Limite diário de requisições de IA atingido. Faça upgrade do plano.",
    )

    result = ai_service.refine_text_field(
        db,
        workspace_id,
        payload.resource_type,
        payload.target_field,
        payload.title or "",
        payload.description or "",
        current_user.id,
    )
    return AITextRefineResponse(**result)


@router.get("/budget", response_model=AIBudgetResponse)
def get_budget(
    workspace_id: int = Query(..., ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    _require_workspace_member(db, workspace_id, current_user)
    
    budget = ai_service.get_workspace_budget(db, workspace_id)
    return AIBudgetResponse(**budget)


@router.post("/budget/limits", response_model=AIBudgetResponse)
def update_budget_limits(
    budget_data: AIBudgetUpdate,
    workspace_id: int = Query(..., ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    member = _require_workspace_member(db, workspace_id, current_user)

    if member.role not in {"owner", "admin"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Acesso restrito a owners e admins",
        )

    ai_service.update_budget(
        db,
        workspace_id,
        budget_data.daily_limit_usd,
        budget_data.monthly_limit_usd,
        budget_data.soft_limit_percent,
        budget_data.hard_limit_percent,
    )

    budget = ai_service.get_workspace_budget(db, workspace_id)
    return AIBudgetResponse(**budget)


@router.get("/usage", response_model=AIUsageResponse)
def get_usage(
    workspace_id: int = Query(..., ge=1),
    from_date: Optional[datetime] = None,
    to_date: Optional[datetime] = None,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    _require_workspace_member(db, workspace_id, current_user)
    
    from app.models.ai import AIUsageLog
    
    query = db.query(AIUsageLog).filter(AIUsageLog.workspace_id == workspace_id)
    
    if from_date:
        query = query.filter(AIUsageLog.created_at >= from_date)
    if to_date:
        query = query.filter(AIUsageLog.created_at <= to_date)
    
    total = query.count()
    pages = (total + limit - 1) // limit
    
    logs = query.order_by(AIUsageLog.created_at.desc()).offset((page - 1) * limit).limit(limit).all()
    
    return AIUsageResponse(
        items=[AIUsageLogResponse(
            id=log.id,
            workspace_id=log.workspace_id,
            user_id=log.user_id,
            feature=log.feature,
            provider=log.provider,
            model=log.model,
            prompt_tokens=log.prompt_tokens,
            completion_tokens=log.completion_tokens,
            estimated_cost_usd=log.estimated_cost_usd,
            latency_ms=log.latency_ms,
            status=log.status,
            created_at=log.created_at,
        ) for log in logs],
        total=total,
        page=page,
        limit=limit,
        pages=pages,
    )


@router.get("/observability/errors")
def get_errors(
    workspace_id: int = Query(..., ge=1),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    _require_workspace_member(db, workspace_id, current_user)
    
    from app.models.ai import AIUsageLog
    
    logs = (
        db.query(AIUsageLog)
        .filter(
            AIUsageLog.workspace_id == workspace_id,
            AIUsageLog.status == "error",
        )
        .order_by(AIUsageLog.created_at.desc())
        .limit(limit)
        .all()
    )
    
    return [{"id": l.id, "error": l.error_message, "feature": l.feature, "created_at": l.created_at} for l in logs]


@router.get("/observability/latency")
def get_latency(
    workspace_id: int = Query(..., ge=1),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    _require_workspace_member(db, workspace_id, current_user)
    
    from app.models.ai import AIUsageLog
    
    logs = (
        db.query(AIUsageLog)
        .filter(
            AIUsageLog.workspace_id == workspace_id,
            AIUsageLog.latency_ms.isnot(None),
        )
        .order_by(AIUsageLog.created_at.desc())
        .limit(limit)
        .all()
    )
    
    return [
        {
            "id": l.id,
            "feature": l.feature,
            "model": l.model,
            "latency_ms": l.latency_ms,
            "created_at": l.created_at,
        }
        for l in logs
    ]
