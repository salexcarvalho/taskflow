"""
Tests for Plan (project) CRUD operations.
"""

import pytest
from fastapi import HTTPException

from app.models.plan import Plan, PlanObjective
from app.models.user import User
from app.models.workspace import MemberRole, MemberStatus, Workspace, WorkspaceMember
from app.services.auth_service import get_password_hash
from app.services.authorization_service import require_plan_access


# ── Fixtures ─────────────────────────────────────────────────────────────────


def make_user(db, name, email, role="member"):
    user = User(
        name=name,
        email=email,
        password_hash=get_password_hash("Test1234!"),
        role=role,
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def make_workspace(db, owner, slug_suffix=""):
    ws = Workspace(
        name=f"WS {owner.id}",
        slug=f"ws-plans-{owner.id}{slug_suffix}",
        owner_id=owner.id,
        is_active=1,
    )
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
    db.commit()
    return ws


def make_plan(db, ws, owner, title="My Plan", status="draft", priority="medium"):
    plan = Plan(
        title=title,
        workspace_id=ws.id,
        owner_id=owner.id,
        status=status,
        priority=priority,
        tags=[],
        is_favorite=0,
    )
    db.add(plan)
    db.commit()
    db.refresh(plan)
    return plan


# ── Tests ─────────────────────────────────────────────────────────────────────


class TestPlanCreation:
    def test_create_plan_persists(self, db_session):
        owner = make_user(db_session, "PlanOwner", "planowner@test.com")
        ws = make_workspace(db_session, owner)

        plan = make_plan(db_session, ws, owner, "Q2 Roadmap")

        assert plan.id is not None
        assert plan.title == "Q2 Roadmap"
        assert plan.workspace_id == ws.id
        assert plan.owner_id == owner.id

    def test_plan_default_status_is_draft(self, db_session):
        owner = make_user(db_session, "PlanDraft", "plandraft@test.com")
        ws = make_workspace(db_session, owner)

        plan = make_plan(db_session, ws, owner)

        assert plan.status == "draft"

    def test_plan_with_active_status(self, db_session):
        owner = make_user(db_session, "PlanActive", "planactive@test.com")
        ws = make_workspace(db_session, owner)

        plan = make_plan(db_session, ws, owner, status="active")

        assert plan.status == "active"


class TestPlanListing:
    def test_list_plans_scoped_to_workspace(self, db_session):
        owner1 = make_user(db_session, "PLOwner1", "plowner1@test.com")
        owner2 = make_user(db_session, "PLOwner2", "plowner2@test.com")
        ws1 = make_workspace(db_session, owner1, "-pl1")
        ws2 = make_workspace(db_session, owner2, "-pl2")

        make_plan(db_session, ws1, owner1, "Plan WS1")
        make_plan(db_session, ws2, owner2, "Plan WS2")

        ws1_plans = db_session.query(Plan).filter(Plan.workspace_id == ws1.id).all()
        ws2_plans = db_session.query(Plan).filter(Plan.workspace_id == ws2.id).all()

        assert len(ws1_plans) == 1
        assert ws1_plans[0].title == "Plan WS1"
        assert len(ws2_plans) == 1

    def test_list_returns_all_plans_for_workspace(self, db_session):
        owner = make_user(db_session, "MultiPlan", "multiplan@test.com")
        ws = make_workspace(db_session, owner)

        for i in range(3):
            make_plan(db_session, ws, owner, f"Plan {i}")

        plans = db_session.query(Plan).filter(Plan.workspace_id == ws.id).all()
        assert len(plans) == 3


class TestPlanUpdate:
    def test_update_plan_title(self, db_session):
        owner = make_user(db_session, "UpdatePlan", "updateplan@test.com")
        ws = make_workspace(db_session, owner)
        plan = make_plan(db_session, ws, owner, "Old Title")

        plan.title = "New Title"
        db_session.commit()
        db_session.refresh(plan)

        assert plan.title == "New Title"

    def test_update_plan_status_to_completed(self, db_session):
        owner = make_user(db_session, "StatusPlan", "statusplan@test.com")
        ws = make_workspace(db_session, owner)
        plan = make_plan(db_session, ws, owner, status="active")

        plan.status = "completed"
        db_session.commit()
        db_session.refresh(plan)

        assert plan.status == "completed"


class TestPlanObjectives:
    def test_add_objective_to_plan(self, db_session):
        owner = make_user(db_session, "ObjOwner", "objowner@test.com")
        ws = make_workspace(db_session, owner)
        plan = make_plan(db_session, ws, owner)

        obj = PlanObjective(plan_id=plan.id, title="Increase revenue", position=0)
        db_session.add(obj)
        db_session.commit()
        db_session.refresh(obj)

        assert obj.id is not None
        assert obj.plan_id == plan.id
        assert obj.title == "Increase revenue"

    def test_multiple_objectives_ordered_by_position(self, db_session):
        owner = make_user(db_session, "MultiObj", "multiobj@test.com")
        ws = make_workspace(db_session, owner)
        plan = make_plan(db_session, ws, owner)

        db_session.add(PlanObjective(plan_id=plan.id, title="Obj B", position=1))
        db_session.add(PlanObjective(plan_id=plan.id, title="Obj A", position=0))
        db_session.commit()

        objs = (
            db_session.query(PlanObjective)
            .filter(PlanObjective.plan_id == plan.id)
            .order_by(PlanObjective.position)
            .all()
        )
        assert objs[0].title == "Obj A"
        assert objs[1].title == "Obj B"

    def test_delete_plan_cascades_objectives(self, db_session):
        owner = make_user(db_session, "CascadeObj", "cascadeobj@test.com")
        ws = make_workspace(db_session, owner)
        plan = make_plan(db_session, ws, owner)

        obj = PlanObjective(plan_id=plan.id, title="Will be deleted", position=0)
        db_session.add(obj)
        db_session.commit()
        obj_id = obj.id

        db_session.delete(plan)
        db_session.commit()

        assert db_session.query(PlanObjective).filter(PlanObjective.id == obj_id).first() is None


class TestPlanDeletion:
    def test_delete_plan_removes_from_db(self, db_session):
        owner = make_user(db_session, "DelPlan", "delplan@test.com")
        ws = make_workspace(db_session, owner)
        plan = make_plan(db_session, ws, owner)
        plan_id = plan.id

        db_session.delete(plan)
        db_session.commit()

        assert db_session.query(Plan).filter(Plan.id == plan_id).first() is None


class TestPlanPermissions:
    def test_non_member_cannot_access_plan(self, db_session):
        owner = make_user(db_session, "PlanPermOwner", "planperm-owner@test.com")
        stranger = make_user(db_session, "PlanStranger", "planperm-stranger@test.com")
        ws = make_workspace(db_session, owner)
        plan = make_plan(db_session, ws, owner)

        with pytest.raises(HTTPException) as exc_info:
            require_plan_access(db_session, stranger, plan.id, write=False)
        assert exc_info.value.status_code == 403

    def test_owner_can_access_own_plan(self, db_session):
        owner = make_user(db_session, "PlanAccess", "planaccess@test.com")
        ws = make_workspace(db_session, owner)
        plan = make_plan(db_session, ws, owner)

        result = require_plan_access(db_session, owner, plan.id, write=False)
        assert result.id == plan.id
