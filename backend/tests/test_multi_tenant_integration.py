import pytest
from fastapi import HTTPException

from app.routers import audit as audit_router
from app.routers import boards as boards_router
from app.routers import notifications as notifications_router
from app.routers import plans as plans_router
from app.routers import tasks as tasks_router
from app.models.user import User


def _assert_forbidden(callable_):
    with pytest.raises(HTTPException) as exc:
        callable_()
    assert exc.value.status_code == 403


def test_workspace_member_cannot_list_other_workspace_resources(seeded_workspace_context):
    db = seeded_workspace_context["db"]
    acme_owner = seeded_workspace_context["owner"]
    ops_workspace = seeded_workspace_context["ops_workspace"]

    _assert_forbidden(
        lambda: boards_router.list_boards(
            db=db,
            current_user=acme_owner,
            workspace_id=ops_workspace.id,
        )
    )
    _assert_forbidden(
        lambda: tasks_router.list_tasks(
            workspace_id=ops_workspace.id,
            db=db,
            current_user=acme_owner,
        )
    )
    _assert_forbidden(
        lambda: plans_router.list_plans(
            workspace_id=ops_workspace.id,
            db=db,
            current_user=acme_owner,
        )
    )
    _assert_forbidden(
        lambda: audit_router.list_audit_logs(
            workspace_id=ops_workspace.id,
            action=None,
            action_search=None,
            resource_type=None,
            resource_type_search=None,
            actor_user_id=None,
            resource_id=None,
            q=None,
            from_date=None,
            to_date=None,
            order="desc",
            page=1,
            limit=20,
            db=db,
            current_user=acme_owner,
        )
    )
    _assert_forbidden(
        lambda: notifications_router.list_notifications(
            workspace_id=ops_workspace.id,
            user_id=None,
            unread_only=False,
            page=1,
            limit=20,
            db=db,
            current_user=acme_owner,
        )
    )


def test_invalid_workspace_id_returns_not_found_for_tenant_filters(seeded_workspace_context):
    db = seeded_workspace_context["db"]
    acme_owner = seeded_workspace_context["owner"]

    with pytest.raises(HTTPException) as exc:
        tasks_router.list_tasks(
            workspace_id=999999,
            db=db,
            current_user=acme_owner,
        )

    assert exc.value.status_code == 404


def test_super_admin_can_read_platform_scoped_audit_when_workspace_is_explicit(seeded_workspace_context):
    db = seeded_workspace_context["db"]
    workspace = seeded_workspace_context["acme_workspace"]
    super_admin = db.query(User).filter_by(email="superadmin@taskflow.io").one()

    result = audit_router.list_audit_logs(
        workspace_id=workspace.id,
        action=None,
        action_search=None,
        resource_type=None,
        resource_type_search=None,
        actor_user_id=None,
        resource_id=None,
        q=None,
        from_date=None,
        to_date=None,
        order="desc",
        page=1,
        limit=20,
        db=db,
        current_user=super_admin,
    )

    assert result.total >= 1
