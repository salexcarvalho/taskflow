import asyncio

import pytest
from fastapi import HTTPException

from app.models.billing import BillingEvent, WorkspacePlan
from app.models.user import User
from app.models.workspace import MemberRole, MemberStatus, Workspace, WorkspaceMember
from app.routers import billing as billing_router
from app.schemas.billing import CheckoutSessionRequest
from app.services.auth_service import get_password_hash


class DummyRequest:
    def __init__(self, body: bytes = b"{}"):
        self._body = body

    async def body(self) -> bytes:
        return self._body


def create_user(db_session, name: str, email: str, password: str, role: str = "member") -> User:
    user = User(
        name=name,
        email=email,
        password_hash=get_password_hash(password),
        role=role,
        is_active=True,
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


def create_workspace_with_owner(db_session, owner: User) -> Workspace:
    workspace = Workspace(
        name=f"Workspace {owner.id}",
        slug=f"workspace-billing-{owner.id}",
        owner_id=owner.id,
        is_active=1,
    )
    db_session.add(workspace)
    db_session.commit()
    db_session.refresh(workspace)

    owner_member = WorkspaceMember(
        workspace_id=workspace.id,
        user_id=owner.id,
        role=MemberRole.OWNER.value,
        status=MemberStatus.ACTIVE.value,
        invited_by=owner.id,
    )
    db_session.add(owner_member)
    db_session.commit()
    return workspace


def create_subscription(db_session, workspace_id: int) -> WorkspacePlan:
    subscription = WorkspacePlan(
        workspace_id=workspace_id,
        plan_code="free",
        status="active",
        monthly_price_usd=0.0,
    )
    db_session.add(subscription)
    db_session.commit()
    db_session.refresh(subscription)
    return subscription


def test_webhook_checkout_completed_updates_subscription(db_session, monkeypatch):
    owner = create_user(db_session, "Owner", "owner-billing1@test.com", "password123")
    workspace = create_workspace_with_owner(db_session, owner)
    subscription = create_subscription(db_session, workspace.id)

    event = {
        "id": "evt_checkout_completed_1",
        "type": "checkout.session.completed",
        "data": {
            "object": {
                "id": "cs_test_123",
                "customer": "cus_123",
                "subscription": "sub_123",
                "metadata": {
                    "workspace_id": str(workspace.id),
                    "plan_code": "pro",
                },
                "amount_total": 4900,
            }
        },
    }

    monkeypatch.setattr(
        billing_router.PAYMENT_GATEWAY,
        "construct_webhook_event",
        lambda payload, signature: event,
    )

    result = asyncio.run(
        billing_router.handle_stripe_webhook(
            request=DummyRequest(),
            stripe_signature=None,
            db=db_session,
        )
    )

    db_session.refresh(subscription)
    assert result["status"] == "processed"
    assert subscription.plan_code == "pro"
    assert subscription.stripe_customer_id == "cus_123"
    assert subscription.stripe_subscription_id == "sub_123"
    assert subscription.status == "active"

    stored_event = (
        db_session.query(BillingEvent)
        .filter(BillingEvent.external_event_id == "evt_checkout_completed_1")
        .first()
    )
    assert stored_event is not None
    assert stored_event.amount_usd == 49.0
    assert subscription.monthly_price_usd == 49.0


def test_webhook_invoice_failed_blocks_subscription(db_session, monkeypatch):
    owner = create_user(db_session, "Owner", "owner-billing2@test.com", "password123")
    workspace = create_workspace_with_owner(db_session, owner)
    subscription = create_subscription(db_session, workspace.id)
    subscription.stripe_customer_id = "cus_payment_failed"
    db_session.commit()

    event = {
        "id": "evt_invoice_failed_1",
        "type": "invoice.payment_failed",
        "data": {
            "object": {
                "id": "in_001",
                "customer": "cus_payment_failed",
                "amount_paid": 4900,
            }
        },
    }

    monkeypatch.setattr(
        billing_router.PAYMENT_GATEWAY,
        "construct_webhook_event",
        lambda payload, signature: event,
    )

    result = asyncio.run(
        billing_router.handle_stripe_webhook(
            request=DummyRequest(),
            stripe_signature=None,
            db=db_session,
        )
    )

    db_session.refresh(subscription)
    assert result["status"] == "processed"
    assert subscription.status == "past_due"
    assert subscription.is_blocked == 1
    assert subscription.blocked_reason == "payment_failed"


def test_webhook_duplicate_event_is_ignored(db_session, monkeypatch):
    owner = create_user(db_session, "Owner", "owner-billing3@test.com", "password123")
    workspace = create_workspace_with_owner(db_session, owner)
    create_subscription(db_session, workspace.id)

    db_session.add(
        BillingEvent(
            workspace_id=workspace.id,
            event_type="checkout.session.completed",
            amount_usd=19.0,
            status="completed",
            metadata_json={"seed": True},
            external_event_id="evt_duplicate_1",
        )
    )
    db_session.commit()

    event = {
        "id": "evt_duplicate_1",
        "type": "checkout.session.completed",
        "data": {"object": {"metadata": {"workspace_id": str(workspace.id)}}},
    }

    monkeypatch.setattr(
        billing_router.PAYMENT_GATEWAY,
        "construct_webhook_event",
        lambda payload, signature: event,
    )

    result = asyncio.run(
        billing_router.handle_stripe_webhook(
            request=DummyRequest(),
            stripe_signature=None,
            db=db_session,
        )
    )

    assert result["status"] == "ignored"
    assert result["reason"] == "duplicate"

    events = (
        db_session.query(BillingEvent)
        .filter(BillingEvent.external_event_id == "evt_duplicate_1")
        .all()
    )
    assert len(events) == 1


def test_checkout_and_sync_subscription_flow(db_session, monkeypatch):
    owner = create_user(db_session, "Owner", "owner-billing4@test.com", "password123")
    workspace = create_workspace_with_owner(db_session, owner)
    create_subscription(db_session, workspace.id)

    admin = create_user(
        db_session,
        "Super Admin",
        "superadmin-billing-checkout@test.com",
        "password123",
        role="super_admin",
    )
    billing_router.update_plan_catalog(
        plan_code="pro",
        payload=billing_router.BillingCatalogPlanUpdateRequest(
            name="Pro",
            description="Para times que precisam de mais poder, colaboração e integrações.",
            monthly_price_brl=49.0,
            annual_price_brl=470.0,
            max_workspaces=3,
            max_members=25,
            storage_gb=10,
            badge="Mais popular",
            button_label="Assinar Pro",
            stripe_price_id="price_catalog_pro",
            highlight=True,
            contact_sales=False,
            is_active=True,
            sort_order=1,
            features=["3 workspaces", "25 membros"],
            absent_features=["SSO / SAML"],
        ),
        db=db_session,
        current_user=admin,
    )
    billing_router.update_plan_catalog(
        plan_code="business",
        payload=billing_router.BillingCatalogPlanUpdateRequest(
            name="Business",
            description="Para organizações que precisam de controle granular e escalabilidade.",
            monthly_price_brl=149.0,
            annual_price_brl=1430.0,
            max_workspaces=10,
            max_members=100,
            storage_gb=50,
            badge=None,
            button_label="Assinar Business",
            stripe_price_id="price_catalog_business",
            highlight=False,
            contact_sales=False,
            is_active=True,
            sort_order=2,
            features=["10 workspaces", "100 membros"],
            absent_features=[],
        ),
        db=db_session,
        current_user=admin,
    )

    captured_checkout = {}

    monkeypatch.setattr(
        billing_router.PAYMENT_GATEWAY,
        "create_checkout_session",
        lambda **kwargs: captured_checkout.update(kwargs) or {
            "checkout_url": "https://checkout.stripe.test/session_1",
            "session_id": "cs_test_001",
            "customer_id": "cus_sync_001",
            "subscription_id": "sub_sync_001",
            "price_id": kwargs["price_id"],
        },
    )

    checkout = billing_router.create_checkout_session(
        payload=CheckoutSessionRequest(
            workspace_id=workspace.id,
            plan_code="pro",
            success_url="http://localhost:3200/settings?checkout=success",
            cancel_url="http://localhost:3200/settings?checkout=cancel",
        ),
        db=db_session,
        current_user=owner,
    )
    assert checkout.checkout_url.startswith("https://checkout.stripe.test/")
    assert captured_checkout["price_id"] == "price_catalog_pro"

    checkout_event = (
        db_session.query(BillingEvent)
        .filter(BillingEvent.workspace_id == workspace.id, BillingEvent.event_type == "checkout_session_created")
        .first()
    )
    assert checkout_event is not None
    assert checkout_event.amount_usd == 49.0

    monkeypatch.setattr(
        billing_router.PAYMENT_GATEWAY,
        "retrieve_subscription",
        lambda subscription_id: {
            "id": subscription_id,
            "customer": "cus_sync_001",
            "status": "active",
            "current_period_start": 1700000000,
            "current_period_end": 1702592000,
            "items": {
                "data": [
                    {
                        "price": {
                            "id": "price_catalog_business",
                        }
                    }
                ]
            },
        },
    )

    synced = billing_router.sync_subscription_from_stripe(
        workspace_id=workspace.id,
        db=db_session,
        current_user=owner,
    )
    assert synced.plan_code == "business"
    assert synced.status == "active"
    assert synced.is_blocked is False
    assert synced.monthly_price_usd == 149.0


def test_list_plans_returns_seeded_catalog(db_session):
    plans = billing_router.list_plans(db=db_session)

    assert [plan.code for plan in plans] == ["free", "pro", "business", "enterprise"]
    assert plans[1].monthly_price_brl == 49.0
    assert plans[2].annual_price_brl == 1430.0
    assert plans[3].contact_sales is True


def test_update_plan_catalog_reflects_in_public_listing(db_session):
    admin = create_user(
        db_session,
        "Super Admin",
        "superadmin-billing@test.com",
        "password123",
        role="super_admin",
    )

    updated = billing_router.update_plan_catalog(
        plan_code="pro",
        payload=billing_router.BillingCatalogPlanUpdateRequest(
            name="Pro Flex",
            description="Plano ajustado para squads com ritmo alto.",
            monthly_price_brl=79.0,
            annual_price_brl=758.0,
            max_workspaces=5,
            max_members=40,
            storage_gb=25,
            badge="Novo",
            button_label="Assinar Pro Flex",
            stripe_price_id="price_pro_flex",
            highlight=True,
            contact_sales=False,
            is_active=True,
            sort_order=1,
            features=["5 workspaces", "40 membros", "25 GB de storage"],
            absent_features=["SSO / SAML"],
        ),
        db=db_session,
        current_user=admin,
    )

    assert updated.name == "Pro Flex"
    assert updated.monthly_price_brl == 79.0
    assert updated.stripe_price_id == "price_pro_flex"

    public_listing = billing_router.list_plans(db=db_session)
    pro_plan = next(plan for plan in public_listing if plan.code == "pro")

    assert pro_plan.name == "Pro Flex"
    assert pro_plan.button_label == "Assinar Pro Flex"
    assert pro_plan.features == ["5 workspaces", "40 membros", "25 GB de storage"]


def test_checkout_requires_catalog_stripe_price_id(db_session):
    owner = create_user(db_session, "Owner", "owner-billing5@test.com", "password123")
    admin = create_user(db_session, "Admin", "admin-billing5@test.com", "password123", role="super_admin")
    workspace = create_workspace_with_owner(db_session, owner)

    billing_router.update_plan_catalog(
        plan_code="pro",
        payload=billing_router.BillingCatalogPlanUpdateRequest(
            name="Pro",
            description="Plano Pro sem vínculo Stripe.",
            monthly_price_brl=49.0,
            annual_price_brl=470.0,
            max_workspaces=3,
            max_members=25,
            storage_gb=10,
            badge=None,
            button_label="Assinar Pro",
            stripe_price_id=None,
            highlight=False,
            contact_sales=False,
            is_active=True,
            sort_order=1,
            features=["3 workspaces"],
            absent_features=[],
        ),
        db=db_session,
        current_user=admin,
    )

    with pytest.raises(HTTPException) as exc:
        billing_router.create_checkout_session(
            payload=CheckoutSessionRequest(
                workspace_id=workspace.id,
                plan_code="pro",
                success_url="http://localhost:3200/settings?checkout=success",
                cancel_url="http://localhost:3200/settings?checkout=cancel",
            ),
            db=db_session,
            current_user=owner,
        )

    assert exc.value.status_code == 400
    assert exc.value.detail == "Price ID Stripe não configurado para este plano no catálogo."


def test_webhook_requires_signature_when_secret_is_configured(db_session, monkeypatch):
    monkeypatch.setattr(billing_router.stripe_service.settings, "STRIPE_WEBHOOK_SECRET", "whsec_abc")
    monkeypatch.setattr(
        billing_router.stripe_service.settings,
        "STRIPE_ALLOW_INSECURE_WEBHOOKS",
        False,
    )

    with pytest.raises(HTTPException) as exc:
        asyncio.run(
            billing_router.handle_stripe_webhook(
                request=DummyRequest(body=b'{"id":"evt_1","type":"invoice.paid","data":{"object":{}}}'),
                stripe_signature=None,
                db=db_session,
            )
        )

    assert exc.value.status_code == 400


def test_webhook_requires_secret_when_signature_validation_is_unavailable(db_session, monkeypatch):
    monkeypatch.setattr(billing_router.stripe_service.settings, "STRIPE_WEBHOOK_SECRET", None)
    monkeypatch.setattr(
        billing_router.stripe_service.settings,
        "STRIPE_ALLOW_INSECURE_WEBHOOKS",
        False,
    )

    with pytest.raises(HTTPException) as exc:
        asyncio.run(
            billing_router.handle_stripe_webhook(
                request=DummyRequest(body=b'{"id":"evt_1","type":"invoice.paid","data":{"object":{}}}'),
                stripe_signature=None,
                db=db_session,
            )
        )

    assert exc.value.status_code == 400
    assert "STRIPE_WEBHOOK_SECRET" in exc.value.detail
