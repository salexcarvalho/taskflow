from pydantic import BaseModel, Field
from datetime import datetime
from typing import Optional


class AIHealthResponse(BaseModel):
    status: str
    provider: str
    model: Optional[str] = None
    latency_ms: Optional[int] = None
    error: Optional[str] = None


class AIConfigResponse(BaseModel):
    provider: str
    base_url: str
    default_model: Optional[str] = None
    enabled: bool = True
    configured: bool = False
    requires_api_key: bool = False
    has_api_key: bool = False
    masked_api_key: Optional[str] = None


class AIConfigUpdate(BaseModel):
    provider: str
    base_url: str
    default_model: Optional[str] = None
    enabled: bool = True
    api_key: Optional[str] = None


class PriorityTaskResponse(BaseModel):
    task_id: int
    title: str
    priority_score: float
    reason: str
    insight_type: str


class StuckTaskResponse(BaseModel):
    task_id: int
    title: str
    days_without_update: int
    recommendation: str


class NextActionResponse(BaseModel):
    next_actions: list[dict]


class TaskBreakdownResponse(BaseModel):
    subtasks: list[dict]


class AITextRefineRequest(BaseModel):
    resource_type: str = Field(..., min_length=1, max_length=50)
    target_field: str = Field(..., pattern="^(title|description)$")
    title: Optional[str] = None
    description: Optional[str] = None


class AITextRefineResponse(BaseModel):
    target_field: str
    value: str


class AIBudgetResponse(BaseModel):
    workspace_id: int
    daily_limit_usd: float
    monthly_limit_usd: float
    daily_spent_usd: float
    monthly_spent_usd: float
    daily_remaining_usd: float
    monthly_remaining_usd: float
    soft_limit_reached: bool
    hard_limit_reached: bool


class AIBudgetUpdate(BaseModel):
    daily_limit_usd: Optional[float] = None
    monthly_limit_usd: Optional[float] = None
    soft_limit_percent: Optional[int] = Field(None, ge=1, le=100)
    hard_limit_percent: Optional[int] = Field(None, ge=1, le=100)


class AIUsageLogResponse(BaseModel):
    id: int
    workspace_id: int
    user_id: Optional[int]
    feature: str
    provider: str
    model: str
    prompt_tokens: Optional[int]
    completion_tokens: Optional[int]
    estimated_cost_usd: Optional[float]
    latency_ms: Optional[int]
    status: str
    created_at: datetime


class AIUsageResponse(BaseModel):
    items: list[AIUsageLogResponse]
    total: int
    page: int
    limit: int
    pages: int
