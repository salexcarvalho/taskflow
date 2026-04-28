from __future__ import annotations

import secrets
from datetime import datetime, timedelta, timezone

from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.models.ai import AIInsight, AIUsageLog, WorkspaceAIBudget, WorkspaceAIUsageDaily
from app.models.audit import AuditLog, Notification, NotificationOutbox, NotificationPreference
from app.models.billing import BillingEvent, SubscriptionLimit, WorkspacePlan
from app.models.board import Board, BoardColumn
from app.models.client import Client
from app.models.favorite import WorkspaceFavorite
from app.models.focus import FocusSession, FocusSessionEvent
from app.models.plan import Plan, PlanObjective, PlanTask
from app.models.task import Task
from app.models.user import RefreshToken, User
from app.models.workspace import (
    InvitationStatus,
    MemberStatus,
    Workspace,
    WorkspaceInvitation,
    WorkspaceMember,
)
from app.services.auth_service import get_password_hash


DEFAULT_PASSWORD = "Taskflow123!"


def utcnow_naive() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def get_or_create_user(
    db: Session,
    *,
    name: str,
    email: str,
    role: str = "member",
    password: str = DEFAULT_PASSWORD,
    is_active: bool = True,
) -> User:
    user = db.query(User).filter(User.email == email.lower()).first()
    if not user:
        user = User(
            name=name,
            email=email.lower(),
            role=role,
            password_hash=get_password_hash(password),
            is_active=is_active,
        )
        db.add(user)
        db.flush()
        return user

    user.name = name
    user.role = role
    user.is_active = is_active
    user.password_hash = get_password_hash(password)
    db.flush()
    return user


def get_or_create_workspace(
    db: Session,
    *,
    name: str,
    slug: str,
    owner_id: int,
    description: str | None = None,
    is_active: int = 1,
) -> Workspace:
    workspace = db.query(Workspace).filter(Workspace.slug == slug).first()
    if not workspace:
        workspace = Workspace(
            name=name,
            slug=slug,
            owner_id=owner_id,
            description=description,
            is_active=is_active,
        )
        db.add(workspace)
        db.flush()
        return workspace

    workspace.name = name
    workspace.owner_id = owner_id
    workspace.description = description
    workspace.is_active = is_active
    db.flush()
    return workspace


def upsert_workspace_member(
    db: Session,
    *,
    workspace_id: int,
    user_id: int,
    role: str,
    status: str = MemberStatus.ACTIVE.value,
    invited_by: int | None = None,
    joined_at: datetime | None = None,
) -> WorkspaceMember:
    member = (
        db.query(WorkspaceMember)
        .filter(
            WorkspaceMember.workspace_id == workspace_id,
            WorkspaceMember.user_id == user_id,
        )
        .first()
    )
    if not member:
        member = WorkspaceMember(
            workspace_id=workspace_id,
            user_id=user_id,
            role=role,
            status=status,
            invited_by=invited_by,
            joined_at=joined_at or utcnow_naive(),
        )
        db.add(member)
        db.flush()
        return member

    member.role = role
    member.status = status
    member.invited_by = invited_by
    if joined_at:
        member.joined_at = joined_at
    db.flush()
    return member


def get_or_create_invitation(
    db: Session,
    *,
    workspace_id: int,
    email: str,
    role: str = "member",
    invited_by: int | None = None,
    status: str = InvitationStatus.PENDING.value,
    expires_in_days: int = 7,
) -> WorkspaceInvitation:
    invite = (
        db.query(WorkspaceInvitation)
        .filter(
            WorkspaceInvitation.workspace_id == workspace_id,
            WorkspaceInvitation.email == email.lower(),
            WorkspaceInvitation.status == status,
        )
        .first()
    )
    if not invite:
        invite = WorkspaceInvitation(
            workspace_id=workspace_id,
            email=email.lower(),
            role=role,
            token=secrets.token_urlsafe(24),
            invited_by=invited_by,
            status=status,
            expires_at=utcnow_naive() + timedelta(days=expires_in_days),
        )
        db.add(invite)
        db.flush()
        return invite

    invite.role = role
    invite.invited_by = invited_by
    invite.expires_at = utcnow_naive() + timedelta(days=expires_in_days)
    db.flush()
    return invite


