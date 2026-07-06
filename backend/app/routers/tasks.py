from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from typing import List, Optional

from app.database import get_db
from app.schemas.task import (
    TaskCreate,
    TaskUpdate,
    TaskMove,
    TaskResponse,
    TaskHistoryResponse,
    TaskCommentCreate,
    TaskCommentResponse,
)
from app.models.user import User
from app.models.task import Task, TaskComment
from app.models.board import BoardColumn
from app.models.plan import Plan
from app.services.authorization_service import (
    get_current_user_dep,
    require_permission,
    require_board_access,
    require_task_access,
    resolve_workspace_id,
)
from app.services.task_service import (
    create_task,
    get_tasks,
    update_task,
    move_task,
    delete_task,
    get_task_history,
)
from app.services.plan_limit_service import enforce_limit_or_raise, require_active_subscription
from app.services.notification_service import enqueue_notification

router = APIRouter(prefix="/tasks", tags=["tasks"])


@router.get("", response_model=dict)
def list_tasks(
    workspace_id: Optional[int] = Query(default=None, ge=1),
    board_id: Optional[int] = None,
    column_id: Optional[int] = None,
    status: Optional[str] = None,
    priority: Optional[str] = None,
    assignee_id: Optional[int] = None,
    reporter_id: Optional[int] = None,
    project_id: Optional[int] = None,
    search: Optional[str] = None,
    page: int = 1,
    limit: int = 20,
    order_by: str = "-created_at",
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    resolved_workspace_id = resolve_workspace_id(db, current_user, workspace_id)

    if board_id is not None:
        board = require_board_access(db, current_user, board_id, write=False)
        if board.workspace_id is not None:
            resolved_workspace_id = board.workspace_id
    else:
        require_permission(db, current_user, resolved_workspace_id, "task", "read")

    tasks, total = get_tasks(
        db,
        resolved_workspace_id,
        board_id,
        column_id,
        status,
        priority,
        assignee_id,
        reporter_id,
        search,
        project_id,
        page,
        limit,
        order_by,
    )
    pages = (total + limit - 1) // limit
    return {
        "items": [TaskResponse.model_validate(t) for t in tasks],
        "total": total,
        "page": page,
        "limit": limit,
        "pages": pages,
    }


@router.post("", response_model=TaskResponse)
def create_new_task(
    task_data: TaskCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    board = require_board_access(db, current_user, task_data.board_id, write=True)
    if board.workspace_id is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Board legado sem workspace_id. Migração de tenant pendente para este board.",
        )
    require_permission(db, current_user, board.workspace_id, "task", "create")
    require_active_subscription(db, workspace_id=board.workspace_id)
    enforce_limit_or_raise(
        db,
        workspace_id=board.workspace_id,
        resource_type="tasks",
        detail="Limite de tarefas do plano atingido. Faça upgrade para criar novas tarefas.",
    )

    if task_data.column_id is not None:
        col = (
            db.query(BoardColumn)
            .filter(
                BoardColumn.id == task_data.column_id,
                BoardColumn.board_id == task_data.board_id,
            )
            .first()
        )
        if not col:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="A coluna não pertence ao board informado",
            )

    if task_data.project_id:
        project = db.query(Plan).filter(Plan.id == task_data.project_id).first()
        if not project:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Projeto não encontrado",
            )
        if project.workspace_id != board.workspace_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Projeto pertence a outro workspace",
            )

    if task_data.parent_task_id is not None:
        parent_task = (
            db.query(Task)
            .filter(Task.id == task_data.parent_task_id, Task.deleted_at.is_(None))
            .first()
        )
        if not parent_task:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Tarefa pai não encontrada",
            )
        if parent_task.workspace_id != board.workspace_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Tarefa pai pertence a outro workspace",
            )

    task = create_task(
        db,
        task_data,
        current_user.id,
        workspace_id=board.workspace_id,
    )

    if task.assignee_id and task.assignee_id != current_user.id:
        enqueue_notification(
            db,
            workspace_id=board.workspace_id,
            user_id=task.assignee_id,
            event_type="task.assigned",
            title="Nova tarefa atribuída a você",
            message=f'Você foi atribuído à tarefa "{task.title}".',
            dedup_key=f"task.assigned:{task.id}:{task.assignee_id}",
        )
        db.commit()

    return TaskResponse.model_validate(task)


@router.get("/{task_id}", response_model=TaskResponse)
def get_task(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    task = require_task_access(db, current_user, task_id, write=False)
    return TaskResponse.model_validate(task)


@router.patch("/{task_id}", response_model=TaskResponse)
def update_existing_task(
    task_id: int,
    task_data: TaskUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    task = require_task_access(db, current_user, task_id, write=True)

    if task_data.column_id is not None:
        col = (
            db.query(BoardColumn)
            .filter(
                BoardColumn.id == task_data.column_id,
                BoardColumn.board_id == task.board_id,
            )
            .first()
        )
        if not col:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="A coluna não pertence ao board da tarefa",
            )

    if task_data.project_id is not None:
        project = db.query(Plan).filter(Plan.id == task_data.project_id).first()
        if not project:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Projeto não encontrado",
            )
        if project.workspace_id != task.workspace_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Projeto pertence a outro workspace",
            )

    if task_data.parent_task_id is not None:
        if task_data.parent_task_id == task.id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Uma tarefa não pode ser pai dela mesma",
            )
        parent_task = (
            db.query(Task)
            .filter(Task.id == task_data.parent_task_id, Task.deleted_at.is_(None))
            .first()
        )
        if not parent_task:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Tarefa pai não encontrada",
            )
        if parent_task.workspace_id != task.workspace_id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Tarefa pai pertence a outro workspace",
            )

    task = update_task(db, task, task_data, current_user.id)
    return TaskResponse.model_validate(task)


@router.delete("/{task_id}")
def delete_existing_task(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    task = require_task_access(db, current_user, task_id, write=True)
    if task.workspace_id is not None:
        require_permission(db, current_user, task.workspace_id, "task", "delete")
    delete_task(db, task)
    return {"message": "Tarefa excluída"}


@router.patch("/{task_id}/move", response_model=TaskResponse)
def move_existing_task(
    task_id: int,
    move_data: TaskMove,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    task = require_task_access(db, current_user, task_id, write=True)

    col = (
        db.query(BoardColumn)
        .filter(
            BoardColumn.id == move_data.column_id, BoardColumn.board_id == task.board_id
        )
        .first()
    )
    if not col:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A coluna de destino não pertence ao board da tarefa",
        )

    task = move_task(db, task, move_data, current_user.id)
    return TaskResponse.model_validate(task)


@router.get("/{task_id}/history", response_model=List[TaskHistoryResponse])
def get_history(
    task_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    require_task_access(db, current_user, task_id, write=False)
    history = get_task_history(db, task_id)
    return [TaskHistoryResponse.model_validate(h) for h in history]


@router.post("/{task_id}/comments", response_model=TaskCommentResponse)
def add_comment(
    task_id: int,
    comment_data: TaskCommentCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    require_task_access(db, current_user, task_id, write=False)

    comment = TaskComment(
        task_id=task_id, user_id=current_user.id, content=comment_data.content
    )
    db.add(comment)
    db.commit()
    db.refresh(comment)
    return comment
