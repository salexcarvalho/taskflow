from enum import Enum
from pydantic import BaseModel
from typing import Optional, List
from datetime import date, datetime


class PlanStatus(str, Enum):
    draft = "draft"
    planned = "planned"
    active = "active"
    on_hold = "on_hold"
    completed = "completed"
    archived = "archived"


class PlanObjectiveStatus(str, Enum):
    pending = "pending"
    in_progress = "in_progress"
    done = "done"
    blocked = "blocked"


class PlanPriority(str, Enum):
    low = "low"
    medium = "medium"
    high = "high"
    critical = "critical"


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
    status: Optional[PlanStatus] = PlanStatus.draft
    priority: Optional[PlanPriority] = PlanPriority.medium
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    tags: Optional[List[str]] = []
    is_favorite: Optional[bool] = False
    budget: Optional[float] = None
    client_name: Optional[str] = None
    color: Optional[str] = None
    icon: Optional[str] = None


class PlanUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    status: Optional[PlanStatus] = None
    priority: Optional[PlanPriority] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    progress_percentage: Optional[float] = None
    tags: Optional[List[str]] = None
    is_favorite: Optional[bool] = None
    budget: Optional[float] = None
    client_name: Optional[str] = None
    color: Optional[str] = None
    icon: Optional[str] = None


class PlanTaskResponse(BaseModel):
    id: int
    title: str
    status: str
    priority: str

    class Config:
        from_attributes = True


class PlanMemberCreate(BaseModel):
    user_id: int
    role: Optional[str] = "member"


class PlanMemberResponse(BaseModel):
    id: int
    plan_id: int
    user_id: int
    role: str
    created_at: datetime

    class Config:
        from_attributes = True


class PlanResponse(BaseModel):
    id: int
    title: str
    name: Optional[str] = None
    description: Optional[str]
    workspace_id: int
    owner_id: int
    status: str
    priority: Optional[str] = "medium"
    start_date: Optional[date]
    end_date: Optional[date]
    progress_percentage: Optional[float] = None
    tags: Optional[List[str]] = []
    is_favorite: Optional[bool] = False
    budget: Optional[float] = None
    client_name: Optional[str] = None
    color: Optional[str] = None
    icon: Optional[str] = None
    is_default: Optional[bool] = False
    progress: Optional[float] = 0
    total_tasks: Optional[int] = 0
    done_tasks: Optional[int] = 0
    created_at: datetime
    objectives: List[PlanObjectiveResponse] = []
    tasks: List[PlanTaskResponse] = []
    members: List[PlanMemberResponse] = []

    class Config:
        from_attributes = True
