from datetime import datetime
from typing import Optional, List
import unicodedata
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.plan import Plan
from app.models.task import Task, TaskHistory
from app.models.board import BoardColumn
from app.models.workspace import MemberStatus, WorkspaceMember
from app.schemas.task import TaskCreate, TaskStatus, TaskUpdate, TaskMove


ACTIVE_OPEN_STATUSES = {"backlog", "planned", "open"}
ACTIVE_TASK_STATUSES = {"backlog", "planned", "open", "in_progress", "review", "blocked"}
CANCELED_STATUSES = {"canceled", "cancelled"}
VALID_TASK_STATUSES = {status.value for status in TaskStatus}


def _normalize_status(value: Optional[str]) -> Optional[str]:
    if hasattr(value, "value"):
        value = value.value
    if value == "cancelled":
        return "canceled"
    return value


def _normalize_text_token(value: Optional[str]) -> str:
    normalized = unicodedata.normalize("NFKD", str(value or ""))
    return normalized.encode("ascii", "ignore").decode("ascii").strip().lower()


def infer_status_from_column_name(name: Optional[str]) -> Optional[str]:
    normalized_name = _normalize_text_token(name)
    if not normalized_name:
        return None

    if "backlog" in normalized_name:
        return "backlog"
    if any(token in normalized_name for token in ("planejad", "planned")):
        return "planned"
    if any(token in normalized_name for token in ("a fazer", "todo", "to do", "open", "aberta", "fila")):
        return "open"
    if any(token in normalized_name for token in ("progresso", "andamento", "progress", "doing", "wip", "exec")):
        return "in_progress"
    if any(token in normalized_name for token in ("revis", "review", "qa", "homolog")):
        return "review"
    if any(token in normalized_name for token in ("bloque", "block", "imped")):
        return "blocked"
    if any(token in normalized_name for token in ("concl", "done", "final", "entreg", "dom")):
        return "done"
    if "cancel" in normalized_name:
        return "canceled"
    return None


def resolve_board_column_status(column: Optional[BoardColumn]) -> Optional[str]:
    if not column:
        return None

    explicit_status = _normalize_status(getattr(column, "status", None))
    if explicit_status in VALID_TASK_STATUSES:
        return explicit_status

    inferred_status = infer_status_from_column_name(getattr(column, "name", None))
    if inferred_status in VALID_TASK_STATUSES:
        return inferred_status

    return None


def _get_board_column(db: Session, column_id: Optional[int]) -> Optional[BoardColumn]:
    if not column_id:
        return None
    return db.query(BoardColumn).filter(BoardColumn.id == column_id).first()


def _add_task_history(
    db: Session,
    task_id: int,
    user_id: int,
    field: str,
    old_value: Optional[str],
    new_value: Optional[str],
) -> None:
    db.add(
        TaskHistory(
            task_id=task_id,
            user_id=user_id,
            field=field,
            old_value=old_value,
            new_value=new_value,
        )
    )


def _sync_task_status_from_column(
    db: Session,
    task: Task,
    column_id: Optional[int],
    user_id: int,
) -> Optional[str]:
    target_column = _get_board_column(db, column_id)
    resolved_status = resolve_board_column_status(target_column)
    if resolved_status and task.status != resolved_status:
        previous_status = task.status
        task.status = resolved_status
        _add_task_history(
            db,
            task.id,
            user_id,
            "status",
            str(previous_status) if previous_status else None,
            resolved_status,
        )
    return resolved_status


def _collect_task_changes(task: Task, update_payload: dict) -> list[tuple[str, Optional[str], Optional[str]]]:
    changes = []
    for field, new_value in update_payload.items():
        normalized_value = _enum_value(new_value)
        if field == "status":
            normalized_value = _normalize_status(normalized_value)
        old_value = getattr(task, field)
        if old_value != normalized_value:
            changes.append((field, old_value, normalized_value))
            setattr(task, field, normalized_value)
    return changes


