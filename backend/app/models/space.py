import enum
from datetime import datetime, timezone
from typing import List, Optional

from sqlalchemy import Boolean, DateTime, Enum, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.database import Base


class SpaceType(str, enum.Enum):
    """Supported college space types."""
    CLASSROOM = "Classroom"
    COMPUTER_LAB = "Computer Lab"
    SCIENCE_LAB = "Science Lab"
    SEMINAR_HALL = "Seminar Hall"
    AUDITORIUM = "Auditorium"
    LIBRARY = "Library"
    MULTIPURPOSE_HALL = "Multipurpose Hall"
    CONFERENCE_ROOM = "Conference Room"
    OTHER = "Other"


class Space(Base):
    """SQLAlchemy model for college spaces and infrastructure.
    Designed for future integration with occupancy monitoring (Module 03),
    smart recommendations (Module 04), and bookings (Module 05).
    """

    __tablename__ = "spaces"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    space_id: Mapped[str] = mapped_column(String(50), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(150), nullable=False)
    department: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    space_type: Mapped[SpaceType] = mapped_column(
        Enum(SpaceType, name="space_type_enum", values_callable=lambda x: [e.value for e in x]),
        nullable=False,
        index=True,
    )
    building_name: Mapped[str] = mapped_column(String(120), nullable=False)
    floor_number: Mapped[str] = mapped_column(String(30), nullable=False)
    max_capacity: Mapped[int] = mapped_column(Integer, nullable=False)
    num_seats: Mapped[int] = mapped_column(Integer, nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    facilities: Mapped[List[str]] = mapped_column(JSON, nullable=False, default=list)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, index=True)
    created_by_id: Mapped[Optional[int]] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )
