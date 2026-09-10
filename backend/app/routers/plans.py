from fastapi import APIRouter, Depends, HTTPException, Query, status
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
    PlanMemberResponse,
    PlanTaskResponse,
)
from app.models.user import User
from app.models.plan import Plan, PlanObjective, PlanTask
from app.models.task import Task
from app.services.authorization_service import (
    get_current_user_dep,
    require_permission,
    require_plan_access,
    require_task_access,
    resolve_workspace_id,
)
from app.services.plan_limit_service import require_active_subscription

router = APIRouter(prefix="/plans", tags=["plans"])


def _enum_value(value):
    if hasattr(value, "value"):
        return value.value
    return value


def calculate_progress(db: Session, plan_id: int) -> tuple[int, int, float]:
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
def list_plans(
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
def create_plan(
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


@router.get("/{plan_id}", response_model=PlanResponse)
def get_plan(
    plan_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    plan = require_plan_access(db, current_user, plan_id, write=False)

    total, done, progress = calculate_progress(db, plan_id)

    plan_tasks = db.query(PlanTask).filter(PlanTask.plan_id == plan_id).all()
    tasks = []
    for pt in plan_tasks:
        task = db.query(Task).filter(Task.id == pt.task_id).first()
        if task:
            tasks.append(
                PlanTaskResponse(
                    id=task.id,
                    title=task.title,
                    status=task.status,
                    priority=task.priority,
                )
            )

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
        tasks=tasks,
        members=[PlanMemberResponse.model_validate(member) for member in plan.members],
    )


@router.patch("/{plan_id}", response_model=PlanResponse)
def update_plan(
    plan_id: int,
    plan_data: PlanUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    plan = require_plan_access(db, current_user, plan_id, write=True)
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


@router.delete("/{plan_id}")
def delete_plan(
    plan_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    plan = require_plan_access(db, current_user, plan_id, write=True)
    if plan.workspace_id is not None:
        require_permission(db, current_user, plan.workspace_id, "plan", "delete")

    db.delete(plan)
    db.commit()
    return {"message": "Plano excluído"}


@router.post("/{plan_id}/objectives", response_model=PlanObjectiveResponse)
def add_objective(
    plan_id: int,
    objective_data: PlanObjectiveCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    plan = require_plan_access(db, current_user, plan_id, write=True)
    if plan.workspace_id is not None:
        require_permission(db, current_user, plan.workspace_id, "plan", "write")

    objective = PlanObjective(
        plan_id=plan_id,
        title=objective_data.title,
        description=objective_data.description,
        position=objective_data.position,
    )
    db.add(objective)
    db.commit()
    db.refresh(objective)
    return PlanObjectiveResponse.model_validate(objective)


@router.patch(
    "/{plan_id}/objectives/{objective_id}", response_model=PlanObjectiveResponse
)
def update_objective(
    plan_id: int,
    objective_id: int,
    objective_data: PlanObjectiveUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    plan = require_plan_access(db, current_user, plan_id, write=True)
    if plan.workspace_id is not None:
        require_permission(db, current_user, plan.workspace_id, "plan", "write")

    objective = (
        db.query(PlanObjective)
        .filter(PlanObjective.id == objective_id, PlanObjective.plan_id == plan_id)
        .first()
    )
    if not objective:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Objetivo não encontrado"
        )

    for field, value in objective_data.model_dump(exclude_unset=True).items():
        setattr(objective, field, value)

    db.commit()
    db.refresh(objective)
    return PlanObjectiveResponse.model_validate(objective)


@router.post("/{plan_id}/tasks", response_model=dict)
def link_task(
    plan_id: int,
    task_data: PlanTaskLink,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    plan = require_plan_access(db, current_user, plan_id, write=True)
    if plan.workspace_id is not None:
        require_permission(db, current_user, plan.workspace_id, "plan", "write")

    task = require_task_access(db, current_user, task_data.task_id, write=False)
    if (
        plan.workspace_id is not None
        and task.workspace_id is not None
        and plan.workspace_id != task.workspace_id
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Não é permitido vincular tarefa de outro workspace",
        )

    existing = (
        db.query(PlanTask)
        .filter(PlanTask.plan_id == plan_id, PlanTask.task_id == task_data.task_id)
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="Tarefa já vinculada"
        )

    plan_task = PlanTask(plan_id=plan_id, task_id=task_data.task_id)
    db.add(plan_task)
    db.commit()
    return {"message": "Tarefa vinculada"}


@router.delete("/{plan_id}/tasks/{task_id}")
def unlink_task(
    plan_id: int,
    task_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user_dep),
):
    plan = require_plan_access(db, current_user, plan_id, write=True)
    if plan.workspace_id is not None:
        require_permission(db, current_user, plan.workspace_id, "plan", "write")

    plan_task = (
        db.query(PlanTask)
        .filter(PlanTask.plan_id == plan_id, PlanTask.task_id == task_id)
        .first()
    )
    if not plan_task:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Vínculo não encontrado"
        )

    db.delete(plan_task)
    db.commit()
    return {"message": "Tarefa desvinculada"}
