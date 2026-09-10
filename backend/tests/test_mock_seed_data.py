from app.models.board import Board
from app.models.task import Task
from app.models.user import User
from app.models.workspace import Workspace, WorkspaceMember


def test_seeded_db_session_carrega_dataset_mockado(seeded_db_session):
    users_count = seeded_db_session.query(User).count()
    workspaces = seeded_db_session.query(Workspace).all()
    members_count = seeded_db_session.query(WorkspaceMember).count()
    boards_count = seeded_db_session.query(Board).count()
    tasks = seeded_db_session.query(Task).all()

    assert users_count >= 8
    assert {workspace.slug for workspace in workspaces} == {"acme-workspace", "ops-workspace"}
    assert members_count >= 8
    assert boards_count >= 1
    assert len(tasks) >= 7
    assert any(task.title == "Mapear jornada do Cliente Teste" for task in tasks)
    assert any(task.title == "Desbloquear webhook de cobrança" for task in tasks)


def test_seeded_billing_context_expoe_cenario_financeiro(seeded_billing_context):
    assert seeded_billing_context['workspace_plan'].plan_code == 'pro'
    assert seeded_billing_context['billing_event'].event_type == 'invoice.paid'
    assert seeded_billing_context['subscription_limit'].resource_type == 'ai_requests_daily'


def test_seeded_notification_context_expoe_notificacoes_do_workspace(seeded_notification_context):
    notifications = seeded_notification_context['notifications']

    assert len(notifications) >= 2
    assert any(notification.title == 'Dashboard pronto para validação' for notification in notifications)
    assert any(notification.title == 'Bloqueio detectado no webhook' for notification in notifications)