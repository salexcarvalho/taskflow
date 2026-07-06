from datetime import UTC, datetime, timedelta
import json
import secrets
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.models.workspace import (
    InvitationStatus,
    MemberRole,
    MemberStatus,
    Workspace,
    WorkspaceInvitation,
    WorkspaceMember,
)
from app.models.favorite import WorkspaceFavorite
from app.schemas.workspace import (
    InvitationAcceptRequest,
    InvitationCreate,
    InvitationResponse,
    MemberUpdateRequest,
    OwnershipTransferRequest,
    PublicBrandingResponse,
    WorkspaceCreate,
    WorkspaceMemberResponse,
    WorkspaceResponse,
    WorkspaceSettingsResponse,
    WorkspaceSettingsUpdate,
    WorkspaceUpdate,
    WorkspaceFavoriteCreate,
    WorkspaceFavoriteResponse,
)
from app.services.audit_service import log_audit_event
from app.services.authorization_service import (
    get_current_user_dep,
    get_workspace_member,
    is_platform_admin,
    require_permission,
    require_workspace_membership,
)
from app.lib.security_preferences import parse_security_preferences
from app.services.plan_limit_service import enforce_limit_or_raise

router = APIRouter(prefix="/workspaces", tags=["workspaces"])


def _now_utc_naive() -> datetime:
    return datetime.now(UTC).replace(tzinfo=None)


def _generate_token() -> str:
    return secrets.token_urlsafe(32)


def _normalize_email(value: str) -> str:
    return value.strip().lower()


def _active_admin_count(db: Session, workspace_id: int) -> int:
    return (
        db.query(WorkspaceMember)
        .filter(
            WorkspaceMember.workspace_id == workspace_id,
            WorkspaceMember.role.in_([MemberRole.ADMIN.value, MemberRole.OWNER.value]),
            WorkspaceMember.status == MemberStatus.ACTIVE.value,
        )
        .count()
    )


def _require_workspace_reader(
    db: Session,
    workspace_id: int,
    current_user: User,
) -> Optional[WorkspaceMember]:
    return require_permission(db, current_user, workspace_id, "workspace_members", "read")


def _require_workspace_inviter(
    db: Session,
    workspace_id: int,
    current_user: User,
) -> Optional[WorkspaceMember]:
    return require_permission(db, current_user, workspace_id, "workspace_members", "invite")


def _require_workspace_admin(
    db: Session,
    workspace_id: int,
    current_user: User,
) -> Optional[WorkspaceMember]:
    return require_permission(db, current_user, workspace_id, "workspace_members", "manage")


def _require_workspace_writer(
    db: Session,
    workspace_id: int,
    current_user: User,
) -> Optional[WorkspaceMember]:
    return require_workspace_membership(db, current_user, workspace_id)


def _allowed_assignable_roles(actor_member: Optional[WorkspaceMember]) -> set[str]:
    # super_admin de plataforma
    if actor_member is None:
        return {
            MemberRole.ADMIN.value,
            MemberRole.MANAGER.value,
            MemberRole.MEMBER.value,
            MemberRole.GUEST.value,
        }

    if actor_member.role in {MemberRole.OWNER.value, MemberRole.ADMIN.value}:
        return {
            MemberRole.ADMIN.value,
            MemberRole.MANAGER.value,
            MemberRole.MEMBER.value,
            MemberRole.GUEST.value,
        }

    if actor_member.role == MemberRole.MANAGER.value:
        return {
            MemberRole.MEMBER.value,
            MemberRole.GUEST.value,
        }

    return set()


def _build_workspace_member_response(member: WorkspaceMember) -> WorkspaceMemberResponse:
    return WorkspaceMemberResponse(
        id=member.id,
        workspace_id=member.workspace_id,
        user_id=member.user_id,
        role=member.role,
        status=member.status,
        invited_by=member.invited_by,
        joined_at=member.joined_at,
        created_at=member.created_at,
        user_name=member.user.name if member.user else None,
        user_email=member.user.email if member.user else None,
        avatar_url=member.user.avatar_url if member.user else None,
        user_is_active=member.user.is_active if member.user else None,
        two_factor_enabled=member.user.two_factor_enabled if member.user else None,
        cpf=member.user.cpf if member.user else None,
        phone_primary=member.user.phone_primary if member.user else None,
        phone_secondary=member.user.phone_secondary if member.user else None,
        address_zipcode=member.user.address_zipcode if member.user else None,
        address_street=member.user.address_street if member.user else None,
        address_number=member.user.address_number if member.user else None,
        address_complement=member.user.address_complement if member.user else None,
        address_district=member.user.address_district if member.user else None,
        address_city=member.user.address_city if member.user else None,
        address_state=member.user.address_state if member.user else None,
        user_created_at=member.user.created_at if member.user else None,
        user_updated_at=member.user.updated_at if member.user else None,
    )


def _ensure_target_role_assignable(
    actor_member: Optional[WorkspaceMember],
    target_role: str,
):
    if target_role in {MemberRole.OWNER.value, MemberRole.SUPER_ADMIN.value}:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Não é permitido atribuir papel owner/super_admin via endpoint de membros",
        )

    if target_role not in _allowed_assignable_roles(actor_member):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Seu papel não permite atribuir este papel",
        )


def _ensure_actor_can_manage_target(
    actor_member: Optional[WorkspaceMember],
    target_member: WorkspaceMember,
):
    # super_admin de plataforma
    if actor_member is None:
        return

    if actor_member.role in {MemberRole.OWNER.value, MemberRole.ADMIN.value}:
        return

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Sem permissão para gerenciar este membro",
    )


def _ensure_not_last_admin_change(
    db: Session,
    workspace_id: int,
    target_member: WorkspaceMember,
    next_role: Optional[str],
    next_status: Optional[str],
):
    is_admin = target_member.role in {MemberRole.ADMIN.value, MemberRole.OWNER.value}
    admin_will_lose_admin_role = next_role is not None and next_role not in {MemberRole.ADMIN.value, MemberRole.OWNER.value}
    admin_will_become_inactive = (
        next_status is not None and next_status != MemberStatus.ACTIVE.value
    )

    if is_admin and (admin_will_lose_admin_role or admin_will_become_inactive):
        if _active_admin_count(db, workspace_id) <= 1:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Não é permitido remover/desativar o último admin ativo",
            )


@router.post("", response_model=WorkspaceResponse)
def create_workspace(
    workspace_data: WorkspaceCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    slug = workspace_data.slug
    if not slug:
        slug = workspace_data.name.lower().replace(" ", "-")
        slug = "".join(c for c in slug if c.isalnum() or c == "-").rstrip("-")
        slug = slug[:50]

    existing = db.query(Workspace).filter(Workspace.slug == slug).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Slug já utilizado",
        )

    workspace = Workspace(
        name=workspace_data.name,
        description=workspace_data.description,
        slug=slug,
        owner_id=current_user.id,
    )
    db.add(workspace)
    db.commit()
    db.refresh(workspace)

    member = WorkspaceMember(
        workspace_id=workspace.id,
        user_id=current_user.id,
        role=MemberRole.ADMIN.value,
        status=MemberStatus.ACTIVE.value,
        invited_by=current_user.id,
        joined_at=_now_utc_naive(),
    )
    db.add(member)
    log_audit_event(
        db,
        workspace_id=workspace.id,
        actor_user_id=current_user.id,
        action="workspace.created",
        resource_type="workspace",
        resource_id=workspace.id,
        metadata={"name": workspace.name, "slug": workspace.slug},
    )
    db.commit()

    return workspace


