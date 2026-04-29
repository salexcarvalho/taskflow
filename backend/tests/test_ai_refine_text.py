from app.models.user import User
from app.models.workspace import Workspace, WorkspaceMember, MemberRole, MemberStatus
from app.routers import ai as ai_router
from app.schemas.ai import AITextRefineRequest
from app.services.auth_service import get_password_hash


def create_user(db_session, name: str, email: str, password: str, role: str = "member") -> User:
    user = User(
        name=name,
        email=email,
        password_hash=get_password_hash(password),
        role=role,
        is_active=True,
    )
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


def create_workspace_with_owner(db_session, owner: User) -> Workspace:
    workspace = Workspace(
        name=f"Workspace {owner.id}",
        slug=f"workspace-ai-refine-{owner.id}",
        owner_id=owner.id,
        is_active=1,
    )
    db_session.add(workspace)
    db_session.commit()
    db_session.refresh(workspace)

    owner_member = WorkspaceMember(
        workspace_id=workspace.id,
        user_id=owner.id,
        role=MemberRole.OWNER.value,
        status=MemberStatus.ACTIVE.value,
        invited_by=owner.id,
    )
    db_session.add(owner_member)
    db_session.commit()
    return workspace


def test_ai_refine_text_returns_refined_value(db_session, monkeypatch):
    owner = create_user(db_session, "Owner", "owner-ai-refine@test.com", "password123")
    workspace = create_workspace_with_owner(db_session, owner)

    monkeypatch.setattr(
        ai_router.ai_service,
        "refine_text_field",
        lambda db, workspace_id, resource_type, target_field, title, description, user_id=None: {
            "target_field": target_field,
            "value": "Descrição revisada pela IA.",
        },
    )

    response = ai_router.refine_text(
        AITextRefineRequest(
            resource_type="task",
            target_field="description",
            title="Melhorar onboarding",
            description="Texto inicial",
        ),
        workspace.id,
        db_session,
        owner,
    )

    assert response.target_field == "description"
    assert response.value == "Descrição revisada pela IA."