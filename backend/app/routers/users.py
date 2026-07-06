from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from app.database import get_db
from app.schemas.auth import UserCreate, UserResponse, UserUpdate
from app.models.user import User
from app.models.workspace import WorkspaceMember, MemberStatus
from app.services.auth_service import get_password_hash
from app.services.authorization_service import require_admin
from app.services.audit_service import log_audit_event

router = APIRouter(prefix="/users", tags=["users"])


def _log_user_role_change(db: Session, actor: User, target: User, old_role: str, new_role: str) -> None:
    membership = (
        db.query(WorkspaceMember)
        .filter(
            WorkspaceMember.user_id == target.id,
            WorkspaceMember.status == MemberStatus.ACTIVE.value,
        )
        .order_by(WorkspaceMember.id.asc())
        .first()
    )
    if not membership:
        return
    log_audit_event(
        db,
        workspace_id=membership.workspace_id,
        actor_user_id=actor.id,
        action="user.role_changed",
        resource_type="user",
        resource_id=target.id,
        metadata={"old_role": old_role, "new_role": new_role},
    )
    db.commit()


@router.get("", response_model=List[UserResponse])
def list_users(
    page: int = 1,
    limit: int = 20,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    users = db.query(User).offset((page - 1) * limit).limit(limit).all()
    return [
        UserResponse(
            id=u.id, name=u.name, email=u.email, role=u.role, is_active=u.is_active
        )
        for u in users
    ]


@router.post("", response_model=UserResponse)
def create_user(
    user_data: UserCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    existing = db.query(User).filter(User.email == user_data.email).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="E-mail já cadastrado"
        )

    user = User(
        name=user_data.name,
        email=user_data.email,
        password_hash=get_password_hash(user_data.password),
        role=user_data.role,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return UserResponse(
        id=user.id,
        name=user.name,
        email=user.email,
        role=user.role,
        is_active=user.is_active,
    )


@router.get("/{user_id}", response_model=UserResponse)
def get_user(
    user_id: int, db: Session = Depends(get_db), _: User = Depends(require_admin)
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Usuário não encontrado"
        )
    return UserResponse(
        id=user.id,
        name=user.name,
        email=user.email,
        role=user.role,
        is_active=user.is_active,
    )


@router.patch("/{user_id}", response_model=UserResponse)
def update_user(
    user_id: int,
    user_data: UserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Usuário não encontrado"
        )

    update_data = user_data.model_dump(exclude_unset=True)
    old_role = user.role
    for field, value in update_data.items():
        setattr(user, field, value)

    db.commit()
    db.refresh(user)

    if "role" in update_data and update_data["role"] != old_role:
        _log_user_role_change(db, current_user, user, old_role, user.role)
    return UserResponse(
        id=user.id,
        name=user.name,
        email=user.email,
        role=user.role,
        is_active=user.is_active,
    )


@router.delete("/{user_id}")
def delete_user(
    user_id: int, db: Session = Depends(get_db), _: User = Depends(require_admin)
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Usuário não encontrado"
        )

    user.is_active = False
    db.commit()
    return {"message": "Usuário desativado"}
