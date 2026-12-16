from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.database import Base


class RecommendationLog(Base):
    """Stores real recommendation requests for Module 07 analytics."""

    __tablename__ = "recommendation_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    requested_space_type: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    attendees: Mapped[int] = mapped_column(Integer, nullable=False)
    best_space_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("spaces.id", ondelete="SET NULL"), nullable=True
    )
    used_alternative: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )
