from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from typing import List

from app.database import get_db
from app.schemas.plan import (
    PlanCreate,
    PlanUpdate,
    PlanResponse,
    PlanObjectiveCreate,
    PlanObjectiveUpdate,
    PlanTaskLink,
    PlanObjectiveResponse,
    PlanMemberCreate,
    PlanMemberResponse,
    PlanTaskResponse,
)
from app.models.user import User
from app.models.plan import Plan, PlanMember
from app.models.task import Task
from app.services.authorization_service import (
    get_current_user_dep,
    require_permission,
    resolve_workspace_id,
)
from app.services.plan_limit_service import require_active_subscription

router = APIRouter(prefix="/projects", tags=["projects"])


def _enum_value(value):
    if hasattr(value, "value"):
        return value.value
    return value


def calculate_progress(db: Session, plan_id: int) -> tuple[int, int, float]:
    from app.models.plan import PlanTask

    plan_tasks = db.query(PlanTask).filter(PlanTask.plan_id == plan_id).all()
    total = len(plan_tasks)
    done = 0
    for pt in plan_tasks:
        task = db.query(Task).filter(Task.id == pt.task_id).first()
        if task and task.status == "done":
            done += 1
    progress = (done / total * 100) if total > 0 else 0
    return total, done, progress


def _project_progress(plan: Plan, fallback: float) -> float:
    if plan.progress_percentage is None:
        return fallback
    return float(plan.progress_percentage)


@router.get("", response_model=List[PlanResponse])
def list_projects(
    workspace_id: int | None = Query(default=None, ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    resolved_workspace_id = resolve_workspace_id(db, current_user, workspace_id)
    require_permission(db, current_user, resolved_workspace_id, "plan", "read")
    plans = (
        db.query(Plan)
        .filter(Plan.workspace_id == resolved_workspace_id)
        .order_by(Plan.created_at.desc())
        .all()
    )
    result = []
    for plan in plans:
        total, done, progress = calculate_progress(db, plan.id)
        plan_response = PlanResponse(
            id=plan.id,
            title=plan.title,
            name=plan.title,
            description=plan.description,
            workspace_id=plan.workspace_id,
            owner_id=plan.owner_id,
            status=plan.status,
            priority=plan.priority,
            start_date=plan.start_date,
            end_date=plan.end_date,
            progress_percentage=plan.progress_percentage,
            tags=plan.tags or [],
            is_favorite=bool(plan.is_favorite),
            budget=plan.budget,
            client_name=plan.client_name,
            color=plan.color,
            icon=plan.icon,
            is_default=bool(plan.is_default),
            progress=_project_progress(plan, progress),
            total_tasks=total,
            done_tasks=done,
            created_at=plan.created_at,
            objectives=[
                PlanObjectiveResponse.model_validate(o) for o in plan.objectives
            ],
            tasks=[],
            members=[PlanMemberResponse.model_validate(member) for member in plan.members],
        )
        result.append(plan_response)
    return result


@router.post("", response_model=PlanResponse)
def create_project(
    plan_data: PlanCreate,
    workspace_id: int | None = Query(default=None, ge=1),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    resolved_workspace_id = resolve_workspace_id(db, current_user, workspace_id)
    require_permission(db, current_user, resolved_workspace_id, "plan", "create")
    require_active_subscription(db, workspace_id=resolved_workspace_id)

    plan = Plan(
        title=plan_data.title,
        description=plan_data.description,
        workspace_id=resolved_workspace_id,
        owner_id=current_user.id,
        status=_enum_value(plan_data.status),
        priority=_enum_value(plan_data.priority),
        start_date=plan_data.start_date,
        end_date=plan_data.end_date,
        tags=plan_data.tags or [],
        is_favorite=1 if plan_data.is_favorite else 0,
        budget=plan_data.budget,
        client_name=plan_data.client_name,
        color=plan_data.color,
        icon=plan_data.icon,
    )
    db.add(plan)
    db.commit()
    db.refresh(plan)
    return PlanResponse.model_validate(plan)


@router.get("/{project_id}", response_model=PlanResponse)
def get_project(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    from app.services.authorization_service import require_plan_access

    plan = require_plan_access(db, current_user, project_id, write=False)
    total, done, progress = calculate_progress(db, project_id)
    return PlanResponse(
        id=plan.id,
        title=plan.title,
        name=plan.title,
        description=plan.description,
        workspace_id=plan.workspace_id,
        owner_id=plan.owner_id,
        status=plan.status,
        priority=plan.priority,
        start_date=plan.start_date,
        end_date=plan.end_date,
        progress_percentage=plan.progress_percentage,
        tags=plan.tags or [],
        is_favorite=bool(plan.is_favorite),
        budget=plan.budget,
        client_name=plan.client_name,
        color=plan.color,
        icon=plan.icon,
        is_default=bool(plan.is_default),
        progress=_project_progress(plan, progress),
        total_tasks=total,
        done_tasks=done,
        created_at=plan.created_at,
        objectives=[PlanObjectiveResponse.model_validate(o) for o in plan.objectives],
        tasks=[],
        members=[PlanMemberResponse.model_validate(member) for member in plan.members],
    )


@router.patch("/{project_id}", response_model=PlanResponse)
def update_project(
    project_id: int,
    plan_data: PlanUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    from app.services.authorization_service import require_plan_access

    plan = require_plan_access(db, current_user, project_id, write=True)
    if plan.workspace_id is not None:
        require_permission(db, current_user, plan.workspace_id, "plan", "write")

    for field, value in plan_data.model_dump(exclude_unset=True).items():
        value = _enum_value(value)
        if field == "is_favorite" and value is not None:
            setattr(plan, field, 1 if value else 0)
        else:
            setattr(plan, field, value)

    db.commit()
    db.refresh(plan)
    return PlanResponse.model_validate(plan)


@router.delete("/{project_id}")
def delete_project(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    from app.services.authorization_service import require_plan_access

    plan = require_plan_access(db, current_user, project_id, write=True)
    if plan.workspace_id is not None:
        require_permission(db, current_user, plan.workspace_id, "plan", "delete")

    db.delete(plan)
    db.commit()
    return {"message": "Projeto excluído"}


@router.get("/{project_id}/members", response_model=List[PlanMemberResponse])
def list_project_members(
    project_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    from app.services.authorization_service import require_plan_access

    plan = require_plan_access(db, current_user, project_id, write=False)
    if plan.workspace_id is not None:
        require_permission(db, current_user, plan.workspace_id, "plan", "read")
    return [PlanMemberResponse.model_validate(member) for member in plan.members]


@router.post("/{project_id}/members", response_model=PlanMemberResponse)
def add_project_member(
    project_id: int,
    member_data: PlanMemberCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    from app.services.authorization_service import require_plan_access

    plan = require_plan_access(db, current_user, project_id, write=True)
    if plan.workspace_id is not None:
        require_permission(db, current_user, plan.workspace_id, "plan", "write")

    existing = (
        db.query(PlanMember)
        .filter(PlanMember.plan_id == project_id, PlanMember.user_id == member_data.user_id)
        .first()
    )
    if existing:
        existing.role = member_data.role or existing.role
        db.commit()
        db.refresh(existing)
        return PlanMemberResponse.model_validate(existing)

    member = PlanMember(
        plan_id=project_id,
        user_id=member_data.user_id,
        role=member_data.role or "member",
    )
    db.add(member)
    db.commit()
    db.refresh(member)
    return PlanMemberResponse.model_validate(member)


@router.delete("/{project_id}/members/{user_id}")
def remove_project_member(
    project_id: int,
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    from app.services.authorization_service import require_plan_access

    plan = require_plan_access(db, current_user, project_id, write=True)
    if plan.workspace_id is not None:
        require_permission(db, current_user, plan.workspace_id, "plan", "write")

    member = (
        db.query(PlanMember)
        .filter(PlanMember.plan_id == project_id, PlanMember.user_id == user_id)
        .first()
    )
    if not member:
        return {"message": "Membro não vinculado"}

    db.delete(member)
    db.commit()
    return {"message": "Membro removido do projeto"}