@router.get("", response_model=List[WorkspaceResponse])
def list_workspaces(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    if is_platform_admin(current_user):
        return (
            db.query(Workspace)
            .filter(Workspace.is_active == 1)
            .order_by(Workspace.created_at.desc())
            .all()
        )

    member_ids = (
        db.query(WorkspaceMember.workspace_id)
        .filter(
            WorkspaceMember.user_id == current_user.id,
            WorkspaceMember.status == MemberStatus.ACTIVE.value,
        )
        .all()
    )
    workspace_ids = [m.workspace_id for m in member_ids]
    workspaces = (
        db.query(Workspace)
        .filter(Workspace.id.in_(workspace_ids), Workspace.is_active == 1)
        .all()
    )
    return workspaces


@router.get("/public/brand", response_model=PublicBrandingResponse)
def get_public_branding(db: Session = Depends(get_db)):
    # Sem um domínio/slug de tenant explícito na requisição pública, não há como
    # resolver "o workspace do visitante" com segurança. Só expomos branding quando
    # o deployment é single-tenant (exatamente um workspace ativo); caso contrário,
    # retornar o branding do workspace de menor id vazaria dados de um tenant
    # arbitrário para visitantes não autenticados de outros tenants.
    active_workspaces = (
        db.query(Workspace)
        .filter(Workspace.is_active == 1)
        .order_by(Workspace.id.asc())
        .limit(2)
        .all()
    )
    if len(active_workspaces) != 1:
        return PublicBrandingResponse()

    workspace = active_workspaces[0]

    return PublicBrandingResponse(
        system_name=workspace.branding_system_name,
        logo_url=workspace.branding_logo_url,
        logo_light_url=workspace.branding_logo_light_url,
        logo_dark_url=workspace.branding_logo_dark_url,
        favicon_url=workspace.branding_icon_url,
        primary_color=workspace.branding_primary_color,
        system_version=workspace.branding_system_version,
    )


@router.get("/{workspace_id}", response_model=WorkspaceResponse)
def get_workspace(
    workspace_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    if not is_platform_admin(current_user):
        member = get_workspace_member(db, workspace_id, current_user.id)
        if not member:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Você não é membro deste workspace",
            )

    workspace = db.query(Workspace).filter(Workspace.id == workspace_id).first()
    if not workspace:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workspace não encontrado",
        )
    return workspace


@router.patch("/{workspace_id}", response_model=WorkspaceResponse)
def update_workspace(
    workspace_id: int,
    workspace_data: WorkspaceUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    actor_member = _require_workspace_admin(db, workspace_id, current_user)

    workspace = db.query(Workspace).filter(Workspace.id == workspace_id).first()
    if not workspace:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workspace não encontrado",
        )

    before = {"name": workspace.name, "description": workspace.description}
    for field, value in workspace_data.model_dump(exclude_unset=True).items():
        setattr(workspace, field, value)

    log_audit_event(
        db,
        workspace_id=workspace_id,
        actor_user_id=current_user.id,
        action="workspace.updated",
        resource_type="workspace",
        resource_id=workspace.id,
        metadata={
            "before": before,
            "after": {"name": workspace.name, "description": workspace.description},
            "actor_role": actor_member.role if actor_member else "super_admin",
        },
    )
    db.commit()
    db.refresh(workspace)
    return workspace


@router.get("/{workspace_id}/settings", response_model=WorkspaceSettingsResponse)
def get_workspace_settings(
    workspace_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    _require_workspace_writer(db, workspace_id, current_user)

    workspace = db.query(Workspace).filter(Workspace.id == workspace_id).first()
    if not workspace:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workspace não encontrado",
        )

    return WorkspaceSettingsResponse(
        workspace_id=workspace.id,
        name=workspace.name,
        branding_logo_url=workspace.branding_logo_url,
        branding_logo_light_url=workspace.branding_logo_light_url,
        branding_logo_dark_url=workspace.branding_logo_dark_url,
        branding_icon_url=workspace.branding_icon_url,
        branding_primary_color=workspace.branding_primary_color,
        branding_system_name=workspace.branding_system_name,
        branding_system_version=workspace.branding_system_version,
        theme_preference=workspace.theme_preference,
        focus_timer_preferences=workspace.focus_timer_preferences,
        security_preferences=workspace.security_preferences,
    )


