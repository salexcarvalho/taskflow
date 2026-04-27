from pydantic import BaseModel
from typing import Any, Optional


class WorkspaceMembershipSummary(BaseModel):
    user_id: int
    role: str
    status: str


class RBACMeResponse(BaseModel):
    workspace_id: int
    platform_role: str
    membership: Optional[WorkspaceMembershipSummary] = None
    permissions: dict[str, dict[str, bool]]


class RBACMatrixResponse(BaseModel):
    roles: list[str]
    role_labels: dict[str, str]
    permissions: dict[str, dict[str, list[str]]]
    source: str = "backend_enforced"


class RBACMatrixUpdateRequest(BaseModel):
    role: str
    resource: str
    action: str
    allowed: bool


class RBACRoleCreateRequest(BaseModel):
    name: str


class RBACRoleRenameRequest(BaseModel):
    name: str


class RBACRoleResponse(BaseModel):
    role: str
    label: str
