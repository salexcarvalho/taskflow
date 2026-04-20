from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.orm import Session
from typing import Optional
from datetime import datetime

from app.database import get_db
from app.schemas.billing import (
    BillingPlanResponse,
    FeatureEntitlementResponse,
    UpgradeRequest,
    BillingUsageResponse,
    BillingEventResponse,
)
from app.models.user import User
from app.models.billing import WorkspacePlan, PlanEntitlement, BillingEvent, SubscriptionLimit
from app.services.authorization_service import get_current_user_dep, require_permission

router = APIRouter(prefix="/billing", tags=["billing"])


PLAN_LIMITS = {
    "free": {
        "members": 3,
        "workspaces": 1,
        "tasks": 100,
        "focus_sessions_per_day": 5,
        "ai_requests_per_day": 10,
    },
    "pro": {
        "members": 10,
        "workspaces": 3,
        "tasks": 1000,
        "focus_sessions_per_day": 50,
        "ai_requests_per_day": 100,
    },
    "business": {
        "members": 50,
        "workspaces": 10,
        "tasks": 10000,
        "focus_sessions_per_day": 500,
        "ai_requests_per_day": 1000,
    },
}

PLAN_PRICES = {
    "free": 0.0,
    "pro": 19.0,
    "business": 49.0,
}


def _require_owner_or_admin(db: Session, workspace_id: int, current_user: User):
    return require_permission(db, current_user, workspace_id, "billing", "manage")


@router.get("/plans", response_model=list[str])
def list_plans():
    return list(PLAN_PRICES.keys())


@router.get("/plans/{plan_code}/entitlements", response_model=list[FeatureEntitlementResponse])
def get_plan_entitlements(plan_code: str):
    if plan_code not in PLAN_PRICES:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Plano não encontrado",
        )
    entitlements = []
    features = ["boards", "tasks", "plans", "focus_sessions", "ai", "invites", "analytics"]
    for feature in features:
        entitlements.append(
            FeatureEntitlementResponse(
                id=1,
                plan_code=plan_code,
                feature=feature,
                enabled=True,
                daily_quota=None,
                monthly_quota=None,
            )
        )
    return entitlements


@router.get("/subscription", response_model=BillingPlanResponse)
def get_subscription(
    workspace_id: int = Query(..., ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    _require_owner_or_admin(db, workspace_id, current_user)

    subscription = (
        db.query(WorkspacePlan)
        .filter(WorkspacePlan.workspace_id == workspace_id)
        .first()
    )
    if not subscription:
        subscription = WorkspacePlan(
            workspace_id=workspace_id,
            plan_code="free",
            status="active",
            monthly_price_usd=0.0,
        )
        db.add(subscription)
        db.commit()
        db.refresh(subscription)

    return BillingPlanResponse(
        id=subscription.id,
        workspace_id=subscription.workspace_id,
        plan_code=subscription.plan_code,
        status=subscription.status,
        monthly_price_usd=subscription.monthly_price_usd,
        trial_ends_at=subscription.trial_ends_at,
        current_period_start=subscription.current_period_start,
        current_period_end=subscription.current_period_end,
    )


@router.post("/upgrade", response_model=BillingPlanResponse)
def upgrade_plan(
    upgrade_data: UpgradeRequest,
    workspace_id: int = Query(..., ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    _require_owner_or_admin(db, workspace_id, current_user)

    if upgrade_data.plan_code not in PLAN_PRICES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Plano inválido",
        )

    subscription = (
        db.query(WorkspacePlan)
        .filter(WorkspacePlan.workspace_id == workspace_id)
        .first()
    )
    if not subscription:
        subscription = WorkspacePlan(
            workspace_id=workspace_id,
            plan_code="free",
            status="active",
            monthly_price_usd=0.0,
        )
        db.add(subscription)

    old_plan = subscription.plan_code
    subscription.plan_code = upgrade_data.plan_code
    subscription.monthly_price_usd = PLAN_PRICES[upgrade_data.plan_code]
    subscription.current_period_start = datetime.utcnow()
    from datetime import timedelta
    subscription.current_period_end = datetime.utcnow() + timedelta(days=30)

    event = BillingEvent(
        workspace_id=workspace_id,
        event_type="plan_upgrade",
        amount_usd=PLAN_PRICES[upgrade_data.plan_code],
        status="completed",
        metadata_json=f'{{"old_plan": "{old_plan}", "new_plan": "{upgrade_data.plan_code}"}}',
        processed_at=datetime.utcnow(),
    )
    db.add(event)
    db.commit()
    db.refresh(subscription)

    return BillingPlanResponse(
        id=subscription.id,
        workspace_id=subscription.workspace_id,
        plan_code=subscription.plan_code,
        status=subscription.status,
        monthly_price_usd=subscription.monthly_price_usd,
        trial_ends_at=subscription.trial_ends_at,
        current_period_start=subscription.current_period_start,
        current_period_end=subscription.current_period_end,
    )


@router.get("/usage/{resource_type}", response_model=BillingUsageResponse)
def get_usage(
    resource_type: str,
    workspace_id: int = Query(..., ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    _require_owner_or_admin(db, workspace_id, current_user)

    subscription = (
        db.query(WorkspacePlan)
        .filter(WorkspacePlan.workspace_id == workspace_id)
        .first()
    )
    plan_code = subscription.plan_code if subscription else "free"
    limit = PLAN_LIMITS.get(plan_code, {}).get(resource_type, 0)

    usage = (
        db.query(SubscriptionLimit)
        .filter(
            SubscriptionLimit.workspace_id == workspace_id,
            SubscriptionLimit.resource_type == resource_type,
        )
        .first()
    )
    current = usage.current_value if usage else 0

    return BillingUsageResponse(
        workspace_id=workspace_id,
        resource_type=resource_type,
        current_value=current,
        limit_value=limit,
        remaining=max(0, limit - current),
    )


@router.get("/events", response_model=list[BillingEventResponse])
def get_billing_events(
    workspace_id: int = Query(..., ge=1),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    _require_owner_or_admin(db, workspace_id, current_user)

    events = (
        db.query(BillingEvent)
        .filter(BillingEvent.workspace_id == workspace_id)
        .order_by(BillingEvent.created_at.desc())
        .limit(limit)
        .all()
    )
    return [
        BillingEventResponse(
            id=e.id,
            workspace_id=e.workspace_id,
            event_type=e.event_type,
            amount_usd=e.amount_usd,
            status=e.status,
            created_at=e.created_at,
        )
        for e in events
    ]


@router.get("/limits", response_model=dict)
def get_all_limits(
    workspace_id: int = Query(..., ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    _require_owner_or_admin(db, workspace_id, current_user)

    subscription = (
        db.query(WorkspacePlan)
        .filter(WorkspacePlan.workspace_id == workspace_id)
        .first()
    )
    plan_code = subscription.plan_code if subscription else "free"
    limits = PLAN_LIMITS.get(plan_code, PLAN_LIMITS["free"])

    return {"plan_code": plan_code, "limits": limits}
