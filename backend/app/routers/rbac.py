import re

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.models.workspace import Workspace, MemberRole
from app.schemas.rbac import (
    RBACMeResponse,
    RBACMatrixResponse,
    RBACMatrixUpdateRequest,
    RBACRoleCreateRequest,
    RBACRoleRenameRequest,
    RBACRoleResponse,
    WorkspaceMembershipSummary,
)
from app.services.audit_service import log_audit_event
from app.services.authorization_service import (
    PLATFORM_ADMIN_ROLES,
    build_default_permission_matrix,
    build_workspace_capabilities,
    dump_workspace_permission_matrix,
    get_current_user_dep,
    get_workspace_member,
    get_workspace_permission_matrix,
    get_workspace_role_labels,
    is_valid_workspace_role,
    is_platform_admin,
    list_workspace_roles,
    require_permission,
    resolve_workspace_id,
    serialize_permission_matrix,
    WORKSPACE_ROLE_ORDER,
    WORKSPACE_SCOPED_ROLES,
)

router = APIRouter(prefix="/rbac", tags=["rbac"])
ROLE_NAME_SPLIT_PATTERN = re.compile(r"[^a-z0-9]+")


def _build_role_slug(name: str) -> str:
    normalized = ROLE_NAME_SPLIT_PATTERN.sub("_", name.strip().lower()).strip("_")
    return normalized[:32]


def _build_matrix_response(
    permission_matrix: dict[str, dict[str, set[str]]],
    *,
    role_labels: dict[str, str],
    source: str,
) -> RBACMatrixResponse:
    return RBACMatrixResponse(
        roles=list_workspace_roles(permission_matrix, role_labels),
        role_labels=role_labels,
        permissions=serialize_permission_matrix(permission_matrix),
        source=source,
    )


@router.get("/matrix", response_model=RBACMatrixResponse)
def get_matrix(
    workspace_id: int | None = Query(default=None, ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    source = "backend_enforced"
    effective_matrix = build_default_permission_matrix()

    if workspace_id is not None:
        resolved_workspace_id = resolve_workspace_id(db, current_user, workspace_id)
        require_permission(db, current_user, resolved_workspace_id, "rbac", "read")
        workspace = db.query(Workspace).filter(Workspace.id == resolved_workspace_id).first()
        source = "workspace_override" if workspace and workspace.rbac_matrix else "backend_enforced"
        effective_matrix = get_workspace_permission_matrix(db, resolved_workspace_id)
        role_labels = get_workspace_role_labels(db, resolved_workspace_id)
    else:
        role_labels = {
            role: role.replace("_", " ").title() if role not in WORKSPACE_SCOPED_ROLES else {
                "owner": "Proprietário",
                "admin": "Administrador",
                "manager": "Gestor",
                "member": "Editor",
                "guest": "Visualizador",
            }[role]
            for role in WORKSPACE_ROLE_ORDER
        }

    return _build_matrix_response(effective_matrix, role_labels=role_labels, source=source)


@router.patch("/matrix", response_model=RBACMatrixResponse)
def update_matrix(
    payload: RBACMatrixUpdateRequest,
    workspace_id: int = Query(..., ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    actor_member = require_permission(db, current_user, workspace_id, "workspace_members", "manage")
    workspace = db.query(Workspace).filter(Workspace.id == workspace_id).first()
    if not workspace:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workspace não encontrado",
        )

    permission_matrix = get_workspace_permission_matrix(db, workspace_id)
    role_labels = get_workspace_role_labels(db, workspace_id)
    if payload.resource not in permission_matrix or payload.action not in permission_matrix[payload.resource]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Recurso ou ação de permissão inválido",
        )

    if not is_valid_workspace_role(payload.role):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Papel de workspace inválido",
        )

    can_manage_owner_role = is_platform_admin(current_user) or bool(
        actor_member and actor_member.role == MemberRole.OWNER.value
    )
    if payload.role == MemberRole.OWNER.value and not can_manage_owner_role:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Apenas o proprietário pode alterar permissões do papel Proprietário",
        )

    before = {
        "resource": payload.resource,
        "action": payload.action,
        "allowed_roles": sorted(permission_matrix[payload.resource][payload.action]),
    }

    if payload.allowed:
        permission_matrix[payload.resource][payload.action].add(payload.role)
    else:
        permission_matrix[payload.resource][payload.action].discard(payload.role)

    workspace.rbac_matrix = dump_workspace_permission_matrix(permission_matrix, role_labels)
    log_audit_event(
        db,
        workspace_id=workspace_id,
        actor_user_id=current_user.id,
        action="workspace.rbac.updated",
        resource_type="workspace",
        resource_id=workspace.id,
        metadata={
            "before": before,
            "after": {
                "resource": payload.resource,
                "action": payload.action,
                "allowed_roles": sorted(permission_matrix[payload.resource][payload.action]),
            },
            "actor_role": actor_member.role if actor_member else "super_admin",
        },
    )
    db.commit()

    return _build_matrix_response(permission_matrix, role_labels=role_labels, source="workspace_override")


