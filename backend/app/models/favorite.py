from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, UniqueConstraint
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.database import Base


class WorkspaceFavorite(Base):
    __tablename__ = "workspace_favorites"

    id = Column(Integer, primary_key=True, index=True)
    workspace_id = Column(
        Integer, ForeignKey("workspaces.id", ondelete="CASCADE"), nullable=False
    )
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    item_type = Column(String(30), nullable=False)
    item_id = Column(Integer, nullable=False)
    label = Column(String(255), nullable=False)
    path = Column(String(255), nullable=True)
    created_at = Column(DateTime, server_default=func.now())

    workspace = relationship("Workspace", back_populates="favorites")
    user = relationship("User", foreign_keys=[user_id])

    __table_args__ = (
        UniqueConstraint(
            "workspace_id",
            "user_id",
            "item_type",
            "item_id",
            name="uq_workspace_favorite_item",
        ),
    )
