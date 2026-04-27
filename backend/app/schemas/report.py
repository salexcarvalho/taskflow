from pydantic import BaseModel
from typing import Optional, List
from datetime import date


class ReportFilters(BaseModel):
    type: str
    start_date: date
    end_date: date
    status: Optional[str] = None
    priority: Optional[str] = None
    board_id: Optional[int] = None
    assignee_id: Optional[int] = None
    plan_id: Optional[int] = None


class DashboardMetrics(BaseModel):
    open: int = 0
    in_progress: int = 0
    overdue: int = 0
    done_this_week: int = 0
    done_total: int = 0
    blocked: int = 0
    critical: int = 0
    due_today: int = 0


class RecentTask(BaseModel):
    id: int
    title: str
    status: str
    priority: str

    class Config:
        from_attributes = True


class UserPlan(BaseModel):
    id: int
    title: str
    progress: float

    class Config:
        from_attributes = True


class DashboardResponse(BaseModel):
    metrics: DashboardMetrics
    recent_tasks: List[RecentTask] = []
    my_plans: List[UserPlan] = []
    running_tasks: List[RecentTask] = []
    overdue_tasks: List[RecentTask] = []
    focus_today_seconds: int = 0
