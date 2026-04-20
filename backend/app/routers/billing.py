from datetime import UTC, datetime
from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.billing import (
    BillingPlanResponse,
    CheckoutSessionRequest,
    CheckoutSessionResponse,
    FeatureEntitlementResponse,
    UpgradeRequest,
    BillingUsageResponse,
    BillingEventResponse,
    PortalSessionRequest,
    PortalSessionResponse,
)
from app.models.user import User
from app.models.billing import WorkspacePlan, PlanEntitlement, BillingEvent, SubscriptionLimit
from app.services.authorization_service import get_current_user_dep, require_permission
from app.services import stripe_service
from app.services import plan_limit_service
from app.services.stripe_service import StripeNotConfiguredError

router = APIRouter(prefix="/billing", tags=["billing"])


PLAN_LIMITS = plan_limit_service.PLAN_LIMITS

PLAN_PRICES = {
    "free": 0.0,
    "pro": 19.0,
    "business": 49.0,
}


def _utc_from_timestamp(value: Optional[int]) -> Optional[datetime]:
    if not value:
        return None
    return datetime.fromtimestamp(value, UTC).replace(tzinfo=None)


def _now_utc_naive() -> datetime:
    return datetime.now(UTC).replace(tzinfo=None)


def _safe_event_amount_usd(amount_cents: Optional[int]) -> Optional[float]:
    if amount_cents is None:
        return None
    return float(amount_cents) / 100.0


def _get_or_create_subscription(db: Session, workspace_id: int) -> WorkspacePlan:
    subscription = (
        db.query(WorkspacePlan)
        .filter(WorkspacePlan.workspace_id == workspace_id)
        .first()
    )
    if subscription:
        return subscription

    subscription = WorkspacePlan(
        workspace_id=workspace_id,
        plan_code="free",
        status="active",
        monthly_price_usd=0.0,
    )
    db.add(subscription)
    db.flush()
    return subscription


def _apply_subscription_snapshot(
    subscription: WorkspacePlan,
    *,
    plan_code: Optional[str] = None,
    stripe_customer_id: Optional[str] = None,
    stripe_subscription_id: Optional[str] = None,
    stripe_price_id: Optional[str] = None,
    status: Optional[str] = None,
    current_period_start: Optional[datetime] = None,
    current_period_end: Optional[datetime] = None,
) -> None:
    if plan_code:
        subscription.plan_code = plan_code
        subscription.monthly_price_usd = PLAN_PRICES.get(plan_code, 0.0)
    if stripe_customer_id:
        subscription.stripe_customer_id = stripe_customer_id
    if stripe_subscription_id:
        subscription.stripe_subscription_id = stripe_subscription_id
    if stripe_price_id:
        subscription.stripe_price_id = stripe_price_id
    if status:
        subscription.status = status
    if current_period_start:
        subscription.current_period_start = current_period_start
    if current_period_end:
        subscription.current_period_end = current_period_end


def _find_subscription_for_webhook(db: Session, event: dict) -> Optional[WorkspacePlan]:
    event_object = event.get("data", {}).get("object", {})
    metadata = event_object.get("metadata", {}) or {}
    workspace_id = metadata.get("workspace_id")

    if workspace_id:
        return (
            db.query(WorkspacePlan)
            .filter(WorkspacePlan.workspace_id == int(workspace_id))
            .first()
        )

    customer_id = event_object.get("customer")
    if customer_id:
        plan = (
            db.query(WorkspacePlan)
            .filter(WorkspacePlan.stripe_customer_id == customer_id)
            .first()
        )
        if plan:
            return plan

    subscription_id = event_object.get("subscription") or event_object.get("id")
    if subscription_id:
        return (
            db.query(WorkspacePlan)
            .filter(WorkspacePlan.stripe_subscription_id == subscription_id)
            .first()
        )
    return None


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

    subscription = _get_or_create_subscription(db, workspace_id)
    db.commit()
    db.refresh(subscription)

    trial_days_left = 0
    if subscription.trial_ends_at:
        trial_days_left = max(0, (subscription.trial_ends_at.date() - _now_utc_naive().date()).days)

    return BillingPlanResponse(
        id=subscription.id,
        workspace_id=subscription.workspace_id,
        plan_code=subscription.plan_code,
        status=subscription.status,
        monthly_price_usd=subscription.monthly_price_usd,
        currency=subscription.currency or "BRL",
        trial_days_left=trial_days_left,
        is_blocked=bool(subscription.is_blocked),
        trial_ends_at=subscription.trial_ends_at,
        current_period_start=subscription.current_period_start,
        current_period_end=subscription.current_period_end,
    )


