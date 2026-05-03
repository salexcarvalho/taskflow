from __future__ import annotations

import argparse
import os
import sys
from datetime import date, timedelta
from pathlib import Path

from sqlalchemy.orm import Session

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.database import SessionLocal, init_db
from app.models.workspace import MemberStatus
from scripts._seed_utils import (
    DEFAULT_PASSWORD,
    ensure_ai_insight,
    ensure_ai_usage_log,
    ensure_audit_log,
    ensure_billing_event,
    ensure_focus_event,
    ensure_notification,
    ensure_plan_task_link,
    get_or_create_board,
    get_or_create_client,
    get_or_create_focus_session,
    get_or_create_invitation,
    get_or_create_plan,
    get_or_create_task,
    get_or_create_user,
    get_or_create_workspace,
    reset_seed_data,
    upsert_board_column,
    upsert_plan_objective,
    upsert_subscription_limit,
    upsert_workspace_ai_budget,
    upsert_workspace_ai_usage_daily,
    upsert_workspace_member,
    upsert_workspace_plan,
    utcnow_naive,
)


def _unique_emails(*groups: list[str]) -> list[str]:
    seen: dict[str, None] = {}
    for group in groups:
        for email in group:
            if email:
                seen[email.lower()] = None
    return list(seen.keys())


DEFAULT_WORKSPACE_ADMIN_EMAIL = os.getenv(
    "DEFAULT_ADMIN_EMAIL", "salexcarvalho@gmail.com"
).lower()


SEED_USER_EMAILS = _unique_emails(
    [
        "superadmin@taskflow.io",
        "owner@acme.com",
        "admin@acme.com",
        "manager@acme.com",
        "member@acme.com",
        "guest@acme.com",
        "suspended@acme.com",
        "owner@ops.com",
    ],
    [DEFAULT_WORKSPACE_ADMIN_EMAIL],
)

LEGACY_SEED_USER_EMAILS = [
    "superadmin@taskflow.local",
    "owner@acme.local",
    "admin@acme.local",
    "manager@acme.local",
    "member@acme.local",
    "guest@acme.local",
    "suspended@acme.local",
    "owner@ops.local",
]

SEED_WORKSPACE_SLUGS = [
    "acme-workspace",
    "ops-workspace",
]

TASK_TITLE_JOURNEY = "Mapear jornada do Cliente Teste"
TASK_TITLE_DASHBOARD = "Consolidar dashboards executivos"
TASK_TITLE_AI_MODAL = "Refinar fluxo de IA do modal de tarefas"
TASK_TITLE_LANDING = "Publicar landing do portal"
AI_MODEL = "google/gemini-2.0-flash-exp-1219"


