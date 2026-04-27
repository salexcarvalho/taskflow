from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey, Index
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.database import Base


class Board(Base):
    __tablename__ = "boards"
    __table_args__ = (
        Index("ix_boards_workspace_id", "workspace_id"),
    )

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    description = Column(Text)
    workspace_id = Column(
        Integer,
        ForeignKey("workspaces.id", ondelete="CASCADE"),
        nullable=False,
    )
    owner_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime, server_default=func.now())

    workspace = relationship("Workspace", back_populates="boards")
    owner = relationship("User", back_populates="owned_boards")
    columns = relationship(
        "BoardColumn",
        back_populates="board",
        cascade="all, delete-orphan",
        order_by="BoardColumn.position",
    )
    tasks = relationship("Task", back_populates="board", cascade="all, delete-orphan")


class BoardColumn(Base):
    __tablename__ = "board_columns"

    id = Column(Integer, primary_key=True, index=True)
    board_id = Column(
        Integer, ForeignKey("boards.id", ondelete="CASCADE"), nullable=False
    )
    name = Column(String(100), nullable=False)
    position = Column(Integer, nullable=False, default=0)
    color = Column(String(20), default="#6B7280")
    status = Column(String(20), nullable=True)
    wip_limit = Column(Integer)
    created_at = Column(DateTime, server_default=func.now())

    board = relationship("Board", back_populates="columns")
    tasks = relationship(
        "Task",
        back_populates="column",
        order_by="Task.position",
    )