@router.post("/checkout/session", response_model=CheckoutSessionResponse)
def create_checkout_session(
    payload: CheckoutSessionRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    _require_owner_or_admin(db, payload.workspace_id, current_user)

    if payload.plan_code not in PLAN_PRICES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Plano inválido",
        )
    if payload.plan_code == "free":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Plano free não requer checkout",
        )

    subscription = _get_or_create_subscription(db, payload.workspace_id)

    success_url = payload.success_url or "http://localhost:3200/settings/billing?status=success"
    cancel_url = payload.cancel_url or "http://localhost:3200/settings/billing?status=cancel"

    try:
        stripe_result = stripe_service.create_checkout_session(
            workspace_id=payload.workspace_id,
            plan_code=payload.plan_code,
            customer_email=current_user.email,
            success_url=success_url,
            cancel_url=cancel_url,
            customer_id=subscription.stripe_customer_id,
        )
    except StripeNotConfiguredError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=f"Falha ao criar sessão Stripe: {exc}")

    _apply_subscription_snapshot(
        subscription,
        stripe_customer_id=stripe_result.get("customer_id"),
        stripe_subscription_id=stripe_result.get("subscription_id"),
        stripe_price_id=stripe_result.get("price_id"),
    )

    db.add(
        BillingEvent(
            workspace_id=payload.workspace_id,
            event_type="checkout_session_created",
            amount_usd=PLAN_PRICES[payload.plan_code],
            status="pending",
            metadata_json={
                "plan_code": payload.plan_code,
                "stripe_session_id": stripe_result.get("session_id"),
            },
            processed_at=_now_utc_naive(),
        )
    )
    db.commit()

    return CheckoutSessionResponse(checkout_url=stripe_result["checkout_url"])


@router.post("/portal/session", response_model=PortalSessionResponse)
def create_portal_session(
    payload: PortalSessionRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    _require_owner_or_admin(db, payload.workspace_id, current_user)

    subscription = _get_or_create_subscription(db, payload.workspace_id)
    if not subscription.stripe_customer_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Workspace sem customer Stripe vinculado",
        )

    return_url = payload.return_url or "http://localhost:3200/settings/billing"
    try:
        portal_url = stripe_service.create_billing_portal_session(
            customer_id=subscription.stripe_customer_id,
            return_url=return_url,
        )
    except StripeNotConfiguredError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=f"Falha ao criar portal Stripe: {exc}")

    return PortalSessionResponse(portal_url=portal_url)


@router.post("/webhooks/stripe")
async def handle_stripe_webhook(
    request: Request,
    stripe_signature: Optional[str] = Header(default=None, alias="stripe-signature"),
    db: Session = Depends(get_db),
):
    payload = await request.body()
    try:
        event = stripe_service.construct_webhook_event(payload, stripe_signature)
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Webhook inválido: {exc}")

    event_id = event.get("id")
    if event_id:
        duplicated_event = (
            db.query(BillingEvent)
            .filter(BillingEvent.external_event_id == event_id)
            .first()
        )
        if duplicated_event:
            return {"status": "ignored", "reason": "duplicate"}

    subscription = _find_subscription_for_webhook(db, event)
    if not subscription:
        return {"status": "ignored", "reason": "workspace_not_found"}

    event_type = event.get("type", "unknown")
    event_object = event.get("data", {}).get("object", {})

    if event_type == "checkout.session.completed":
        metadata = event_object.get("metadata", {}) or {}
        plan_code = metadata.get("plan_code")
        _apply_subscription_snapshot(
            subscription,
            plan_code=plan_code,
            stripe_customer_id=event_object.get("customer"),
            stripe_subscription_id=event_object.get("subscription"),
            status="active",
        )
        subscription.is_blocked = 0
        subscription.blocked_reason = None

    elif event_type in {"customer.subscription.updated", "customer.subscription.created"}:
        item_data = ((event_object.get("items") or {}).get("data") or [{}])[0]
        price_id = (item_data.get("price") or {}).get("id")
        resolved_plan_code = stripe_service.resolve_plan_code_by_price_id(price_id)
        mapped_status = event_object.get("status", "active")
        _apply_subscription_snapshot(
            subscription,
            plan_code=resolved_plan_code,
            stripe_customer_id=event_object.get("customer"),
            stripe_subscription_id=event_object.get("id"),
            stripe_price_id=price_id,
            status="cancelled" if mapped_status == "canceled" else mapped_status,
            current_period_start=_utc_from_timestamp(event_object.get("current_period_start")),
            current_period_end=_utc_from_timestamp(event_object.get("current_period_end")),
        )

    elif event_type == "customer.subscription.deleted":
        _apply_subscription_snapshot(subscription, status="cancelled")
        subscription.is_blocked = 0
        subscription.blocked_reason = None

    elif event_type == "invoice.payment_failed":
        _apply_subscription_snapshot(subscription, status="past_due")
        subscription.is_blocked = 1
        subscription.blocked_reason = "payment_failed"

    elif event_type == "invoice.paid":
        _apply_subscription_snapshot(subscription, status="active")
        subscription.is_blocked = 0
        subscription.blocked_reason = None

    db.add(
        BillingEvent(
            workspace_id=subscription.workspace_id,
            event_type=event_type,
            amount_usd=_safe_event_amount_usd(event_object.get("amount_total") or event_object.get("amount_paid")),
            status="completed",
            metadata_json={
                "stripe_event_id": event_id,
                "stripe_object_id": event_object.get("id"),
                "stripe_customer_id": event_object.get("customer"),
            },
            external_event_id=event_id,
            processed_at=_now_utc_naive(),
        )
    )
    db.commit()
    return {"status": "processed"}