@router.post("/roles", response_model=RBACRoleResponse, status_code=status.HTTP_201_CREATED)
def create_role(
    payload: RBACRoleCreateRequest,
    workspace_id: int = Query(..., ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    actor_member = require_permission(db, current_user, workspace_id, "workspace_members", "manage")
    workspace = db.query(Workspace).filter(Workspace.id == workspace_id).first()
    if not workspace:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workspace não encontrado",
        )

    role_name = payload.name.strip()
    role_id = _build_role_slug(role_name)
    if len(role_name) < 3 or not is_valid_workspace_role(role_id):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Nome do papel inválido",
        )

    role_labels = get_workspace_role_labels(db, workspace_id)
    if role_id in role_labels:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Já existe um papel com este nome",
        )

    permission_matrix = get_workspace_permission_matrix(db, workspace_id)
    role_labels[role_id] = role_name
    workspace.rbac_matrix = dump_workspace_permission_matrix(permission_matrix, role_labels)
    log_audit_event(
        db,
        workspace_id=workspace_id,
        actor_user_id=current_user.id,
        action="workspace.rbac.role_created",
        resource_type="workspace",
        resource_id=workspace.id,
        metadata={
            "role": role_id,
            "label": role_name,
            "actor_role": actor_member.role if actor_member else "super_admin",
        },
    )
    db.commit()

    return RBACRoleResponse(role=role_id, label=role_name)


@router.patch("/roles/{role_id}", response_model=RBACRoleResponse)
def rename_role(
    role_id: str,
    payload: RBACRoleRenameRequest,
    workspace_id: int = Query(..., ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    actor_member = require_permission(db, current_user, workspace_id, "workspace_members", "manage")
    workspace = db.query(Workspace).filter(Workspace.id == workspace_id).first()
    if not workspace:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workspace não encontrado",
        )

    if role_id in WORKSPACE_SCOPED_ROLES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Papéis padrão não podem ser renomeados",
        )

    role_labels = get_workspace_role_labels(db, workspace_id)
    if role_id not in role_labels:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Papel não encontrado",
        )

    new_label = payload.name.strip()
    if len(new_label) < 3:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Nome do papel inválido",
        )

    permission_matrix = get_workspace_permission_matrix(db, workspace_id)
    before_label = role_labels[role_id]
    role_labels[role_id] = new_label
    workspace.rbac_matrix = dump_workspace_permission_matrix(permission_matrix, role_labels)
    log_audit_event(
        db,
        workspace_id=workspace_id,
        actor_user_id=current_user.id,
        action="workspace.rbac.role_renamed",
        resource_type="workspace",
        resource_id=workspace.id,
        metadata={
            "role": role_id,
            "before": before_label,
            "after": new_label,
            "actor_role": actor_member.role if actor_member else "super_admin",
        },
    )
    db.commit()

    return RBACRoleResponse(role=role_id, label=new_label)


@router.get("/me", response_model=RBACMeResponse)
def get_me_permissions(
    workspace_id: int | None = Query(default=None, ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    resolved_workspace_id = resolve_workspace_id(db, current_user, workspace_id)
    require_permission(db, current_user, resolved_workspace_id, "rbac", "read")

    is_super_admin = is_platform_admin(current_user)
    member = None if is_super_admin else get_workspace_member(db, resolved_workspace_id, current_user.id)
    role = "super_admin"
    if not is_super_admin:
        role = member.role if member else "guest"
    permission_matrix = get_workspace_permission_matrix(db, resolved_workspace_id)
    permissions = (
        {resource: dict.fromkeys(actions.keys(), True) for resource, actions in permission_matrix.items()}
        if is_super_admin
        else build_workspace_capabilities(role, permission_matrix=permission_matrix)
    )

    return RBACMeResponse(
        workspace_id=resolved_workspace_id,
        platform_role=current_user.role,
        membership=(
            WorkspaceMembershipSummary(
                user_id=current_user.id,
                role=member.role,
                status=member.status,
            )
            if member
            else None
        ),
        permissions=permissions,
    )