@router.patch("/{workspace_id}/settings", response_model=WorkspaceSettingsResponse)
def update_workspace_settings(
    workspace_id: int,
    settings_data: WorkspaceSettingsUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    actor_member = _require_workspace_admin(db, workspace_id, current_user)

    workspace = db.query(Workspace).filter(Workspace.id == workspace_id).first()
    if not workspace:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workspace não encontrado",
        )

    before = {
        "name": workspace.name,
        "branding_logo_url": workspace.branding_logo_url,
        "branding_logo_light_url": workspace.branding_logo_light_url,
        "branding_logo_dark_url": workspace.branding_logo_dark_url,
        "branding_icon_url": workspace.branding_icon_url,
        "branding_primary_color": workspace.branding_primary_color,
        "branding_system_name": workspace.branding_system_name,
        "branding_system_version": workspace.branding_system_version,
        "theme_preference": workspace.theme_preference,
        "focus_timer_preferences": workspace.focus_timer_preferences,
        "security_preferences": workspace.security_preferences,
    }

    payload = settings_data.model_dump(exclude_unset=True)
    if "security_preferences" in payload and not is_platform_admin(current_user):
        current_security = parse_security_preferences(workspace.security_preferences)
        requested_security = parse_security_preferences(payload.get("security_preferences"))
        if requested_security.get("require_admin_2fa") and not current_user.two_factor_enabled:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Ative o 2FA da sua conta antes de exigir 2FA para administradores.",
            )
        requested_security["external_api_enabled"] = current_security.get("external_api_enabled", False)
        requested_security["require_dual_approval"] = current_security.get("require_dual_approval", False)
        payload["security_preferences"] = json.dumps(requested_security)
    for field, value in payload.items():
        setattr(workspace, field, value)

    log_audit_event(
        db,
        workspace_id=workspace_id,
        actor_user_id=current_user.id,
        action="workspace.settings.updated",
        resource_type="workspace",
        resource_id=workspace.id,
        metadata={
            "before": before,
            "after": {
                "name": workspace.name,
                "branding_logo_url": workspace.branding_logo_url,
                "branding_logo_light_url": workspace.branding_logo_light_url,
                "branding_logo_dark_url": workspace.branding_logo_dark_url,
                "branding_icon_url": workspace.branding_icon_url,
                "branding_primary_color": workspace.branding_primary_color,
                "branding_system_name": workspace.branding_system_name,
                "branding_system_version": workspace.branding_system_version,
                "theme_preference": workspace.theme_preference,
                "focus_timer_preferences": workspace.focus_timer_preferences,
                "security_preferences": workspace.security_preferences,
            },
            "actor_role": actor_member.role if actor_member else "super_admin",
        },
    )
    db.commit()

    return WorkspaceSettingsResponse(
        workspace_id=workspace.id,
        name=workspace.name,
        branding_logo_url=workspace.branding_logo_url,
        branding_logo_light_url=workspace.branding_logo_light_url,
        branding_logo_dark_url=workspace.branding_logo_dark_url,
        branding_icon_url=workspace.branding_icon_url,
        branding_primary_color=workspace.branding_primary_color,
        branding_system_name=workspace.branding_system_name,
        branding_system_version=workspace.branding_system_version,
        theme_preference=workspace.theme_preference,
        focus_timer_preferences=workspace.focus_timer_preferences,
        security_preferences=workspace.security_preferences,
    )


