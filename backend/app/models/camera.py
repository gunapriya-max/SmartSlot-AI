import enum
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import Boolean, DateTime, Enum, Float, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.db.database import Base


class CameraType(str, enum.Enum):
    WEBCAM = "WEBCAM"
    USB = "USB"
    RTSP = "RTSP"


class CameraStatus(str, enum.Enum):
    CONNECTED = "CONNECTED"
    DISCONNECTED = "DISCONNECTED"
    ERROR = "ERROR"


class AlertStatus(str, enum.Enum):
    NORMAL = "NORMAL"
    EMPTY = "EMPTY"
    HIGH_OCCUPANCY = "HIGH_OCCUPANCY"
    OVERCROWDING = "OVERCROWDING"
    CAMERA_DISCONNECTED = "CAMERA_DISCONNECTED"


class Camera(Base):
    """Camera configuration associated 1-to-1 with a registered Space."""

    __tablename__ = "cameras"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    space_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("spaces.id", ondelete="CASCADE"), unique=True, nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    camera_type: Mapped[CameraType] = mapped_column(
        Enum(CameraType, name="camera_type_enum"),
        nullable=False,
        default=CameraType.WEBCAM,
    )
    source: Mapped[str] = mapped_column(String(255), nullable=False, default="0")
    status: Mapped[CameraStatus] = mapped_column(
        Enum(CameraStatus, name="camera_status_enum"),
        nullable=False,
        default=CameraStatus.DISCONNECTED,
    )
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    high_occupancy_threshold: Mapped[int] = mapped_column(Integer, nullable=False, default=80)
    overcrowding_threshold: Mapped[int] = mapped_column(Integer, nullable=False, default=100)
    last_connected_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc)
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )


class OccupancySnapshot(Base):
    """Latest AI-detected occupancy state for a Space (accessible to Module 04+)."""

    __tablename__ = "occupancy_snapshots"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True, autoincrement=True)
    space_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("spaces.id", ondelete="CASCADE"), unique=True, nullable=False, index=True
    )
    detected_occupants: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    total_capacity: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    available_seats: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    occupancy_percentage: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    alert_status: Mapped[AlertStatus] = mapped_column(
        Enum(AlertStatus, name="alert_status_enum"),
        nullable=False,
        default=AlertStatus.CAMERA_DISCONNECTED,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )
