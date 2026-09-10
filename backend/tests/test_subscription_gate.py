"""Testes da dependencia require_active_subscription (P1.2 da auditoria 2026-05-22).

Politica de gating suave:
- workspaces sem WorkspacePlan: passa livre (free implicito)
- status active/trialing + is_blocked=0: passa
- is_blocked=1 ou status in BLOCKING_SUBSCRIPTION_STATUSES: HTTP 402

Cobertura: chamada explicita em POST de boards, tasks, plans, projects,
clients, focus e ai (3 rotas). Read/update/delete e endpoints de billing
nao sao bloqueados.
"""
import pytest
from fastapi import HTTPException

from app.models.billing import WorkspacePlan
from app.services.plan_limit_service import (
    BLOCKING_SUBSCRIPTION_STATUSES,
    require_active_subscription,
)


@pytest.fixture()
def workspace_id(seeded_workspace_context):
    return seeded_workspace_context["acme_workspace"].id


def _get_plan(db, workspace_id: int) -> WorkspacePlan:
    return (
        db.query(WorkspacePlan)
        .filter(WorkspacePlan.workspace_id == workspace_id)
        .one()
    )


def test_passes_when_no_subscription_row(db_session):
    # Workspace sem WorkspacePlan: free implicito, sem gate.
    require_active_subscription(db_session, workspace_id=999_999)


def test_passes_when_status_active(seeded_workspace_context, workspace_id):
    db = seeded_workspace_context["db"]
    plan = _get_plan(db, workspace_id)
    plan.status = "active"
    plan.is_blocked = 0
    db.commit()

    require_active_subscription(db, workspace_id=workspace_id)


def test_passes_when_status_trialing(seeded_workspace_context, workspace_id):
    db = seeded_workspace_context["db"]
    plan = _get_plan(db, workspace_id)
    plan.status = "trialing"
    plan.is_blocked = 0
    db.commit()

    require_active_subscription(db, workspace_id=workspace_id)


@pytest.mark.parametrize("blocking_status", sorted(BLOCKING_SUBSCRIPTION_STATUSES))
def test_blocks_when_subscription_status_is_blocking(
    seeded_workspace_context, workspace_id, blocking_status
):
    db = seeded_workspace_context["db"]
    plan = _get_plan(db, workspace_id)
    plan.status = blocking_status
    plan.is_blocked = 0
    db.commit()

    with pytest.raises(HTTPException) as exc:
        require_active_subscription(db, workspace_id=workspace_id)

    assert exc.value.status_code == 402
    assert "bloqueada" in exc.value.detail.lower()


def test_blocks_when_is_blocked_flag_set_even_if_status_active(
    seeded_workspace_context, workspace_id
):
    db = seeded_workspace_context["db"]
    plan = _get_plan(db, workspace_id)
    plan.status = "active"
    plan.is_blocked = 1
    plan.blocked_reason = "payment_failed"
    db.commit()

    with pytest.raises(HTTPException) as exc:
        require_active_subscription(db, workspace_id=workspace_id)

    assert exc.value.status_code == 402
    assert "payment_failed" in exc.value.detail


def test_block_detail_falls_back_to_status_when_no_reason(
    seeded_workspace_context, workspace_id
):
    db = seeded_workspace_context["db"]
    plan = _get_plan(db, workspace_id)
    plan.status = "past_due"
    plan.is_blocked = 0
    plan.blocked_reason = None
    db.commit()

    with pytest.raises(HTTPException) as exc:
        require_active_subscription(db, workspace_id=workspace_id)

    assert "past_due" in exc.value.detail


def test_blocking_set_covers_known_stripe_terminal_states():
    # Sanidade: garante que a politica cobre tanto "cancelled" (variante usada
    # no codigo) quanto "canceled" (variante da Stripe).
    assert "cancelled" in BLOCKING_SUBSCRIPTION_STATUSES
    assert "canceled" in BLOCKING_SUBSCRIPTION_STATUSES
    assert "past_due" in BLOCKING_SUBSCRIPTION_STATUSES
    assert "unpaid" in BLOCKING_SUBSCRIPTION_STATUSES
