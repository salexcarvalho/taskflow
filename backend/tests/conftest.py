import pytest
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.models.audit import Notification
from app.models.billing import BillingEvent, SubscriptionLimit, WorkspacePlan
from app.database import Base
from app.models.task import Task
from app.models.user import User
from app.models.workspace import Workspace
from scripts._seed_utils import DEFAULT_PASSWORD
from scripts.seed_test_data import seed_mock_data

engine = create_engine(
    "sqlite+pysqlite:///:memory:",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)


@event.listens_for(engine, "connect")
def _enable_sqlite_foreign_keys(dbapi_connection, connection_record):
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


@pytest.fixture()
def db_session():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)

    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()

    Base.metadata.drop_all(bind=engine)


@pytest.fixture()
def seeded_db_session(db_session):
    seed_mock_data(db_session, password=DEFAULT_PASSWORD, reset=True)
    return db_session


@pytest.fixture()
def seeded_workspace_context(seeded_db_session):
    acme_workspace = (
        seeded_db_session.query(Workspace)
        .filter(Workspace.slug == 'acme-workspace')
        .one()
    )
    ops_workspace = (
        seeded_db_session.query(Workspace)
        .filter(Workspace.slug == 'ops-workspace')
        .one()
    )
    workspace_admin = (
        seeded_db_session.query(User)
        .filter(User.email == 'salexcarvalho@gmail.com')
        .one()
    )
    owner = seeded_db_session.query(User).filter(User.email == 'owner@acme.com').one()
    tasks = {
        task.title: task
        for task in seeded_db_session.query(Task)
        .filter(Task.workspace_id == acme_workspace.id)
        .all()
    }

    return {
        'db': seeded_db_session,
        'acme_workspace': acme_workspace,
        'ops_workspace': ops_workspace,
        'workspace_admin': workspace_admin,
        'owner': owner,
        'tasks': tasks,
    }


@pytest.fixture()
def seeded_billing_context(seeded_workspace_context):
    db = seeded_workspace_context['db']
    acme_workspace = seeded_workspace_context['acme_workspace']

    workspace_plan = (
        db.query(WorkspacePlan)
        .filter(WorkspacePlan.workspace_id == acme_workspace.id)
        .one()
    )
    billing_event = (
        db.query(BillingEvent)
        .filter(BillingEvent.workspace_id == acme_workspace.id)
        .one()
    )
    subscription_limit = (
        db.query(SubscriptionLimit)
        .filter(SubscriptionLimit.workspace_id == acme_workspace.id)
        .one()
    )

    return {
        **seeded_workspace_context,
        'workspace_plan': workspace_plan,
        'billing_event': billing_event,
        'subscription_limit': subscription_limit,
    }


@pytest.fixture()
def seeded_notification_context(seeded_workspace_context):
    db = seeded_workspace_context['db']
    acme_workspace = seeded_workspace_context['acme_workspace']

    notifications = (
        db.query(Notification)
        .filter(Notification.workspace_id == acme_workspace.id)
        .all()
    )

    return {
        **seeded_workspace_context,
        'notifications': notifications,
    }
