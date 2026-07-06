from datetime import UTC, datetime, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas.billing import (
    BillingCatalogAdminPlanResponse,
    BillingCatalogPlanResponse,
    BillingCatalogPlanUpdateRequest,
    BillingDisputeResponse,
    BillingDisputesPageResponse,
    BillingInvoiceResponse,
    BillingPlanResponse,
    BillingSubscriberResponse,
    BillingSubscribersPageResponse,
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
from app.models.workspace import Workspace
from app.models.ai import PlanAIEntitlement
from app.models.billing import (
    BillingCatalogPlan,
    WorkspacePlan,
    PlanEntitlement,
    BillingEvent,
    SubscriptionLimit,
)
from app.services.authorization_service import (
    get_current_user_dep,
    is_platform_admin,
    require_permission,
)
from app.services import stripe_service
from app.services.audit_service import log_audit_event
from app.services.ai_entitlement_service import ensure_default_entitlements
from app.services.payment_gateway import get_payment_gateway
from app.services import plan_limit_service
from app.services.stripe_service import StripeNotConfiguredError
from app.config import settings

router = APIRouter(prefix="/billing", tags=["billing"])


PLAN_LIMITS = plan_limit_service.PLAN_LIMITS
PAYMENT_GATEWAY = get_payment_gateway("stripe")

DEFAULT_PLAN_CATALOG = (
    {
        "code": "free",
        "name": "Free",
        "description": "Para quem está começando e quer explorar o sistema sem compromisso.",
        "monthly_price_brl": 0.0,
        "annual_price_brl": 0.0,
        "max_workspaces": 1,
        "max_members": 5,
        "storage_gb": 1,
        "badge": None,
        "button_label": "Começar grátis",
        "stripe_price_id": None,
        "highlight": 0,
        "contact_sales": 0,
        "is_active": 1,
        "sort_order": 0,
        "features": [
            "1 workspace",
            "5 membros",
            "1 GB de storage",
            "Boards básicos",
            "Até 50 tarefas",
        ],
        "absent_features": [
            "Relatórios avançados",
            "Integrações",
            "RBAC avançado",
        ],
    },
    {
        "code": "pro",
        "name": "Pro",
        "description": "Para times que precisam de mais poder, colaboração e integrações.",
        "monthly_price_brl": 49.0,
        "annual_price_brl": 470.0,
        "max_workspaces": 3,
        "max_members": 25,
        "storage_gb": 10,
        "badge": "Mais popular",
        "button_label": "Assinar Pro",
        "stripe_price_id": None,
        "highlight": 1,
        "contact_sales": 0,
        "is_active": 1,
        "sort_order": 1,
        "features": [
            "3 workspaces",
            "25 membros",
            "10 GB de storage",
            "Boards ilimitados",
            "Relatórios avançados",
            "Integrações",
        ],
        "absent_features": [
            "RBAC avançado",
            "Acesso à API",
        ],
    },
    {
        "code": "business",
        "name": "Business",
        "description": "Para organizações que precisam de controle granular e escalabilidade.",
        "monthly_price_brl": 149.0,
        "annual_price_brl": 1430.0,
        "max_workspaces": 10,
        "max_members": 100,
        "storage_gb": 50,
        "badge": None,
        "button_label": "Assinar Business",
        "stripe_price_id": None,
        "highlight": 0,
        "contact_sales": 0,
        "is_active": 1,
        "sort_order": 2,
        "features": [
            "10 workspaces",
            "100 membros",
            "50 GB de storage",
            "RBAC avançado",
            "Acesso à API",
            "SSO / SAML",
            "Suporte prioritário",
        ],
        "absent_features": [],
    },
    {
        "code": "enterprise",
        "name": "Enterprise",
        "description": "Solução sob medida com SLA dedicado, onboarding e suporte 24/7.",
        "monthly_price_brl": None,
        "annual_price_brl": None,
        "max_workspaces": None,
        "max_members": None,
        "storage_gb": None,
        "badge": None,
        "button_label": "Falar com vendas",
        "stripe_price_id": None,
        "highlight": 0,
        "contact_sales": 1,
        "is_active": 1,
        "sort_order": 3,
        "features": [
            "Workspaces ilimitados",
            "Membros ilimitados",
            "Storage ilimitado",
            "SLA dedicado",
            "Onboarding customizado",
            "Contrato enterprise",
            "Suporte 24/7",
        ],
        "absent_features": [],
    },
)


def _normalize_text_list(values: Optional[list[str]]) -> list[str]:
    if not values:
        return []
    normalized = []
    for value in values:
        item = str(value or "").strip()
        if item:
            normalized.append(item)
    return normalized


def _serialize_catalog_plan(
    plan: BillingCatalogPlan,
    *,
    include_internal: bool = False,
) -> BillingCatalogPlanResponse | BillingCatalogAdminPlanResponse:
    payload = {
        "code": plan.code,
        "name": plan.name,
        "description": plan.description,
        "monthly_price_brl": plan.monthly_price_brl,
        "annual_price_brl": plan.annual_price_brl,
        "max_workspaces": plan.max_workspaces,
        "max_members": plan.max_members,
        "storage_gb": plan.storage_gb,
        "badge": plan.badge,
        "button_label": plan.button_label,
        "highlight": bool(plan.highlight),
        "contact_sales": bool(plan.contact_sales),
        "is_active": bool(plan.is_active),
        "sort_order": plan.sort_order or 0,
        "features": _normalize_text_list(plan.features),
        "absent_features": _normalize_text_list(plan.absent_features),
    }

    if include_internal:
        return BillingCatalogAdminPlanResponse(
            **payload,
            stripe_price_id=plan.stripe_price_id,
        )

    return BillingCatalogPlanResponse(
        **payload,
    )


def _ensure_plan_catalog_seeded(db: Session) -> None:
    existing_plans = {plan.code: plan for plan in db.query(BillingCatalogPlan).all()}
    existing_codes = set(existing_plans)
    missing = [payload for payload in DEFAULT_PLAN_CATALOG if payload["code"] not in existing_codes]
    for payload in missing:
        db.add(BillingCatalogPlan(**payload))

    updated = False
    for payload in DEFAULT_PLAN_CATALOG:
        current = existing_plans.get(payload["code"])
        if not current:
            continue
        if not current.stripe_price_id and payload.get("stripe_price_id"):
            current.stripe_price_id = payload["stripe_price_id"]
            db.add(current)
            updated = True

    if missing or updated:
        db.commit()


def _list_catalog_plans(db: Session, *, include_inactive: bool = False) -> list[BillingCatalogPlan]:
    _ensure_plan_catalog_seeded(db)
    query = db.query(BillingCatalogPlan)
    if not include_inactive:
        query = query.filter(BillingCatalogPlan.is_active == 1)
    return (
        query.order_by(BillingCatalogPlan.sort_order.asc(), BillingCatalogPlan.id.asc())
        .all()
    )


def _get_catalog_plan(
    db: Session,
    plan_code: Optional[str],
    *,
    include_inactive: bool = True,
) -> Optional[BillingCatalogPlan]:
    normalized_code = str(plan_code or "").strip().lower()
    if not normalized_code:
        return None

    _ensure_plan_catalog_seeded(db)
    query = db.query(BillingCatalogPlan).filter(BillingCatalogPlan.code == normalized_code)
    if not include_inactive:
        query = query.filter(BillingCatalogPlan.is_active == 1)
    return query.first()


def _require_catalog_plan(
    db: Session,
    plan_code: str,
    *,
    include_inactive: bool = False,
) -> BillingCatalogPlan:
    plan = _get_catalog_plan(db, plan_code, include_inactive=include_inactive)
    if plan:
        return plan

    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail="Plano não encontrado",
    )