def get_or_create_board(
    db: Session,
    *,
    workspace_id: int,
    owner_id: int,
    name: str,
    description: str | None = None,
) -> Board:
    board = (
        db.query(Board)
        .filter(
            Board.workspace_id == workspace_id,
            Board.name == name,
        )
        .first()
    )
    if not board:
        board = Board(
            workspace_id=workspace_id,
            owner_id=owner_id,
            name=name,
            description=description,
        )
        db.add(board)
        db.flush()
        return board

    board.owner_id = owner_id
    board.description = description
    db.flush()
    return board


def upsert_board_column(
    db: Session,
    *,
    board_id: int,
    name: str,
    position: int,
    color: str,
    status: str | None = None,
) -> BoardColumn:
    column = (
        db.query(BoardColumn)
        .filter(
            BoardColumn.board_id == board_id,
            BoardColumn.name == name,
        )
        .first()
    )
    if not column:
        column = BoardColumn(
            board_id=board_id,
            name=name,
            position=position,
            color=color,
            status=status,
        )
        db.add(column)
        db.flush()
        return column

    column.position = position
    column.color = color
    column.status = status
    db.flush()
    return column


def get_or_create_client(
    db: Session,
    *,
    workspace_id: int,
    name: str,
    company_name: str | None = None,
    email: str | None = None,
    phone: str | None = None,
    document: str | None = None,
    notes: str | None = None,
    is_active: bool = True,
) -> Client:
    client = (
        db.query(Client)
        .filter(
            Client.workspace_id == workspace_id,
            Client.name == name,
        )
        .first()
    )
    if not client:
        client = Client(
            workspace_id=workspace_id,
            name=name,
            company_name=company_name,
            email=email,
            phone=phone,
            document=document,
            notes=notes,
            is_active=is_active,
        )
        db.add(client)
        db.flush()
        return client

    client.company_name = company_name
    client.email = email
    client.phone = phone
    client.document = document
    client.notes = notes
    client.is_active = is_active
    db.flush()
    return client


def _resolve_task_project_id(
    db: Session,
    *,
    workspace_id: int,
    reporter_id: int,
    project_id: int | None,
) -> int:
    if project_id is not None:
        return project_id

    default_plan = (
        db.query(Plan)
        .filter(
            Plan.workspace_id == workspace_id,
            Plan.is_default == 1,
        )
        .order_by(Plan.id.asc())
        .first()
    )
    if default_plan is None:
        default_plan = (
            db.query(Plan)
            .filter(Plan.workspace_id == workspace_id)
            .order_by(Plan.id.asc())
            .first()
        )
    if default_plan is None:
        default_plan = Plan(
            workspace_id=workspace_id,
            owner_id=reporter_id,
            title="Backlog",
            description="Projeto padrão para seeds",
            status="active",
            is_default=1,
        )
        db.add(default_plan)
        db.flush()

    return default_plan.id


