from pydantic import BaseModel, Field
from typing import Optional, List, Dict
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
    review: int = 0
    overdue: int = 0
    done_this_week: int = 0
    done_total: int = 0
    blocked: int = 0
    critical: int = 0
    due_today: int = 0


class FocusDaySummary(BaseModel):
    date: str
    seconds: int = 0


class AIUsageSummary(BaseModel):
    total_requests: int = 0
    estimated_cost_usd: float = 0
    by_feature: Dict[str, int] = Field(default_factory=dict)


class ReportsSummaryResponse(BaseModel):
    metrics: DashboardMetrics
    by_status: Dict[str, int] = Field(default_factory=dict)
    focus_week: List[FocusDaySummary] = Field(default_factory=list)
    ai_usage: AIUsageSummary = Field(default_factory=AIUsageSummary)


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
