from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import Optional
from datetime import UTC, datetime

from app.database import get_db
from app.schemas.focus import (
    FocusSessionCreate,
    FocusSessionResponse,
    FocusSessionHistoryResponse,
)
from app.models.user import User
from app.models.workspace import WorkspaceMember, MemberStatus
from app.models.focus import FocusSession, FocusSessionEvent, FocusSessionStatus
from app.services.authorization_service import (
    get_current_user_dep,
    require_permission,
    require_task_access,
)
from app.services.plan_limit_service import enforce_limit_or_raise, require_active_subscription

router = APIRouter(prefix="/focus", tags=["focus"])


def _now_utc_naive() -> datetime:
    return datetime.now(UTC).replace(tzinfo=None)


def _get_workspace_member(
    db: Session, workspace_id: int, user_id: int
) -> Optional[WorkspaceMember]:
    return (
        db.query(WorkspaceMember)
        .filter(
            WorkspaceMember.workspace_id == workspace_id,
            WorkspaceMember.user_id == user_id,
            WorkspaceMember.status == MemberStatus.ACTIVE.value,
        )
        .first()
    )


def _resolve_workspace_id_for_task(db: Session, task_id: int, current_user: User) -> int:
    from app.models.board import Board

    task = require_task_access(db, current_user, task_id, write=False)
    if getattr(task, "workspace_id", None):
        return task.workspace_id

    board = db.query(Board).filter(Board.id == task.board_id).first()
    if not board:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Board da tarefa não encontrado",
        )

    board_workspace_id = getattr(board, "workspace_id", None)
    if board_workspace_id:
        member = _get_workspace_member(db, board_workspace_id, current_user.id)
        if not member:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Você não é membro ativo do workspace da tarefa",
            )
        return board_workspace_id

    fallback_member = (
        db.query(WorkspaceMember)
        .filter(
            WorkspaceMember.user_id == current_user.id,
            WorkspaceMember.status == MemberStatus.ACTIVE.value,
        )
        .order_by(WorkspaceMember.id.asc())
        .first()
    )
    if not fallback_member:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Usuário sem workspace ativo para iniciar sessão de foco",
        )
    return fallback_member.workspace_id


@router.post("/sessions", response_model=FocusSessionResponse)
def start_session(
    session_data: FocusSessionCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    task = require_task_access(db, current_user, session_data.task_id, write=False)

    active = (
        db.query(FocusSession)
        .filter(
            FocusSession.user_id == current_user.id,
            FocusSession.status == FocusSessionStatus.RUNNING.value,
        )
        .first()
    )
    if active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Você já tem uma sessão ativa",
        )

    paused = (
        db.query(FocusSession)
        .filter(
            FocusSession.user_id == current_user.id,
            FocusSession.status == FocusSessionStatus.PAUSED.value,
        )
        .first()
    )
    if paused:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Você tem uma sessão pausada. Continue ou termine antes de iniciar outra.",
        )

    workspace_id = _resolve_workspace_id_for_task(db, task.id, current_user)
    require_permission(db, current_user, workspace_id, "focus", "use")
    require_active_subscription(db, workspace_id=workspace_id)
    enforce_limit_or_raise(
        db,
        workspace_id=workspace_id,
        resource_type="focus_sessions_per_day",
        detail="Limite diário de sessões de foco atingido para o plano atual.",
    )

    session = FocusSession(
        workspace_id=workspace_id,
        user_id=current_user.id,
        task_id=task.id,
        status=FocusSessionStatus.RUNNING.value,
    )
    db.add(session)
    db.commit()
    db.refresh(session)

    event = FocusSessionEvent(
        focus_session_id=session.id,
        event_type="started",
    )
    db.add(event)
    db.commit()

    return session


@router.post("/sessions/{session_id}/pause", response_model=FocusSessionResponse)
def pause_session(
    session_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    session = db.query(FocusSession).filter(FocusSession.id == session_id).first()
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Sessão não encontrada",
        )

    if session.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Esta sessão não pertence a você",
        )

    if session.status != FocusSessionStatus.RUNNING.value:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Sessão não está em execução (status: {session.status})",
        )

    now = _now_utc_naive()
    elapsed = int((now - session.started_at).total_seconds())
    session.total_elapsed_seconds += elapsed
    session.status = FocusSessionStatus.PAUSED.value
    session.paused_at = now
    db.commit()
    db.refresh(session)

    event = FocusSessionEvent(
        focus_session_id=session.id,
        event_type="paused",
        payload_json={"elapsed_before_pause": elapsed},
    )
    db.add(event)
    db.commit()

    return session


