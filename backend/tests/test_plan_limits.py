import pytest
from fastapi import HTTPException

from app.models.billing import WorkspacePlan
from app.models.board import Board, BoardColumn
from app.models.task import Task
from app.models.user import User
from app.models.workspace import Workspace, WorkspaceMember, MemberRole, MemberStatus, WorkspaceInvitation
from app.services.auth_service import get_password_hash
from app.services.plan_limit_service import (
    PLAN_LIMITS,
    enforce_limit_or_raise,
    get_current_usage,
    get_limit_value,
    get_plan_code,
)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def make_user(db, name: str, email: str, role: str = "member") -> User:
    user = User(
        name=name,
        email=email,
        password_hash=get_password_hash("password"),
        role=role,
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def make_workspace(db, owner: User, slug_suffix: str = "") -> Workspace:
    slug = f"ws-limits-{owner.id}{slug_suffix}"
    ws = Workspace(name=f"WS {slug}", slug=slug, owner_id=owner.id, is_active=1)
    db.add(ws)
    db.commit()
    db.refresh(ws)
    db.add(
        WorkspaceMember(
            workspace_id=ws.id,
            user_id=owner.id,
            role=MemberRole.OWNER.value,
            status=MemberStatus.ACTIVE.value,
            invited_by=owner.id,
        )
    )
    db.commit()
    return ws


def set_plan(db, workspace_id: int, plan_code: str):
    existing = db.query(WorkspacePlan).filter(WorkspacePlan.workspace_id == workspace_id).first()
    if existing:
        existing.plan_code = plan_code
    else:
        db.add(WorkspacePlan(workspace_id=workspace_id, plan_code=plan_code, status="active", monthly_price_usd=0))
    db.commit()


# ---------------------------------------------------------------------------
# get_plan_code
# ---------------------------------------------------------------------------

def test_get_plan_code_returns_free_when_no_plan(db_session):
    owner = make_user(db_session, "Owner", "owner-limits1@test.com")
    ws = make_workspace(db_session, owner)

    code = get_plan_code(db_session, ws.id)
    assert code == "free"


def test_get_plan_code_returns_correct_plan(db_session):
    owner = make_user(db_session, "Owner", "owner-limits2@test.com")
    ws = make_workspace(db_session, owner)
    set_plan(db_session, ws.id, "pro")

    code = get_plan_code(db_session, ws.id)
    assert code == "pro"


def test_get_plan_code_returns_free_when_plan_code_is_null(db_session):
    owner = make_user(db_session, "Owner", "owner-limits3@test.com")
    ws = make_workspace(db_session, owner)
    db_session.add(WorkspacePlan(workspace_id=ws.id, plan_code=None, status="active", monthly_price_usd=0))
    db_session.commit()

    code = get_plan_code(db_session, ws.id)
    assert code == "free"


# ---------------------------------------------------------------------------
# get_limit_value
# ---------------------------------------------------------------------------

def test_get_limit_value_for_known_resource(db_session):
    owner = make_user(db_session, "Owner", "owner-limits4@test.com")
    ws = make_workspace(db_session, owner)
    set_plan(db_session, ws.id, "free")

    limit = get_limit_value(db_session, ws.id, "tasks")
    assert limit == PLAN_LIMITS["free"]["tasks"]


def test_get_limit_value_pro_plan(db_session):
    owner = make_user(db_session, "Owner", "owner-limits5@test.com")
    ws = make_workspace(db_session, owner)
    set_plan(db_session, ws.id, "pro")

    limit = get_limit_value(db_session, ws.id, "members")
    assert limit == PLAN_LIMITS["pro"]["members"]


def test_get_limit_value_unknown_resource_returns_zero(db_session):
    owner = make_user(db_session, "Owner", "owner-limits6@test.com")
    ws = make_workspace(db_session, owner)
    set_plan(db_session, ws.id, "business")

    limit = get_limit_value(db_session, ws.id, "nonexistent_resource")
    assert limit == 0


# ---------------------------------------------------------------------------
# get_current_usage: members
# ---------------------------------------------------------------------------

def test_get_current_usage_members_counts_active_plus_pending(db_session):
    owner = make_user(db_session, "Owner", "owner-limits7@test.com")
    extra = make_user(db_session, "Extra", "extra-limits7@test.com")
    ws = make_workspace(db_session, owner)

    # Add one more active member
    db_session.add(
        WorkspaceMember(
            workspace_id=ws.id,
            user_id=extra.id,
            role=MemberRole.MEMBER.value,
            status=MemberStatus.ACTIVE.value,
            invited_by=owner.id,
        )
    )
    # Add one pending invite
    from datetime import datetime, timedelta
    db_session.add(
        WorkspaceInvitation(
            workspace_id=ws.id,
            email="pending@test.com",
            role="member",
            status="pending",
            invited_by=owner.id,
            token="token-limits7",
            expires_at=datetime.utcnow() + timedelta(days=7),
        )
    )
    db_session.commit()

    usage = get_current_usage(db_session, ws.id, "members")
    # 1 owner + 1 active member + 1 pending invite = 3
    assert usage == 3


# ---------------------------------------------------------------------------
# get_current_usage: tasks
# ---------------------------------------------------------------------------

def test_get_current_usage_tasks_excludes_soft_deleted(db_session):
    owner = make_user(db_session, "Owner", "owner-limits8@test.com")
    ws = make_workspace(db_session, owner)

    board = Board(name="Board", workspace_id=ws.id, owner_id=owner.id)
    db_session.add(board)
    db_session.commit()
    db_session.refresh(board)

    col = BoardColumn(board_id=board.id, name="Col", position=0)
    db_session.add(col)
    db_session.commit()
    db_session.refresh(col)

    from datetime import datetime

    live_task = Task(
        title="Live",
        workspace_id=ws.id,
        board_id=board.id,
        column_id=col.id,
        reporter_id=owner.id,
        priority="low",
        status="open",
        position=0,
        tags=[],
    )
    deleted_task = Task(
        title="Deleted",
        workspace_id=ws.id,
        board_id=board.id,
        column_id=col.id,
        reporter_id=owner.id,
        priority="low",
        status="open",
        position=1,
        tags=[],
        deleted_at=datetime.utcnow(),
    )
    db_session.add_all([live_task, deleted_task])
    db_session.commit()

    usage = get_current_usage(db_session, ws.id, "tasks")
    assert usage == 1  # only the live task


# ---------------------------------------------------------------------------
# enforce_limit_or_raise
# ---------------------------------------------------------------------------

def test_enforce_limit_raises_when_at_limit(db_session):
    owner = make_user(db_session, "Owner", "owner-limits9@test.com")
    ws = make_workspace(db_session, owner)
    set_plan(db_session, ws.id, "free")

    # Free plan: tasks limit = 100. Seed exactly 100 tasks.
    board = Board(name="Board", workspace_id=ws.id, owner_id=owner.id)
    db_session.add(board)
    db_session.commit()
    db_session.refresh(board)
    col = BoardColumn(board_id=board.id, name="Col", position=0)
    db_session.add(col)
    db_session.commit()
    db_session.refresh(col)

    free_limit = PLAN_LIMITS["free"]["tasks"]
    tasks = [
        Task(
            title=f"T{i}",
            workspace_id=ws.id,
            board_id=board.id,
            column_id=col.id,
            reporter_id=owner.id,
            priority="low",
            status="open",
            position=i,
            tags=[],
        )
        for i in range(free_limit)
    ]
    db_session.add_all(tasks)
    db_session.commit()

    with pytest.raises(HTTPException) as exc:
        enforce_limit_or_raise(
            db_session,
            workspace_id=ws.id,
            resource_type="tasks",
            detail="Limite atingido",
        )
    assert exc.value.status_code == 402


def test_enforce_limit_passes_when_below_limit(db_session):
    owner = make_user(db_session, "Owner", "owner-limits10@test.com")
    ws = make_workspace(db_session, owner)
    set_plan(db_session, ws.id, "pro")

    # Pro plan tasks = 1000; we only have 0 tasks
    # Should not raise
    enforce_limit_or_raise(
        db_session,
        workspace_id=ws.id,
        resource_type="tasks",
        detail="Limite atingido",
    )


def test_enforce_limit_skipped_when_limit_is_zero(db_session):
    owner = make_user(db_session, "Owner", "owner-limits11@test.com")
    ws = make_workspace(db_session, owner)
    # No plan → free. "workspaces" resource not in PLAN_LIMITS → limit = 0 → skip
    enforce_limit_or_raise(
        db_session,
        workspace_id=ws.id,
        resource_type="nonexistent_resource",
        detail="Should not raise",
    )  # no exception expected


def test_enforce_limit_members_raises_when_full(db_session):
    owner = make_user(db_session, "Owner", "owner-limits12@test.com")
    ws = make_workspace(db_session, owner)
    set_plan(db_session, ws.id, "free")

    # Free plan members = 3. Owner already counts as 1.
    # Add 2 more to reach limit.
    for i in range(2):
        u = make_user(db_session, f"Member{i}", f"ml-member{i}@test.com")
        db_session.add(
            WorkspaceMember(
                workspace_id=ws.id,
                user_id=u.id,
                role=MemberRole.MEMBER.value,
                status=MemberStatus.ACTIVE.value,
                invited_by=owner.id,
            )
        )
    db_session.commit()

    with pytest.raises(HTTPException) as exc:
        enforce_limit_or_raise(
            db_session,
            workspace_id=ws.id,
            resource_type="members",
            detail="Limite de membros",
        )
    assert exc.value.status_code == 402


# ---------------------------------------------------------------------------
# PLAN_LIMITS constant structure sanity checks
# ---------------------------------------------------------------------------

def test_plan_limits_all_required_resources_exist():
    required = {"members", "tasks", "focus_sessions_per_day", "ai_requests_per_day"}
    for plan in ("free", "pro", "business"):
        assert required.issubset(PLAN_LIMITS[plan].keys()), f"Plan {plan} missing required resource keys"


def test_plan_limits_ascending_order():
    for resource in ("members", "tasks", "focus_sessions_per_day", "ai_requests_per_day"):
        free = PLAN_LIMITS["free"][resource]
        pro = PLAN_LIMITS["pro"][resource]
        business = PLAN_LIMITS["business"][resource]
        assert free <= pro <= business, f"Resource {resource} limits not in ascending order"