def _enum_value(value):
    if hasattr(value, "value"):
        return value.value
    return value


def validate_task_references(
    db: Session,
    *,
    workspace_id: int,
    board_id: int,
    task_data: TaskCreate | TaskUpdate,
    task_id: int | None = None,
) -> None:
    """Keep every task relation inside the active workspace boundary."""
    provided_fields = task_data.model_fields_set

    if "column_id" in provided_fields and task_data.column_id is not None:
        column = (
            db.query(BoardColumn)
            .filter(
                BoardColumn.id == task_data.column_id,
                BoardColumn.board_id == board_id,
            )
            .first()
        )
        if not column:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="A coluna não pertence ao board informado",
            )

    if "project_id" in provided_fields and task_data.project_id is not None:
        project = (
            db.query(Plan)
            .filter(
                Plan.id == task_data.project_id,
                Plan.workspace_id == workspace_id,
            )
            .first()
        )
        if not project:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Projeto não encontrado neste workspace",
            )

    if "parent_task_id" in provided_fields and task_data.parent_task_id is not None:
        if task_id is not None and task_data.parent_task_id == task_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Uma tarefa não pode ser pai dela mesma",
            )
        parent_task = (
            db.query(Task)
            .filter(
                Task.id == task_data.parent_task_id,
                Task.workspace_id == workspace_id,
                Task.deleted_at.is_(None),
            )
            .first()
        )
        if not parent_task:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Tarefa pai não encontrada neste workspace",
            )

    referenced_user_ids: set[int] = set()
    if "assignee_id" in provided_fields and task_data.assignee_id is not None:
        referenced_user_ids.add(task_data.assignee_id)
    if "watcher_user_ids" in provided_fields and task_data.watcher_user_ids:
        referenced_user_ids.update(task_data.watcher_user_ids)

    if not referenced_user_ids:
        return

    active_member_ids = {
        user_id
        for (user_id,) in (
            db.query(WorkspaceMember.user_id)
            .filter(
                WorkspaceMember.workspace_id == workspace_id,
                WorkspaceMember.user_id.in_(referenced_user_ids),
                WorkspaceMember.status == MemberStatus.ACTIVE.value,
            )
            .all()
        )
    }
    if active_member_ids != referenced_user_ids:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Responsáveis e observadores devem ser membros ativos deste workspace",
        )


def create_task(
    db: Session,
    task_data: TaskCreate,
    reporter_id: int,
    workspace_id: int,
) -> Task:
    column_id = task_data.column_id
    target_column = None
    if not column_id:
        target_column = (
            db.query(BoardColumn)
            .filter(BoardColumn.board_id == task_data.board_id)
            .order_by(BoardColumn.position)
            .first()
        )
        column_id = target_column.id if target_column else None
    else:
        target_column = _get_board_column(db, column_id)

    max_position = (
        db.query(Task)
        .filter(Task.board_id == task_data.board_id, Task.column_id == column_id)
        .count()
    )

    task = Task(
        title=task_data.title,
        description=task_data.description,
        workspace_id=workspace_id,
        board_id=task_data.board_id,
        column_id=column_id,
        assignee_id=task_data.assignee_id,
        reporter_id=reporter_id,
        parent_task_id=task_data.parent_task_id,
        priority=_enum_value(task_data.priority) or "medium",
        status=_normalize_status(task_data.status) or resolve_board_column_status(target_column) or "open",
        position=max_position,
        start_date=task_data.start_date,
        due_date=task_data.due_date,
        estimated_time_minutes=task_data.estimated_time_minutes,
        actual_time_minutes=task_data.actual_time_minutes,
        is_favorite=task_data.is_favorite,
        is_blocked=task_data.is_blocked,
        tags=task_data.tags or [],
        checklist=task_data.checklist or [],
        attachments=task_data.attachments or [],
        watcher_user_ids=task_data.watcher_user_ids or [],
        project_id=task_data.project_id,
    )
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


