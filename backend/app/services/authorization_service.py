import json
import re
from typing import Any, Optional

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.config import settings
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
WORKSPACE_ROLE_ORDER = ("admin", "manager", "member", "guest")
WORKSPACE_SCOPED_ROLES = set(WORKSPACE_ROLE_ORDER)
DEFAULT_ROLE_LABELS = {
    "admin": "Administrador",
    "manager": "Gerente",
    "member": "Membro",
    "guest": "Convidado",
}
WORKSPACE_ROLE_PATTERN = re.compile(r"^[a-z][a-z0-9_]{1,31}$")

PERMISSIONS: dict[str, dict[str, set[str]]] = {
    "board": {
        "read": {"admin", "manager", "member", "guest"},
        "create": {"admin", "manager"},
        "write": {"admin", "manager"},
        "delete": {"admin", "manager"},
    },
    "task": {
        "read": {"admin", "manager", "member", "guest"},
        "create": {"admin", "manager", "member"},
        "write_any": {"admin", "manager"},
        "delete": {"admin", "manager"},
    },
    "plan": {
        "read": {"admin", "manager", "member", "guest"},
        "create": {"admin", "manager"},
        "write": {"admin", "manager"},
        "delete": {"admin", "manager"},
    },
    "focus": {
        "use": {"admin", "manager", "member", "guest"},
    },
    "billing": {
        "manage": {"admin"},
    },
    "workspace_members": {
        "read": {"admin", "manager"},
        "invite": {"admin", "manager"},
        "manage": {"admin"},
    },
    "audit": {
        "read": {"admin", "manager"},
    },
    "notification": {
        "read": {"admin", "manager", "member", "guest"},
        "write": {"admin", "manager", "member", "guest"},
    },
    "client": {
        "read": {"admin", "manager", "member", "guest"},
        "create": {"admin", "manager", "member"},
        "write": {"admin", "manager", "member"},
        "delete": {"admin", "manager"},
    },
    "rbac": {
        "read": {"admin", "manager", "member", "guest"},
    },
    "ai": {
        "use": {"admin", "manager", "member"},
        "manage": {"admin"},
    },
    "test_scenario": {
        "read": {"admin", "manager", "member", "guest"},
        "result": {"admin", "manager", "member"},
        "import": {"admin", "manager"},
    },
}


def build_default_permission_matrix() -> dict[str, dict[str, set[str]]]:
    return {
        resource: {
            action: set(allowed_roles)
            for action, allowed_roles in actions.items()
        }
        for resource, actions in PERMISSIONS.items()
    }


def is_valid_workspace_role(role: Any) -> bool:
    return (
        isinstance(role, str)
        and bool(WORKSPACE_ROLE_PATTERN.match(role))
        and role not in PLATFORM_ADMIN_ROLES
        and role != "owner"
    )


def normalize_role_labels(raw_labels: Any) -> dict[str, str]:
    labels = dict(DEFAULT_ROLE_LABELS)
    if not isinstance(raw_labels, dict):
        return labels

    for role, label in raw_labels.items():
        if not is_valid_workspace_role(role):
            continue
        normalized_label = str(label).strip()
        labels[role] = normalized_label or role.replace("_", " ").title()

    return labels


def _extract_rbac_payload(raw_matrix: Any) -> tuple[Any, Any]:
    if not isinstance(raw_matrix, dict):
        return raw_matrix, None

    if isinstance(raw_matrix.get("permissions"), dict):
        return raw_matrix.get("permissions"), raw_matrix.get("role_labels")

    return raw_matrix, raw_matrix.get("role_labels")


def normalize_permission_matrix(raw_matrix: Any) -> dict[str, dict[str, set[str]]]:
    normalized = build_default_permission_matrix()
    permissions_payload, _ = _extract_rbac_payload(raw_matrix)
    if not isinstance(permissions_payload, dict):
        return normalized

    for resource, actions in permissions_payload.items():
        if resource not in normalized or not isinstance(actions, dict):
            continue

        for action, allowed_roles in actions.items():
            if action not in normalized[resource] or not isinstance(allowed_roles, list):
                continue

            normalized[resource][action] = {
                role for role in allowed_roles if is_valid_workspace_role(role)
            }

    return normalized


