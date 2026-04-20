from enum import Enum
from pydantic import BaseModel
from typing import Optional, List
from datetime import date, datetime


class PlanStatus(str, Enum):
    draft = "draft"
    active = "active"
    completed = "completed"
    archived = "archived"


class PlanObjectiveStatus(str, Enum):
    pending = "pending"
    in_progress = "in_progress"
    done = "done"
    blocked = "blocked"


class PlanObjectiveCreate(BaseModel):
    title: str
    description: Optional[str] = None
    position: Optional[int] = 0


class PlanObjectiveUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    status: Optional[PlanObjectiveStatus] = None
    position: Optional[int] = None


class PlanObjectiveResponse(BaseModel):
    id: int
    title: str
    description: Optional[str]
    status: str
    position: int

    class Config:
        from_attributes = True


class PlanTaskLink(BaseModel):
    task_id: int


class PlanCreate(BaseModel):
    title: str
    description: Optional[str] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None


class PlanUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    status: Optional[PlanStatus] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None


class PlanTaskResponse(BaseModel):
    id: int
    title: str
    status: str
    priority: str

    class Config:
        from_attributes = True


class PlanResponse(BaseModel):
    id: int
    title: str
    description: Optional[str]
    workspace_id: int
    owner_id: int
    status: str
    start_date: Optional[date]
    end_date: Optional[date]
    is_default: Optional[bool] = False
    progress: Optional[float] = 0
    total_tasks: Optional[int] = 0
    done_tasks: Optional[int] = 0
    created_at: datetime
    objectives: List[PlanObjectiveResponse] = []
    tasks: List[PlanTaskResponse] = []

    class Config:
        from_attributes = True
