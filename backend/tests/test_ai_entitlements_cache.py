import pytest
from fastapi import HTTPException

from app.models.ai import AIRequest, AIResponse, PlanAIEntitlement
from app.services import ai_service


def _set_entitlement(db, *, plan_code: str, feature: str, enabled: int = 1, daily_quota=None, monthly_quota=None):
    row = (
        db.query(PlanAIEntitlement)
        .filter(
            PlanAIEntitlement.plan_code == plan_code,
            PlanAIEntitlement.feature == feature,
        )
        .first()
    )
    if not row:
        row = PlanAIEntitlement(plan_code=plan_code, feature=feature)
        db.add(row)
    row.enabled = enabled
    row.daily_quota = daily_quota
    row.monthly_quota = monthly_quota
    db.commit()
    return row


def test_next_action_cache_hit_does_not_call_provider_twice(seeded_workspace_context, monkeypatch):
    db = seeded_workspace_context["db"]
    workspace = seeded_workspace_context["acme_workspace"]
    owner = seeded_workspace_context["owner"]
    task = seeded_workspace_context["tasks"]["Desbloquear webhook de cobrança"]
    _set_entitlement(db, plan_code="pro", feature="next_action", daily_quota=100, monthly_quota=3000)

    calls = {"count": 0}

    def fake_call_ai(db, system_prompt, user_prompt):
        calls["count"] += 1
        return {
            "content": '{"next_actions":[{"description":"Revisar assinatura do webhook","estimated_minutes":25,"priority":"high"}]}',
            "prompt_tokens": 10,
            "completion_tokens": 5,
            "estimated_cost_usd": 0.001,
            "latency_ms": 12,
            "provider": "openrouter",
            "model": "test-model",
        }

    monkeypatch.setattr(ai_service, "call_ai", fake_call_ai)

    first = ai_service.generate_next_action(db, workspace.id, task.id, owner.id)
    second = ai_service.generate_next_action(db, workspace.id, task.id, owner.id)

    assert first == second
    assert calls["count"] == 1
    assert db.query(AIResponse).filter(AIResponse.workspace_id == workspace.id).count() == 1
    assert [row.status for row in db.query(AIRequest).order_by(AIRequest.id).all()] == [
        "success",
        "cache_hit",
    ]


def test_next_action_blocks_when_plan_feature_disabled(seeded_workspace_context):
    db = seeded_workspace_context["db"]
    workspace = seeded_workspace_context["acme_workspace"]
    owner = seeded_workspace_context["owner"]
    task = seeded_workspace_context["tasks"]["Desbloquear webhook de cobrança"]
    _set_entitlement(db, plan_code="pro", feature="next_action", enabled=0, daily_quota=100)

    with pytest.raises(HTTPException) as exc:
        ai_service.generate_next_action(db, workspace.id, task.id, owner.id)

    assert exc.value.status_code == 402
    assert db.query(AIRequest).count() == 0


def test_task_breakdown_enforces_daily_quota_before_provider(seeded_workspace_context, monkeypatch):
    db = seeded_workspace_context["db"]
    workspace = seeded_workspace_context["acme_workspace"]
    owner = seeded_workspace_context["owner"]
    _set_entitlement(db, plan_code="pro", feature="task_breakdown", enabled=1, daily_quota=0)

    def fail_call_ai(db, system_prompt, user_prompt):
        raise AssertionError("provider should not be called after quota is exhausted")

    monkeypatch.setattr(ai_service, "call_ai", fail_call_ai)

    with pytest.raises(HTTPException) as exc:
        ai_service.generate_task_breakdown(
            db,
            workspace.id,
            "Desbloquear cobrança",
            "Quebrar investigação de webhook",
            owner.id,
        )

    assert exc.value.status_code == 402
    assert db.query(AIRequest).count() == 0
