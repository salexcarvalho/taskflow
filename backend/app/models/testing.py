from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    DateTime,
    ForeignKey,
    JSON,
    Index,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.database import Base


class TestModule(Base):
    """Agrupador de cenários importados de um arquivo .md de casos de teste."""

    # Evita que o pytest tente coletar o model como classe de teste.
    __test__ = False
    __tablename__ = "test_modules"
    __table_args__ = (
        UniqueConstraint("workspace_id", "key", name="uq_test_modules_workspace_key"),
        Index("ix_test_modules_workspace_app", "workspace_id", "app"),
    )

    id = Column(Integer, primary_key=True, index=True)
    workspace_id = Column(
        Integer,
        ForeignKey("workspaces.id", ondelete="CASCADE"),
        nullable=False,
    )
    key = Column(String(40), nullable=False)
    app = Column(String(60))
    section = Column(String(120))
    name = Column(String(255), nullable=False)
    route = Column(String(255))
    profiles = Column(String(255))
    priority = Column(String(10))
    e2e_coverage = Column(String(20))
    spec_ref = Column(String(255))
    source_file = Column(String(512))
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

    workspace = relationship("Workspace")
    scenarios = relationship(
        "TaskTestMetadata",
        back_populates="test_module",
        cascade="all, delete-orphan",
    )


class TaskTestMetadata(Base):
    """Extensão 1:1 de Task para tarefas que representam um cenário de teste."""

    __tablename__ = "task_test_metadata"
    __table_args__ = (
        UniqueConstraint(
            "workspace_id", "scenario_key", name="uq_task_test_metadata_workspace_key"
        ),
        Index("ix_task_test_metadata_module_result", "test_module_id", "result"),
        Index("ix_task_test_metadata_workspace_result", "workspace_id", "result"),
    )

    task_id = Column(
        Integer,
        ForeignKey("tasks.id", ondelete="CASCADE"),
        primary_key=True,
    )
    workspace_id = Column(
        Integer,
        ForeignKey("workspaces.id", ondelete="CASCADE"),
        nullable=False,
    )
    test_module_id = Column(
        Integer,
        ForeignKey("test_modules.id", ondelete="CASCADE"),
        nullable=False,
    )
    scenario_key = Column(String(60), nullable=False)
    category = Column(String(80))
    result = Column(String(20), nullable=False, default="not_started")
    result_updated_at = Column(DateTime)
    result_updated_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"))
    gherkin = Column(Text)
    test_data = Column(Text)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

    task = relationship("Task", back_populates="test_metadata")
    test_module = relationship("TestModule", back_populates="scenarios")


class TestImportRun(Base):
    """Log de uma execução do importador de cenários."""

    __test__ = False
    __tablename__ = "test_import_runs"
    __table_args__ = (
        Index("ix_test_import_runs_workspace_executed", "workspace_id", "executed_at"),
    )

    id = Column(Integer, primary_key=True, index=True)
    workspace_id = Column(
        Integer,
        ForeignKey("workspaces.id", ondelete="CASCADE"),
        nullable=False,
    )
    executed_at = Column(DateTime, server_default=func.now())
    executed_by = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"))
    source_dir = Column(String(512))
    processed_files = Column(JSON, default=list)
    modules_touched = Column(Integer, default=0)
    tasks_created = Column(Integer, default=0)
    tasks_updated = Column(Integer, default=0)
    tasks_skipped = Column(Integer, default=0)
    errors = Column(JSON, default=list)
