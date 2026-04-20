from app.models.audit import Notification, NotificationOutbox
from app.models.user import User
from app.models.workspace import MemberRole, MemberStatus, Workspace, WorkspaceMember
from app.routers import notifications as notifications_router
from app.schemas.audit import NotificationEnqueueRequest, NotificationPreferenceUpdate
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
        slug=f"workspace-outbox-{owner.id}",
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


def test_notification_preferences_default_and_update(db_session):
    user = create_user(db_session, "User", "notif-pref@test.com", "password123")
    workspace = create_workspace_with_owner(db_session, user)

    pref = notifications_router.get_notification_preferences(
        workspace_id=workspace.id,
        db=db_session,
        current_user=user,
    )
    assert pref.email_enabled is True
    assert pref.in_app_enabled is True

    updated = notifications_router.update_notification_preferences(
        payload=NotificationPreferenceUpdate(
            email_enabled=False,
            in_app_enabled=True,
            quiet_hours_start="22:00",
            quiet_hours_end="07:00",
        ),
        workspace_id=workspace.id,
        db=db_session,
        current_user=user,
    )
    assert updated.email_enabled is False
    assert updated.in_app_enabled is True
    assert updated.quiet_hours_start == "22:00"


def test_enqueue_creates_only_enabled_channels(db_session):
    user = create_user(db_session, "User", "notif-enqueue@test.com", "password123")
    workspace = create_workspace_with_owner(db_session, user)

    notifications_router.update_notification_preferences(
        payload=NotificationPreferenceUpdate(email_enabled=False, in_app_enabled=True),
        workspace_id=workspace.id,
        db=db_session,
        current_user=user,
    )

    result = notifications_router.enqueue_notification_item(
        payload=NotificationEnqueueRequest(
            title="Nova tarefa",
            message="Você recebeu uma tarefa",
            notification_type="info",
            event_type="task.assigned",
            dedup_key="task-123",
        ),
        workspace_id=workspace.id,
        db=db_session,
        current_user=user,
    )

    assert result["queued"] == 1
    assert result["channels"] == ["in_app"]

    rows = db_session.query(NotificationOutbox).all()
    assert len(rows) == 1
    assert rows[0].channel == "in_app"


def test_process_outbox_sends_in_app_and_retries_email_failure(db_session):
    user = create_user(db_session, "User", "notif-process@test.com", "password123")
    workspace = create_workspace_with_owner(db_session, user)

    notifications_router.update_notification_preferences(
        payload=NotificationPreferenceUpdate(email_enabled=True, in_app_enabled=True),
        workspace_id=workspace.id,
        db=db_session,
        current_user=user,
    )

    notifications_router.enqueue_notification_item(
        payload=NotificationEnqueueRequest(
            title="Lembrete",
            message="Hora de revisar seu board",
            notification_type="warning",
            event_type="focus.reminder",
            dedup_key="focus-1",
        ),
        workspace_id=workspace.id,
        db=db_session,
        current_user=user,
    )

    result = notifications_router.process_notification_outbox(
        workspace_id=workspace.id,
        limit=10,
        db=db_session,
        current_user=user,
    )

    assert result.processed == 2
    assert result.sent == 1
    assert result.failed == 1

    notifications = db_session.query(Notification).all()
    assert len(notifications) == 1
    assert notifications[0].title == "Lembrete"

    failed_email = (
        db_session.query(NotificationOutbox)
        .filter(NotificationOutbox.channel == "email")
        .first()
    )
    assert failed_email is not None
    assert failed_email.status == "failed"
    assert failed_email.attempts >= 1
