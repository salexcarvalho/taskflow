"""
MCP Server.

Exposes platform capabilities as MCP tools so that LLM agents (Claude,
GPT, etc.) can interact with the platform through the Model Context
Protocol.

Tools available:
  - list_workspaces
  - list_boards
  - list_tasks
  - create_task
  - update_task
  - get_dashboard
  - create_plan
  - list_notifications

Authentication:
  Every call must include a valid platform JWT in an ``Authorization:
  Bearer <token>`` or ``X-API-Key: <token>`` header. Query-string tokens
  require the explicit ``MCP_ALLOW_QUERY_TOKEN`` opt-in.

Usage (HTTP/SSE transport):
  Mount this router on your FastAPI app:
      app.include_router(mcp_router, prefix="/api/v1/mcp")

  Then connect any MCP-compatible client to:
      http://localhost:8000/api/v1/mcp/sse

Usage (stdio transport):
  Run ``python backend/mcp_server.py`` — useful for Claude Desktop.
"""

from __future__ import annotations

import json
from typing import Any, Optional

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from sqlalchemy.orm import Session

from app.database import get_db
from app.mcp.auth import resolve_user
from app.models.audit import Notification
from app.models.board import Board
from app.models.plan import Plan
from app.models.task import Task
from app.models.user import User
from app.models.workspace import MemberStatus, Workspace, WorkspaceMember
from app.schemas.task import TaskCreate, TaskStatus, TaskUpdate
from app.services.authorization_service import (
    require_permission,
    require_task_access,
    resolve_workspace_id,
)
from app.services.notification_service import enqueue_notification
from app.services.plan_limit_service import enforce_limit_or_raise, require_active_subscription
from app.services.task_service import (
    create_task as svc_create_task,
    get_tasks,
    update_task as svc_update_task,
    validate_task_references,
)

router = APIRouter(tags=["mcp"])

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _workspace_id(db: Session, user: User, workspace_id: Optional[int]) -> int:
    return resolve_workspace_id(db, user, workspace_id)


def _ok(data: Any) -> dict:
    return {"ok": True, "data": data}


def _err(message: str, status_code: int = 400) -> HTTPException:
    return HTTPException(status_code=status_code, detail=message)


# ---------------------------------------------------------------------------
# Capability declaration (returned by GET /api/v1/mcp)
# ---------------------------------------------------------------------------

CAPABILITIES = {
    "name": "task-management-platform",
    "version": "1.0.0",
    "description": "Gestão de tarefas e planejamento SaaS",
    "tools": [
        {
            "name": "list_workspaces",
            "description": "Lista todos os workspaces do usuário autenticado.",
            "inputSchema": {"type": "object", "properties": {}, "required": []},
        },
        {
            "name": "list_boards",
            "description": "Lista os boards de um workspace.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "workspace_id": {
                        "type": "integer",
                        "description": "ID do workspace (opcional — usa o padrão do usuário).",
                    }
                },
                "required": [],
            },
        },
        {
            "name": "list_tasks",
            "description": "Lista tarefas com filtros opcionais.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "workspace_id": {"type": "integer"},
                    "board_id": {"type": "integer"},
                    "status": {
                        "type": "string",
                        "enum": [s.value for s in TaskStatus if s.value != "canceled"],
                    },
                    "priority": {
                        "type": "string",
                        "enum": ["low", "medium", "high", "urgent", "critical"],
                    },
                    "assignee_id": {"type": "integer"},
                    "search": {"type": "string"},
                    "page": {"type": "integer", "default": 1},
                    "limit": {"type": "integer", "default": 20},
                },
                "required": [],
            },
        },
        {
            "name": "create_task",
            "description": "Cria uma nova tarefa em um board.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "title": {"type": "string"},
                    "board_id": {"type": "integer"},
                    "description": {"type": "string"},
                    "priority": {
                        "type": "string",
                        "enum": ["low", "medium", "high", "urgent", "critical"],
                        "default": "medium",
                    },
                    "assignee_id": {"type": "integer"},
                    "due_date": {"type": "string", "format": "date"},
                    "column_id": {"type": "integer"},
                    "project_id": {"type": "integer"},
                },
                "required": ["title", "board_id"],
            },
        },
        {
            "name": "update_task",
            "description": "Atualiza campos de uma tarefa existente.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "task_id": {"type": "integer"},
                    "title": {"type": "string"},
                    "description": {"type": "string"},
                    "status": {"type": "string"},
                    "priority": {"type": "string"},
                    "assignee_id": {"type": "integer"},
                    "due_date": {"type": "string", "format": "date"},
                },
                "required": ["task_id"],
            },
        },
        {
            "name": "get_dashboard",
            "description": "Retorna métricas e resumo do dashboard do usuário.",
            "inputSchema": {
                "type": "object",
                "properties": {"workspace_id": {"type": "integer"}},
                "required": [],
            },
        },
        {
            "name": "create_plan",
            "description": "Cria um plano estratégico (projeto) no workspace.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "title": {"type": "string"},
                    "workspace_id": {"type": "integer"},
                    "description": {"type": "string"},
                    "status": {
                        "type": "string",
                        "enum": [
                            "draft",
                            "planned",
                            "active",
                            "on_hold",
                            "completed",
                            "archived",
                        ],
                        "default": "draft",
                    },
                    "priority": {
                        "type": "string",
                        "enum": ["low", "medium", "high", "critical"],
                        "default": "medium",
                    },
                    "start_date": {"type": "string", "format": "date"},
                    "end_date": {"type": "string", "format": "date"},
                },
                "required": ["title"],
            },
        },
        {
            "name": "list_notifications",
            "description": "Lista notificações do usuário autenticado.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "workspace_id": {"type": "integer"},
                    "unread_only": {"type": "boolean", "default": False},
                    "page": {"type": "integer", "default": 1},
                    "limit": {"type": "integer", "default": 20},
                },
                "required": [],
            },
        },
    ],
}