@router.get("/{workspace_id}/favorites", response_model=List[WorkspaceFavoriteResponse])
def list_workspace_favorites(
    workspace_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    _require_workspace_writer(db, workspace_id, current_user)
    favorites = (
        db.query(WorkspaceFavorite)
        .filter(
            WorkspaceFavorite.workspace_id == workspace_id,
            WorkspaceFavorite.user_id == current_user.id,
        )
        .order_by(WorkspaceFavorite.created_at.desc())
        .all()
    )
    return [
        WorkspaceFavoriteResponse(
            favorite_id=f.id,
            workspace_id=f.workspace_id,
            user_id=f.user_id,
            item_type=f.item_type,
            item_id=f.item_id,
            label=f.label,
            path=f.path,
            created_at=f.created_at,
        )
        for f in favorites
    ]


@router.post("/{workspace_id}/favorites", response_model=WorkspaceFavoriteResponse)
def create_workspace_favorite(
    workspace_id: int,
    favorite_data: WorkspaceFavoriteCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    _require_workspace_writer(db, workspace_id, current_user)

    existing = (
        db.query(WorkspaceFavorite)
        .filter(
            WorkspaceFavorite.workspace_id == workspace_id,
            WorkspaceFavorite.user_id == current_user.id,
            WorkspaceFavorite.item_type == favorite_data.item_type,
            WorkspaceFavorite.item_id == favorite_data.item_id,
        )
        .first()
    )
    if existing:
        return WorkspaceFavoriteResponse(
            favorite_id=existing.id,
            workspace_id=existing.workspace_id,
            user_id=existing.user_id,
            item_type=existing.item_type,
            item_id=existing.item_id,
            label=existing.label,
            path=existing.path,
            created_at=existing.created_at,
        )

    favorite = WorkspaceFavorite(
        workspace_id=workspace_id,
        user_id=current_user.id,
        item_type=favorite_data.item_type,
        item_id=favorite_data.item_id,
        label=favorite_data.label,
        path=favorite_data.path,
    )
    db.add(favorite)
    db.commit()
    db.refresh(favorite)

    return WorkspaceFavoriteResponse(
        favorite_id=favorite.id,
        workspace_id=favorite.workspace_id,
        user_id=favorite.user_id,
        item_type=favorite.item_type,
        item_id=favorite.item_id,
        label=favorite.label,
        path=favorite.path,
        created_at=favorite.created_at,
    )


@router.delete("/{workspace_id}/favorites/{favorite_id}")
def delete_workspace_favorite(
    workspace_id: int,
    favorite_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    _require_workspace_writer(db, workspace_id, current_user)

    favorite = (
        db.query(WorkspaceFavorite)
        .filter(
            WorkspaceFavorite.id == favorite_id,
            WorkspaceFavorite.workspace_id == workspace_id,
            WorkspaceFavorite.user_id == current_user.id,
        )
        .first()
    )
    if not favorite:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Favorito não encontrado",
        )

    db.delete(favorite)
    db.commit()
    return {"message": "Favorito removido"}


@router.delete("/{workspace_id}")
def delete_workspace(
    workspace_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    actor_member = _require_workspace_admin(db, workspace_id, current_user)

    workspace = db.query(Workspace).filter(Workspace.id == workspace_id).first()
    if workspace:
        log_audit_event(
            db,
            workspace_id=workspace_id,
            actor_user_id=current_user.id,
            action="workspace.deleted",
            resource_type="workspace",
            resource_id=workspace.id,
            metadata={"name": workspace.name},
        )
        db.flush()
        db.delete(workspace)
        db.commit()

    return {"message": "Workspace excluído"}


@router.get("/{workspace_id}/members", response_model=List[WorkspaceMemberResponse])
def list_members(
    workspace_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    _require_workspace_reader(db, workspace_id, current_user)

    members = (
        db.query(WorkspaceMember)
        .filter(
            WorkspaceMember.workspace_id == workspace_id,
            WorkspaceMember.status != MemberStatus.REMOVED.value,
        )
        .all()
    )
    result = []
    for m in members:
        result.append(_build_workspace_member_response(m))
    return result


@router.patch("/{workspace_id}/members/{user_id}", response_model=WorkspaceMemberResponse)
def update_member(
    workspace_id: int,
    user_id: int,
    member_data: MemberUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    actor_member = _require_workspace_admin(db, workspace_id, current_user)

    target = (
        db.query(WorkspaceMember)
        .filter(
            WorkspaceMember.workspace_id == workspace_id,
            WorkspaceMember.user_id == user_id,
        )
        .first()
    )
    if not target:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Membro não encontrado",
        )

    _ensure_actor_can_manage_target(actor_member, target)

    if target.user_id == current_user.id and (
        member_data.role is not None
        or member_data.status in {MemberStatus.SUSPENDED, MemberStatus.REMOVED}
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Não é permitido alterar seu próprio papel/status crítico por este endpoint",
        )

    target_user = target.user
    if not target_user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Usuário do membro não encontrado",
        )

    next_role = member_data.role.value if member_data.role else None
    next_status = member_data.status.value if member_data.status else None
    user_payload = member_data.model_dump(exclude_unset=True, exclude={"role", "status"})

    if next_role is not None:
        _ensure_target_role_assignable(actor_member, next_role)

    if target.user_id == current_user.id and user_payload.get("is_active") is False:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Não é permitido desativar a própria conta por este endpoint",
        )

    if "email" in user_payload:
        normalized_email = user_payload["email"].strip().lower()
        existing_user = (
            db.query(User)
            .filter(User.email == normalized_email, User.id != target.user_id)
            .first()
        )
        if existing_user:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="E-mail já cadastrado",
            )
        user_payload["email"] = normalized_email

    _ensure_not_last_admin_change(
        db,
        workspace_id,
        target,
        next_role=next_role,
        next_status=next_status,
    )

    before = {
        "role": target.role,
        "status": target.status,
        "name": target_user.name,
        "email": target_user.email,
        "is_active": target_user.is_active,
        "cpf": target_user.cpf,
        "phone_primary": target_user.phone_primary,
        "phone_secondary": target_user.phone_secondary,
        "address_zipcode": target_user.address_zipcode,
        "address_street": target_user.address_street,
        "address_number": target_user.address_number,
        "address_complement": target_user.address_complement,
        "address_district": target_user.address_district,
        "address_city": target_user.address_city,
        "address_state": target_user.address_state,
    }

    if member_data.role:
        target.role = member_data.role.value
    if member_data.status:
        target.status = member_data.status.value
    for field, value in user_payload.items():
        setattr(target_user, field, value)

    log_audit_event(
        db,
        workspace_id=workspace_id,
        actor_user_id=current_user.id,
        action="workspace.member.updated",
        resource_type="workspace_member",
        resource_id=target.id,
        metadata={
            "target_user_id": target.user_id,
            "before": before,
            "after": {
                "role": target.role,
                "status": target.status,
                "name": target_user.name,
                "email": target_user.email,
                "is_active": target_user.is_active,
                "cpf": target_user.cpf,
                "phone_primary": target_user.phone_primary,
                "phone_secondary": target_user.phone_secondary,
                "address_zipcode": target_user.address_zipcode,
                "address_street": target_user.address_street,
                "address_number": target_user.address_number,
                "address_complement": target_user.address_complement,
                "address_district": target_user.address_district,
                "address_city": target_user.address_city,
                "address_state": target_user.address_state,
            },
            "actor_role": actor_member.role if actor_member else "super_admin",
        },
    )

    db.commit()
    db.refresh(target)

    return _build_workspace_member_response(target)


@router.delete("/{workspace_id}/members/{user_id}")
def remove_member(
    workspace_id: int,
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    actor_member = _require_workspace_admin(db, workspace_id, current_user)

    target = (
        db.query(WorkspaceMember)
        .filter(
            WorkspaceMember.workspace_id == workspace_id,
            WorkspaceMember.user_id == user_id,
        )
        .first()
    )
    if not target:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Membro não encontrado",
        )

    _ensure_actor_can_manage_target(actor_member, target)

    if target.user_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Use fluxo de saída do workspace para remover a si mesmo",
        )

    _ensure_not_last_admin_change(
        db,
        workspace_id,
        target,
        next_role=None,
        next_status=MemberStatus.REMOVED.value,
    )

    target.status = MemberStatus.REMOVED.value
    log_audit_event(
        db,
        workspace_id=workspace_id,
        actor_user_id=current_user.id,
        action="workspace.member.removed",
        resource_type="workspace_member",
        resource_id=target.id,
        metadata={
            "target_user_id": target.user_id,
            "target_role": target.role,
            "actor_role": actor_member.role if actor_member else "super_admin",
        },
    )
    db.commit()

    return {"message": "Membro removido"}