@router.post("/subscription/sync", response_model=BillingPlanResponse)
def sync_subscription_from_stripe(
    workspace_id: int = Query(..., ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    _require_owner_or_admin(db, workspace_id, current_user)
    subscription = _get_or_create_subscription(db, workspace_id)

    stripe_subscription = None
    try:
        if subscription.stripe_subscription_id:
            stripe_subscription = stripe_service.retrieve_subscription(subscription.stripe_subscription_id)
        elif subscription.stripe_customer_id:
            candidates = stripe_service.list_customer_subscriptions(subscription.stripe_customer_id, limit=1)
            if candidates:
                stripe_subscription = candidates[0]
    except StripeNotConfiguredError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=f"Falha ao sincronizar assinatura Stripe: {exc}")

    if not stripe_subscription:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Assinatura Stripe não encontrada para este workspace",
        )

    item_data = ((stripe_subscription.get("items") or {}).get("data") or [{}])[0]
    price_id = (item_data.get("price") or {}).get("id")
    plan_code = stripe_service.resolve_plan_code_by_price_id(price_id)
    stripe_status = stripe_subscription.get("status", "active")

    _apply_subscription_snapshot(
        subscription,
        plan_code=plan_code,
        stripe_customer_id=stripe_subscription.get("customer"),
        stripe_subscription_id=stripe_subscription.get("id"),
        stripe_price_id=price_id,
        status="cancelled" if stripe_status == "canceled" else stripe_status,
        current_period_start=_utc_from_timestamp(stripe_subscription.get("current_period_start")),
        current_period_end=_utc_from_timestamp(stripe_subscription.get("current_period_end")),
    )
    if subscription.status in {"active", "trialing"}:
        subscription.is_blocked = 0
        subscription.blocked_reason = None

    db.add(
        BillingEvent(
            workspace_id=workspace_id,
            event_type="subscription_synced",
            amount_usd=PLAN_PRICES.get(subscription.plan_code, 0.0),
            status="completed",
            metadata_json={
                "stripe_subscription_id": stripe_subscription.get("id"),
                "stripe_status": stripe_status,
            },
            processed_at=_now_utc_naive(),
        )
    )
    db.commit()
    db.refresh(subscription)

    trial_days_left = 0
    if subscription.trial_ends_at:
        trial_days_left = max(0, (subscription.trial_ends_at.date() - _now_utc_naive().date()).days)

    return BillingPlanResponse(
        id=subscription.id,
        workspace_id=subscription.workspace_id,
        plan_code=subscription.plan_code,
        status=subscription.status,
        monthly_price_usd=subscription.monthly_price_usd,
        currency=subscription.currency or "BRL",
        trial_days_left=trial_days_left,
        is_blocked=bool(subscription.is_blocked),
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

    subscription = _get_or_create_subscription(db, workspace_id)

    old_plan = subscription.plan_code
    subscription.plan_code = upgrade_data.plan_code
    subscription.monthly_price_usd = PLAN_PRICES[upgrade_data.plan_code]
    subscription.current_period_start = _now_utc_naive()
    from datetime import timedelta
    subscription.current_period_end = _now_utc_naive() + timedelta(days=30)

    event = BillingEvent(
        workspace_id=workspace_id,
        event_type="plan_upgrade",
        amount_usd=PLAN_PRICES[upgrade_data.plan_code],
        status="completed",
        metadata_json={"old_plan": old_plan, "new_plan": upgrade_data.plan_code},
        processed_at=_now_utc_naive(),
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
        currency=subscription.currency or "BRL",
        trial_days_left=0,
        is_blocked=bool(subscription.is_blocked),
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

    plan_code = plan_limit_service.get_plan_code(db, workspace_id)
    limit = plan_limit_service.get_limit_value(db, workspace_id, resource_type)
    current = plan_limit_service.get_current_usage(db, workspace_id, resource_type)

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