# ---------------------------------------------------------------------------
# GET /api/v1/mcp  — capabilities / discovery
# ---------------------------------------------------------------------------


@router.get("")
def mcp_capabilities(
    current_user: User = Depends(resolve_user),
) -> dict:
    """Return server capabilities (MCP discovery endpoint)."""
    return CAPABILITIES


# ---------------------------------------------------------------------------
# POST /api/v1/mcp/call  — tool invocation
# ---------------------------------------------------------------------------


@router.post("/call")
def mcp_call(
    body: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(resolve_user),
) -> dict:
    """Invoke an MCP tool.

    Expected body::

        {
            "tool": "<tool_name>",
            "input": { ... }
        }
    """
    tool = body.get("tool")
    inputs = body.get("input", {})

    if not tool:
        raise _err("Campo 'tool' obrigatório")
    if not isinstance(inputs, dict):
        raise _err("Campo 'input' deve ser um objeto")

    handler = _TOOL_HANDLERS.get(tool)
    if handler is None:
        raise _err(f"Ferramenta desconhecida: {tool}", 404)

    return handler(db, current_user, inputs)


# ---------------------------------------------------------------------------
# SSE transport  (GET /api/v1/mcp/sse)
# Minimal Server-Sent Events wrapper so HTTP clients (e.g. Claude Desktop
# over HTTP) can connect without a full MCP SDK.
# ---------------------------------------------------------------------------


@router.get("/sse")
async def mcp_sse(
    request: Request,
    current_user: User = Depends(resolve_user),
) -> Response:
    """SSE endpoint: streams the capabilities JSON as an 'init' event then
    keeps the connection open for client-initiated tool calls via POST."""
    payload = json.dumps({"event": "init", "data": CAPABILITIES})

    async def event_stream():
        yield f"data: {payload}\n\n"
        # Keep-alive: yield empty comments periodically.
        # Real bidirectional use-case should use a message queue here.
        import asyncio

        while not await request.is_disconnected():
            yield ": keep-alive\n\n"
            await asyncio.sleep(15)

    from fastapi.responses import StreamingResponse

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


# ---------------------------------------------------------------------------
# Tool implementations
# ---------------------------------------------------------------------------


def _tool_list_workspaces(db: Session, user: User, inputs: dict) -> dict:
    memberships = (
        db.query(WorkspaceMember)
        .filter(
            WorkspaceMember.user_id == user.id,
            WorkspaceMember.status == MemberStatus.ACTIVE.value,
        )
        .all()
    )
    workspace_ids = [m.workspace_id for m in memberships]
    workspaces = (
        db.query(Workspace).filter(Workspace.id.in_(workspace_ids)).all()
    )
    return _ok(
        [
            {
                "id": w.id,
                "name": w.name,
                "slug": w.slug,
                "is_active": bool(w.is_active),
            }
            for w in workspaces
        ]
    )