@router.post(
    "/{workspace_id}/ownership/transfer",
    response_model=WorkspaceMemberResponse,
)
def transfer_ownership(
    workspace_id: int,
    transfer_data: OwnershipTransferRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    actor_member = _require_workspace_admin(db, workspace_id, current_user)

    workspace = db.query(Workspace).filter(Workspace.id == workspace_id).first()
    if not workspace:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workspace não encontrado",
        )

    current_owner_member = (
        db.query(WorkspaceMember)
        .filter(
            WorkspaceMember.workspace_id == workspace_id,
            WorkspaceMember.user_id == workspace.owner_id,
            WorkspaceMember.status == MemberStatus.ACTIVE.value,
        )
        .first()
    )
    if not current_owner_member:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Owner atual não possui membership ativo. Regularize membership antes da transferência.",
        )

    if transfer_data.target_user_id == workspace.owner_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Usuário de destino já é o responsável interno deste workspace",
        )

    target = (
        db.query(WorkspaceMember)
        .filter(
            WorkspaceMember.workspace_id == workspace_id,
            WorkspaceMember.user_id == transfer_data.target_user_id,
            WorkspaceMember.status == MemberStatus.ACTIVE.value,
        )
        .first()
    )
    if not target:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Membro de destino não encontrado ou não ativo",
        )

    if target.role == MemberRole.SUPER_ADMIN.value:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Não é permitido transferir ownership para papel super_admin de workspace",
        )

    before = {
        "owner_user_id": workspace.owner_id,
        "old_owner_role": current_owner_member.role,
        "target_previous_role": target.role,
    }

    target.role = MemberRole.ADMIN.value
    current_owner_member.role = transfer_data.previous_owner_role.value
    workspace.owner_id = target.user_id

    log_audit_event(
        db,
        workspace_id=workspace_id,
        actor_user_id=current_user.id,
        action="workspace.ownership.transferred",
        resource_type="workspace",
        resource_id=workspace.id,
        metadata={
            "before": before,
            "after": {
                "owner_user_id": workspace.owner_id,
                "previous_owner_new_role": current_owner_member.role,
                "new_owner_user_id": target.user_id,
            },
            "actor_role": actor_member.role if actor_member else "super_admin",
        },
    )

    db.commit()
    db.refresh(target)

    return _build_workspace_member_response(target)


