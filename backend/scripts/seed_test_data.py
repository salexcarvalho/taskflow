from __future__ import annotations

import argparse
import os
import sys
from datetime import date, timedelta
from pathlib import Path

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


SEED_USER_EMAILS = [
    "superadmin@taskflow.io",
    "owner@acme.com",
    "admin@acme.com",
    "manager@acme.com",
    "member@acme.com",
    "guest@acme.com",
    "suspended@acme.com",
    "owner@ops.com",
]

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


def seed(password: str, reset: bool) -> None:
    init_db()
    db = SessionLocal()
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

        board = get_or_create_board(
            db,
            workspace_id=acme.id,
            owner_id=owner.id,
            name="Produto",
            description="Board principal do time de produto.",
        )
        col_backlog = upsert_board_column(
            db,
            board_id=board.id,
            name="Backlog",
            position=0,
            color="#334155",
        )
        col_progress = upsert_board_column(
            db,
            board_id=board.id,
            name="In Progress",
            position=1,
            color="#0ea5e9",
        )
        col_done = upsert_board_column(
            db,
            board_id=board.id,
            name="Done",
            position=2,
            color="#22c55e",
        )

        t1 = get_or_create_task(
            db,
            workspace_id=acme.id,
            board_id=board.id,
            column_id=col_backlog.id,
            title="Definir pricing do MicroSaaS",
            description="Construir matriz Free/Pro/Business para o próximo sprint.",
            reporter_id=owner.id,
            assignee_id=manager.id,
            status="open",
            priority="high",
            position=1,
            due_date=date.today() + timedelta(days=1),
            tags=["pricing", "saas"],
        )
        t2 = get_or_create_task(
            db,
            workspace_id=acme.id,
            board_id=board.id,
            column_id=col_progress.id,
            title="Implementar RBAC por recurso",
            description="Fechar lacunas de role matrix e endpoints de introspecao.",
            reporter_id=owner.id,
            assignee_id=admin.id,
            status="in_progress",
            priority="critical",
            position=1,
            due_date=date.today() + timedelta(days=2),
            tags=["rbac", "security"],
        )
        t3 = get_or_create_task(
            db,
            workspace_id=acme.id,
            board_id=board.id,
            column_id=col_done.id,
            title="Ajustar tela de foco",
            description="Melhorar legibilidade e controles de pausa/retomada.",
            reporter_id=owner.id,
            assignee_id=member.id,
            status="done",
            priority="medium",
            position=1,
            due_date=date.today() - timedelta(days=1),
            tags=["ux", "focus"],
        )
        t4 = get_or_create_task(
            db,
            workspace_id=acme.id,
            board_id=board.id,
            column_id=col_backlog.id,
            title="Revisar logs de auditoria",
            description="Checar eventos sensiveis de membros e convites.",
            reporter_id=owner.id,
            assignee_id=owner.id,
            status="open",
            priority="high",
            position=2,
            due_date=date.today() - timedelta(days=2),
            tags=["audit", "compliance"],
        )

        plan = get_or_create_plan(
            db,
            workspace_id=acme.id,
            owner_id=owner.id,
            title="Plano trimestral de crescimento",
            description="Plano com objetivos orientados a receita e eficiencia operacional.",
            status="active",
            start_date=date.today() - timedelta(days=7),
            end_date=date.today() + timedelta(days=60),
        )
        upsert_plan_objective(
            db,
            plan_id=plan.id,
            title="Elevar ativacao de usuarios trial",
            position=1,
            status="in_progress",
        )
        upsert_plan_objective(
            db,
            plan_id=plan.id,
            title="Reduzir tempo medio de entrega de tarefas",
            position=2,
            status="pending",
        )
        ensure_plan_task_link(db, plan_id=plan.id, task_id=t1.id)
        ensure_plan_task_link(db, plan_id=plan.id, task_id=t2.id)

        now = utcnow_naive()
        completed_session = get_or_create_focus_session(
            db,
            workspace_id=acme.id,
            user_id=member.id,
            task_id=t3.id,
            status="completed",
            started_at=now - timedelta(hours=3),
            ended_at=now - timedelta(hours=2, minutes=30),
            total_elapsed_seconds=1800,
            last_alert_minute=30,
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
            payload_json={"total_seconds": 1800},
        )

        paused_session = get_or_create_focus_session(
            db,
            workspace_id=acme.id,
            user_id=admin.id,
            task_id=t2.id,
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

        upsert_workspace_ai_budget(
            db,
            workspace_id=acme.id,
            daily_limit_usd=2.0,
            monthly_limit_usd=40.0,
            soft_limit_percent=80,
            hard_limit_percent=100,
        )
        upsert_workspace_ai_usage_daily(
            db,
            workspace_id=acme.id,
            date=date.today().isoformat(),
            total_requests=9,
            total_tokens=15300,
            estimated_cost_usd=0.21,
        )
        ensure_ai_usage_log(
            db,
            workspace_id=acme.id,
            user_id=admin.id,
            feature="next_action",
            provider="openrouter",
            model="google/gemini-2.0-flash-exp-1219",
            prompt_tokens=620,
            completion_tokens=180,
            estimated_cost_usd=0.008,
            latency_ms=810,
            status="success",
        )
        ensure_ai_usage_log(
            db,
            workspace_id=acme.id,
            user_id=manager.id,
            feature="task_breakdown",
            provider="openrouter",
            model="google/gemini-2.0-flash-exp-1219",
            prompt_tokens=910,
            completion_tokens=350,
            estimated_cost_usd=0.013,
            latency_ms=1090,
            status="success",
        )
        ensure_ai_usage_log(
            db,
            workspace_id=acme.id,
            user_id=owner.id,
            feature="priorities_today",
            provider="openrouter",
            model="google/gemini-2.0-flash-exp-1219",
            prompt_tokens=480,
            completion_tokens=0,
            estimated_cost_usd=0.0,
            latency_ms=0,
            status="error",
            error_message="OpenRouter timeout simulado para teste",
        )
        ensure_ai_insight(
            db,
            workspace_id=acme.id,
            task_id=t4.id,
            user_id=owner.id,
            insight_type="stuck_task",
            score=0.92,
            confidence=0.88,
            payload_json={
                "reason": "Sem atualizacao ha mais de 2 dias",
                "recommended_action": "Definir proxima acao em ate 15 minutos",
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
            current_value=9,
            limit_value=250,
            reset_at=utcnow_naive() + timedelta(days=1),
        )

        ensure_audit_log(
            db,
            workspace_id=acme.id,
            actor_user_id=owner.id,
            action="workspace.member.updated",
            resource_type="workspace_member",
            resource_id=admin.id,
            metadata_json={"before": {"role": "member"}, "after": {"role": "admin"}},
        )
        ensure_audit_log(
            db,
            workspace_id=acme.id,
            actor_user_id=owner.id,
            action="workspace.invite.created",
            resource_type="workspace_invitation",
            resource_id=acme.id,
            metadata_json={"email": "invitee@acme.com", "role": "member"},
        )
        ensure_notification(
            db,
            workspace_id=acme.id,
            user_id=member.id,
            title="Sessao de foco concluida",
            message="Voce concluiu 30 minutos em 'Ajustar tela de foco'.",
            notification_type="success",
        )
        ensure_notification(
            db,
            workspace_id=acme.id,
            user_id=owner.id,
            title="Tarefa atrasada detectada",
            message="A tarefa 'Revisar logs de auditoria' esta atrasada.",
            notification_type="warning",
        )

        db.commit()

        print("[seed] dados de teste aplicados com sucesso")
        print("[seed] workspaces: acme-workspace, ops-workspace")
        print("[seed] usuarios:")
        for email in SEED_USER_EMAILS:
            print(f"  - {email}")
        print(f"[seed] senha padrao: {password}")
        print(f"[seed] DATABASE_URL atual: {os.getenv('DATABASE_URL', '(nao definido)')}")
    except Exception:
        db.rollback()
        raise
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