def _get_catalog_price_brl(db: Session, plan_code: Optional[str]) -> float:
    plan = _get_catalog_plan(db, plan_code, include_inactive=True)
    if not plan or plan.monthly_price_brl is None:
        return 0.0
    return float(plan.monthly_price_brl)


def _get_catalog_stripe_price_id(db: Session, plan_code: Optional[str]) -> Optional[str]:
    plan = _get_catalog_plan(db, plan_code, include_inactive=True)
    if not plan:
        return None
    return plan.stripe_price_id or None


def _resolve_plan_code_from_price_id(db: Session, price_id: Optional[str]) -> Optional[str]:
    if not price_id:
        return None

    _ensure_plan_catalog_seeded(db)
    catalog_match = (
        db.query(BillingCatalogPlan)
        .filter(BillingCatalogPlan.stripe_price_id == price_id)
        .first()
    )
    if catalog_match:
        return catalog_match.code

    return None


def _require_catalog_editor(current_user: User) -> None:
    if is_platform_admin(current_user):
        return

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Somente admins da plataforma podem editar o catálogo de planos.",
    )


@router.get("/stripe/status")
def get_stripe_status(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    _require_catalog_editor(current_user)
    catalog = _list_catalog_plans(db, include_inactive=True)
    paid_plans = [
        {
            "code": plan.code,
            "active": bool(plan.is_active),
            "self_service_checkout": not bool(plan.contact_sales) and plan.monthly_price_brl is not None and plan.code != "free",
            "stripe_price_id_configured": bool(plan.stripe_price_id),
        }
        for plan in catalog
        if plan.code != "free"
    ]

    return {
        "stripe_secret_key_configured": bool(settings.STRIPE_SECRET_KEY),
        "stripe_webhook_secret_configured": bool(settings.STRIPE_WEBHOOK_SECRET),
        "stripe_price_id_env_configured": bool(settings.STRIPE_PRICE_ID),
        "stripe_publishable_key_configured": bool(settings.STRIPE_PUBLISHABLE_KEY),
        "webhook_allows_insecure_payloads": bool(settings.STRIPE_ALLOW_INSECURE_WEBHOOKS),
        "catalog_price_ids": paid_plans,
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


def _audit_billing_event(
    db: Session,
    *,
    workspace_id: int,
    actor_user_id: int,
    action: str,
    resource_id: int,
    metadata: Optional[dict] = None,
) -> None:
    log_audit_event(
        db,
        workspace_id=workspace_id,
        actor_user_id=actor_user_id,
        action=action,
        resource_type="billing",
        resource_id=resource_id,
        metadata=metadata,
    )


def _subscription_audit_actor_id(subscription: WorkspacePlan) -> Optional[int]:
    if subscription.workspace and subscription.workspace.owner_id:
        return subscription.workspace.owner_id
    return None


def _apply_subscription_snapshot(
    subscription: WorkspacePlan,
    *,
    plan_code: Optional[str] = None,
    monthly_price_brl: Optional[float] = None,
    stripe_customer_id: Optional[str] = None,
    stripe_subscription_id: Optional[str] = None,
    stripe_price_id: Optional[str] = None,
    status: Optional[str] = None,
    current_period_start: Optional[datetime] = None,
    current_period_end: Optional[datetime] = None,
) -> None:
    if plan_code:
        subscription.plan_code = plan_code
    if monthly_price_brl is not None:
        subscription.monthly_price_usd = monthly_price_brl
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


@router.get("/plans", response_model=list[BillingCatalogPlanResponse])
def list_plans(db: Session = Depends(get_db)):
    return [_serialize_catalog_plan(plan) for plan in _list_catalog_plans(db)]


@router.get("/plans/catalog", response_model=list[BillingCatalogAdminPlanResponse])
def list_plan_catalog(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    _require_catalog_editor(current_user)
    return [
        _serialize_catalog_plan(plan, include_internal=True)
        for plan in _list_catalog_plans(db, include_inactive=True)
    ]


@router.put("/plans/catalog/{plan_code}", response_model=BillingCatalogAdminPlanResponse)
def update_plan_catalog(
    plan_code: str,
    payload: BillingCatalogPlanUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    _require_catalog_editor(current_user)

    normalized_code = str(plan_code or "").strip().lower()
    if not normalized_code:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Código de plano inválido",
        )

    plan = _get_catalog_plan(db, normalized_code, include_inactive=True)
    if plan is None:
        plan = BillingCatalogPlan(code=normalized_code)

    plan.name = payload.name.strip()
    plan.description = payload.description.strip() if payload.description else None
    plan.monthly_price_brl = payload.monthly_price_brl
    plan.annual_price_brl = payload.annual_price_brl
    plan.max_workspaces = payload.max_workspaces
    plan.max_members = payload.max_members
    plan.storage_gb = payload.storage_gb
    plan.badge = payload.badge.strip() if payload.badge else None
    plan.button_label = payload.button_label.strip() if payload.button_label else None
    plan.stripe_price_id = payload.stripe_price_id.strip() if payload.stripe_price_id else None
    plan.highlight = 1 if payload.highlight else 0
    plan.contact_sales = 1 if payload.contact_sales else 0
    plan.is_active = 1 if payload.is_active else 0
    plan.sort_order = payload.sort_order
    plan.features = _normalize_text_list(payload.features)
    plan.absent_features = _normalize_text_list(payload.absent_features)

    db.add(plan)
    db.commit()
    db.refresh(plan)
    return _serialize_catalog_plan(plan, include_internal=True)


@router.get("/plans/{plan_code}/entitlements", response_model=list[FeatureEntitlementResponse])
def get_plan_entitlements(plan_code: str, db: Session = Depends(get_db)):
    _require_catalog_plan(db, plan_code, include_inactive=False)
    ensure_default_entitlements(db)
    entitlements = []
    features = ["boards", "tasks", "plans", "focus_sessions", "ai", "invites", "analytics"]
    for index, feature in enumerate(features, start=1):
        entitlements.append(
            FeatureEntitlementResponse(
                id=index,
                plan_code=plan_code,
                feature=feature,
                enabled=True,
                daily_quota=None,
                monthly_quota=None,
            )
        )
    ai_rows = (
        db.query(PlanAIEntitlement)
        .filter(PlanAIEntitlement.plan_code == plan_code)
        .order_by(PlanAIEntitlement.feature.asc())
        .all()
    )
    for row in ai_rows:
        entitlements.append(
            FeatureEntitlementResponse(
                id=10000 + row.id,
                plan_code=row.plan_code,
                feature=row.feature,
                enabled=bool(row.enabled),
                daily_quota=row.daily_quota,
                monthly_quota=row.monthly_quota,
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

    selected_plan = _get_catalog_plan(db, payload.plan_code, include_inactive=False)
    if not selected_plan:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Plano inválido",
        )

    if selected_plan.code == "free":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Plano free não requer checkout",
        )
    selected_price_id = _get_catalog_stripe_price_id(db, selected_plan.code)
    if selected_plan.contact_sales or selected_plan.monthly_price_brl is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Este plano requer contato com vendas e não possui checkout self-service.",
        )
    if not selected_price_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Price ID Stripe não configurado para este plano no catálogo.",
        )

    subscription = _get_or_create_subscription(db, payload.workspace_id)

    success_url = payload.success_url or "http://localhost:3200/settings/billing?status=success"
    cancel_url = payload.cancel_url or "http://localhost:3200/settings/billing?status=cancel"

    try:
        stripe_result = PAYMENT_GATEWAY.create_checkout_session(
            workspace_id=payload.workspace_id,
            plan_code=selected_plan.code,
            customer_email=current_user.email,
            success_url=success_url,
            cancel_url=cancel_url,
            customer_id=subscription.stripe_customer_id,
            price_id=selected_price_id,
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
        status="checkout_pending",
    )

    event = BillingEvent(
        workspace_id=payload.workspace_id,
        event_type="checkout_session_created",
        amount_usd=float(selected_plan.monthly_price_brl),
        status="pending",
        metadata_json={
            "plan_code": selected_plan.code,
            "stripe_session_id": stripe_result.get("session_id"),
        },
        processed_at=_now_utc_naive(),
    )
    db.add(event)
    db.flush()
    _audit_billing_event(
        db,
        workspace_id=payload.workspace_id,
        actor_user_id=current_user.id,
        action="billing.checkout_session_created",
        resource_id=event.id,
        metadata={
            "plan_code": selected_plan.code,
            "gateway": PAYMENT_GATEWAY.name,
            "stripe_session_id": stripe_result.get("session_id"),
        },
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
        portal_url = PAYMENT_GATEWAY.create_billing_portal_session(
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
        event = PAYMENT_GATEWAY.construct_webhook_event(payload, stripe_signature)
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
            actor_user_id = duplicated_event.workspace.owner_id if duplicated_event.workspace else None
            _audit_billing_event(
                db,
                workspace_id=duplicated_event.workspace_id,
                actor_user_id=actor_user_id,
                action="billing.stripe_webhook_duplicate_ignored",
                resource_id=duplicated_event.id,
                metadata={"stripe_event_id": event_id},
            )
            db.commit()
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
            monthly_price_brl=_get_catalog_price_brl(db, plan_code),
            stripe_customer_id=event_object.get("customer"),
            stripe_subscription_id=event_object.get("subscription"),
            stripe_price_id=_get_catalog_stripe_price_id(db, plan_code),
            status="active",
        )
        subscription.is_blocked = 0
        subscription.blocked_reason = None

    elif event_type in {"customer.subscription.updated", "customer.subscription.created"}:
        item_data = ((event_object.get("items") or {}).get("data") or [{}])[0]
        price_id = (item_data.get("price") or {}).get("id")
        resolved_plan_code = _resolve_plan_code_from_price_id(db, price_id)
        if price_id and not resolved_plan_code:
            _apply_subscription_snapshot(subscription, status="incomplete")
            subscription.is_blocked = 1
            subscription.blocked_reason = "unknown_stripe_price_id"
            resolved_plan_code = None
        mapped_status = event_object.get("status", "active")
        if resolved_plan_code:
            _apply_subscription_snapshot(
                subscription,
                plan_code=resolved_plan_code,
                monthly_price_brl=_get_catalog_price_brl(db, resolved_plan_code),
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

    billing_event = BillingEvent(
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
    db.add(billing_event)
    db.flush()
    _audit_billing_event(
        db,
        workspace_id=subscription.workspace_id,
        actor_user_id=_subscription_audit_actor_id(subscription),
        action="billing.stripe_webhook_processed",
        resource_id=billing_event.id,
        metadata={
            "stripe_event_id": event_id,
            "event_type": event_type,
            "gateway": PAYMENT_GATEWAY.name,
            "subscription_status": subscription.status,
            "plan_code": subscription.plan_code,
        },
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
            stripe_subscription = PAYMENT_GATEWAY.retrieve_subscription(subscription.stripe_subscription_id)
        elif subscription.stripe_customer_id:
            candidates = PAYMENT_GATEWAY.list_customer_subscriptions(subscription.stripe_customer_id, limit=1)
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
    plan_code = _resolve_plan_code_from_price_id(db, price_id)
    stripe_status = stripe_subscription.get("status", "active")
    if price_id and not plan_code:
        _apply_subscription_snapshot(subscription, status="incomplete")
        subscription.is_blocked = 1
        subscription.blocked_reason = "unknown_stripe_price_id"
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Assinatura Stripe usa Price ID não cadastrado no catálogo.",
        )

    _apply_subscription_snapshot(
        subscription,
        plan_code=plan_code,
        monthly_price_brl=_get_catalog_price_brl(db, plan_code),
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

    event = BillingEvent(
        workspace_id=workspace_id,
        event_type="subscription_synced",
        amount_usd=_get_catalog_price_brl(db, subscription.plan_code),
        status="completed",
        metadata_json={
            "stripe_subscription_id": stripe_subscription.get("id"),
            "stripe_status": stripe_status,
        },
        processed_at=_now_utc_naive(),
    )
    db.add(event)
    db.flush()
    _audit_billing_event(
        db,
        workspace_id=workspace_id,
        actor_user_id=current_user.id,
        action="billing.subscription_synced",
        resource_id=event.id,
        metadata={
            "stripe_subscription_id": stripe_subscription.get("id"),
            "stripe_status": stripe_status,
            "plan_code": subscription.plan_code,
        },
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

    selected_plan = _get_catalog_plan(db, upgrade_data.plan_code, include_inactive=False)
    if not selected_plan:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Plano inválido",
        )

    if selected_plan.contact_sales:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Este plano requer contato com vendas e não pode ser aplicado por upgrade direto.",
        )

    target_price = float(selected_plan.monthly_price_brl or 0.0)
    if target_price > 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                "Planos pagos exigem checkout via Stripe. "
                "Use POST /billing/checkout/session para assinar este plano."
            ),
        )

    subscription = _get_or_create_subscription(db, workspace_id)

    old_plan = subscription.plan_code
    subscription.plan_code = selected_plan.code
    subscription.monthly_price_usd = _get_catalog_price_brl(db, selected_plan.code)
    subscription.current_period_start = _now_utc_naive()
    subscription.current_period_end = _now_utc_naive() + timedelta(days=30)

    event = BillingEvent(
        workspace_id=workspace_id,
        event_type="plan_upgrade",
        amount_usd=_get_catalog_price_brl(db, selected_plan.code),
        status="completed",
        metadata_json={"old_plan": old_plan, "new_plan": selected_plan.code},
        processed_at=_now_utc_naive(),
    )
    db.add(event)
    db.flush()
    _audit_billing_event(
        db,
        workspace_id=workspace_id,
        actor_user_id=current_user.id,
        action="billing.plan_upgrade",
        resource_id=event.id,
        metadata={"old_plan": old_plan, "new_plan": selected_plan.code},
    )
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

    plan_limit = plan_limit_service.sync_subscription_limit(
        db,
        workspace_id=workspace_id,
        resource_type=resource_type,
    )
    db.commit()
    limit = int(plan_limit.limit_value or 0)
    current = int(plan_limit.current_value or 0)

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


DISPUTE_EVENT_TYPES = {"invoice.payment_failed", "charge.dispute.created", "charge.dispute.updated"}
INVOICE_EVENT_TYPES = {"invoice.paid", "invoice.payment_failed"}


def _require_platform_admin(current_user: User) -> None:
    if not is_platform_admin(current_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Somente admins da plataforma podem acessar esta visão cross-tenant.",
        )


@router.get("/subscribers", response_model=BillingSubscribersPageResponse)
def list_subscribers(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    _require_platform_admin(current_user)

    query = db.query(WorkspacePlan, Workspace, User).join(
        Workspace, WorkspacePlan.workspace_id == Workspace.id
    ).outerjoin(User, Workspace.owner_id == User.id)

    total = query.count()
    pages = (total + limit - 1) // limit if total else 0
    rows = (
        query.order_by(WorkspacePlan.created_at.desc())
        .offset((page - 1) * limit)
        .limit(limit)
        .all()
    )

    items = [
        BillingSubscriberResponse(
            workspace_id=plan.workspace_id,
            workspace_name=workspace.name,
            owner_email=owner.email if owner else None,
            plan_code=plan.plan_code,
            status=plan.status,
            monthly_price_usd=plan.monthly_price_usd or 0.0,
            currency=plan.currency or "BRL",
            is_blocked=bool(plan.is_blocked),
            current_period_start=plan.current_period_start,
            current_period_end=plan.current_period_end,
        )
        for plan, workspace, owner in rows
    ]

    return BillingSubscribersPageResponse(items=items, total=total, page=page, limit=limit, pages=pages)


@router.get("/disputes", response_model=BillingDisputesPageResponse)
def list_disputes(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    _require_platform_admin(current_user)

    query = (
        db.query(BillingEvent, Workspace)
        .join(Workspace, BillingEvent.workspace_id == Workspace.id)
        .filter(BillingEvent.event_type.in_(DISPUTE_EVENT_TYPES))
    )

    total = query.count()
    pages = (total + limit - 1) // limit if total else 0
    rows = (
        query.order_by(BillingEvent.created_at.desc())
        .offset((page - 1) * limit)
        .limit(limit)
        .all()
    )

    items = [
        BillingDisputeResponse(
            id=event.id,
            workspace_id=event.workspace_id,
            workspace_name=workspace.name,
            event_type=event.event_type,
            amount_usd=event.amount_usd,
            status=event.status,
            created_at=event.created_at,
        )
        for event, workspace in rows
    ]

    return BillingDisputesPageResponse(items=items, total=total, page=page, limit=limit, pages=pages)


@router.get("/invoices", response_model=list[BillingInvoiceResponse])
def list_invoices(
    workspace_id: int = Query(..., ge=1),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    _require_owner_or_admin(db, workspace_id, current_user)

    events = (
        db.query(BillingEvent)
        .filter(
            BillingEvent.workspace_id == workspace_id,
            BillingEvent.event_type.in_(INVOICE_EVENT_TYPES),
        )
        .order_by(BillingEvent.created_at.desc())
        .limit(limit)
        .all()
    )
    return [
        BillingInvoiceResponse(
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
    for resource_type in limits:
        plan_limit_service.sync_subscription_limit(
            db,
            workspace_id=workspace_id,
            resource_type=resource_type,
        )
    db.commit()

    return {"plan_code": plan_code, "limits": limits}