def _tool_list_boards(db: Session, user: User, inputs: dict) -> dict:
    workspace_id = _workspace_id(db, user, inputs.get("workspace_id"))
    require_permission(db, user, workspace_id, "board", "read")

    boards = (
        db.query(Board)
        .filter(Board.workspace_id == workspace_id)
        .order_by(Board.created_at.desc())
        .all()
    )
    return _ok(
        [
            {
                "id": b.id,
                "name": b.name,
                "description": b.description,
                "workspace_id": b.workspace_id,
            }
            for b in boards
        ]
    )


def _tool_list_tasks(db: Session, user: User, inputs: dict) -> dict:
    workspace_id = _workspace_id(db, user, inputs.get("workspace_id"))
    require_permission(db, user, workspace_id, "task", "read")

    tasks, total = get_tasks(
        db,
        workspace_id,
        inputs.get("board_id"),
        None,
        inputs.get("status"),
        inputs.get("priority"),
        inputs.get("assignee_id"),
        None,
        inputs.get("search"),
        None,
        inputs.get("page", 1),
        inputs.get("limit", 20),
        "-created_at",
    )
    return _ok(
        {
            "items": [
                {
                    "id": t.id,
                    "title": t.title,
                    "status": t.status,
                    "priority": t.priority,
                    "assignee_id": t.assignee_id,
                    "due_date": t.due_date.isoformat() if t.due_date else None,
                    "board_id": t.board_id,
                }
                for t in tasks
            ],
            "total": total,
        }
    )


def _tool_create_task(db: Session, user: User, inputs: dict) -> dict:
    if not inputs.get("title"):
        raise _err("Campo 'title' obrigatório")
    if not inputs.get("board_id"):
        raise _err("Campo 'board_id' obrigatório")

    board = (
        db.query(Board)
        .filter(Board.id == inputs["board_id"])
        .first()
    )
    if not board:
        raise _err("Board não encontrado", 404)
    if board.workspace_id is None:
        raise _err("Board sem workspace associado")

    require_permission(db, user, board.workspace_id, "task", "create")
    require_active_subscription(db, workspace_id=board.workspace_id)
    enforce_limit_or_raise(
        db,
        workspace_id=board.workspace_id,
        resource_type="tasks",
        detail="Limite de tarefas do plano atingido.",
    )

    task_data = TaskCreate(
        title=inputs["title"],
        board_id=inputs["board_id"],
        description=inputs.get("description"),
        priority=inputs.get("priority", "medium"),
        assignee_id=inputs.get("assignee_id"),
        due_date=inputs.get("due_date"),
        column_id=inputs.get("column_id"),
        project_id=inputs.get("project_id"),
    )
    validate_task_references(
        db,
        workspace_id=board.workspace_id,
        board_id=board.id,
        task_data=task_data,
    )

    task = svc_create_task(
        db, task_data, user.id, workspace_id=board.workspace_id
    )
    if task.assignee_id and task.assignee_id != user.id:
        enqueue_notification(
            db,
            workspace_id=board.workspace_id,
            user_id=task.assignee_id,
            event_type="task.assigned",
            title="Nova tarefa atribuída a você",
            message=f'Você foi atribuído à tarefa "{task.title}".',
            dedup_key=f"task.assigned:{task.id}:{task.assignee_id}",
        )
        db.commit()
    return _ok(
        {
            "id": task.id,
            "title": task.title,
            "status": task.status,
            "priority": task.priority,
            "board_id": task.board_id,
            "workspace_id": task.workspace_id,
        }
    )


def _tool_update_task(db: Session, user: User, inputs: dict) -> dict:
    task_id = inputs.get("task_id")
    if not task_id:
        raise _err("Campo 'task_id' obrigatório")

    task = require_task_access(db, user, task_id, write=True)

    update_data = TaskUpdate(
        **{
            k: v
            for k, v in inputs.items()
            if k != "task_id" and v is not None
        }
    )
    validate_task_references(
        db,
        workspace_id=task.workspace_id,
        board_id=task.board_id,
        task_data=update_data,
        task_id=task.id,
    )
    task = svc_update_task(db, task, update_data, user.id)
    return _ok(
        {
            "id": task.id,
            "title": task.title,
            "status": task.status,
            "priority": task.priority,
        }
    )


