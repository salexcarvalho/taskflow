from datetime import datetime
from typing import Optional, List
from sqlalchemy.orm import Session

from app.models.task import Task, TaskHistory
from app.models.board import BoardColumn
from app.schemas.task import TaskCreate, TaskUpdate, TaskMove


def create_task(
    db: Session,
    task_data: TaskCreate,
    reporter_id: int,
    workspace_id: int,
) -> Task:
    column_id = task_data.column_id
    if not column_id:
        first_col = (
            db.query(BoardColumn)
            .filter(BoardColumn.board_id == task_data.board_id)
            .order_by(BoardColumn.position)
            .first()
        )
        column_id = first_col.id if first_col else None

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
        priority=task_data.priority or "medium",
        position=max_position,
        due_date=task_data.due_date,
        tags=task_data.tags or [],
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
        query = query.filter(Task.status == status)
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
    changes = []

    for field, new_value in task_data.model_dump(exclude_unset=True).items():
        old_value = getattr(task, field)
        if old_value != new_value:
            changes.append((field, old_value, new_value))
            setattr(task, field, new_value)

    if changes:
        task.updated_at = datetime.utcnow()
        for field, old_val, new_val in changes:
            history = TaskHistory(
                task_id=task.id,
                user_id=user_id,
                field=field,
                old_value=str(old_val) if old_val else None,
                new_value=str(new_val) if new_val else None,
            )
            db.add(history)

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

        col = (
            db.query(BoardColumn).filter(BoardColumn.id == move_data.column_id).first()
        )
        if col:
            normalized_name = col.name.lower()
            if "done" in normalized_name or "concl" in normalized_name:
                task.status = "done"
            elif "review" in normalized_name or "revis" in normalized_name:
                task.status = "review"

    task.column_id = move_data.column_id
    task.position = move_data.position
    task.updated_at = datetime.utcnow()

    history = TaskHistory(
        task_id=task.id,
        user_id=user_id,
        field="move",
        old_value=f"col:{old_column_id},pos:{old_position}",
        new_value=f"col:{move_data.column_id},pos:{move_data.position}",
    )
    db.add(history)

    db.commit()
    db.refresh(task)
    return task


def delete_task(db: Session, task: Task, hard: bool = False) -> None:
    if hard:
        db.delete(task)
    else:
        task.deleted_at = datetime.utcnow()
    db.commit()


def get_task_history(db: Session, task_id: int) -> List[TaskHistory]:
    return (
        db.query(TaskHistory)
        .filter(TaskHistory.task_id == task_id)
        .order_by(TaskHistory.changed_at.desc())
        .all()
    )