@router.post("/{workspace_id}/invites", response_model=InvitationResponse)
def create_invite(
    workspace_id: int,
    invite_data: InvitationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    actor_member = _require_workspace_inviter(db, workspace_id, current_user)

    _ensure_target_role_assignable(actor_member, invite_data.role.value)

    enforce_limit_or_raise(
        db,
        workspace_id=workspace_id,
        resource_type="members",
        detail="Limite de assentos do plano atingido. Faça upgrade para convidar mais membros.",
    )

    normalized_email = _normalize_email(str(invite_data.email))

    existing_member = (
        db.query(WorkspaceMember)
        .join(User, User.id == WorkspaceMember.user_id)
        .filter(
            WorkspaceMember.workspace_id == workspace_id,
            User.email == normalized_email,
            WorkspaceMember.status == MemberStatus.ACTIVE.value,
        )
        .first()
    )
    if existing_member:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Este usuário já é membro ativo do workspace",
        )

    existing_invite = (
        db.query(WorkspaceInvitation)
        .filter(
            WorkspaceInvitation.workspace_id == workspace_id,
            WorkspaceInvitation.email == normalized_email,
            WorkspaceInvitation.status == InvitationStatus.PENDING.value,
        )
        .first()
    )
    if existing_invite:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Convite pendente já existente para este e-mail",
        )

    invitation = WorkspaceInvitation(
        workspace_id=workspace_id,
        email=normalized_email,
        role=invite_data.role.value,
        token=_generate_token(),
        invited_by=current_user.id,
        expires_at=_now_utc_naive() + timedelta(days=7),
    )
    db.add(invitation)
    db.flush()

    log_audit_event(
        db,
        workspace_id=workspace_id,
        actor_user_id=current_user.id,
        action="workspace.invite.created",
        resource_type="workspace_invitation",
        resource_id=invitation.id,
        metadata={
            "email": invitation.email,
            "role": invitation.role,
            "actor_role": actor_member.role if actor_member else "super_admin",
        },
    )

    db.commit()
    db.refresh(invitation)

    return invitation


