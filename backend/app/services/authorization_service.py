from typing import Any, Optional

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.board import Board
from app.models.plan import Plan
from app.models.task import Task
from app.models.user import User
from app.models.workspace import MemberStatus, Workspace, WorkspaceMember
from app.services.auth_service import get_current_user

security = HTTPBearer(auto_error=False)

# Em SaaS multi-tenant, apenas super_admin é papel de plataforma.
PLATFORM_ADMIN_ROLES = {"super_admin"}

PERMISSIONS: dict[str, dict[str, set[str]]] = {
    "board": {
        "read": {"owner", "admin", "manager", "member", "guest"},
        "create": {"owner", "admin", "manager"},
        "write": {"owner", "admin", "manager"},
        "delete": {"owner", "admin", "manager"},
    },
    "task": {
        "read": {"owner", "admin", "manager", "member", "guest"},
        "create": {"owner", "admin", "manager", "member"},
        "write_any": {"owner", "admin", "manager"},
        "delete": {"owner", "admin", "manager"},
    },
    "plan": {
        "read": {"owner", "admin", "manager", "member", "guest"},
        "create": {"owner", "admin", "manager"},
        "write": {"owner", "admin", "manager"},
        "delete": {"owner", "admin", "manager"},
    },
    "focus": {
        "use": {"owner", "admin", "manager", "member", "guest"},
    },
    "billing": {
        "manage": {"owner", "admin"},
    },
    "workspace_members": {
        "read": {"owner", "admin", "manager"},
        "invite": {"owner", "admin", "manager"},
        "manage": {"owner", "admin"},
    },
    "audit": {
        "read": {"owner", "admin", "manager"},
    },
    "notification": {
        "read": {"owner", "admin", "manager", "member", "guest"},
        "write": {"owner", "admin", "manager", "member", "guest"},
    },
    "rbac": {
        "read": {"owner", "admin", "manager", "member", "guest"},
    },
}


def is_platform_admin(user: User) -> bool:
    return user.role in PLATFORM_ADMIN_ROLES


def get_current_user_dep(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
) -> User:
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token não informado",
        )

    user = get_current_user(db, credentials.credentials)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token inválido",
        )
    return user


def require_admin(current_user: User = Depends(get_current_user_dep)) -> User:
    if not is_platform_admin(current_user):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Acesso restrito a super_admin",
        )
    return current_user


def get_workspace_member(
    db: Session,
    workspace_id: int,
    user_id: int,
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


def require_workspace_membership(
    db: Session,
    current_user: User,
    workspace_id: int,
) -> Optional[WorkspaceMember]:
    if is_platform_admin(current_user):
        return None

    member = get_workspace_member(db, workspace_id, current_user.id)
    if not member:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Você não é membro ativo deste workspace",
        )
    return member


def resolve_workspace_id(
    db: Session,
    current_user: User,
    workspace_id: Optional[int] = None,
) -> int:
    if workspace_id is not None:
        workspace = db.query(Workspace).filter(Workspace.id == workspace_id).first()
        if not workspace or workspace.is_active != 1:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Workspace não encontrado",
            )
        require_workspace_membership(db, current_user, workspace_id)
        return workspace_id

    member = (
        db.query(WorkspaceMember)
        .filter(
            WorkspaceMember.user_id == current_user.id,
            WorkspaceMember.status == MemberStatus.ACTIVE.value,
        )
        .order_by(WorkspaceMember.id.asc())
        .first()
    )
    if member:
        return member.workspace_id

    if is_platform_admin(current_user):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Informe workspace_id para este super_admin",
        )

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Usuário sem workspace ativo",
    )


def require_permission(
    db: Session,
    current_user: User,
    workspace_id: int,
    resource: str,
    action: str,
) -> Optional[WorkspaceMember]:
    if is_platform_admin(current_user):
        return None

    member = require_workspace_membership(db, current_user, workspace_id)
    allowed_roles = PERMISSIONS.get(resource, {}).get(action, set())
    if member.role not in allowed_roles:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Sem permissão para {action} em {resource}",
        )
    return member


def build_workspace_capabilities(role: str, include_matrix: bool = False) -> dict[str, Any]:
    permissions = {
        resource: {
            action: role in allowed_roles
            for action, allowed_roles in actions.items()
        }
        for resource, actions in PERMISSIONS.items()
    }
    if not include_matrix:
        return permissions

    return {
        "permissions": permissions,
        "matrix": {
            resource: {
                action: sorted(list(allowed_roles))
                for action, allowed_roles in actions.items()
            }
            for resource, actions in PERMISSIONS.items()
        },
    }


def require_board_access(
    db: Session,
    current_user: User,
    board_id: int,
    write: bool = False,
) -> Board:
    board = db.query(Board).filter(Board.id == board_id).first()
    if not board:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Board não encontrado",
        )

    if board.workspace_id is not None:
        action = "write" if write else "read"
        require_permission(db, current_user, board.workspace_id, "board", action)
        return board

    # Fallback para dados legados sem workspace.
    if is_platform_admin(current_user) or board.owner_id == current_user.id:
        return board

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Sem permissão para acessar este board",
    )


def require_task_access(
    db: Session,
    current_user: User,
    task_id: int,
    write: bool = False,
) -> Task:
    task = db.query(Task).filter(Task.id == task_id, Task.deleted_at.is_(None)).first()
    if not task:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Tarefa não encontrada",
        )

    board = db.query(Board).filter(Board.id == task.board_id).first()
    workspace_id = task.workspace_id or (board.workspace_id if board else None)

    if workspace_id is not None:
        if not write:
            require_permission(db, current_user, workspace_id, "task", "read")
            return task

        try:
            require_permission(db, current_user, workspace_id, "task", "write_any")
            return task
        except HTTPException:
            member = require_workspace_membership(db, current_user, workspace_id)
            if member and member.role in {"member", "guest"}:
                if task.assignee_id == current_user.id or task.reporter_id == current_user.id:
                    return task
            raise

    # Fallback para dados legados sem workspace.
    if is_platform_admin(current_user):
        return task
    if board and board.owner_id == current_user.id:
        return task
    if task.reporter_id == current_user.id:
        return task
    if not write and task.assignee_id == current_user.id:
        return task

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Sem permissão para acessar esta tarefa",
    )


def require_plan_access(
    db: Session,
    current_user: User,
    plan_id: int,
    write: bool = False,
) -> Plan:
    plan = db.query(Plan).filter(Plan.id == plan_id).first()
    if not plan:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Plano não encontrado",
        )

    if plan.workspace_id is not None:
        action = "write" if write else "read"
        require_permission(db, current_user, plan.workspace_id, "plan", action)
        return plan

    if is_platform_admin(current_user) or plan.owner_id == current_user.id:
        return plan

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Sem permissão para acessar este plano",
    )