def get_or_create_task(
    db: Session,
    *,
    workspace_id: int,
    reporter_id: int,
    task_payload: dict,
    project_id: int | None = None,
) -> Task:
    title = task_payload["title"]
    details = task_payload.get("details") or {}
    resolved_project_id = _resolve_task_project_id(
        db,
        workspace_id=workspace_id,
        reporter_id=reporter_id,
        project_id=project_id,
    )

    task = (
        db.query(Task)
        .filter(
            Task.workspace_id == workspace_id,
            Task.title == title,
            Task.deleted_at.is_(None),
        )
        .first()
    )
    if not task:
        task = Task(
            workspace_id=workspace_id,
            board_id=task_payload["board_id"],
            column_id=task_payload["column_id"],
            title=title,
            description=task_payload.get("description"),
            reporter_id=reporter_id,
            assignee_id=task_payload.get("assignee_id"),
            status=task_payload["status"],
            priority=task_payload["priority"],
            position=task_payload.get("position", 0),
            start_date=details.get("start_date"),
            due_date=task_payload.get("due_date"),
            tags=task_payload.get("tags") or [],
            checklist=details.get("checklist") or [],
            watcher_user_ids=details.get("watcher_user_ids") or [],
            estimated_time_minutes=details.get("estimated_time_minutes"),
            actual_time_minutes=details.get("actual_time_minutes"),
            is_blocked=details.get("is_blocked", 0),
            parent_task_id=details.get("parent_task_id"),
            project_id=resolved_project_id,
        )
        db.add(task)
        db.flush()
        return task

    task.board_id = task_payload["board_id"]
    task.column_id = task_payload["column_id"]
    task.description = task_payload.get("description")
    task.reporter_id = reporter_id
    task.assignee_id = task_payload.get("assignee_id")
    task.status = task_payload["status"]
    task.priority = task_payload["priority"]
    task.position = task_payload.get("position", 0)
    task.start_date = details.get("start_date")
    task.due_date = task_payload.get("due_date")
    task.tags = task_payload.get("tags") or []
    task.checklist = details.get("checklist") or []
    task.watcher_user_ids = details.get("watcher_user_ids") or []
    task.estimated_time_minutes = details.get("estimated_time_minutes")
    task.actual_time_minutes = details.get("actual_time_minutes")
    task.is_blocked = details.get("is_blocked", 0)
    task.parent_task_id = details.get("parent_task_id")
    task.project_id = resolved_project_id
    task.deleted_at = None
    db.flush()
    return task


def get_or_create_plan(
    db: Session,
    *,
    workspace_id: int,
    owner_id: int,
    title: str,
    description: str | None = None,
    status: str = "active",
    start_date=None,
    end_date=None,
) -> Plan:
    plan = (
        db.query(Plan)
        .filter(
            Plan.workspace_id == workspace_id,
            Plan.title == title,
        )
        .first()
    )
    if not plan:
        plan = Plan(
            workspace_id=workspace_id,
            owner_id=owner_id,
            title=title,
            description=description,
            status=status,
            start_date=start_date,
            end_date=end_date,
        )
        db.add(plan)
        db.flush()
        return plan

    plan.owner_id = owner_id
    plan.description = description
    plan.status = status
    plan.start_date = start_date
    plan.end_date = end_date
    db.flush()
    return plan


def upsert_plan_objective(
    db: Session,
    *,
    plan_id: int,
    title: str,
    position: int,
    status: str = "pending",
    description: str | None = None,
) -> PlanObjective:
    objective = (
        db.query(PlanObjective)
        .filter(
            PlanObjective.plan_id == plan_id,
            PlanObjective.title == title,
        )
        .first()
    )
    if not objective:
        objective = PlanObjective(
            plan_id=plan_id,
            title=title,
            position=position,
            status=status,
            description=description,
        )
        db.add(objective)
        db.flush()
        return objective

    objective.position = position
    objective.status = status
    objective.description = description
    db.flush()
    return objective


def ensure_plan_task_link(db: Session, *, plan_id: int, task_id: int) -> None:
    exists = (
        db.query(PlanTask)
        .filter(
            PlanTask.plan_id == plan_id,
            PlanTask.task_id == task_id,
        )
        .first()
    )
    if not exists:
        db.add(PlanTask(plan_id=plan_id, task_id=task_id))
        db.flush()


def get_or_create_focus_session(
    db: Session,
    *,
    workspace_id: int,
    user_id: int,
    task_id: int,
    status: str,
    started_at: datetime,
    paused_at: datetime | None = None,
    resumed_at: datetime | None = None,
    ended_at: datetime | None = None,
    total_elapsed_seconds: int = 0,
    last_alert_minute: int = 0,
) -> FocusSession:
    session = (
        db.query(FocusSession)
        .filter(
            FocusSession.workspace_id == workspace_id,
            FocusSession.user_id == user_id,
            FocusSession.task_id == task_id,
            FocusSession.status == status,
            FocusSession.started_at == started_at,
        )
        .first()
    )
    if not session:
        session = FocusSession(
            workspace_id=workspace_id,
            user_id=user_id,
            task_id=task_id,
            status=status,
            started_at=started_at,
            paused_at=paused_at,
            resumed_at=resumed_at,
            ended_at=ended_at,
            total_elapsed_seconds=total_elapsed_seconds,
            last_alert_minute=last_alert_minute,
        )
        db.add(session)
        db.flush()
        return session

    session.paused_at = paused_at
    session.resumed_at = resumed_at
    session.ended_at = ended_at
    session.total_elapsed_seconds = total_elapsed_seconds
    session.last_alert_minute = last_alert_minute
    db.flush()
    return session