@router.get("/{workspace_id}/invites", response_model=List[InvitationResponse])
def list_invites(
    workspace_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    _require_workspace_reader(db, workspace_id, current_user)

    invitations = (
        db.query(WorkspaceInvitation)
        .filter(WorkspaceInvitation.workspace_id == workspace_id)
        .all()
    )
    return invitations


@router.delete("/{workspace_id}/invites/{invite_id}")
def cancel_invite(
    workspace_id: int,
    invite_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    actor_member = _require_workspace_inviter(db, workspace_id, current_user)

    invitation = (
        db.query(WorkspaceInvitation)
        .filter(
            WorkspaceInvitation.id == invite_id,
            WorkspaceInvitation.workspace_id == workspace_id,
        )
        .first()
    )
    if not invitation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Convite não encontrado",
        )

    invitation.status = InvitationStatus.CANCELLED.value

    log_audit_event(
        db,
        workspace_id=workspace_id,
        actor_user_id=current_user.id,
        action="workspace.invite.cancelled",
        resource_type="workspace_invitation",
        resource_id=invitation.id,
        metadata={
            "email": invitation.email,
            "actor_role": actor_member.role if actor_member else "super_admin",
        },
    )

    db.commit()

    return {"message": "Convite cancelado"}


@router.post("/invites/accept", response_model=WorkspaceMemberResponse)
def accept_invite(
    accept_data: InvitationAcceptRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    invitation = (
        db.query(WorkspaceInvitation)
        .filter(WorkspaceInvitation.token == accept_data.token)
        .first()
    )
    if not invitation:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Convite não encontrado",
        )

    if invitation.status != InvitationStatus.PENDING.value:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Convite {invitation.status}",
        )

    if invitation.role in {MemberRole.OWNER.value, MemberRole.SUPER_ADMIN.value}:
        invitation.status = InvitationStatus.CANCELLED.value
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Convite com papel inválido para aceite",
        )

    if invitation.expires_at < _now_utc_naive():
        invitation.status = InvitationStatus.EXPIRED.value
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Convite expirado",
        )

    if _normalize_email(invitation.email) != _normalize_email(current_user.email):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Este convite não pertence ao seu e-mail",
        )

    existing = (
        db.query(WorkspaceMember)
        .filter(
            WorkspaceMember.workspace_id == invitation.workspace_id,
            WorkspaceMember.user_id == current_user.id,
        )
        .first()
    )
    if existing and existing.status == MemberStatus.ACTIVE.value:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Você já é membro deste workspace",
        )

    joined_at = _now_utc_naive()

    if existing:
        existing.status = MemberStatus.ACTIVE.value
        existing.role = invitation.role
        existing.joined_at = joined_at
        target_member = existing
    else:
        target_member = WorkspaceMember(
            workspace_id=invitation.workspace_id,
            user_id=current_user.id,
            role=invitation.role,
            status=MemberStatus.ACTIVE.value,
            invited_by=invitation.invited_by,
            joined_at=joined_at,
        )
        db.add(target_member)
        db.flush()

    invitation.status = InvitationStatus.ACCEPTED.value
    invitation.accepted_at = _now_utc_naive()

    log_audit_event(
        db,
        workspace_id=invitation.workspace_id,
        actor_user_id=current_user.id,
        action="workspace.invite.accepted",
        resource_type="workspace_invitation",
        resource_id=invitation.id,
        metadata={"member_id": target_member.id, "role": target_member.role},
    )

    db.commit()

    db.refresh(target_member)
    return _build_workspace_member_response(target_member)
