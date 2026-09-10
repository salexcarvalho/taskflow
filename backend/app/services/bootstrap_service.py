from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from sqlalchemy.orm import Session

from app.config import settings
from app.models.user import User
from app.models.workspace import MemberRole, MemberStatus, Workspace, WorkspaceMember
from app.services.auth_service import get_password_hash, verify_password
from app.services.authorization_service import is_platform_admin

DEFAULT_WORKSPACE_NAME = "Default Workspace"
DEFAULT_WORKSPACE_DESCRIPTION = (
    "Workspace inicial criado automaticamente para o usuário seed."
)


@dataclass(slots=True)
class SeedAdminResult:
    enabled: bool
    skipped: bool
    user_id: int | None = None
    workspace_id: int | None = None
    user_created: bool = False
    workspace_created: bool = False
    user_promoted: bool = False


def _next_workspace_slug(db: Session, user_id: int) -> str:
    base_slug = f"default-{user_id}"
    slug = base_slug
    suffix = 1

    while db.query(Workspace).filter(Workspace.slug == slug).first():
        suffix += 1
        slug = f"{base_slug}-{suffix}"

    return slug


def _get_first_active_workspace(db: Session, user_id: int) -> WorkspaceMember | None:
    return (
        db.query(WorkspaceMember)
        .filter(
            WorkspaceMember.user_id == user_id,
            WorkspaceMember.status == MemberStatus.ACTIVE.value,
        )
        .order_by(WorkspaceMember.id.asc())
        .first()
    )


def ensure_default_admin(db: Session) -> SeedAdminResult:
    if not settings.ENABLE_DEFAULT_ADMIN_SEED:
        return SeedAdminResult(enabled=False, skipped=True)

    if not settings.DEFAULT_ADMIN_EMAIL or not settings.DEFAULT_ADMIN_PASSWORD:
        return SeedAdminResult(enabled=True, skipped=True)

    admin_user = db.query(User).filter(User.email == settings.DEFAULT_ADMIN_EMAIL).first()
    result = SeedAdminResult(enabled=True, skipped=False)

    if not admin_user:
        admin_user = User(
            name="Administrador",
            email=settings.DEFAULT_ADMIN_EMAIL,
            password_hash=get_password_hash(settings.DEFAULT_ADMIN_PASSWORD),
            role="super_admin",
        )
        db.add(admin_user)
        db.commit()
        db.refresh(admin_user)
        result.user_created = True
    elif admin_user.role == "admin":
        admin_user.role = "super_admin"
        db.commit()
        db.refresh(admin_user)
        result.user_promoted = True

    if not verify_password(settings.DEFAULT_ADMIN_PASSWORD, admin_user.password_hash):
        admin_user.password_hash = get_password_hash(settings.DEFAULT_ADMIN_PASSWORD)
        db.commit()
        db.refresh(admin_user)

    membership = _get_first_active_workspace(db, admin_user.id)
    workspace = None

    if membership:
        workspace = (
            db.query(Workspace)
            .filter(Workspace.id == membership.workspace_id, Workspace.is_active == 1)
            .first()
        )

    if not workspace:
        workspace = Workspace(
            name=DEFAULT_WORKSPACE_NAME,
            slug=_next_workspace_slug(db, admin_user.id),
            description=DEFAULT_WORKSPACE_DESCRIPTION,
            owner_id=admin_user.id,
            is_active=1,
        )
        db.add(workspace)
        db.commit()
        db.refresh(workspace)
        result.workspace_created = True

        membership = WorkspaceMember(
            workspace_id=workspace.id,
            user_id=admin_user.id,
            role=MemberRole.ADMIN.value,
            status=MemberStatus.ACTIVE.value,
            invited_by=admin_user.id,
        )
        db.add(membership)
        db.commit()

    result.user_id = admin_user.id
    result.workspace_id = workspace.id
    return result


def build_bootstrap_context(db: Session, user: User) -> dict[str, Any]:
    membership = _get_first_active_workspace(db, user.id)
    workspace = None

    if membership:
        workspace = (
            db.query(Workspace)
            .filter(Workspace.id == membership.workspace_id, Workspace.is_active == 1)
            .first()
        )

    has_active_workspace = workspace is not None
    is_seeded_admin = is_platform_admin(user)
    should_complete_onboarding = bool(
        is_seeded_admin
        and workspace is not None
        and workspace.name == DEFAULT_WORKSPACE_NAME
        and workspace.description == DEFAULT_WORKSPACE_DESCRIPTION
    )

    return {
        "active_workspace_id": workspace.id if workspace else None,
        "default_workspace_id": workspace.id if workspace else None,
        "has_active_workspace": has_active_workspace,
        "is_seeded_admin": is_seeded_admin,
        "should_complete_onboarding": should_complete_onboarding,
    }
