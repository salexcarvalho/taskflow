import pytest
from fastapi import HTTPException

from app.models.billing import WorkspacePlan
from app.models.plan import Plan, PlanMember
from app.models.user import User
from app.models.workspace import Workspace, WorkspaceMember, MemberRole, MemberStatus
from app.routers import projects as projects_router
from app.schemas.plan import PlanCreate, PlanMemberCreate, PlanStatus, PlanUpdate
from app.services.auth_service import get_password_hash


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def make_user(db, name: str, email: str, role: str = "member") -> User:
    user = User(
        name=name,
        email=email,
        password_hash=get_password_hash("password"),
        role=role,
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def make_workspace(db, owner: User, slug_suffix: str = "") -> Workspace:
    slug = f"ws-proj-{owner.id}{slug_suffix}"
    ws = Workspace(name=f"WS {slug}", slug=slug, owner_id=owner.id, is_active=1)
    db.add(ws)
    db.commit()
    db.refresh(ws)
    db.add(
        WorkspaceMember(
            workspace_id=ws.id,
            user_id=owner.id,
            role=MemberRole.OWNER.value,
            status=MemberStatus.ACTIVE.value,
            invited_by=owner.id,
        )
    )
    db.add(WorkspacePlan(workspace_id=ws.id, plan_code="business", status="active", monthly_price_usd=0))
    db.commit()
    return ws


def add_member(db, ws: Workspace, user: User, role: str):
    db.add(
        WorkspaceMember(
            workspace_id=ws.id,
            user_id=user.id,
            role=role,
            status=MemberStatus.ACTIVE.value,
            invited_by=ws.owner_id,
        )
    )
    db.commit()


# ---------------------------------------------------------------------------
# create / list
# ---------------------------------------------------------------------------

def test_create_project(db_session):
    owner = make_user(db_session, "Owner", "owner-proj1@test.com")
    ws = make_workspace(db_session, owner)

    project = projects_router.create_project(
        plan_data=PlanCreate(title="Q4 Sprint", description="End of year", status="active"),
        workspace_id=ws.id,
        db=db_session,
        current_user=owner,
    )

    assert project.title == "Q4 Sprint"
    assert project.workspace_id == ws.id
    assert project.owner_id == owner.id
    assert project.status == "active"


def test_create_project_default_status_is_draft(db_session):
    owner = make_user(db_session, "Owner", "owner-proj2@test.com")
    ws = make_workspace(db_session, owner)

    project = projects_router.create_project(
        plan_data=PlanCreate(title="New Project"),
        workspace_id=ws.id,
        db=db_session,
        current_user=owner,
    )

    assert project.status == PlanStatus.draft.value


def test_list_projects_returns_workspace_projects(db_session):
    owner = make_user(db_session, "Owner", "owner-proj3@test.com")
    ws = make_workspace(db_session, owner)

    projects_router.create_project(
        plan_data=PlanCreate(title="Project A"),
        workspace_id=ws.id,
        db=db_session,
        current_user=owner,
    )
    projects_router.create_project(
        plan_data=PlanCreate(title="Project B"),
        workspace_id=ws.id,
        db=db_session,
        current_user=owner,
    )

    listed = projects_router.list_projects(workspace_id=ws.id, db=db_session, current_user=owner)
    assert len(listed) == 2
    titles = {p.title for p in listed}
    assert "Project A" in titles
    assert "Project B" in titles


def test_member_cannot_create_project(db_session):
    owner = make_user(db_session, "Owner", "owner-proj4@test.com")
    member = make_user(db_session, "Member", "member-proj4@test.com")
    ws = make_workspace(db_session, owner)
    add_member(db_session, ws, member, MemberRole.MEMBER.value)

    with pytest.raises(HTTPException) as exc:
        projects_router.create_project(
            plan_data=PlanCreate(title="Unauthorized"),
            workspace_id=ws.id,
            db=db_session,
            current_user=member,
        )
    assert exc.value.status_code == 403


# ---------------------------------------------------------------------------
# get / update / delete
# ---------------------------------------------------------------------------

def test_get_project(db_session):
    owner = make_user(db_session, "Owner", "owner-proj5@test.com")
    ws = make_workspace(db_session, owner)

    created = projects_router.create_project(
        plan_data=PlanCreate(title="My Project"),
        workspace_id=ws.id,
        db=db_session,
        current_user=owner,
    )

    fetched = projects_router.get_project(project_id=created.id, db=db_session, current_user=owner)
    assert fetched.id == created.id
    assert fetched.title == "My Project"


def test_get_project_not_found_raises_404(db_session):
    owner = make_user(db_session, "Owner", "owner-proj6@test.com")

    with pytest.raises(HTTPException) as exc:
        projects_router.get_project(project_id=99999, db=db_session, current_user=owner)
    assert exc.value.status_code == 404


def test_update_project(db_session):
    owner = make_user(db_session, "Owner", "owner-proj7@test.com")
    ws = make_workspace(db_session, owner)

    created = projects_router.create_project(
        plan_data=PlanCreate(title="Old Title"),
        workspace_id=ws.id,
        db=db_session,
        current_user=owner,
    )

    updated = projects_router.update_project(
        project_id=created.id,
        plan_data=PlanUpdate(title="New Title", status="active"),
        db=db_session,
        current_user=owner,
    )

    assert updated.title == "New Title"
    assert updated.status == "active"


def test_update_project_sets_favorite(db_session):
    owner = make_user(db_session, "Owner", "owner-proj8@test.com")
    ws = make_workspace(db_session, owner)

    created = projects_router.create_project(
        plan_data=PlanCreate(title="Fav Project"),
        workspace_id=ws.id,
        db=db_session,
        current_user=owner,
    )

    updated = projects_router.update_project(
        project_id=created.id,
        plan_data=PlanUpdate(is_favorite=True),
        db=db_session,
        current_user=owner,
    )
    assert updated.is_favorite is True


def test_delete_project(db_session):
    owner = make_user(db_session, "Owner", "owner-proj9@test.com")
    ws = make_workspace(db_session, owner)

    created = projects_router.create_project(
        plan_data=PlanCreate(title="Delete Me"),
        workspace_id=ws.id,
        db=db_session,
        current_user=owner,
    )
    project_id = created.id

    result = projects_router.delete_project(project_id=project_id, db=db_session, current_user=owner)
    assert result["message"] == "Projeto excluído"
    assert db_session.query(Plan).filter(Plan.id == project_id).first() is None


def test_member_cannot_delete_project(db_session):
    owner = make_user(db_session, "Owner", "owner-proj10@test.com")
    member = make_user(db_session, "Member", "member-proj10@test.com")
    ws = make_workspace(db_session, owner)
    add_member(db_session, ws, member, MemberRole.MEMBER.value)

    created = projects_router.create_project(
        plan_data=PlanCreate(title="Protected"),
        workspace_id=ws.id,
        db=db_session,
        current_user=owner,
    )

    with pytest.raises(HTTPException) as exc:
        projects_router.delete_project(project_id=created.id, db=db_session, current_user=member)
    assert exc.value.status_code == 403


# ---------------------------------------------------------------------------
# Project members
# ---------------------------------------------------------------------------

def test_add_and_list_project_members(db_session):
    owner = make_user(db_session, "Owner", "owner-proj11@test.com")
    member_user = make_user(db_session, "Member", "member-proj11@test.com")
    ws = make_workspace(db_session, owner)

    created = projects_router.create_project(
        plan_data=PlanCreate(title="Team Project"),
        workspace_id=ws.id,
        db=db_session,
        current_user=owner,
    )

    added = projects_router.add_project_member(
        project_id=created.id,
        member_data=PlanMemberCreate(user_id=member_user.id, role="contributor"),
        db=db_session,
        current_user=owner,
    )
    assert added.user_id == member_user.id
    assert added.role == "contributor"

    members = projects_router.list_project_members(
        project_id=created.id,
        db=db_session,
        current_user=owner,
    )
    assert len(members) == 1
    assert members[0].user_id == member_user.id


def test_add_project_member_twice_updates_role(db_session):
    owner = make_user(db_session, "Owner", "owner-proj12@test.com")
    member_user = make_user(db_session, "Member", "member-proj12@test.com")
    ws = make_workspace(db_session, owner)

    created = projects_router.create_project(
        plan_data=PlanCreate(title="Role Update Project"),
        workspace_id=ws.id,
        db=db_session,
        current_user=owner,
    )

    projects_router.add_project_member(
        project_id=created.id,
        member_data=PlanMemberCreate(user_id=member_user.id, role="viewer"),
        db=db_session,
        current_user=owner,
    )
    updated = projects_router.add_project_member(
        project_id=created.id,
        member_data=PlanMemberCreate(user_id=member_user.id, role="lead"),
        db=db_session,
        current_user=owner,
    )

    assert updated.role == "lead"
    # Only one record should exist
    count = (
        db_session.query(PlanMember)
        .filter(PlanMember.plan_id == created.id, PlanMember.user_id == member_user.id)
        .count()
    )
    assert count == 1


def test_remove_project_member(db_session):
    owner = make_user(db_session, "Owner", "owner-proj13@test.com")
    member_user = make_user(db_session, "Member", "member-proj13@test.com")
    ws = make_workspace(db_session, owner)

    created = projects_router.create_project(
        plan_data=PlanCreate(title="Remove Member Project"),
        workspace_id=ws.id,
        db=db_session,
        current_user=owner,
    )
    added = projects_router.add_project_member(
        project_id=created.id,
        member_data=PlanMemberCreate(user_id=member_user.id),
        db=db_session,
        current_user=owner,
    )
    # Verify default role is "member" when not explicitly provided
    assert added.role == "member"

    result = projects_router.remove_project_member(
        project_id=created.id,
        user_id=member_user.id,
        db=db_session,
        current_user=owner,
    )
    assert result["message"] == "Membro removido do projeto"

    count = (
        db_session.query(PlanMember)
        .filter(PlanMember.plan_id == created.id, PlanMember.user_id == member_user.id)
        .count()
    )
    assert count == 0


def test_remove_project_member_not_linked_returns_message(db_session):
    owner = make_user(db_session, "Owner", "owner-proj14@test.com")
    unlinked_user = make_user(db_session, "Unlinked", "unlinked-proj14@test.com")
    ws = make_workspace(db_session, owner)

    created = projects_router.create_project(
        plan_data=PlanCreate(title="Unlinked Project"),
        workspace_id=ws.id,
        db=db_session,
        current_user=owner,
    )

    result = projects_router.remove_project_member(
        project_id=created.id,
        user_id=unlinked_user.id,
        db=db_session,
        current_user=owner,
    )
    assert result["message"] == "Membro não vinculado"


# ---------------------------------------------------------------------------
# Progress calculation
# ---------------------------------------------------------------------------

def test_calculate_progress_empty_project_returns_zero(db_session):
    owner = make_user(db_session, "Owner", "owner-proj15@test.com")
    ws = make_workspace(db_session, owner)

    created = projects_router.create_project(
        plan_data=PlanCreate(title="Empty Progress"),
        workspace_id=ws.id,
        db=db_session,
        current_user=owner,
    )

    total, done, progress = projects_router.calculate_progress(db_session, created.id)
    assert total == 0
    assert done == 0
    assert progress == 0