def ensure_focus_event(
    db: Session,
    *,
    focus_session_id: int,
    event_type: str,
    payload_json=None,
) -> FocusSessionEvent:
    event = (
        db.query(FocusSessionEvent)
        .filter(
            FocusSessionEvent.focus_session_id == focus_session_id,
            FocusSessionEvent.event_type == event_type,
        )
        .first()
    )
    if not event:
        event = FocusSessionEvent(
            focus_session_id=focus_session_id,
            event_type=event_type,
            payload_json=payload_json or {},
        )
        db.add(event)
        db.flush()
        return event

    event.payload_json = payload_json or {}
    db.flush()
    return event


def upsert_workspace_ai_budget(
    db: Session,
    *,
    workspace_id: int,
    daily_limit_usd: float,
    monthly_limit_usd: float,
    soft_limit_percent: int,
    hard_limit_percent: int,
) -> WorkspaceAIBudget:
    budget = (
        db.query(WorkspaceAIBudget)
        .filter(WorkspaceAIBudget.workspace_id == workspace_id)
        .first()
    )
    if not budget:
        budget = WorkspaceAIBudget(
            workspace_id=workspace_id,
            daily_limit_usd=daily_limit_usd,
            monthly_limit_usd=monthly_limit_usd,
            soft_limit_percent=soft_limit_percent,
            hard_limit_percent=hard_limit_percent,
        )
        db.add(budget)
        db.flush()
        return budget

    budget.daily_limit_usd = daily_limit_usd
    budget.monthly_limit_usd = monthly_limit_usd
    budget.soft_limit_percent = soft_limit_percent
    budget.hard_limit_percent = hard_limit_percent
    db.flush()
    return budget


def upsert_workspace_ai_usage_daily(
    db: Session,
    *,
    workspace_id: int,
    date: str,
    total_requests: int,
    total_tokens: int,
    estimated_cost_usd: float,
) -> WorkspaceAIUsageDaily:
    usage = (
        db.query(WorkspaceAIUsageDaily)
        .filter(
            WorkspaceAIUsageDaily.workspace_id == workspace_id,
            WorkspaceAIUsageDaily.date == date,
        )
        .first()
    )
    if not usage:
        usage = WorkspaceAIUsageDaily(
            workspace_id=workspace_id,
            date=date,
            total_requests=total_requests,
            total_tokens=total_tokens,
            estimated_cost_usd=estimated_cost_usd,
        )
        db.add(usage)
        db.flush()
        return usage

    usage.total_requests = total_requests
    usage.total_tokens = total_tokens
    usage.estimated_cost_usd = estimated_cost_usd
    db.flush()
    return usage


def ensure_ai_usage_log(
    db: Session,
    *,
    workspace_id: int,
    user_id: int | None,
    feature: str,
    provider: str,
    model: str,
    prompt_tokens: int | None,
    completion_tokens: int | None,
    estimated_cost_usd: float | None,
    latency_ms: int | None,
    status: str,
    error_message: str | None = None,
) -> AIUsageLog:
    row = (
        db.query(AIUsageLog)
        .filter(
            AIUsageLog.workspace_id == workspace_id,
            AIUsageLog.feature == feature,
            AIUsageLog.model == model,
            AIUsageLog.status == status,
        )
        .first()
    )
    if not row:
        row = AIUsageLog(
            workspace_id=workspace_id,
            user_id=user_id,
            feature=feature,
            provider=provider,
            model=model,
            prompt_tokens=prompt_tokens,
            completion_tokens=completion_tokens,
            estimated_cost_usd=estimated_cost_usd,
            latency_ms=latency_ms,
            status=status,
            error_message=error_message,
        )
        db.add(row)
        db.flush()
        return row

    row.user_id = user_id
    row.provider = provider
    row.prompt_tokens = prompt_tokens
    row.completion_tokens = completion_tokens
    row.estimated_cost_usd = estimated_cost_usd
    row.latency_ms = latency_ms
    row.error_message = error_message
    db.flush()
    return row


