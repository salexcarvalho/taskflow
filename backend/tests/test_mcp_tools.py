import pytest
from fastapi import HTTPException

from app.mcp.server import _tool_create_plan, _tool_create_task
from app.models.billing import WorkspacePlan
from app.models.board import Board


def test_mcp_create_plan_respects_blocked_subscription(seeded_workspace_context):
    db = seeded_workspace_context["db"]
    workspace = seeded_workspace_context["acme_workspace"]
    user = seeded_workspace_context["workspace_admin"]
    subscription = db.query(WorkspacePlan).filter(WorkspacePlan.workspace_id == workspace.id).one()
    subscription.status = "past_due"
    subscription.is_blocked = 1
    db.commit()

    with pytest.raises(HTTPException) as exc:
        _tool_create_plan(db, user, {"workspace_id": workspace.id, "title": "Blocked"})

    assert exc.value.status_code == 402


def test_mcp_create_task_allows_task_without_project(seeded_workspace_context):
    db = seeded_workspace_context["db"]
    workspace = seeded_workspace_context["acme_workspace"]
    user = seeded_workspace_context["workspace_admin"]
    board = db.query(Board).filter(Board.workspace_id == workspace.id).first()

    result = _tool_create_task(db, user, {"board_id": board.id, "title": "MCP task"})

    assert result["ok"] is True
    assert result["data"]["workspace_id"] == workspace.id
