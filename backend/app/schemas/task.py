from enum import Enum
from pydantic import BaseModel, Field
from typing import Any, Optional, List
from datetime import date, datetime
import re


class TaskPriority(str, Enum):
    low = "low"
    medium = "medium"
    high = "high"
    urgent = "urgent"
    critical = "critical"


class TaskStatus(str, Enum):
    backlog = "backlog"
    planned = "planned"
    open = "open"
    in_progress = "in_progress"
    canceled = "canceled"
    cancelled = "cancelled"
    review = "review"
    done = "done"
    blocked = "blocked"


def validate_cpf(value: Optional[str]) -> Optional[str]:
    if not value:
        return None
    digits = re.sub(r"\D", "", value)
    if len(digits) != 11:
        raise ValueError("CPF deve conter 11 dígitos")
    if digits == digits[0] * 11:
        raise ValueError("CPF inválido")
    for i in range(9, 11):
        total = sum(int(digits[num]) * ((i + 1) - num) for num in range(0, i))
        digit = (total * 10 % 11) % 10
        if digit != int(digits[i]):
            raise ValueError("CPF inválido")
    return f"{digits[:3]}.{digits[3:6]}.{digits[6:9]}-{digits[9:]}"


def validate_cnpj(value: Optional[str]) -> Optional[str]:
    if not value:
        return None
    digits = re.sub(r"\D", "", value)
    if len(digits) != 14:
        raise ValueError("CNPJ deve conter 14 dígitos")
    if digits == digits[0] * 14:
        raise ValueError("CNPJ inválido")
    weights1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
    weights2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]
    total1 = sum(int(digits[i]) * weights1[i] for i in range(12))
    digit1 = (total1 % 11) % 10
    total2 = sum(int(digits[i]) * weights2[i] for i in range(13))
    digit2 = (total2 % 11) % 10
    if digit1 != int(digits[12]) or digit2 != int(digits[13]):
        raise ValueError("CNPJ inválido")
    return f"{digits[:2]}.{digits[2:5]}.{digits[5:8]}/{digits[8:12]}-{digits[12:]}"


def validate_phone(value: Optional[str]) -> Optional[str]:
    if not value:
        return None
    digits = re.sub(r"\D", "", value)
    if len(digits) < 10 or len(digits) > 11:
        raise ValueError("Telefone deve ter 10 ou 11 dígitos (com DDD)")
    return f"({digits[:2]}) {digits[2:]}"


def validate_zipcode(value: Optional[str]) -> Optional[str]:
    if not value:
        return None
    digits = re.sub(r"\D", "", value)
    if len(digits) != 8:
        raise ValueError("CEP deve conter 8 dígitos")
    return f"{digits[:5]}-{digits[5:]}"


class BoardTaskSummary(BaseModel):
    id: int
    title: str
    priority: str
    status: str
    due_date: Optional[date] = None

    class Config:
        from_attributes = True


class BoardColumnSchema(BaseModel):
    id: int
    name: str
    position: int
    color: str
    status: Optional[str] = None
    wip_limit: Optional[int] = None
    tasks: List[BoardTaskSummary] = []

    class Config:
        from_attributes = True


class BoardCreate(BaseModel):
    name: str
    description: Optional[str] = None


class BoardResponse(BaseModel):
    id: int
    name: str
    description: Optional[str]
    workspace_id: int
    owner_id: int
    created_at: datetime
    columns: List[BoardColumnSchema] = []

    class Config:
        from_attributes = True


class ColumnCreate(BaseModel):
    name: str
    position: Optional[int] = 0
    color: Optional[str] = "#6B7280"
    status: Optional[TaskStatus] = None
    wip_limit: Optional[int] = None


class ColumnUpdate(BaseModel):
    name: Optional[str] = None
    position: Optional[int] = None
    color: Optional[str] = None
    status: Optional[TaskStatus] = None
    wip_limit: Optional[int] = None


class TaskCreate(BaseModel):
    title: str
    description: Optional[str] = None
    board_id: int
    column_id: Optional[int] = None
    assignee_id: Optional[int] = None
    priority: Optional[TaskPriority] = TaskPriority.medium
    status: Optional[TaskStatus] = None
    start_date: Optional[date] = None
    due_date: Optional[date] = None
    estimated_time_minutes: Optional[int] = None
    actual_time_minutes: Optional[int] = None
    is_favorite: Optional[bool] = False
    is_blocked: Optional[bool] = False
    tags: Optional[List[str]] = []
    parent_task_id: Optional[int] = None
    checklist: Optional[List[Any]] = []
    attachments: Optional[List[Any]] = []
    watcher_user_ids: Optional[List[int]] = []
    project_id: Optional[int] = Field(None, description="ID do projeto, quando a tarefa estiver vinculada a um")


class TaskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    column_id: Optional[int] = None
    assignee_id: Optional[int] = None
    priority: Optional[TaskPriority] = None
    status: Optional[TaskStatus] = None
    start_date: Optional[date] = None
    due_date: Optional[date] = None
    estimated_time_minutes: Optional[int] = None
    actual_time_minutes: Optional[int] = None
    is_favorite: Optional[bool] = None
    is_blocked: Optional[bool] = None
    tags: Optional[List[str]] = None
    parent_task_id: Optional[int] = None
    checklist: Optional[List[Any]] = None
    attachments: Optional[List[Any]] = None
    watcher_user_ids: Optional[List[int]] = None
    project_id: Optional[int] = None


class TaskMove(BaseModel):
    column_id: int
    position: int


class TaskResponse(BaseModel):
    id: int
    title: str
    description: Optional[str]
    workspace_id: int
    board_id: int
    column_id: int
    assignee_id: Optional[int]
    assignee_name: Optional[str] = None
    assignee_avatar_url: Optional[str] = None
    reporter_id: int
    parent_task_id: Optional[int]
    priority: str
    status: str
    position: int
    start_date: Optional[date]
    due_date: Optional[date]
    estimated_time_minutes: Optional[int]
    actual_time_minutes: Optional[int]
    is_favorite: Optional[bool] = False
    is_blocked: Optional[bool] = False
    tags: List[str]
    checklist: Optional[List[Any]] = []
    attachments: Optional[List[Any]] = []
    watcher_user_ids: Optional[List[int]] = []
    project_id: Optional[int]
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class TaskHistoryResponse(BaseModel):
    id: int
    task_id: int
    user_id: Optional[int]
    field: str
    old_value: Optional[str]
    new_value: Optional[str]
    changed_at: datetime

    class Config:
        from_attributes = True


class TaskCommentCreate(BaseModel):
    content: str


class TaskCommentResponse(BaseModel):
    id: int
    task_id: int
    user_id: int
    content: str
    created_at: datetime

    class Config:
        from_attributes = True