def seed_mock_data(db: Session, *, password: str, reset: bool) -> dict[str, object]:
    try:
        if reset:
            reset_result = reset_seed_data(
                db,
                workspace_slugs=SEED_WORKSPACE_SLUGS,
                user_emails=[*SEED_USER_EMAILS, *LEGACY_SEED_USER_EMAILS],
            )
            db.commit()
            print(f"[seed] reset executado: {reset_result}")

        super_admin = get_or_create_user(
            db,
            name="Platform Super Admin",
            email="superadmin@taskflow.io",
            role="super_admin",
            password=password,
        )
        owner = get_or_create_user(
            db,
            name="Acme Owner",
            email="owner@acme.com",
            role="member",
            password=password,
        )
        admin = get_or_create_user(
            db,
            name="Acme Admin",
            email="admin@acme.com",
            role="member",
            password=password,
        )
        manager = get_or_create_user(
            db,
            name="Acme Manager",
            email="manager@acme.com",
            role="member",
            password=password,
        )
        member = get_or_create_user(
            db,
            name="Acme Member",
            email="member@acme.com",
            role="member",
            password=password,
        )
        guest = get_or_create_user(
            db,
            name="Acme Guest",
            email="guest@acme.com",
            role="member",
            password=password,
        )
        suspended = get_or_create_user(
            db,
            name="Acme Suspended",
            email="suspended@acme.com",
            role="member",
            password=password,
        )
        ops_owner = get_or_create_user(
            db,
            name="Ops Owner",
            email="owner@ops.com",
            role="member",
            password=password,
        )

        if DEFAULT_WORKSPACE_ADMIN_EMAIL == super_admin.email:
            workspace_admin = super_admin
        elif DEFAULT_WORKSPACE_ADMIN_EMAIL == admin.email:
            workspace_admin = admin
        else:
            workspace_admin = get_or_create_user(
                db,
                name="Workspace Preview Admin",
                email=DEFAULT_WORKSPACE_ADMIN_EMAIL,
                role="admin",
                password=password,
            )

        acme = get_or_create_workspace(
            db,
            name="Acme Workspace",
            slug="acme-workspace",
            owner_id=owner.id,
            description="Workspace seed para validar RBAC, foco, IA e relatórios.",
        )
        ops = get_or_create_workspace(
            db,
            name="Ops Workspace",
            slug="ops-workspace",
            owner_id=ops_owner.id,
            description="Workspace secundário para testes de isolamento de tenant.",
        )

        upsert_workspace_member(
            db,
            workspace_id=acme.id,
            user_id=owner.id,
            role="owner",
            invited_by=owner.id,
        )
        upsert_workspace_member(
            db,
            workspace_id=acme.id,
            user_id=admin.id,
            role="admin",
            invited_by=owner.id,
        )
        upsert_workspace_member(
            db,
            workspace_id=acme.id,
            user_id=workspace_admin.id,
            role="admin",
            invited_by=owner.id,
        )
        upsert_workspace_member(
            db,
            workspace_id=acme.id,
            user_id=manager.id,
            role="manager",
            invited_by=owner.id,
        )
        upsert_workspace_member(
            db,
            workspace_id=acme.id,
            user_id=member.id,
            role="member",
            invited_by=owner.id,
        )
        upsert_workspace_member(
            db,
            workspace_id=acme.id,
            user_id=guest.id,
            role="guest",
            invited_by=owner.id,
        )
        upsert_workspace_member(
            db,
            workspace_id=acme.id,
            user_id=suspended.id,
            role="member",
            status=MemberStatus.SUSPENDED.value,
            invited_by=owner.id,
        )
        upsert_workspace_member(
            db,
            workspace_id=ops.id,
            user_id=ops_owner.id,
            role="owner",
            invited_by=ops_owner.id,
        )

        get_or_create_invitation(
            db,
            workspace_id=acme.id,
            email="invitee@acme.com",
            role="member",
            invited_by=manager.id,
        )
        get_or_create_invitation(
            db,
            workspace_id=acme.id,
            email="billing-admin@acme.com",
            role="admin",
            invited_by=owner.id,
        )

        cliente_teste = get_or_create_client(
            db,
            workspace_id=acme.id,
            name="Cliente Teste",
            company_name="Cliente Teste LTDA",
            email="contato@clienteteste.com",
            phone="+55 11 99999-1000",
            document="12.345.678/0001-90",
            notes="Cliente mockado para validar projetos, dashboard e relatórios.",
        )
        get_or_create_client(
            db,
            workspace_id=acme.id,
            name="Nova Atlas",
            company_name="Nova Atlas Digital",
            email="produto@novaatlas.com",
            phone="+55 21 98888-2000",
            document="98.765.432/0001-10",
            notes="Conta secundária para testar segmentação do registro de clientes.",
        )

        portal_cliente = get_or_create_plan(
            db,
            workspace_id=acme.id,
            owner_id=workspace_admin.id,
            title="Portal Cliente Teste",
            description="Entrega principal do cliente teste com cronograma, IA e gestão de acessos.",
            status="active",
            start_date=date.today() - timedelta(days=10),
            end_date=date.today() + timedelta(days=40),
        )
        portal_cliente.client_name = cliente_teste.name
        portal_cliente.progress_percentage = 56
        portal_cliente.priority = "high"
        portal_cliente.tags = ["cliente", "portal", "mvp"]
        portal_cliente.color = "#0f766e"
        portal_cliente.icon = "Briefcase"

        onboarding_ia = get_or_create_plan(
            db,
            workspace_id=acme.id,
            owner_id=admin.id,
            title="Onboarding com IA",
            description="Aprimorar uso de IA em tarefas, planos e assistentes contextuais.",
            status="active",
            start_date=date.today() - timedelta(days=5),
            end_date=date.today() + timedelta(days=21),
        )
        onboarding_ia.client_name = cliente_teste.name
        onboarding_ia.progress_percentage = 38
        onboarding_ia.priority = "critical"
        onboarding_ia.tags = ["ia", "onboarding"]
        onboarding_ia.color = "#1d4ed8"
        onboarding_ia.icon = "Sparkles"
        onboarding_ia.is_default = 0

        backlog_operacional = get_or_create_plan(
            db,
            workspace_id=acme.id,
            owner_id=owner.id,
            title="Backlog Operacional",
            description="Guarda demandas internas e tarefas sem projeto explícito.",
            status="active",
            start_date=date.today() - timedelta(days=30),
            end_date=date.today() + timedelta(days=90),
        )
        backlog_operacional.client_name = None
        backlog_operacional.progress_percentage = 22
        backlog_operacional.priority = "medium"
        backlog_operacional.tags = ["interno", "ops"]
        backlog_operacional.color = "#334155"
        backlog_operacional.icon = "Layers"
        backlog_operacional.is_default = 1
        portal_cliente.is_default = 0

        upsert_plan_objective(
            db,
            plan_id=portal_cliente.id,
            title="Publicar cronograma funcional no portal",
            position=1,
            status="in_progress",
            description="Cobrir visão calendário, board e detalhes do projeto do cliente.",
        )
        upsert_plan_objective(
            db,
            plan_id=portal_cliente.id,
            title="Validar relatórios executivos com dados mockados",
            position=2,
            status="pending",
            description="Garantir que dashboard e reports reflitam tarefas com tempo, atraso e foco.",
        )
        upsert_plan_objective(
            db,
            plan_id=onboarding_ia.id,
            title="Refinar modal de tarefas com apoio de IA",
            position=1,
            status="in_progress",
            description="Persistir checklist com minutos e melhorar UX do breakdown.",
        )
        upsert_plan_objective(
            db,
            plan_id=onboarding_ia.id,
            title="Adicionar observadores com autocomplete",
            position=2,
            status="pending",
            description="Selecionar membros do workspace por nome sem digitar IDs.",
        )

        board = get_or_create_board(
            db,
            workspace_id=acme.id,
            owner_id=workspace_admin.id,
            name="Operação do Cliente Teste",
            description="Board mockado com todas as etapas relevantes do produto e implantação.",
        )
        col_backlog = upsert_board_column(
            db,
            board_id=board.id,
            name="Backlog",
            position=0,
            color="#334155",
            status="backlog",
        )
        col_planned = upsert_board_column(
            db,
            board_id=board.id,
            name="Planejado",
            position=1,
            color="#475569",
            status="planned",
        )
        col_open = upsert_board_column(
            db,
            board_id=board.id,
            name="Aberto",
            position=2,
            color="#0284c7",
            status="open",
        )
        col_progress = upsert_board_column(
            db,
            board_id=board.id,
            name="Em Progresso",
            position=3,
            color="#0ea5e9",
            status="in_progress",
        )
        col_review = upsert_board_column(
            db,
            board_id=board.id,
            name="Em Revisão",
            position=4,
            color="#8b5cf6",
            status="review",
        )
        col_blocked = upsert_board_column(
            db,
            board_id=board.id,
            name="Bloqueado",
            position=5,
            color="#f97316",
            status="blocked",
        )
        col_done = upsert_board_column(
            db,
            board_id=board.id,
            name="Concluído",
            position=6,
            color="#22c55e",
            status="done",
        )
        col_canceled = upsert_board_column(
            db,
            board_id=board.id,
            name="Cancelado",
            position=7,
            color="#94a3b8",
            status="canceled",
        )

        task_specs = [
            {
                "payload": {
                    "board_id": board.id,
                    "column_id": col_planned.id,
                    "title": TASK_TITLE_JOURNEY,
                    "description": "Organizar etapas do onboarding, marcos de entrega e handoff entre produto e implantação.",
                    "assignee_id": workspace_admin.id,
                    "status": "planned",
                    "priority": "high",
                    "position": 0,
                    "due_date": date.today() + timedelta(days=2),
                    "tags": ["cliente-teste", "cronograma"],
                    "details": {
                        "start_date": date.today(),
                        "estimated_time_minutes": 120,
                        "actual_time_minutes": 35,
                        "watcher_user_ids": [owner.id, admin.id],
                        "checklist": [
                            {"text": "Levantar kick-off comercial", "completed": True, "estimated_minutes": 20},
                            {"text": "Montar trilha de implantação", "completed": False, "estimated_minutes": 45},
                            {"text": "Publicar cronograma no portal", "completed": False, "estimated_minutes": 55},
                        ],
                    },
                },
                "project_id": portal_cliente.id,
            },
            {
                "payload": {
                    "board_id": board.id,
                    "column_id": col_open.id,
                    "title": TASK_TITLE_DASHBOARD,
                    "description": "Garantir que cards de abertas, em progresso e atrasadas reflitam o cenário mockado do admin atual.",
                    "assignee_id": workspace_admin.id,
                    "status": "open",
                    "priority": "critical",
                    "position": 1,
                    "due_date": date.today() - timedelta(days=1),
                    "tags": ["dashboard", "reports"],
                    "details": {
                        "start_date": date.today() - timedelta(days=2),
                        "estimated_time_minutes": 90,
                        "actual_time_minutes": 20,
                        "watcher_user_ids": [owner.id, manager.id],
                        "checklist": [
                            {"text": "Validar API do dashboard", "completed": True, "estimated_minutes": 15},
                            {"text": "Comparar cards com board", "completed": False, "estimated_minutes": 30},
                            {"text": "Revisar totais no reports", "completed": False, "estimated_minutes": 45},
                        ],
                    },
                },
                "project_id": portal_cliente.id,
            },
            {
                "payload": {
                    "board_id": board.id,
                    "column_id": col_progress.id,
                    "title": TASK_TITLE_AI_MODAL,
                    "description": "Persistir subtarefas com minutos, reorganizar layout e simplificar preenchimento para o admin.",
                    "assignee_id": workspace_admin.id,
                    "status": "in_progress",
                    "priority": "critical",
                    "position": 0,
                    "due_date": date.today(),
                    "tags": ["ia", "tasks", "ux"],
                    "details": {
                        "start_date": date.today() - timedelta(days=1),
                        "estimated_time_minutes": 180,
                        "actual_time_minutes": 95,
                        "watcher_user_ids": [admin.id, manager.id, member.id],
                        "checklist": [
                            {"text": "Persistir checklist estruturado", "completed": True, "estimated_minutes": 35},
                            {"text": "Agrupar projeto, produto e tarefa pai", "completed": False, "estimated_minutes": 45},
                            {"text": "Adicionar autocomplete de observadores", "completed": False, "estimated_minutes": 40},
                            {"text": "Validar build do frontend", "completed": False, "estimated_minutes": 20},
                        ],
                    },
                },
                "project_id": onboarding_ia.id,
            },
            {
                "payload": {
                    "board_id": board.id,
                    "column_id": col_review.id,
                    "title": "Validar cronograma em visão calendário",
                    "description": "Revisar consistência entre board, projeto e tela de cronograma do cliente.",
                    "assignee_id": manager.id,
                    "status": "review",
                    "priority": "high",
                    "position": 0,
                    "due_date": date.today() + timedelta(days=1),
                    "tags": ["calendar", "qa"],
                    "details": {
                        "start_date": date.today() - timedelta(days=3),
                        "estimated_time_minutes": 110,
                        "actual_time_minutes": 80,
                        "watcher_user_ids": [workspace_admin.id, owner.id],
                    },
                },
                "project_id": portal_cliente.id,
            },
            {
                "payload": {
                    "board_id": board.id,
                    "column_id": col_blocked.id,
                    "title": "Desbloquear webhook de cobrança",
                    "description": "Ambiente de homologação não está confirmando o evento de pagamento no Stripe mockado.",
                    "assignee_id": admin.id,
                    "status": "blocked",
                    "priority": "high",
                    "position": 0,
                    "due_date": date.today() - timedelta(days=2),
                    "tags": ["billing", "stripe"],
                    "details": {
                        "start_date": date.today() - timedelta(days=4),
                        "estimated_time_minutes": 75,
                        "actual_time_minutes": 30,
                        "watcher_user_ids": [owner.id, workspace_admin.id],
                        "is_blocked": 1,
                        "checklist": [
                            {"text": "Reproduzir webhook local", "completed": True, "estimated_minutes": 15},
                            {"text": "Comparar assinatura do evento", "completed": False, "estimated_minutes": 25},
                            {"text": "Atualizar mock de cobrança", "completed": False, "estimated_minutes": 35},
                        ],
                    },
                },
                "project_id": backlog_operacional.id,
            },
            {
                "payload": {
                    "board_id": board.id,
                    "column_id": col_done.id,
                    "title": TASK_TITLE_LANDING,
                    "description": "Landing final aprovada e entregue ao cliente teste com CTA para onboarding.",
                    "assignee_id": member.id,
                    "status": "done",
                    "priority": "medium",
                    "position": 0,
                    "due_date": date.today() - timedelta(days=3),
                    "tags": ["marketing", "delivery"],
                    "details": {
                        "start_date": date.today() - timedelta(days=8),
                        "estimated_time_minutes": 150,
                        "actual_time_minutes": 165,
                        "watcher_user_ids": [workspace_admin.id],
                    },
                },
                "project_id": portal_cliente.id,
            },
            {
                "payload": {
                    "board_id": board.id,
                    "column_id": col_backlog.id,
                    "title": "Modelar permissões customizadas por papel",
                    "description": "Mapear criação, renomeação e persistência de papéis customizados na tela de permissões.",
                    "assignee_id": workspace_admin.id,
                    "status": "backlog",
                    "priority": "medium",
                    "position": 0,
                    "due_date": date.today() + timedelta(days=5),
                    "tags": ["rbac", "roles"],
                    "details": {
                        "estimated_time_minutes": 140,
                        "watcher_user_ids": [owner.id, admin.id],
                    },
                },
                "project_id": onboarding_ia.id,
            },
            {
                "payload": {
                    "board_id": board.id,
                    "column_id": col_canceled.id,
                    "title": "Revisar contrato do cliente legado",
                    "description": "Demanda cancelada após mudança de escopo comercial.",
                    "assignee_id": owner.id,
                    "status": "canceled",
                    "priority": "low",
                    "position": 0,
                    "due_date": date.today() - timedelta(days=6),
                    "tags": ["legal", "legacy"],
                    "details": {
                        "start_date": date.today() - timedelta(days=12),
                        "estimated_time_minutes": 60,
                        "actual_time_minutes": 15,
                    },
                },
                "project_id": backlog_operacional.id,
            },
        ]

        tasks_by_title = {}
        for spec in task_specs:
            task = get_or_create_task(
                db,
                workspace_id=acme.id,
                reporter_id=owner.id,
                task_payload=spec["payload"],
                project_id=spec["project_id"],
            )
            tasks_by_title[task.title] = task

        for title in [
            TASK_TITLE_JOURNEY,
            TASK_TITLE_DASHBOARD,
            "Validar cronograma em visão calendário",
            TASK_TITLE_LANDING,
        ]:
            ensure_plan_task_link(db, plan_id=portal_cliente.id, task_id=tasks_by_title[title].id)
        for title in [
            TASK_TITLE_AI_MODAL,
            "Modelar permissões customizadas por papel",
        ]:
            ensure_plan_task_link(db, plan_id=onboarding_ia.id, task_id=tasks_by_title[title].id)
        ensure_plan_task_link(
            db,
            plan_id=backlog_operacional.id,
            task_id=tasks_by_title["Desbloquear webhook de cobrança"].id,
        )

        now = utcnow_naive()
        completed_session = get_or_create_focus_session(
            db,
            workspace_id=acme.id,
            user_id=workspace_admin.id,
            task_id=tasks_by_title[TASK_TITLE_AI_MODAL].id,
            status="completed",
            started_at=now - timedelta(hours=4),
            ended_at=now - timedelta(hours=3, minutes=10),
            total_elapsed_seconds=3000,
            last_alert_minute=50,
        )
        ensure_focus_event(
            db,
            focus_session_id=completed_session.id,
            event_type="started",
            payload_json={"source": "seed"},
        )
        ensure_focus_event(
            db,
            focus_session_id=completed_session.id,
            event_type="completed",
            payload_json={"total_seconds": 3000},
        )

        yesterday_session = get_or_create_focus_session(
            db,
            workspace_id=acme.id,
            user_id=workspace_admin.id,
            task_id=tasks_by_title[TASK_TITLE_DASHBOARD].id,
            status="completed",
            started_at=now - timedelta(days=1, hours=2),
            ended_at=now - timedelta(days=1, hours=1, minutes=20),
            total_elapsed_seconds=2400,
            last_alert_minute=40,
        )
        ensure_focus_event(
            db,
            focus_session_id=yesterday_session.id,
            event_type="started",
            payload_json={"source": "seed"},
        )
        ensure_focus_event(
            db,
            focus_session_id=yesterday_session.id,
            event_type="completed",
            payload_json={"total_seconds": 2400},
        )

        paused_session = get_or_create_focus_session(
            db,
            workspace_id=acme.id,
            user_id=workspace_admin.id,
            task_id=tasks_by_title["Mapear jornada do Cliente Teste"].id,
            status="paused",
            started_at=now - timedelta(minutes=45),
            paused_at=now - timedelta(minutes=5),
            total_elapsed_seconds=2400,
            last_alert_minute=30,
        )
        ensure_focus_event(
            db,
            focus_session_id=paused_session.id,
            event_type="started",
            payload_json={"source": "seed"},
        )
        ensure_focus_event(
            db,
            focus_session_id=paused_session.id,
            event_type="paused",
            payload_json={"elapsed_before_pause": 2400},
        )

        member_session = get_or_create_focus_session(
            db,
            workspace_id=acme.id,
            user_id=member.id,
            task_id=tasks_by_title[TASK_TITLE_LANDING].id,
            status="completed",
            started_at=now - timedelta(days=2, hours=3),
            ended_at=now - timedelta(days=2, hours=2, minutes=15),
            total_elapsed_seconds=2700,
            last_alert_minute=45,
        )
        ensure_focus_event(
            db,
            focus_session_id=member_session.id,
            event_type="completed",
            payload_json={"total_seconds": 2700},
        )

        upsert_workspace_ai_budget(
            db,
            workspace_id=acme.id,
            daily_limit_usd=4.5,
            monthly_limit_usd=90.0,
            soft_limit_percent=80,
            hard_limit_percent=100,
        )
        upsert_workspace_ai_usage_daily(
            db,
            workspace_id=acme.id,
            date=date.today().isoformat(),
            total_requests=14,
            total_tokens=28400,
            estimated_cost_usd=0.41,
        )
        ensure_ai_usage_log(
            db,
            workspace_id=acme.id,
            user_id=workspace_admin.id,
            feature="next_action",
            provider="openrouter",
            model=AI_MODEL,
            prompt_tokens=780,
            completion_tokens=240,
            estimated_cost_usd=0.012,
            latency_ms=720,
            status="success",
        )
        ensure_ai_usage_log(
            db,
            workspace_id=acme.id,
            user_id=admin.id,
            feature="task_breakdown",
            provider="openrouter",
            model=AI_MODEL,
            prompt_tokens=1120,
            completion_tokens=420,
            estimated_cost_usd=0.019,
            latency_ms=940,
            status="success",
        )
        ensure_ai_usage_log(
            db,
            workspace_id=acme.id,
            user_id=workspace_admin.id,
            feature="refine_text",
            provider="openrouter",
            model=AI_MODEL,
            prompt_tokens=690,
            completion_tokens=210,
            estimated_cost_usd=0.011,
            latency_ms=650,
            status="success",
        )
        ensure_ai_usage_log(
            db,
            workspace_id=acme.id,
            user_id=owner.id,
            feature="priorities_today",
            provider="openrouter",
            model=AI_MODEL,
            prompt_tokens=510,
            completion_tokens=0,
            estimated_cost_usd=0.0,
            latency_ms=0,
            status="error",
            error_message="OpenRouter timeout simulado para teste",
        )
        ensure_ai_insight(
            db,
            workspace_id=acme.id,
            task_id=tasks_by_title[TASK_TITLE_DASHBOARD].id,
            user_id=workspace_admin.id,
            insight_type="stuck_task",
            score=0.92,
            confidence=0.88,
            payload_json={
                "reason": "Card em aberto e vencido sem atualização desde a última revisão do reports.",
                "recommended_action": "Fechar o comparativo entre board e cards do dashboard ainda hoje.",
            },
        )

        upsert_workspace_plan(
            db,
            workspace_id=acme.id,
            plan_code="pro",
            status="active",
            monthly_price_usd=29.9,
            billing_email="billing@acme.com",
        )
        ensure_billing_event(
            db,
            workspace_id=acme.id,
            event_type="invoice.paid",
            status="processed",
            amount_usd=29.9,
            metadata_json='{"invoice_id":"inv_seed_001"}',
        )
        upsert_subscription_limit(
            db,
            workspace_id=acme.id,
            resource_type="ai_requests_daily",
            current_value=14,
            limit_value=250,
            reset_at=utcnow_naive() + timedelta(days=1),
        )

        ensure_audit_log(
            db,
            workspace_id=acme.id,
            actor_user_id=workspace_admin.id,
            action="task.updated",
            resource_type="task",
            resource_id=tasks_by_title[TASK_TITLE_AI_MODAL].id,
            metadata_json={"field": "checklist", "change": "minutes_persisted"},
        )
        ensure_audit_log(
            db,
            workspace_id=acme.id,
            actor_user_id=owner.id,
            action="workspace.role.created",
            resource_type="workspace",
            resource_id=acme.id,
            metadata_json={"role": "observer_plus", "source": "mock_seed"},
        )
        ensure_notification(
            db,
            workspace_id=acme.id,
            user_id=workspace_admin.id,
            title="Dashboard pronto para validação",
            message="O cenário mockado do Cliente Teste foi carregado com tarefas em vários estágios e tempos preenchidos.",
            notification_type="success",
        )
        ensure_notification(
            db,
            workspace_id=acme.id,
            user_id=owner.id,
            title="Bloqueio detectado no webhook",
            message="A tarefa 'Desbloquear webhook de cobrança' segue bloqueada e precisa de decisão do owner.",
            notification_type="warning",
        )
        ensure_notification(
            db,
            workspace_id=acme.id,
            user_id=owner.id,
            title="Fatura processada no ambiente de teste",
            message="O evento invoice.paid seedado está disponível para validação da auditoria de billing.",
            notification_type="info",
        )

        db.commit()
        return {
            "workspace_admin_email": workspace_admin.email,
            "task_count": len(tasks_by_title),
            "workspace_slugs": SEED_WORKSPACE_SLUGS,
            "user_emails": SEED_USER_EMAILS,
            "default_password": password,
            "reset_requested": reset,
        }
    except Exception:
        db.rollback()
        raise


def seed(password: str, reset: bool) -> None:
    init_db()
    db = SessionLocal()
    try:
        seed_result = seed_mock_data(db, password=password, reset=reset)
        print(
            "[seed] cenário mockado aplicado com sucesso "
            f"(workspace admin: {seed_result['workspace_admin_email']}, tarefas: {seed_result['task_count']})"
        )
        print(f"[seed] workspaces: {', '.join(seed_result['workspace_slugs'])}")
        print("[seed] usuarios:")
        for email in seed_result["user_emails"]:
            print(f"  - {email}")
        print(f"[seed] senha padrao: {seed_result['default_password']}")
        print(f"[seed] DATABASE_URL atual: {os.getenv('DATABASE_URL', '(nao definido)')}")
    finally:
        db.close()


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Seed de dados completos para ambiente de teste/demo do TaskFlow.",
    )
    parser.add_argument(
        "--password",
        default=DEFAULT_PASSWORD,
        help="Senha padrao aplicada aos usuarios seed.",
    )
    parser.add_argument(
        "--reset",
        action="store_true",
        help="Remove dados seed existentes antes de recriar.",
    )
    return parser.parse_args()


if __name__ == "__main__":
    args = parse_args()
    seed(password=args.password, reset=args.reset)