@router.post("/sessions/{session_id}/resume", response_model=FocusSessionResponse)
def resume_session(
    session_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    session = db.query(FocusSession).filter(FocusSession.id == session_id).first()
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Sessão não encontrada",
        )

    if session.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Esta sessão não pertence a você",
        )

    if session.status != FocusSessionStatus.PAUSED.value:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Sessão não está pausada (status: {session.status})",
        )

    now = _now_utc_naive()
    session.status = FocusSessionStatus.RUNNING.value
    session.resumed_at = now
    # Reinicia a janela de contagem para não somar tempo pausado.
    session.started_at = now
    db.commit()
    db.refresh(session)

    event = FocusSessionEvent(
        focus_session_id=session.id,
        event_type="resumed",
    )
    db.add(event)
    db.commit()

    return session


@router.post("/sessions/{session_id}/finish", response_model=FocusSessionResponse)
def finish_session(
    session_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    session = db.query(FocusSession).filter(FocusSession.id == session_id).first()
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Sessão não encontrada",
        )

    if session.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Esta sessão não pertence a você",
        )

    if session.status not in {
        FocusSessionStatus.RUNNING.value,
        FocusSessionStatus.PAUSED.value,
    }:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Sessão não pode ser finalizada (status: {session.status})",
        )

    if session.status == FocusSessionStatus.RUNNING.value:
        now = _now_utc_naive()
        elapsed = int((now - session.started_at).total_seconds())
        session.total_elapsed_seconds += elapsed
    elif session.status == FocusSessionStatus.PAUSED.value:
        elapsed = 0

    session.status = FocusSessionStatus.COMPLETED.value
    session.ended_at = _now_utc_naive()
    db.commit()
    db.refresh(session)

    event = FocusSessionEvent(
        focus_session_id=session.id,
        event_type="completed",
        payload_json={"total_seconds": session.total_elapsed_seconds},
    )
    db.add(event)
    db.commit()

    return session


@router.post("/sessions/{session_id}/cancel", response_model=FocusSessionResponse)
def cancel_session(
    session_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    session = db.query(FocusSession).filter(FocusSession.id == session_id).first()
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Sessão não encontrada",
        )

    if session.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Esta sessão não pertence a você",
        )

    if session.status == FocusSessionStatus.COMPLETED.value:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Sessão já está finalizada",
        )

    session.status = FocusSessionStatus.CANCELLED.value
    session.ended_at = _now_utc_naive()
    db.commit()
    db.refresh(session)

    event = FocusSessionEvent(
        focus_session_id=session.id,
        event_type="cancelled",
    )
    db.add(event)
    db.commit()

    return session


@router.get("/sessions/active", response_model=Optional[FocusSessionResponse])
def get_active_session(
    workspace_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    require_permission(db, current_user, workspace_id, "focus", "use")

    session = (
        db.query(FocusSession)
        .filter(
            FocusSession.workspace_id == workspace_id,
            FocusSession.user_id == current_user.id,
            FocusSession.status == FocusSessionStatus.RUNNING.value,
        )
        .first()
    )
    if not session:
        session = (
            db.query(FocusSession)
            .filter(
                FocusSession.workspace_id == workspace_id,
                FocusSession.user_id == current_user.id,
                FocusSession.status == FocusSessionStatus.PAUSED.value,
            )
            .first()
        )
    return session


@router.get("/sessions", response_model=FocusSessionHistoryResponse)
def list_sessions(
    workspace_id: int,
    task_id: Optional[int] = None,
    from_date: Optional[datetime] = None,
    to_date: Optional[datetime] = None,
    page: int = 1,
    limit: int = 20,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    require_permission(db, current_user, workspace_id, "focus", "use")

    query = db.query(FocusSession).filter(
        FocusSession.workspace_id == workspace_id,
        FocusSession.user_id == current_user.id,
        FocusSession.status.in_(
            [
                FocusSessionStatus.COMPLETED.value,
                FocusSessionStatus.CANCELLED.value,
            ]
        ),
    )

    if task_id:
        query = query.filter(FocusSession.task_id == task_id)
    if from_date:
        query = query.filter(FocusSession.started_at >= from_date)
    if to_date:
        query = query.filter(FocusSession.started_at <= to_date)

    total = query.count()
    pages = (total + limit - 1) // limit
    sessions = (
        query.order_by(FocusSession.started_at.desc())
        .offset((page - 1) * limit)
        .limit(limit)
        .all()
    )

    return FocusSessionHistoryResponse(
        items=sessions,
        total=total,
        page=page,
        limit=limit,
        pages=pages,
    )