def load_workspace_rbac_state(
    workspace: Optional[Workspace],
) -> tuple[dict[str, dict[str, set[str]]], dict[str, str]]:
    if not workspace or not workspace.rbac_matrix:
        return build_default_permission_matrix(), dict(DEFAULT_ROLE_LABELS)

    try:
        raw_matrix = json.loads(workspace.rbac_matrix)
    except (TypeError, ValueError):
        return build_default_permission_matrix(), dict(DEFAULT_ROLE_LABELS)

    _, raw_labels = _extract_rbac_payload(raw_matrix)
    return normalize_permission_matrix(raw_matrix), normalize_role_labels(raw_labels)


def load_workspace_permission_matrix(workspace: Optional[Workspace]) -> dict[str, dict[str, set[str]]]:
    permission_matrix, _ = load_workspace_rbac_state(workspace)
    return permission_matrix


def dump_workspace_permission_matrix(
    permission_matrix: dict[str, dict[str, set[str]]],
    role_labels: dict[str, str] | None = None,
) -> str:
    return json.dumps(
        {
            "permissions": serialize_permission_matrix(permission_matrix),
            "role_labels": normalize_role_labels(role_labels or {}),
        }
    )


def serialize_permission_matrix(
    permission_matrix: dict[str, dict[str, set[str]]],
) -> dict[str, dict[str, list[str]]]:
    serializable = {
        resource: {
            action: sorted(allowed_roles)
            for action, allowed_roles in actions.items()
        }
        for resource, actions in permission_matrix.items()
    }
    return serializable


def get_workspace_permission_matrix(
    db: Session,
    workspace_id: int,
) -> dict[str, dict[str, set[str]]]:
    workspace = db.query(Workspace).filter(Workspace.id == workspace_id).first()
    return load_workspace_permission_matrix(workspace)


def get_workspace_role_labels(db: Session, workspace_id: int) -> dict[str, str]:
    workspace = db.query(Workspace).filter(Workspace.id == workspace_id).first()
    _, role_labels = load_workspace_rbac_state(workspace)
    return role_labels


def list_workspace_roles(
    permission_matrix: dict[str, dict[str, set[str]]],
    role_labels: dict[str, str] | None = None,
) -> list[str]:
    known_roles = set(role_labels or DEFAULT_ROLE_LABELS)
    known_roles.update(WORKSPACE_SCOPED_ROLES)
    known_roles.update(
        role
        for actions in permission_matrix.values()
        for allowed_roles in actions.values()
        for role in allowed_roles
    )

    custom_roles = sorted(role for role in known_roles if role not in WORKSPACE_SCOPED_ROLES)
    return [*WORKSPACE_ROLE_ORDER, *custom_roles]


def is_platform_admin(user: User) -> bool:
    return user.role in PLATFORM_ADMIN_ROLES or (
        settings.ALLOW_ADMIN_GLOBAL_WORKSPACE_ACCESS and user.role == "admin"
    )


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
    permission_matrix = get_workspace_permission_matrix(db, workspace_id)
    allowed_roles = permission_matrix.get(resource, {}).get(action, set())
    effective_role = "admin" if member.role == "owner" else member.role
    if effective_role not in allowed_roles:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Sem permissão para {action} em {resource}",
        )
    return member


def build_workspace_capabilities(
    role: str,
    permission_matrix: Optional[dict[str, dict[str, set[str]]]] = None,
    include_matrix: bool = False,
) -> dict[str, Any]:
    effective_matrix = permission_matrix or build_default_permission_matrix()
    permissions = {
        resource: {
            action: role in allowed_roles
            for action, allowed_roles in actions.items()
        }
        for resource, actions in effective_matrix.items()
    }
    if not include_matrix:
        return permissions

    return {
        "permissions": permissions,
        "matrix": {
            resource: {
                action: sorted(allowed_roles)
                for action, allowed_roles in actions.items()
            }
            for resource, actions in effective_matrix.items()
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
