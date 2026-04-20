from pydantic import BaseModel
from datetime import datetime
from typing import Optional


class BillingPlanResponse(BaseModel):
    id: int
    workspace_id: int
    plan_code: str
    status: str
    monthly_price_usd: float
    currency: str = "BRL"
    trial_days_left: int = 0
    is_blocked: bool = False
    trial_ends_at: Optional[datetime] = None
    current_period_start: Optional[datetime] = None
    current_period_end: Optional[datetime] = None


class CheckoutSessionResponse(BaseModel):
    checkout_url: str


class PortalSessionResponse(BaseModel):
    portal_url: str


class CheckoutSessionRequest(BaseModel):
    workspace_id: int
    plan_code: str
    success_url: Optional[str] = None
    cancel_url: Optional[str] = None


class PortalSessionRequest(BaseModel):
    workspace_id: int
    return_url: Optional[str] = None


class FeatureEntitlementResponse(BaseModel):
    id: int
    plan_code: str
    feature: str
    enabled: bool
    daily_quota: Optional[int] = None
    monthly_quota: Optional[int] = None


class UpgradeRequest(BaseModel):
    plan_code: str


class PaymentMethodResponse(BaseModel):
    id: int
    last4: str
    brand: str
    exp_month: int
    exp_year: int
    is_default: bool


class BillingUsageResponse(BaseModel):
    workspace_id: int
    resource_type: str
    current_value: int
    limit_value: int
    remaining: int


class BillingEventResponse(BaseModel):
    id: int
    workspace_id: int
    event_type: str
    amount_usd: Optional[float]
    status: str
    created_at: datetime
