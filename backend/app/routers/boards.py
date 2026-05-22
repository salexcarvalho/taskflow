from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, selectinload, with_loader_criteria
from typing import Annotated, List

from app.database import get_db
from app.schemas.task import BoardCreate, BoardResponse, ColumnCreate, ColumnUpdate
from app.models.user import User
from app.models.board import Board, BoardColumn
from app.models.task import Task
from app.services.authorization_service import (
    get_current_user_dep,
    require_board_access,
    require_permission,
    resolve_workspace_id,
)
from app.services.plan_limit_service import require_active_subscription
from app.services.task_service import resolve_board_column_status

router = APIRouter(prefix="/boards", tags=["boards"])

WorkspaceIdParam = Annotated[int | None, Query(ge=1)]
DbSession = Annotated[Session, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user_dep)]


def _enum_value(value):
    if hasattr(value, "value"):
        return value.value
    return value


def _query_board_payload(db: Session, board_id: int) -> Board | None:
    return (
        db.query(Board)
        .options(
            selectinload(Board.columns).selectinload(BoardColumn.tasks),
            with_loader_criteria(Task, Task.deleted_at.is_(None), include_aliases=True),
        )
        .filter(Board.id == board_id)
        .first()
    )


@router.get("", response_model=List[BoardResponse])
def list_boards(
    db: DbSession,
    current_user: CurrentUser,
    workspace_id: WorkspaceIdParam = None,
):
    resolved_workspace_id = resolve_workspace_id(db, current_user, workspace_id)
    require_permission(db, current_user, resolved_workspace_id, "board", "read")
    boards = (
        db.query(Board)
        .options(
            selectinload(Board.columns).selectinload(BoardColumn.tasks),
            with_loader_criteria(Task, Task.deleted_at.is_(None), include_aliases=True),
        )
        .filter(Board.workspace_id == resolved_workspace_id)
        .order_by(Board.created_at.desc())
        .all()
    )
    return boards


@router.post("", response_model=BoardResponse)
def create_board(
    board_data: BoardCreate,
    db: DbSession,
    current_user: CurrentUser,
    workspace_id: WorkspaceIdParam = None,
):
    resolved_workspace_id = resolve_workspace_id(db, current_user, workspace_id)
    require_permission(db, current_user, resolved_workspace_id, "board", "create")
    require_active_subscription(db, workspace_id=resolved_workspace_id)

    board = Board(
        name=board_data.name,
        description=board_data.description,
        workspace_id=resolved_workspace_id,
        owner_id=current_user.id,
    )
    db.add(board)
    db.commit()
    db.refresh(board)

    default_columns = [
        {"name": "A Fazer", "position": 0, "color": "#6B7280", "status": "open"},
        {"name": "Em Progresso", "position": 1, "color": "#3B82F6", "status": "in_progress"},
        {"name": "Revisão", "position": 2, "color": "#F59E0B", "status": "review"},
        {"name": "Concluído", "position": 3, "color": "#10B981", "status": "done"},
    ]
    for col_data in default_columns:
        col = BoardColumn(board_id=board.id, **col_data)
        db.add(col)
    db.commit()
    db.refresh(board)

    return board


@router.get("/{board_id}", response_model=BoardResponse)
def get_board(
    board_id: int,
    db: DbSession,
    current_user: CurrentUser,
):
    require_board_access(db, current_user, board_id, write=False)
    board = _query_board_payload(db, board_id)
    if not board:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Board não encontrado",
        )
    return board


@router.patch("/{board_id}", response_model=BoardResponse)
def update_board(
    board_id: int,
    board_data: BoardCreate,
    db: DbSession,
    current_user: CurrentUser,
):
    board = require_board_access(db, current_user, board_id, write=True)

    board.name = board_data.name
    board.description = board_data.description
    db.commit()
    db.refresh(board)
    payload = _query_board_payload(db, board.id)
    return payload if payload else board


@router.delete("/{board_id}")
def delete_board(
    board_id: int,
    db: DbSession,
    current_user: CurrentUser,
):
    board = require_board_access(db, current_user, board_id, write=True)
    if board.workspace_id is not None:
        require_permission(db, current_user, board.workspace_id, "board", "delete")

    db.delete(board)
    db.commit()
    return {"message": "Board excluído"}


@router.post("/{board_id}/columns", response_model=BoardResponse)
def add_column(
    board_id: int,
    column_data: ColumnCreate,
    db: DbSession,
    current_user: CurrentUser,
):
    board = require_board_access(db, current_user, board_id, write=True)
    if board.workspace_id is not None:
        require_permission(db, current_user, board.workspace_id, "board", "write")

    col = BoardColumn(
        board_id=board_id,
        name=column_data.name,
        position=column_data.position,
        color=column_data.color,
        status=_enum_value(column_data.status),
        wip_limit=column_data.wip_limit,
    )
    db.add(col)
    db.commit()
    db.refresh(board)
    payload = _query_board_payload(db, board.id)
    return payload if payload else board


@router.patch("/{board_id}/columns/{column_id}", response_model=BoardResponse)
def update_column(
    board_id: int,
    column_id: int,
    column_data: ColumnUpdate,
    db: DbSession,
    current_user: CurrentUser,
):
    board = require_board_access(db, current_user, board_id, write=True)
    if board.workspace_id is not None:
        require_permission(db, current_user, board.workspace_id, "board", "write")

    col = (
        db.query(BoardColumn)
        .filter(BoardColumn.id == column_id, BoardColumn.board_id == board_id)
        .first()
    )
    if not col:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Coluna não encontrada"
        )

    for field, value in column_data.model_dump(exclude_unset=True).items():
        setattr(col, field, _enum_value(value))

    db.commit()
    db.refresh(col)

    board = _query_board_payload(db, board_id)
    return board


@router.delete("/{board_id}/columns/{column_id}", response_model=BoardResponse)
def delete_column(
    board_id: int,
    column_id: int,
    db: DbSession,
    current_user: CurrentUser,
):
    board = require_board_access(db, current_user, board_id, write=True)
    if board.workspace_id is not None:
        require_permission(db, current_user, board.workspace_id, "board", "write")

    col = (
        db.query(BoardColumn)
        .filter(BoardColumn.id == column_id, BoardColumn.board_id == board_id)
        .first()
    )
    if not col:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Coluna não encontrada"
        )

    tasks_count = db.query(Task).filter(Task.column_id == column_id).count()
    if tasks_count > 0:
        first_col = (
            db.query(BoardColumn)
            .filter(BoardColumn.board_id == board_id)
            .order_by(BoardColumn.position)
            .first()
        )
        if first_col:
            update_payload = {"column_id": first_col.id}
            first_col_status = resolve_board_column_status(first_col)
            if first_col_status:
                update_payload["status"] = first_col_status
            db.query(Task).filter(Task.column_id == column_id).update(update_payload)

    db.delete(col)
    db.commit()

    board = _query_board_payload(db, board_id)
    return board