def ensure_ai_insight(
    db: Session,
    *,
    workspace_id: int,
    task_id: int | None,
    user_id: int | None,
    insight_type: str,
    payload_json,
    score: float | None = None,
    source: str = "local",
    confidence: float | None = None,
) -> AIInsight:
    row = (
        db.query(AIInsight)
        .filter(
            AIInsight.workspace_id == workspace_id,
            AIInsight.task_id == task_id,
            AIInsight.insight_type == insight_type,
        )
        .first()
    )
    if not row:
        row = AIInsight(
            workspace_id=workspace_id,
            task_id=task_id,
            user_id=user_id,
            insight_type=insight_type,
            payload_json=payload_json,
            score=score,
            source=source,
            confidence=confidence,
        )
        db.add(row)
        db.flush()
        return row

    row.user_id = user_id
    row.payload_json = payload_json
    row.score = score
    row.source = source
    row.confidence = confidence
    db.flush()
    return row


def upsert_workspace_plan(
    db: Session,
    *,
    workspace_id: int,
    plan_code: str,
    status: str,
    monthly_price_usd: float,
    billing_email: str | None = None,
) -> WorkspacePlan:
    row = db.query(WorkspacePlan).filter(WorkspacePlan.workspace_id == workspace_id).first()
    if not row:
        row = WorkspacePlan(
            workspace_id=workspace_id,
            plan_code=plan_code,
            status=status,
            monthly_price_usd=monthly_price_usd,
            billing_email=billing_email,
        )
        db.add(row)
        db.flush()
        return row

    row.plan_code = plan_code
    row.status = status
    row.monthly_price_usd = monthly_price_usd
    row.billing_email = billing_email
    db.flush()
    return row


def ensure_billing_event(
    db: Session,
    *,
    workspace_id: int,
    event_type: str,
    status: str,
    amount_usd: float | None = None,
    metadata_json: str | None = None,
) -> BillingEvent:
    row = (
        db.query(BillingEvent)
        .filter(
            BillingEvent.workspace_id == workspace_id,
            BillingEvent.event_type == event_type,
            BillingEvent.status == status,
        )
        .first()
    )
    if not row:
        row = BillingEvent(
            workspace_id=workspace_id,
            event_type=event_type,
            status=status,
            amount_usd=amount_usd,
            metadata_json=metadata_json,
        )
        db.add(row)
        db.flush()
        return row

    row.amount_usd = amount_usd
    row.metadata_json = metadata_json
    db.flush()
    return row


def upsert_subscription_limit(
    db: Session,
    *,
    workspace_id: int,
    resource_type: str,
    current_value: int,
    limit_value: int,
    reset_at: datetime | None = None,
) -> SubscriptionLimit:
    row = (
        db.query(SubscriptionLimit)
        .filter(
            SubscriptionLimit.workspace_id == workspace_id,
            SubscriptionLimit.resource_type == resource_type,
        )
        .first()
    )
    if not row:
        row = SubscriptionLimit(
            workspace_id=workspace_id,
            resource_type=resource_type,
            current_value=current_value,
            limit_value=limit_value,
            reset_at=reset_at,
        )
        db.add(row)
        db.flush()
        return row

    row.current_value = current_value
    row.limit_value = limit_value
    row.reset_at = reset_at
    db.flush()
    return row