def _tool_get_dashboard(db: Session, user: User, inputs: dict) -> dict:
    from datetime import datetime, timedelta

    workspace_id = _workspace_id(db, user, inputs.get("workspace_id"))
    require_permission(db, user, workspace_id, "task", "read")

    today = datetime.now().date()
    week_ago = datetime.now() - timedelta(days=7)

    open_count = (
        db.query(Task)
        .filter(
            Task.workspace_id == workspace_id,
            Task.assignee_id == user.id,
            Task.status == "open",
            Task.deleted_at.is_(None),
        )
        .count()
    )
    in_progress = (
        db.query(Task)
        .filter(
            Task.workspace_id == workspace_id,
            Task.assignee_id == user.id,
            Task.status == "in_progress",
            Task.deleted_at.is_(None),
        )
        .count()
    )
    overdue = (
        db.query(Task)
        .filter(
            Task.workspace_id == workspace_id,
            Task.assignee_id == user.id,
            Task.due_date < today,
            Task.status.notin_(["done", "cancelled"]),
            Task.deleted_at.is_(None),
        )
        .count()
    )
    done_week = (
        db.query(Task)
        .filter(
            Task.workspace_id == workspace_id,
            Task.assignee_id == user.id,
            Task.status == "done",
            Task.updated_at >= week_ago,
            Task.deleted_at.is_(None),
        )
        .count()
    )

    return _ok(
        {
            "workspace_id": workspace_id,
            "metrics": {
                "open": open_count,
                "in_progress": in_progress,
                "overdue": overdue,
                "done_this_week": done_week,
            },
        }
    )


def _tool_create_plan(db: Session, user: User, inputs: dict) -> dict:
    if not inputs.get("title"):
        raise _err("Campo 'title' obrigatório")

    workspace_id = _workspace_id(db, user, inputs.get("workspace_id"))
    require_permission(db, user, workspace_id, "plan", "create")
    require_active_subscription(db, workspace_id=workspace_id)

    plan = Plan(
        title=inputs["title"],
        description=inputs.get("description"),
        workspace_id=workspace_id,
        owner_id=user.id,
        status=inputs.get("status", "draft"),
        priority=inputs.get("priority", "medium"),
        start_date=inputs.get("start_date"),
        end_date=inputs.get("end_date"),
        tags=[],
        is_favorite=0,
    )
    db.add(plan)
    db.commit()
    db.refresh(plan)
    return _ok(
        {
            "id": plan.id,
            "title": plan.title,
            "status": plan.status,
            "workspace_id": plan.workspace_id,
        }
    )


def _tool_list_notifications(db: Session, user: User, inputs: dict) -> dict:
    workspace_id = _workspace_id(db, user, inputs.get("workspace_id"))
    require_permission(db, user, workspace_id, "notification", "read")

    unread_only: bool = inputs.get("unread_only", False)
    page: int = inputs.get("page", 1)
    limit: int = min(inputs.get("limit", 20), 100)

    query = db.query(Notification).filter(
        Notification.workspace_id == workspace_id,
        Notification.user_id == user.id,
    )
    if unread_only:
        query = query.filter(Notification.is_read == 0)

    total = query.count()
    items = (
        query.order_by(Notification.created_at.desc())
        .offset((page - 1) * limit)
        .limit(limit)
        .all()
    )
    return _ok(
        {
            "items": [
                {
                    "id": n.id,
                    "title": n.title,
                    "message": n.message,
                    "is_read": bool(n.is_read),
                    "created_at": n.created_at.isoformat() if n.created_at else None,
                }
                for n in items
            ],
            "total": total,
        }
    )


# ---------------------------------------------------------------------------
# Tool dispatch table
# ---------------------------------------------------------------------------

_TOOL_HANDLERS: dict[str, Any] = {
    "list_workspaces": _tool_list_workspaces,
    "list_boards": _tool_list_boards,
    "list_tasks": _tool_list_tasks,
    "create_task": _tool_create_task,
    "update_task": _tool_update_task,
    "get_dashboard": _tool_get_dashboard,
    "create_plan": _tool_create_plan,
    "list_notifications": _tool_list_notifications,
}
