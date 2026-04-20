from datetime import UTC, datetime, timedelta

import pytest
from fastapi import HTTPException

from app.models.audit import AuditLog, Notification
from app.models.user import User
from app.models.workspace import MemberRole, MemberStatus, Workspace, WorkspaceMember
from app.routers import audit as audit_router
from app.routers import notifications as notifications_router
from app.services.auth_service import get_password_hash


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
        slug=f"workspace-audit-{owner.id}",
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


def add_member(db_session, workspace: Workspace, user: User, role: str):
    member = WorkspaceMember(
        workspace_id=workspace.id,
        user_id=user.id,
        role=role,
        status=MemberStatus.ACTIVE.value,
        invited_by=workspace.owner_id,
    )
    db_session.add(member)
    db_session.commit()
    db_session.refresh(member)
    return member


def test_audit_log_filters_partial_date_and_pagination(db_session):
    owner = create_user(db_session, "Owner", "owner-audit@test.com", "password123")
    manager = create_user(db_session, "Manager", "manager-audit@test.com", "password123")
    workspace = create_workspace_with_owner(db_session, owner)
    add_member(db_session, workspace, manager, MemberRole.MANAGER.value)

    now = datetime.now(UTC).replace(tzinfo=None)
    rows = [
        AuditLog(
            workspace_id=workspace.id,
            actor_user_id=owner.id,
            action="workspace.member.updated",
            resource_type="workspace_member",
            resource_id=10,
            metadata_json={"role": "admin"},
            created_at=now - timedelta(days=3),
        ),
        AuditLog(
            workspace_id=workspace.id,
            actor_user_id=owner.id,
            action="workspace.invite.created",
            resource_type="workspace_invitation",
            resource_id=11,
            metadata_json={"email": "x@test.com"},
            created_at=now - timedelta(hours=12),
        ),
        AuditLog(
            workspace_id=workspace.id,
            actor_user_id=manager.id,
            action="workspace.ownership.transferred",
            resource_type="workspace",
            resource_id=workspace.id,
            metadata_json={"target_user_id": manager.id},
            created_at=now - timedelta(hours=2),
        ),
    ]
    db_session.add_all(rows)
    db_session.commit()

    result = audit_router.list_audit_logs(
        workspace_id=workspace.id,
        q="invite",
        action=None,
        action_search=None,
        resource_type=None,
        resource_type_search=None,
        actor_user_id=None,
        resource_id=None,
        from_date=now - timedelta(days=1),
        to_date=now,
        order="desc",
        page=1,
        limit=5,
        db=db_session,
        current_user=manager,
    )

    assert result.total == 1
    assert result.items[0].action == "workspace.invite.created"

    page_limited = audit_router.list_audit_logs(
        workspace_id=workspace.id,
        q=None,
        action=None,
        action_search=None,
        resource_type=None,
        resource_type_search=None,
        actor_user_id=None,
        resource_id=None,
        from_date=None,
        to_date=None,
        order="desc",
        page=1,
        limit=2,
        db=db_session,
        current_user=manager,
    )
    assert page_limited.total == 3
    assert len(page_limited.items) == 2
    assert page_limited.pages == 2


def test_notifications_list_and_mark_read(db_session):
    owner = create_user(db_session, "Owner", "owner-notif@test.com", "password123")
    member = create_user(db_session, "Member", "member-notif@test.com", "password123")
    other = create_user(db_session, "Other", "other-notif@test.com", "password123")
    workspace = create_workspace_with_owner(db_session, owner)
    add_member(db_session, workspace, member, MemberRole.MEMBER.value)
    add_member(db_session, workspace, other, MemberRole.MEMBER.value)

    mine = Notification(
        workspace_id=workspace.id,
        user_id=member.id,
        title="Minha notificação",
        message="Detalhe",
        notification_type="info",
        is_read=0,
    )
    someone_else = Notification(
        workspace_id=workspace.id,
        user_id=other.id,
        title="Outra pessoa",
        message="Detalhe",
        notification_type="info",
        is_read=0,
    )
    db_session.add_all([mine, someone_else])
    db_session.commit()
    db_session.refresh(mine)
    db_session.refresh(someone_else)

    listed = notifications_router.list_notifications(
        workspace_id=workspace.id,
        user_id=None,
        unread_only=False,
        page=1,
        limit=20,
        db=db_session,
        current_user=member,
    )
    assert listed.total == 1
    assert listed.items[0].id == mine.id
    assert listed.unread_count == 1

    with pytest.raises(HTTPException) as exc:
        notifications_router.mark_notification_read(
            notification_id=someone_else.id,
            workspace_id=workspace.id,
            db=db_session,
            current_user=member,
        )
    assert exc.value.status_code == 403

    updated = notifications_router.mark_notification_read(
        notification_id=mine.id,
        workspace_id=workspace.id,
        db=db_session,
        current_user=member,
    )
    assert updated.is_read == 1

    all_read = notifications_router.mark_all_notifications_read(
        workspace_id=workspace.id,
        db=db_session,
        current_user=member,
    )
    assert all_read.updated == 0