def ensure_audit_log(
    db: Session,
    *,
    workspace_id: int,
    actor_user_id: int,
    action: str,
    resource_type: str,
    resource_id: int,
    metadata_json=None,
) -> AuditLog:
    row = (
        db.query(AuditLog)
        .filter(
            AuditLog.workspace_id == workspace_id,
            AuditLog.action == action,
            AuditLog.resource_type == resource_type,
            AuditLog.resource_id == resource_id,
        )
        .first()
    )
    if not row:
        row = AuditLog(
            workspace_id=workspace_id,
            actor_user_id=actor_user_id,
            action=action,
            resource_type=resource_type,
            resource_id=resource_id,
            metadata_json=metadata_json or {},
        )
        db.add(row)
        db.flush()
        return row

    row.actor_user_id = actor_user_id
    row.metadata_json = metadata_json or {}
    db.flush()
    return row


def ensure_notification(
    db: Session,
    *,
    workspace_id: int,
    user_id: int,
    title: str,
    message: str,
    notification_type: str = "info",
) -> Notification:
    row = (
        db.query(Notification)
        .filter(
            Notification.workspace_id == workspace_id,
            Notification.user_id == user_id,
            Notification.title == title,
        )
        .first()
    )
    if not row:
        row = Notification(
            workspace_id=workspace_id,
            user_id=user_id,
            title=title,
            message=message,
            notification_type=notification_type,
            is_read=0,
        )
        db.add(row)
        db.flush()
        return row

    row.message = message
    row.notification_type = notification_type
    db.flush()
    return row