def get_tasks(
    db: Session,
    workspace_id: int,
    board_id: Optional[int] = None,
    column_id: Optional[int] = None,
    status: Optional[str] = None,
    priority: Optional[str] = None,
    assignee_id: Optional[int] = None,
    reporter_id: Optional[int] = None,
    search: Optional[str] = None,
    project_id: Optional[int] = None,
    page: int = 1,
    limit: int = 20,
    order_by: str = "-created_at",
) -> tuple[List[Task], int]:
    query = db.query(Task).filter(
        Task.workspace_id == workspace_id,
        Task.deleted_at.is_(None),
    )

    if board_id:
        query = query.filter(Task.board_id == board_id)
    if column_id:
        query = query.filter(Task.column_id == column_id)
    if status:
        normalized_status = _normalize_status(status)
        if normalized_status == "canceled":
            query = query.filter(Task.status.in_(["canceled", "cancelled"]))
        else:
            query = query.filter(Task.status == normalized_status)
    if priority:
        query = query.filter(Task.priority == priority)
    if assignee_id:
        query = query.filter(Task.assignee_id == assignee_id)
    if reporter_id:
        query = query.filter(Task.reporter_id == reporter_id)
    if project_id:
        query = query.filter(Task.project_id == project_id)
    if search:
        query = query.filter(Task.title.contains(search))

    total = query.count()

    if order_by.startswith("-"):
        order_col = getattr(Task, order_by[1:], Task.created_at)
        query = query.order_by(order_col.desc())
    else:
        order_col = getattr(Task, order_by, Task.created_at)
        query = query.order_by(order_col.asc())

    tasks = query.offset((page - 1) * limit).limit(limit).all()
    return tasks, total


def get_task_by_id(db: Session, task_id: int) -> Optional[Task]:
    return db.query(Task).filter(Task.id == task_id, Task.deleted_at.is_(None)).first()


def update_task(db: Session, task: Task, task_data: TaskUpdate, user_id: int) -> Task:
    update_payload = task_data.model_dump(exclude_unset=True)
    has_explicit_status = "status" in update_payload
    has_column_change = "column_id" in update_payload
    changes = _collect_task_changes(task, update_payload)

    if changes:
        task.updated_at = datetime.now()
        for field, old_val, new_val in changes:
            _add_task_history(
                db,
                task.id,
                user_id,
                field,
                str(old_val) if old_val else None,
                str(new_val) if new_val else None,
            )

    if has_column_change and not has_explicit_status:
        _sync_task_status_from_column(db, task, task.column_id, user_id)

    db.commit()
    db.refresh(task)
    return task


def move_task(db: Session, task: Task, move_data: TaskMove, user_id: int) -> Task:
    old_column_id = task.column_id
    old_position = task.position

    db.query(Task).filter(
        Task.column_id == move_data.column_id,
        Task.position >= move_data.position,
        Task.id != task.id,
    ).update({"position": Task.position + 1})

    if old_column_id != move_data.column_id:
        db.query(Task).filter(
            Task.column_id == old_column_id, Task.position > old_position
        ).update({"position": Task.position - 1})

    task.column_id = move_data.column_id
    task.position = move_data.position
    task.updated_at = datetime.now()

    _add_task_history(
        db,
        task.id,
        user_id,
        "move",
        f"col:{old_column_id},pos:{old_position}",
        f"col:{move_data.column_id},pos:{move_data.position}",
    )
    _sync_task_status_from_column(db, task, move_data.column_id, user_id)

    db.commit()
    db.refresh(task)
    return task


def delete_task(db: Session, task: Task, hard: bool = False) -> None:
    if hard:
        db.delete(task)
    else:
        task.deleted_at = datetime.now()
    db.commit()


def get_task_history(db: Session, task_id: int) -> List[TaskHistory]:
    return (
        db.query(TaskHistory)
        .filter(TaskHistory.task_id == task_id)
        .order_by(TaskHistory.changed_at.desc())
        .all()
    )
