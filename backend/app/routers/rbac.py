from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.schemas.rbac import RBACMeResponse, RBACMatrixResponse, WorkspaceMembershipSummary
from app.services.authorization_service import (
    PLATFORM_ADMIN_ROLES,
    PERMISSIONS,
    build_workspace_capabilities,
    get_current_user_dep,
    get_workspace_member,
    is_platform_admin,
    require_permission,
    resolve_workspace_id,
)

router = APIRouter(prefix="/rbac", tags=["rbac"])


@router.get("/matrix", response_model=RBACMatrixResponse)
def get_matrix():
    roles = sorted(
        {
            role
            for actions in PERMISSIONS.values()
            for allowed_roles in actions.values()
            for role in allowed_roles
        }
        | PLATFORM_ADMIN_ROLES
    )

    matrix = {
        resource: {
            action: sorted(list(allowed_roles))
            for action, allowed_roles in actions.items()
        }
        for resource, actions in PERMISSIONS.items()
    }

    return RBACMatrixResponse(roles=roles, permissions=matrix)


@router.get("/me", response_model=RBACMeResponse)
def get_me_permissions(
    workspace_id: int | None = Query(default=None, ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    resolved_workspace_id = resolve_workspace_id(db, current_user, workspace_id)
    require_permission(db, current_user, resolved_workspace_id, "rbac", "read")

    member = None if is_platform_admin(current_user) else get_workspace_member(db, resolved_workspace_id, current_user.id)
    role = "super_admin" if is_platform_admin(current_user) else (member.role if member else "guest")
    permissions = (
        {resource: {action: True for action in actions} for resource, actions in PERMISSIONS.items()}
        if is_platform_admin(current_user)
        else build_workspace_capabilities(role)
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