def reset_seed_data(
    db: Session,
    *,
    workspace_slugs: list[str],
    user_emails: list[str],
) -> dict:
    users = db.query(User).filter(User.email.in_([email.lower() for email in user_emails])).all()
    user_ids = [u.id for u in users]
    workspaces = db.query(Workspace).filter(Workspace.slug.in_(workspace_slugs)).all()
    workspace_ids = {w.id for w in workspaces}

    if user_ids:
        owned_workspace_ids = {
            row.id for row in db.query(Workspace.id).filter(Workspace.owner_id.in_(user_ids)).all()
        }
        workspace_ids.update(owned_workspace_ids)

    workspace_ids = list(workspace_ids)

    board_ids: list[int] = []
    task_ids: list[int] = []
    plan_ids: list[int] = []
    focus_ids: list[int] = []
    client_ids: list[int] = []

    if workspace_ids:
        board_ids = [row.id for row in db.query(Board.id).filter(Board.workspace_id.in_(workspace_ids)).all()]
        task_ids = [row.id for row in db.query(Task.id).filter(Task.workspace_id.in_(workspace_ids)).all()]
        plan_ids = [row.id for row in db.query(Plan.id).filter(Plan.workspace_id.in_(workspace_ids)).all()]
        focus_ids = [
            row.id
            for row in db.query(FocusSession.id).filter(FocusSession.workspace_id.in_(workspace_ids)).all()
        ]
        client_ids = [
            row.id for row in db.query(Client.id).filter(Client.workspace_id.in_(workspace_ids)).all()
        ]

        if focus_ids:
            db.query(FocusSessionEvent).filter(
                FocusSessionEvent.focus_session_id.in_(focus_ids)
            ).delete(synchronize_session=False)
        db.query(FocusSession).filter(FocusSession.workspace_id.in_(workspace_ids)).delete(
            synchronize_session=False
        )

        db.query(AIInsight).filter(AIInsight.workspace_id.in_(workspace_ids)).delete(
            synchronize_session=False
        )

        if task_ids:
            db.query(PlanTask).filter(PlanTask.task_id.in_(task_ids)).delete(
                synchronize_session=False
            )
            db.query(Task).filter(Task.id.in_(task_ids)).delete(synchronize_session=False)

        if plan_ids:
            db.query(PlanTask).filter(PlanTask.plan_id.in_(plan_ids)).delete(
                synchronize_session=False
            )
            db.query(PlanObjective).filter(PlanObjective.plan_id.in_(plan_ids)).delete(
                synchronize_session=False
            )
            db.query(Plan).filter(Plan.id.in_(plan_ids)).delete(synchronize_session=False)

        if board_ids:
            db.query(BoardColumn).filter(BoardColumn.board_id.in_(board_ids)).delete(
                synchronize_session=False
            )
            db.query(Board).filter(Board.id.in_(board_ids)).delete(synchronize_session=False)

        db.query(WorkspaceInvitation).filter(
            WorkspaceInvitation.workspace_id.in_(workspace_ids)
        ).delete(synchronize_session=False)
        db.query(WorkspaceMember).filter(WorkspaceMember.workspace_id.in_(workspace_ids)).delete(
            synchronize_session=False
        )
        db.query(AuditLog).filter(AuditLog.workspace_id.in_(workspace_ids)).delete(
            synchronize_session=False
        )
        db.query(NotificationOutbox).filter(
            NotificationOutbox.workspace_id.in_(workspace_ids)
        ).delete(synchronize_session=False)
        db.query(NotificationPreference).filter(
            NotificationPreference.workspace_id.in_(workspace_ids)
        ).delete(synchronize_session=False)
        db.query(Notification).filter(Notification.workspace_id.in_(workspace_ids)).delete(
            synchronize_session=False
        )
        db.query(WorkspaceFavorite).filter(
            WorkspaceFavorite.workspace_id.in_(workspace_ids)
        ).delete(synchronize_session=False)
        db.query(AIUsageLog).filter(AIUsageLog.workspace_id.in_(workspace_ids)).delete(
            synchronize_session=False
        )
        db.query(WorkspaceAIBudget).filter(
            WorkspaceAIBudget.workspace_id.in_(workspace_ids)
        ).delete(synchronize_session=False)
        db.query(WorkspaceAIUsageDaily).filter(
            WorkspaceAIUsageDaily.workspace_id.in_(workspace_ids)
        ).delete(synchronize_session=False)
        db.query(WorkspacePlan).filter(WorkspacePlan.workspace_id.in_(workspace_ids)).delete(
            synchronize_session=False
        )
        if client_ids:
            db.query(Client).filter(Client.id.in_(client_ids)).delete(synchronize_session=False)
        db.query(BillingEvent).filter(BillingEvent.workspace_id.in_(workspace_ids)).delete(
            synchronize_session=False
        )
        db.query(SubscriptionLimit).filter(
            SubscriptionLimit.workspace_id.in_(workspace_ids)
        ).delete(synchronize_session=False)
        db.query(Workspace).filter(Workspace.id.in_(workspace_ids)).delete(synchronize_session=False)

    if user_ids:
        db.query(WorkspaceFavorite).filter(WorkspaceFavorite.user_id.in_(user_ids)).delete(
            synchronize_session=False
        )
        db.query(WorkspaceInvitation).filter(
            WorkspaceInvitation.invited_by.in_(user_ids)
        ).delete(synchronize_session=False)
        db.query(WorkspaceMember).filter(
            or_(WorkspaceMember.user_id.in_(user_ids), WorkspaceMember.invited_by.in_(user_ids))
        ).delete(synchronize_session=False)
        db.query(NotificationOutbox).filter(NotificationOutbox.user_id.in_(user_ids)).delete(
            synchronize_session=False
        )
        db.query(NotificationPreference).filter(
            NotificationPreference.user_id.in_(user_ids)
        ).delete(synchronize_session=False)
        db.query(Notification).filter(Notification.user_id.in_(user_ids)).delete(
            synchronize_session=False
        )
        db.query(AuditLog).filter(AuditLog.actor_user_id.in_(user_ids)).delete(
            synchronize_session=False
        )
        db.query(AIInsight).filter(AIInsight.user_id.in_(user_ids)).delete(
            synchronize_session=False
        )
        db.query(AIUsageLog).filter(AIUsageLog.user_id.in_(user_ids)).delete(
            synchronize_session=False
        )
        db.query(RefreshToken).filter(RefreshToken.user_id.in_(user_ids)).delete(
            synchronize_session=False
        )
        db.query(User).filter(User.id.in_(user_ids)).delete(synchronize_session=False)

    db.flush()
    return {
        "workspace_ids_deleted": workspace_ids,
        "user_ids_deleted": user_ids,
    }
