"""reconcile schema and constraints

Revision ID: 20260419_0002
Revises: 20260419_0001
Create Date: 2026-04-19 00:00:02
"""

from typing import Sequence, Union

from alembic import op
from sqlalchemy import inspect

from app import models  # noqa: F401
from app.database import Base

# revision identifiers, used by Alembic.
revision: str = "20260419_0002"
down_revision: Union[str, None] = "20260419_0001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _ensure_unique_constraint(table_name: str, constraint_name: str, columns: list[str]):
    bind = op.get_bind()
    inspector = inspect(bind)
    if table_name not in inspector.get_table_names():
        return

    unique_sets = {
        tuple(uc.get("column_names") or [])
        for uc in inspector.get_unique_constraints(table_name)
    }
    target = tuple(columns)
    if target in unique_sets:
        return

    with op.batch_alter_table(table_name) as batch_op:
        batch_op.create_unique_constraint(constraint_name, columns)


def upgrade() -> None:
    bind = op.get_bind()

    # Reconciles environments where alembic version exists but schema is incomplete.
    Base.metadata.create_all(bind=bind)

    _ensure_unique_constraint(
        "plan_tasks",
        "uq_plan_tasks_plan_task",
        ["plan_id", "task_id"],
    )
    _ensure_unique_constraint(
        "workspace_members",
        "uq_workspace_member",
        ["workspace_id", "user_id"],
    )


def downgrade() -> None:
    bind = op.get_bind()
    inspector = inspect(bind)

    if "plan_tasks" in inspector.get_table_names():
        names = {uc["name"] for uc in inspector.get_unique_constraints("plan_tasks") if uc.get("name")}
        if "uq_plan_tasks_plan_task" in names:
            with op.batch_alter_table("plan_tasks") as batch_op:
                batch_op.drop_constraint("uq_plan_tasks_plan_task", type_="unique")

    if "workspace_members" in inspector.get_table_names():
        names = {uc["name"] for uc in inspector.get_unique_constraints("workspace_members") if uc.get("name")}
        if "uq_workspace_member" in names:
            with op.batch_alter_table("workspace_members") as batch_op:
                batch_op.drop_constraint("uq_workspace_member", type_="unique")
